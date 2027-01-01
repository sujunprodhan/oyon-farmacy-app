'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

const requireAdmin = async () => {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'admin') {
    return { ok: false, message: 'Only admin can manage prescriptions.' };
  }
  return { ok: true, session };
};

export const createPrescriptionOrder = async ({
  customerName,
  phone,
  address,
  note = '',
  imageDataUrl,
}) => {
  try {
    const cleanName = String(customerName || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanAddress = String(address || '').trim();
    const cleanNote = String(note || '').trim();
    const cleanImg = String(imageDataUrl || '').trim();

    if (!cleanName || !cleanPhone || !cleanAddress) {
      return {
        ok: false,
        message: 'নাম, ফোন নম্বর এবং ঠিকানা অবশ্যই দিতে হবে।',
      };
    }

    if (!cleanImg.startsWith('data:image/')) {
      return {
        ok: false,
        message: 'দয়া করে প্রেসক্রিপশনের একটি সঠিক ছবি আপলোড করুন।',
      };
    }

    if (cleanImg.length > 900_000) {
      return {
        ok: false,
        message: 'ছবিটি অনেক বড়। দয়া করে ছোট বা পরিষ্কার ছবি আপলোড করুন।',
      };
    }

    const orderNo = `RX-${Date.now().toString().slice(-6)}`;
    const doc = {
      orderNo,
      customerName: cleanName,
      phone: cleanPhone,
      address: cleanAddress,
      note: cleanNote,
      imageDataUrl: cleanImg,
      status: 'Pending',
      adminNote: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const res = await dbConnect(collection.PRESCRIPTION).insertOne(doc);
    revalidatePath('/dashboard');

    return {
      ok: true,
      message: 'প্রেসক্রিপশন অর্ডার সফলভাবে জমা হয়েছে!',
      order: JSON.parse(
        JSON.stringify({
          _id: res.insertedId,
          orderNo,
          customerName: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          status: 'Pending',
        })
      ),
    };
  } catch (error) {
    console.error('Error creating prescription order:', error);
    return { ok: false, message: 'প্রেসক্রিপশন জমা দিতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' };
  }
};

export const getAllPrescriptions = async () => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return [];

    const docs = await dbConnect(collection.PRESCRIPTION)
      .find({})
      .sort({ _id: -1 })
      .limit(100)
      .toArray();

    return JSON.parse(JSON.stringify(docs));
  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    return [];
  }
};

export const getPendingPrescriptions = async () => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return [];

    const docs = await dbConnect(collection.PRESCRIPTION)
      .find(
        { status: 'Pending' },
        { projection: { orderNo: 1, customerName: 1, phone: 1, address: 1, createdAt: 1 } }
      )
      .sort({ _id: -1 })
      .limit(15)
      .toArray();

    return JSON.parse(JSON.stringify(docs));
  } catch (error) {
    console.error('Error fetching pending prescriptions:', error);
    return [];
  }
};

export const updatePrescriptionOrder = async (id, { status, adminNote }) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid prescription ID.' };
    }

    const ALLOWED = [
      'Pending',
      'Reviewed',
      'Confirmed',
      'Out for Delivery',
      'Delivered',
      'Cancelled',
    ];
    const updateFields = { updatedAt: new Date() };
    if (status && ALLOWED.includes(status)) updateFields.status = status;
    if (adminNote !== undefined) updateFields.adminNote = String(adminNote || '').trim();

    await dbConnect(collection.PRESCRIPTION).updateOne(
      { _id: new ObjectId(id) },
      { $set: updateFields }
    );

    revalidatePath('/dashboard');
    return { ok: true, message: 'Prescription order updated.', updateFields };
  } catch (error) {
    console.error('Error updating prescription:', error);
    return { ok: false, message: 'Failed to update prescription order.' };
  }
};

export const deletePrescriptionOrder = async (id) => {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth;

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid prescription ID.' };
    }

    await dbConnect(collection.PRESCRIPTION).deleteOne({ _id: new ObjectId(id) });
    revalidatePath('/dashboard');
    return { ok: true, message: 'Prescription deleted.' };
  } catch (error) {
    console.error('Error deleting prescription:', error);
    return { ok: false, message: 'Failed to delete prescription.' };
  }
};
