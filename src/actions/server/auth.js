'use server';

import bcrypt from 'bcryptjs';
import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';

/**
 * Registers a new user account with default role 'user'.
 * Roles (admin/user) are managed by an Admin from the dashboard.
 */
export const registerUser = async ({ name, email, password }) => {
  try {
    const cleanName = name?.trim();
    const cleanEmail = email?.toLowerCase().trim();

    if (!cleanName || !cleanEmail || !password) {
      return { ok: false, message: 'Name, email, and password are required.' };
    }

    if (password.length < 6) {
      return { ok: false, message: 'Password must be at least 6 characters.' };
    }

    const userCollection = dbConnect(collection.USER);
    const existing = await userCollection.findOne({ email: cleanEmail });
    if (existing) {
      return { ok: false, message: 'An account with this email already exists.' };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await userCollection.insertOne({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      shopName: 'Oyon Pharmacy',
      role: 'user',
      createdAt: new Date(),
    });

    revalidatePath('/dashboard');

    return { ok: true, message: 'Registration successful! Please sign in.' };
  } catch (error) {
    console.error('Error registering user:', error);
    if (error?.name === 'MongoServerSelectionError' || error?.message?.includes('ETIMEDOUT')) {
      return {
        ok: false,
        message:
          'Database connection timed out. Please check your MongoDB Atlas Network Access (IP Whitelist) or internet connection.',
      };
    }
    return { ok: false, message: 'Failed to register user.' };
  }
};

/**
 * Admin only: returns all registered users (without passwords).
 */
export const getAllUsers = async () => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return [];
    }

    const users = await dbConnect(collection.USER)
      .find({}, { projection: { password: 0 } })
      .sort({ _id: -1 })
      .toArray();

    return JSON.parse(JSON.stringify(users));
  } catch (error) {
    console.error('Error fetching users:', error);
    return [];
  }
};

/**
 * Admin only: changes a user's role between 'admin' and 'user'.
 */
export const updateUserRole = async (id, nextRole) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Unauthorized.' };
    }

    if (!id || id.length !== 24 || id === session.user.id) {
      return { ok: false, message: 'Cannot change your own role.' };
    }

    const cleanRole = nextRole === 'admin' ? 'admin' : 'user';

    await dbConnect(collection.USER).updateOne(
      { _id: new ObjectId(id) },
      { $set: { role: cleanRole, updatedAt: new Date() } }
    );

    revalidatePath('/dashboard');
    return { ok: true, role: cleanRole, message: `Role updated to ${cleanRole}.` };
  } catch (error) {
    console.error('Error updating user role:', error);
    return { ok: false, message: 'Failed to update role.' };
  }
};

/**
 * Admin only: removes a user account by ID.
 */
export const deleteUser = async (id) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Unauthorized.' };
    }

    if (!id || id.length !== 24 || id === session.user.id) {
      return { ok: false, message: 'Cannot remove your own account.' };
    }

    await dbConnect(collection.USER).deleteOne({ _id: new ObjectId(id) });
    revalidatePath('/dashboard');
    return { ok: true, message: 'User removed.' };
  } catch (error) {
    console.error('Error deleting user:', error);
    return { ok: false, message: 'Failed to remove user.' };
  }
};

/**
 * Returns minimal staff/user list ({ _id, name, role }) for POS cashier selection.
 */
export const getStaffList = async () => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return [];
    }

    const staff = await dbConnect(collection.USER)
      .find({}, { projection: { name: 1, role: 1, image: 1 } })
      .sort({ name: 1 })
      .toArray();

    return JSON.parse(JSON.stringify(staff));
  } catch (error) {
    console.error('Error fetching staff list:', error);
    return [];
  }
};

/**
 * Updates the logged-in user's profile name and/or profile photo.
 */
export const updateMyProfile = async ({ name, image }) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return { ok: false, message: 'Please log in first.' };
    }

    const updateFields = {
      ...(name?.trim() ? { name: name.trim() } : {}),
      ...(image !== undefined ? { image } : {}),
      updatedAt: new Date(),
    };

    await dbConnect(collection.USER).updateOne(
      { email: session.user.email.toLowerCase().trim() },
      { $set: updateFields }
    );

    revalidatePath('/dashboard');
    revalidatePath('/pos');

    return { ok: true, message: 'Profile updated.', ...updateFields };
  } catch (error) {
    console.error('Error updating profile:', error);
    return { ok: false, message: 'Failed to update profile.' };
  }
};
