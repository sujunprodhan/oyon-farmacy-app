'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';
import { normalizeExpiryMonth } from '@/lib/expiryFormat';

const requireAdmin = async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { ok: false, message: 'Please log in first.' };
  }
  if (session.user.role !== 'admin') {
    return { ok: false, message: 'Only Admin can manage medicine inventory.' };
  }
  return { ok: true, session };
};

const parseMedicineFields = (data) => {
  const cleanName = data.name?.trim();
  const numPrice = Number(data.price);
  const numStock = Number(data.stock);

  if (!cleanName || Number.isNaN(numPrice) || numPrice < 0 || Number.isNaN(numStock) || numStock < 0) {
    return { error: 'Valid medicine name, price, and stock are required.' };
  }

  return {
    fields: {
      name: cleanName,
      companyName: data.companyName?.trim() || '',
      genericName: data.genericName?.trim() || '',
      category: data.category?.trim() || 'Tablet',
      mg: data.mg?.trim() || '',
      unit: data.unit?.trim() || 'Pcs',
      price: numPrice,
      packSize: Math.max(1, Number(data.packSize) || 1),
      boxPrice: Math.max(0, Number(data.boxPrice) || 0),
      bonusQty: Math.max(0, Number(data.bonusQty) || 0),
      stock: numStock,
      batchNo: data.batchNo?.trim() || '',
      expiryDate: normalizeExpiryMonth(data.expiryDate || ''),
    },
  };
};

const revalidateAll = () => {
  revalidatePath('/dashboard');
  revalidatePath('/pos');
  revalidatePath('/product');
  revalidatePath('/stock');
};

export const addMedicine = async (data) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    const { error, fields } = parseMedicineFields(data);
    if (error) return { ok: false, message: error };

    const doc = {
      ...fields,
      inShop: true,
      addedBy: auth.session.user.id,
      createdAt: new Date(),
    };

    const res = await dbConnect(collection.PRODUCT).insertOne(doc);
    revalidateAll();

    return {
      ok: true,
      message: 'Medicine added successfully.',
      medicine: JSON.parse(JSON.stringify({ ...doc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error adding medicine:', error);
    return { ok: false, message: 'Failed to add medicine.' };
  }
};

export const bulkImportMedicines = async (items = [], defaultStock = 50) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, message: 'No medicines selected to import.' };
    }

    const productCollection = dbConnect(collection.PRODUCT);
    const stockNum = Math.max(0, Number(defaultStock) || 50);

    const existingDocs = await productCollection
      .find({}, { projection: { name: 1, mg: 1, companyName: 1 } })
      .toArray();
    const existingKeys = new Set(
      existingDocs.map(
        (d) =>
          `${(d.name || '').trim().toLowerCase()}|${(d.mg || '').trim().toLowerCase()}|${(
            d.companyName || ''
          )
            .trim()
            .toLowerCase()}`
      )
    );

    const docsToInsert = [];
    for (const item of items) {
      const cleanName = item.name?.trim();
      if (!cleanName) continue;
      const key = `${cleanName.toLowerCase()}|${(item.mg || '').trim().toLowerCase()}|${(
        item.companyName || ''
      )
        .trim()
        .toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      docsToInsert.push({
        name: cleanName,
        companyName: item.companyName?.trim() || '',
        genericName: item.genericName?.trim() || '',
        category: item.category?.trim() || 'Tablet',
        mg: item.mg?.trim() || '',
        unit: item.unit?.trim() || 'Pcs',
        price: Math.max(0, Number(item.price) || 0),
        packSize: Math.max(1, Number(item.packSize) || 1),
        boxPrice: Math.max(0, Number(item.boxPrice) || 0),
        bonusQty: Math.max(0, Number(item.bonusQty) || 0),
        stock: stockNum,
        batchNo: item.batchNo?.trim() || '',
        expiryDate: normalizeExpiryMonth(item.expiryDate || ''),
        inShop: true,
        addedBy: auth.session.user.id,
        createdAt: new Date(),
      });
    }

    if (docsToInsert.length === 0) {
      return { ok: false, message: 'All selected medicines already exist in MongoDB.', inserted: [] };
    }

    const res = await productCollection.insertMany(docsToInsert);
    revalidateAll();

    const inserted = docsToInsert.map((doc, idx) => ({
      ...doc,
      _id: res.insertedIds[idx],
    }));

    return {
      ok: true,
      message: `${inserted.length} medicine(s) saved to MongoDB!`,
      inserted: JSON.parse(JSON.stringify(inserted)),
    };
  } catch (error) {
    console.error('Error bulk importing medicines:', error);
    return { ok: false, message: 'Failed to import medicines to MongoDB.' };
  }
};

export const updateMedicine = async (id, data) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid medicine ID.' };
    }

    const { error, fields } = parseMedicineFields(data);
    if (error) return { ok: false, message: error };

    const updateDoc = {
      ...fields,
      inShop: true,
      updatedAt: new Date(),
    };

    await dbConnect(collection.PRODUCT).updateOne(
      { _id: new ObjectId(id) },
      { $set: updateDoc }
    );
    revalidateAll();

    return {
      ok: true,
      message: 'Medicine updated successfully.',
      medicine: JSON.parse(JSON.stringify({ ...updateDoc, _id: id })),
    };
  } catch (error) {
    console.error('Error updating medicine:', error);
    return { ok: false, message: 'Failed to update medicine.' };
  }
};

export const adjustMedicineStock = async (id, nextStock) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid medicine ID.' };
    }

    const stockNum = Math.max(0, Number(nextStock));
    if (Number.isNaN(stockNum)) {
      return { ok: false, message: 'Invalid stock quantity.' };
    }

    await dbConnect(collection.PRODUCT).updateOne(
      { _id: new ObjectId(id) },
      { $set: { stock: stockNum, inShop: true, updatedAt: new Date() } }
    );
    revalidateAll();

    return { ok: true, stock: stockNum };
  } catch (error) {
    console.error('Error adjusting stock:', error);
    return { ok: false, message: 'Failed to update stock.' };
  }
};

export const removeFromShopStock = async (id) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid medicine ID.' };
    }

    await dbConnect(collection.PRODUCT).updateOne(
      { _id: new ObjectId(id) },
      {
        $set: { inShop: false },
        $unset: { addedBy: '', updatedAt: '' },
      }
    );
    revalidateAll();

    return { ok: true, message: 'Removed from shop stock.' };
  } catch (error) {
    console.error('Error removing from shop stock:', error);
    return { ok: false, message: 'Failed to remove from shop stock.' };
  }
};

export const deleteMedicine = async (id) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid medicine ID.' };
    }

    await dbConnect(collection.PRODUCT).deleteOne({ _id: new ObjectId(id) });
    revalidateAll();

    return { ok: true, message: 'Medicine deleted.' };
  } catch (error) {
    console.error('Error deleting medicine:', error);
    return { ok: false, message: 'Failed to delete medicine.' };
  }
};
