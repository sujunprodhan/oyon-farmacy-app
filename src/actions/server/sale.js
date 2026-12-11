'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

/**
 * Records a POS sale, decrements medicine stock, and saves the invoice.
 */
export const createSale = async ({
  items,
  customerName,
  discount = 0,
  paymentMethod = 'Cash',
  cashierId,
  cashierName,
}) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return { ok: false, message: 'Please log in to complete a sale.' };
    }

    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, message: 'Cart is empty.' };
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const cleanDiscount = Math.max(0, Number(discount) || 0);
    const total = Math.max(0, subtotal - cleanDiscount);

    const productCollection = dbConnect(collection.PRODUCT);

    // Update stock for each sold medicine
    for (const item of items) {
      if (item.productId && item.productId.length === 24) {
        await productCollection.updateOne(
          { _id: new ObjectId(item.productId), stock: { $gte: Number(item.qty) } },
          { $inc: { stock: -Number(item.qty) } }
        );
      }
    }

    const saleDoc = {
      invoiceNo: `INV-${Date.now().toString().slice(-6)}`,
      customerName: customerName?.trim() || 'Walk-in Customer',
      paymentMethod,
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        price: Number(item.price),
        qty: Number(item.qty),
        lineTotal: Number(item.price) * Number(item.qty),
      })),
      subtotal,
      discount: cleanDiscount,
      total,
      cashierId: cashierId || session.user.id,
      cashierName: cashierName?.trim() || session.user.name,
      shopName: session.user.shopName || 'Oyon Pharmacy',
      createdAt: new Date(),
    };

    const saleCollection = dbConnect(collection.SALE);
    const res = await saleCollection.insertOne(saleDoc);

    revalidatePath('/dashboard');
    revalidatePath('/pos');
    revalidatePath('/product');

    return {
      ok: true,
      message: 'Sale completed!',
      sale: JSON.parse(JSON.stringify({ ...saleDoc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error creating sale:', error);
    return { ok: false, message: 'Failed to complete sale.' };
  }
};

/**
 * Fetches recent POS sales for the logged-in user's dashboard.
 */
export const getMySales = async (limit = 30) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return [];
    }

    const sales = await dbConnect(collection.SALE)
      .find({ cashierId: session.user.id })
      .sort({ _id: -1 })
      .limit(limit)
      .toArray();

    return JSON.parse(JSON.stringify(sales));
  } catch (error) {
    console.error('Error fetching sales:', error);
    return [];
  }
};

/**
 * Admin only: fetches all POS sales across the shop.
 */
export const getAllSales = async (limit = 50) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return [];
    }

    const sales = await dbConnect(collection.SALE)
      .find()
      .sort({ _id: -1 })
      .limit(limit)
      .toArray();

    return JSON.parse(JSON.stringify(sales));
  } catch (error) {
    console.error('Error fetching all sales:', error);
    return [];
  }
};

/**
 * Updates an existing POS invoice and reconciles medicine stock.
 */
export const updateSale = async ({
  saleId,
  items,
  customerName,
  discount = 0,
  paymentMethod = 'Cash',
  cashierId,
  cashierName,
}) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return { ok: false, message: 'Please log in to update an invoice.' };
    }

    if (!saleId || saleId.length !== 24) {
      return { ok: false, message: 'Invalid invoice ID.' };
    }

    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, message: 'Cart cannot be empty.' };
    }

    const saleCollection = dbConnect(collection.SALE);
    const productCollection = dbConnect(collection.PRODUCT);

    const existingSale = await saleCollection.findOne({ _id: new ObjectId(saleId) });
    if (!existingSale) {
      return { ok: false, message: 'Invoice not found.' };
    }

    // Restore stock from previous invoice items
    for (const oldItem of existingSale.items || []) {
      if (oldItem.productId && oldItem.productId.length === 24) {
        await productCollection.updateOne(
          { _id: new ObjectId(oldItem.productId) },
          { $inc: { stock: Number(oldItem.qty) } }
        );
      }
    }

    // Deduct stock for updated invoice items
    for (const item of items) {
      if (item.productId && item.productId.length === 24) {
        await productCollection.updateOne(
          { _id: new ObjectId(item.productId), stock: { $gte: Number(item.qty) } },
          { $inc: { stock: -Number(item.qty) } }
        );
      }
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const cleanDiscount = Math.max(0, Number(discount) || 0);
    const total = Math.max(0, subtotal - cleanDiscount);

    const updatedFields = {
      customerName: customerName?.trim() || 'Walk-in Customer',
      paymentMethod,
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        price: Number(item.price),
        qty: Number(item.qty),
        lineTotal: Number(item.price) * Number(item.qty),
      })),
      subtotal,
      discount: cleanDiscount,
      total,
      ...(cashierId ? { cashierId } : {}),
      ...(cashierName?.trim() ? { cashierName: cashierName.trim() } : {}),
      updatedAt: new Date(),
    };

    await saleCollection.updateOne({ _id: new ObjectId(saleId) }, { $set: updatedFields });

    revalidatePath('/dashboard');
    revalidatePath('/pos');
    revalidatePath('/product');

    return {
      ok: true,
      message: 'Invoice updated!',
      sale: JSON.parse(JSON.stringify({ ...existingSale, ...updatedFields })),
    };
  } catch (error) {
    console.error('Error updating sale:', error);
    return { ok: false, message: 'Failed to update invoice.' };
  }
};
