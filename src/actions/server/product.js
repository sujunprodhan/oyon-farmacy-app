'use server';

import { ObjectId } from 'mongodb';
import { collection, dbConnect } from '@/lib/dbConnect';

const PRODUCT_PROJECTION = {
  name: 1,
  title: 1,
  companyName: 1,
  genericName: 1,
  category: 1,
  mg: 1,
  unit: 1,
  price: 1,
  packSize: 1,
  boxPrice: 1,
  bonusQty: 1,
  stock: 1,
  batchNo: 1,
  expiryDate: 1,
  drugClass: 1,
  indication: 1,
};

const SHOP_STOCK_FILTER = {
  $or: [
    { inShop: true },
    { addedBy: { $exists: true } },
    { updatedAt: { $exists: true } },
  ],
};

function escapeRegex(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const getProduct = async ({ limit = 120, onlyShop = false } = {}) => {
  try {
    const productCollection = dbConnect(collection.PRODUCT);
    const filter = onlyShop ? SHOP_STOCK_FILTER : {};
    let cursor = productCollection.find(filter, { projection: PRODUCT_PROJECTION }).sort({ _id: -1 });
    if (limit > 0) {
      cursor = cursor.limit(limit);
    }
    const product = await cursor.toArray();
    return JSON.parse(JSON.stringify(product));
  } catch (error) {
    console.error('Error fetching Product:', error);
    return [];
  }
};

export const getCatalogMeta = async () => {
  try {
    const cache = globalThis.__oyonCatalogMeta;
    if (cache && Date.now() - cache.at < 5 * 60 * 1000) {
      return cache.data;
    }

    const col = dbConnect(collection.PRODUCT);
    const [totalCount, companyDocs, categoryCounts] = await Promise.all([
      col.countDocuments(),
      col
        .aggregate([
          { $match: { companyName: { $nin: [null, ''] } } },
          { $group: { _id: '$companyName' } },
          { $sort: { _id: 1 } },
        ])
        .toArray(),
      col
        .aggregate([
          { $group: { _id: { $ifNull: ['$category', 'Tablet'] }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray(),
    ]);

    const companies = companyDocs.map((c) => c._id?.trim()).filter(Boolean);
    const sortedCats = categoryCounts.map((c) => (c._id || 'Tablet').trim()).filter(Boolean);

    const data = {
      totalCount,
      companies: ['All', ...companies],
      allCategories: ['All', ...sortedCats],
      topCategories: ['All', ...sortedCats.slice(0, 8)],
    };

    globalThis.__oyonCatalogMeta = { at: Date.now(), data };
    return data;
  } catch (error) {
    console.error('Error fetching catalog meta:', error);
    return {
      totalCount: 0,
      companies: ['All'],
      allCategories: ['All'],
      topCategories: ['All'],
    };
  }
};

export const searchProducts = async ({
  q = '',
  category = 'All',
  company = 'All',
  onlyShop = false,
  skip = 0,
  limit = 60,
} = {}) => {
  try {
    const col = dbConnect(collection.PRODUCT);
    const andConditions = [];

    if (onlyShop) {
      andConditions.push(SHOP_STOCK_FILTER);
    }
    if (category && category !== 'All') {
      andConditions.push({
        category: { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' },
      });
    }
    if (company && company !== 'All') {
      andConditions.push({
        companyName: { $regex: `^${escapeRegex(company.trim())}$`, $options: 'i' },
      });
    }

    const baseFilter = andConditions.length > 0 ? { $and: andConditions } : {};
    const cleanQ = String(q || '').trim();
    const safeSkip = Math.max(0, Number(skip) || 0);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 60));

    if (!cleanQ) {
      const [items, total] = await Promise.all([
        col
          .find(baseFilter, { projection: PRODUCT_PROJECTION })
          .sort({ _id: -1 })
          .skip(safeSkip)
          .limit(safeLimit)
          .toArray(),
        col.countDocuments(baseFilter),
      ]);

      return {
        ok: true,
        items: JSON.parse(JSON.stringify(items)),
        total,
      };
    }

    const esc = escapeRegex(cleanQ);
    const prefixRx = { $regex: `^${esc}`, $options: 'i' };
    const prefixFilter = {
      $and: [...andConditions, { $or: [{ name: prefixRx }, { title: prefixRx }] }],
    };

    if (cleanQ.length === 1) {
      const [items, total] = await Promise.all([
        col
          .find(prefixFilter, { projection: PRODUCT_PROJECTION })
          .sort({ name: 1 })
          .skip(safeSkip)
          .limit(safeLimit)
          .toArray(),
        col.countDocuments(prefixFilter),
      ]);

      return {
        ok: true,
        items: JSON.parse(JSON.stringify(items)),
        total,
      };
    }

    const containsRx = { $regex: esc, $options: 'i' };
    const otherFilter = {
      $and: [
        ...andConditions,
        { name: { $not: new RegExp(`^${esc}`, 'i') } },
        { title: { $not: new RegExp(`^${esc}`, 'i') } },
        {
          $or: [
            { name: containsRx },
            { title: containsRx },
            { companyName: containsRx },
            { genericName: containsRx },
            { mg: containsRx },
            { indication: containsRx },
          ],
        },
      ],
    };

    const [prefixTotal, otherTotal] = await Promise.all([
      col.countDocuments(prefixFilter),
      col.countDocuments(otherFilter),
    ]);

    let items = [];
    if (safeSkip < prefixTotal) {
      const prefixItems = await col
        .find(prefixFilter, { projection: PRODUCT_PROJECTION })
        .sort({ name: 1 })
        .skip(safeSkip)
        .limit(safeLimit)
        .toArray();
      const remaining = safeLimit - prefixItems.length;
      if (remaining > 0 && otherTotal > 0) {
        const otherItems = await col
          .find(otherFilter, { projection: PRODUCT_PROJECTION })
          .sort({ name: 1 })
          .skip(0)
          .limit(remaining)
          .toArray();
        items = [...prefixItems, ...otherItems];
      } else {
        items = prefixItems;
      }
    } else {
      const otherSkip = safeSkip - prefixTotal;
      items = await col
        .find(otherFilter, { projection: PRODUCT_PROJECTION })
        .sort({ name: 1 })
        .skip(otherSkip)
        .limit(safeLimit)
        .toArray();
    }

    return {
      ok: true,
      items: JSON.parse(JSON.stringify(items)),
      total: prefixTotal + otherTotal,
    };
  } catch (error) {
    console.error('Error searching products:', error);
    return { ok: false, items: [], total: 0 };
  }
};

export const getDashboardProductStats = async () => {
  try {
    const col = dbConnect(collection.PRODUCT);
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + 30);
    const thresholdStr = threshold.toISOString().slice(0, 10);

    const [totalMedicines, lowStockCount, expiringCount, initialMedicines] = await Promise.all([
      col.countDocuments(),
      col.countDocuments({ stock: { $lte: 10 } }),
      col.countDocuments({ expiryDate: { $exists: true, $ne: '', $lte: thresholdStr } }),
      col.find({}, { projection: PRODUCT_PROJECTION }).sort({ _id: -1 }).limit(100).toArray(),
    ]);

    return {
      totalMedicines,
      lowStockCount,
      expiringCount,
      initialMedicines: JSON.parse(JSON.stringify(initialMedicines)),
    };
  } catch (error) {
    console.error('Error fetching dashboard product stats:', error);
    return {
      totalMedicines: 0,
      lowStockCount: 0,
      expiringCount: 0,
      initialMedicines: [],
    };
  }
};

export const getSingleProduct = async (id) => {
  try {
    if (!id || id.length !== 24) {
      return null;
    }
    const query = { _id: new ObjectId(id) };
    const product = await dbConnect(collection.PRODUCT).findOne(query);
    if (!product) {
      return null;
    }
    return JSON.parse(JSON.stringify(product));
  } catch (error) {
    console.error('Error fetching Single Product:', error);
    return null;
  }
};
