'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

export const createSale = async ({
  items,
  customerName,
  customerPhone = '',
  ledgerCustomerId = '',
  discount = 0,
  paidAmount,
  paymentMethod = 'Cash',
  cashierId,
  cashierName,
}) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only admin can complete a sale.' };
    }

    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, message: 'Cart is empty.' };
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const cleanDiscount = Math.max(0, Number(discount) || 0);
    const total = Math.max(0, subtotal - cleanDiscount);
    const cleanPaid =
      paidAmount === undefined || paidAmount === null || paidAmount === ''
        ? total
        : Math.min(total, Math.max(0, Number(paidAmount) || 0));
    const dueAmount = Number(Math.max(0, total - cleanPaid).toFixed(2));
    const paymentStatus = dueAmount <= 0 ? 'Paid' : cleanPaid > 0 ? 'Partial' : 'Due';

    const productCollection = dbConnect(collection.PRODUCT);

    for (const item of items) {
      if (item.productId && item.productId.length === 24) {
        const deductQty =
          item.saleMode === 'box'
            ? Number(item.qty) * Math.max(1, Number(item.packSize) || 1)
            : Number(item.qty);
        await productCollection.updateOne(
          { _id: new ObjectId(item.productId), stock: { $gte: deductQty } },
          { $inc: { stock: -deductQty } }
        );
      }
    }

    const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
    const cleanCustomerName = customerName?.trim() || 'Walk-in Customer';
    const cleanCustomerPhone = customerPhone?.trim() || '';

    const saleDoc = {
      invoiceNo,
      customerName: cleanCustomerName,
      customerPhone: cleanCustomerPhone,
      ledgerCustomerId: ledgerCustomerId || '',
      paymentMethod,
      items: items.map((item) => ({
        productId: item.productId,
        name:
          item.saleMode === 'box'
            ? `${item.name} (Box ×${Math.max(1, Number(item.packSize) || 1)})`
            : item.name,
        saleMode: item.saleMode === 'box' ? 'box' : 'piece',
        packSize: Math.max(1, Number(item.packSize) || 1),
        price: Number(item.price),
        qty: Number(item.qty),
        lineTotal: Number((Number(item.price) * Number(item.qty)).toFixed(2)),
      })),
      subtotal,
      discount: cleanDiscount,
      total,
      paidAmount: cleanPaid,
      dueAmount,
      paymentStatus,
      paymentHistory:
        cleanPaid > 0 ? [{ amount: cleanPaid, date: new Date(), note: 'Initial payment' }] : [],
      cashierId: cashierId || session.user.id,
      cashierName: cashierName?.trim() || session.user.name,
      shopName: session.user.shopName || 'Oyon Pharmacy',
      createdAt: new Date(),
    };

    const saleCollection = dbConnect(collection.SALE);
    const res = await saleCollection.insertOne(saleDoc);

    let ledgerUpdated = false;
    if (dueAmount > 0 || (ledgerCustomerId && ledgerCustomerId.length === 24)) {
      const ledgerCol = dbConnect(collection.CUSTOMER_LEDGER);
      const today = new Date().toISOString().slice(0, 10);
      const ts = Date.now();
      const newEntries = [];

      if (cleanPaid > 0) {
        newEntries.push({
          id: `ent_${ts}_p`,
          type: 'payment',
          date: today,
          amount: cleanPaid,
          note: `${invoiceNo} (${paymentMethod} জমা)`,
          createdAt: new Date(),
        });
      }
      const itemSummary = saleDoc.items
        .map((it) => `${it.name} ×${it.qty}`)
        .join(', ');
      newEntries.push({
        id: `ent_${ts}_d`,
        type: 'due',
        date: today,
        amount: total,
        invoiceNo,
        items: saleDoc.items.map((it) => ({
          name: it.name,
          qty: it.qty,
          price: it.price,
          lineTotal: it.lineTotal,
        })),
        note: itemSummary ? `${invoiceNo} — ${itemSummary}` : `${invoiceNo} (মোট বিল)`,
        createdAt: new Date(),
      });

      let targetDoc = null;
      if (ledgerCustomerId && ledgerCustomerId.length === 24) {
        targetDoc = await ledgerCol.findOne({ _id: new ObjectId(ledgerCustomerId) });
      }
      if (!targetDoc && dueAmount > 0 && cleanCustomerName !== 'Walk-in Customer') {
        const lookup = cleanCustomerPhone
          ? { phone: cleanCustomerPhone }
          : { name: new RegExp(`^${cleanCustomerName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
        targetDoc = await ledgerCol.findOne(lookup);
      }

      if (targetDoc) {
        const nextEntries = [...newEntries, ...(targetDoc.entries || [])];
        const nextTotalDue = Number((Number(targetDoc.totalDue || 0) + total).toFixed(2));
        const nextTotalPaid = Number((Number(targetDoc.totalPaid || 0) + cleanPaid).toFixed(2));
        const nextBalance = Number(Math.max(0, nextTotalDue - nextTotalPaid).toFixed(2));

        await ledgerCol.updateOne(
          { _id: targetDoc._id },
          {
            $set: {
              totalDue: nextTotalDue,
              totalPaid: nextTotalPaid,
              balanceDue: nextBalance,
              entries: nextEntries,
              ...(cleanCustomerPhone && !targetDoc.phone ? { phone: cleanCustomerPhone } : {}),
              updatedAt: new Date(),
            },
          }
        );
        ledgerUpdated = true;
      } else if (dueAmount > 0 && cleanCustomerName !== 'Walk-in Customer') {
        const newLedgerDoc = {
          name: cleanCustomerName,
          nameBn: '',
          phone: cleanCustomerPhone,
          address: '',
          totalDue: total,
          totalPaid: cleanPaid,
          balanceDue: dueAmount,
          entries: newEntries,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const insertedLedger = await ledgerCol.insertOne(newLedgerDoc);
        await saleCollection.updateOne(
          { _id: res.insertedId },
          { $set: { ledgerCustomerId: String(insertedLedger.insertedId) } }
        );
        ledgerUpdated = true;
      }
    }

    revalidatePath('/dashboard');
    revalidatePath('/pos');
    revalidatePath('/product');
    revalidatePath('/stock');

    return {
      ok: true,
      message: ledgerUpdated && dueAmount > 0
        ? `বিক্রি সম্পন্ন! ৳${dueAmount.toFixed(2)} হালখাতায় বাকি যোগ হয়েছে।`
        : 'Sale completed!',
      ledgerUpdated,
      sale: JSON.parse(JSON.stringify({ ...saleDoc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error creating sale:', error);
    return { ok: false, message: 'Failed to complete sale.' };
  }
};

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
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only admin can update an invoice.' };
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

    for (const oldItem of existingSale.items || []) {
      if (oldItem.productId && oldItem.productId.length === 24) {
        await productCollection.updateOne(
          { _id: new ObjectId(oldItem.productId) },
          { $inc: { stock: Number(oldItem.qty) } }
        );
      }
    }

    for (const item of items) {
      if (item.productId && item.productId.length === 24) {
        const deductQty =
          item.saleMode === 'box'
            ? Number(item.qty) * Math.max(1, Number(item.packSize) || 1)
            : Number(item.qty);
        await productCollection.updateOne(
          { _id: new ObjectId(item.productId), stock: { $gte: deductQty } },
          { $inc: { stock: -deductQty } }
        );
      }
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
    const cleanDiscount = Math.max(0, Number(discount) || 0);
    const total = Math.max(0, subtotal - cleanDiscount);
    const cleanPaid =
      paidAmount === undefined || paidAmount === null || paidAmount === ''
        ? total
        : Math.min(total, Math.max(0, Number(paidAmount) || 0));
    const dueAmount = Number(Math.max(0, total - cleanPaid).toFixed(2));
    const paymentStatus = dueAmount <= 0 ? 'Paid' : cleanPaid > 0 ? 'Partial' : 'Due';

    const updatedFields = {
      customerName: customerName?.trim() || 'Walk-in Customer',
      paymentMethod,
      items: items.map((item) => ({
        productId: item.productId,
        name:
          item.saleMode === 'box'
            ? `${item.name} (Box ×${Math.max(1, Number(item.packSize) || 1)})`
            : item.name,
        saleMode: item.saleMode === 'box' ? 'box' : 'piece',
        packSize: Math.max(1, Number(item.packSize) || 1),
        price: Number(item.price),
        qty: Number(item.qty),
        lineTotal: Number((Number(item.price) * Number(item.qty)).toFixed(2)),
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

export const recordDuePayment = async (saleId, amount) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only admin can record due payments.' };
    }

    if (!saleId || saleId.length !== 24) {
      return { ok: false, message: 'Invalid invoice ID.' };
    }

    const saleCollection = dbConnect(collection.SALE);
    const existing = await saleCollection.findOne({ _id: new ObjectId(saleId) });
    if (!existing) {
      return { ok: false, message: 'Invoice not found.' };
    }

    const total = Number(existing.total ?? 0);
    const prevPaid =
      existing.paidAmount !== undefined ? Number(existing.paidAmount) : total;
    const prevDue = Math.max(0, total - prevPaid);
    const payAmt = Math.min(prevDue, Math.max(0, Number(amount) || 0));

    if (payAmt <= 0) {
      return { ok: false, message: 'Enter a valid payment amount.' };
    }

    const nextPaid = Number((prevPaid + payAmt).toFixed(2));
    const nextDue = Number(Math.max(0, total - nextPaid).toFixed(2));
    const nextStatus = nextDue <= 0 ? 'Paid' : 'Partial';
    const entry = { amount: payAmt, date: new Date(), note: 'Due collection' };

    await saleCollection.updateOne(
      { _id: new ObjectId(saleId) },
      {
        $set: {
          paidAmount: nextPaid,
          dueAmount: nextDue,
          paymentStatus: nextStatus,
          updatedAt: new Date(),
        },
        $push: { paymentHistory: entry },
      }
    );

    revalidatePath('/dashboard');
    revalidatePath('/pos');
    revalidatePath('/stock');

    return {
      ok: true,
      message: `৳${payAmt.toFixed(2)} received!`,
      sale: JSON.parse(
        JSON.stringify({
          ...existing,
          paidAmount: nextPaid,
          dueAmount: nextDue,
          paymentStatus: nextStatus,
          paymentHistory: [...(existing.paymentHistory || []), entry],
        })
      ),
    };
  } catch (error) {
    console.error('Error recording due payment:', error);
    return { ok: false, message: 'Failed to record payment.' };
  }
};
