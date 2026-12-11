'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

/**
 * Returns all shop employees (no login account required).
 */
export const getShopEmployees = async () => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return [];
    }

    const employees = await dbConnect(collection.EMPLOYEE)
      .find()
      .sort({ name: 1 })
      .toArray();

    return JSON.parse(JSON.stringify(employees));
  } catch (error) {
    console.error('Error fetching shop employees:', error);
    return [];
  }
};

/**
 * Admin only: adds a shop employee (Name + optional Phone) without needing a login account.
 */
export const addShopEmployee = async ({ name, phone, image = '' }) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can add employees.' };
    }

    const cleanName = name?.trim();
    if (!cleanName) {
      return { ok: false, message: 'Employee name is required.' };
    }

    const doc = {
      name: cleanName,
      phone: phone?.trim() || '',
      image: image || '',
      role: 'employee',
      createdAt: new Date(),
    };

    const res = await dbConnect(collection.EMPLOYEE).insertOne(doc);
    revalidatePath('/dashboard');
    revalidatePath('/pos');

    return {
      ok: true,
      message: 'Employee added successfully.',
      employee: JSON.parse(JSON.stringify({ ...doc, _id: res.insertedId })),
    };
  } catch (error) {
    console.error('Error adding shop employee:', error);
    return { ok: false, message: 'Failed to add employee.' };
  }
};

/**
 * Admin only: updates an existing shop employee's name, phone, and photo.
 */
export const updateShopEmployee = async (id, { name, phone, image }) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can edit employees.' };
    }

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid employee ID.' };
    }

    const cleanName = name?.trim();
    if (!cleanName) {
      return { ok: false, message: 'Employee name is required.' };
    }

    const updateDoc = {
      name: cleanName,
      phone: phone?.trim() || '',
      ...(image !== undefined ? { image } : {}),
      updatedAt: new Date(),
    };

    await dbConnect(collection.EMPLOYEE).updateOne(
      { _id: new ObjectId(id) },
      { $set: updateDoc }
    );

    revalidatePath('/dashboard');
    revalidatePath('/pos');

    return {
      ok: true,
      message: 'Employee updated successfully.',
      employee: JSON.parse(JSON.stringify({ ...updateDoc, _id: id })),
    };
  } catch (error) {
    console.error('Error updating shop employee:', error);
    return { ok: false, message: 'Failed to update employee.' };
  }
};

/**
 * Admin only: removes a shop employee by ID.
 */
export const deleteShopEmployee = async (id) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Unauthorized.' };
    }

    if (!id || id.length !== 24) {
      return { ok: false, message: 'Invalid employee ID.' };
    }

    await dbConnect(collection.EMPLOYEE).deleteOne({ _id: new ObjectId(id) });
    revalidatePath('/dashboard');
    revalidatePath('/pos');

    return { ok: true, message: 'Employee removed.' };
  } catch (error) {
    console.error('Error deleting shop employee:', error);
    return { ok: false, message: 'Failed to remove employee.' };
  }
};
