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
  stock: 1,
  expiryDate: 1,
  drugClass: 1,
  indication: 1,
};

function escapeRegex(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const getProduct = async ({ limit = 120 } = {}) => {
  try {
    const productCollection = dbConnect(collection.PRODUCT);
    let cursor = productCollection.find({}, { projection: PRODUCT_PROJECTION }).sort({ _id: -1 });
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
  skip = 0,
  limit = 60,
} = {}) => {
  try {
    const col = dbConnect(collection.PRODUCT);
    const filter = {};

    if (category && category !== 'All') {
      filter.category = { $regex: `^${escapeRegex(category.trim())}$`, $options: 'i' };
    }
    if (company && company !== 'All') {
      filter.companyName = { $regex: `^${escapeRegex(company.trim())}$`, $options: 'i' };
    }

    const cleanQ = String(q || '').trim();
    if (cleanQ) {
      const rx = { $regex: escapeRegex(cleanQ), $options: 'i' };
      filter.$or = [
        { name: rx },
        { title: rx },
        { companyName: rx },
        { genericName: rx },
        { mg: rx },
        { indication: rx },
      ];
    }

    const [items, total] = await Promise.all([
      col
        .find(filter, { projection: PRODUCT_PROJECTION })
        .sort({ _id: -1 })
        .skip(Math.max(0, Number(skip) || 0))
        .limit(Math.min(100, Math.max(1, Number(limit) || 60)))
        .toArray(),
      col.countDocuments(filter),
    ]);

    return {
      ok: true,
      items: JSON.parse(JSON.stringify(items)),
      total,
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
