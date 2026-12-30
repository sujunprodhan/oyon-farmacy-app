'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

const requireAdmin = async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'admin') {
    return { ok: false, message: 'Only admin can manage customer ledger.' };
  }
  return { ok: true, session };
};

export const getCustomerLedgers = async () => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return [];

    const docs = await dbConnect(collection.CUSTOMER_LEDGER)
      .find({})
      .sort({ updatedAt: -1, _id: -1 })
      .toArray();

    return JSON.parse(JSON.stringify(docs));
  } catch (error) {
    console.error('Error fetching customer ledgers:', error);
    return [];
  }
};

export const addLedgerCustomer = async ({
  name,
  nameBn = '',
  phone = '',
  address = '',
  initialDue = 0,
  date = '',
  note = '',
}) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    const cleanNameBn = String(nameBn || '').trim();
    const cleanName = String(name || '').trim() || cleanNameBn;
    if (!cleanName) {
      return { ok: false, message: 'কাস্টমারের নাম (বাংলা বা English) দিন।' };
    }

    const cleanDue = Math.max(0, Number(initialDue) || 0);
    const entryDate = date?.trim() || new Date().toISOString().slice(0, 10);
    const entries =
      cleanDue > 0
        ? [
            {
              id: `ent_${Date.now()}`,
              type: 'due',
              date: entryDate,
              amount: cleanDue,
              note: note?.trim() || 'Opening Due (পূর্বের বাকি)',
              createdAt: new Date(),
            },
          ]
        : [];

    const doc = {
      name: cleanName,
      nameBn: cleanNameBn,
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      totalDue: cleanDue,
      totalPaid: 0,
      balanceDue: cleanDue,
      entries,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const res = await dbConnect(collection.CUSTOMER_LEDGER).insertOne(doc);
    revalidatePath('/dashboard');

    return {
      ok: true,
      message: `${cleanName} added to Halkhata.`,
      customer: JSON.parse(JSON.stringify({ ...doc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error adding ledger customer:', error);
    return { ok: false, message: 'Failed to add customer.' };
  }
};

export const addLedgerTransaction = async ({
  customerId,
  type = 'due',
  amount,
  date = '',
  note = '',
}) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!customerId || customerId.length !== 24) {
      return { ok: false, message: 'Invalid customer ID.' };
    }

    const cleanAmount = Math.max(0, Number(amount) || 0);
    if (cleanAmount <= 0) {
      return { ok: false, message: 'Enter a valid amount greater than 0.' };
    }

    const col = dbConnect(collection.CUSTOMER_LEDGER);
    const existing = await col.findOne({ _id: new ObjectId(customerId) });
    if (!existing) {
      return { ok: false, message: 'Customer not found.' };
    }

    const txType = type === 'payment' ? 'payment' : 'due';
    const entryDate = date?.trim() || new Date().toISOString().slice(0, 10);
    const entry = {
      id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: txType,
      date: entryDate,
      amount: cleanAmount,
      note:
        note?.trim() ||
        (txType === 'payment' ? 'Cash Paid (টাকা পরিশোধ)' : 'Medicine Due (দৈনিক বাকি)'),
      createdAt: new Date(),
    };

    const nextEntries = [entry, ...(existing.entries || [])];
    const nextTotalDue = Number(
      (Number(existing.totalDue || 0) + (txType === 'due' ? cleanAmount : 0)).toFixed(2)
    );
    const nextTotalPaid = Number(
      (Number(existing.totalPaid || 0) + (txType === 'payment' ? cleanAmount : 0)).toFixed(2)
    );
    const nextBalance = Number(Math.max(0, nextTotalDue - nextTotalPaid).toFixed(2));

    await col.updateOne(
      { _id: new ObjectId(customerId) },
      {
        $set: {
          totalDue: nextTotalDue,
          totalPaid: nextTotalPaid,
          balanceDue: nextBalance,
          entries: nextEntries,
          updatedAt: new Date(),
        },
      }
    );

    revalidatePath('/dashboard');

    return {
      ok: true,
      message:
        txType === 'payment'
          ? `৳${cleanAmount.toFixed(2)} পরিশোধ হয়েছে!`
          : `৳${cleanAmount.toFixed(2)} বাকি যোগ হয়েছে!`,
      customer: JSON.parse(
        JSON.stringify({
          ...existing,
          totalDue: nextTotalDue,
          totalPaid: nextTotalPaid,
          balanceDue: nextBalance,
          entries: nextEntries,
          updatedAt: new Date(),
        })
      ),
    };
  } catch (error) {
    console.error('Error updating ledger transaction:', error);
    return { ok: false, message: 'Failed to save transaction.' };
  }
};

export const deleteLedgerCustomer = async (customerId) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!customerId || customerId.length !== 24) {
      return { ok: false, message: 'Invalid customer ID.' };
    }

    await dbConnect(collection.CUSTOMER_LEDGER).deleteOne({
      _id: new ObjectId(customerId),
    });
    revalidatePath('/dashboard');
    return { ok: true, message: 'Customer removed from Halkhata.' };
  } catch (error) {
    console.error('Error deleting ledger customer:', error);
    return { ok: false, message: 'Failed to delete customer.' };
  }
};
