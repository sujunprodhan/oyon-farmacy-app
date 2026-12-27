'use server';

import { ObjectId } from 'mongodb';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';
import { collection, dbConnect } from '@/lib/dbConnect';
import { getOushodhClient } from '@/lib/oushodhClient';
import { formatOushodhMedicine } from '@/lib/oushodhDisplay';

export async function browseOushodhCatalog({
  q = '',
  form = '',
  manufacturer = '',
  cursor = '',
} = {}) {
  try {
    const client = getOushodhClient();
    const cleanQ = String(q || '').trim();
    const cleanForm = String(form || '').trim();
    const cleanMfg = String(manufacturer || '').trim();

    if (cleanQ.length >= 2) {
      const res = await client.searchMedicines(cleanQ, {
        limit: 10,
        form: cleanForm || undefined,
        manufacturer: cleanMfg || undefined,
      });
      if (!res.ok) {
        return {
          ok: false,
          unavailable: Boolean(res.unavailable),
          message: res.message || 'Medicine data is not available now.',
          items: [],
          next: null,
          total: 0,
        };
      }
      const rawItems = Array.isArray(res.data?.items) ? res.data.items : [];
      return {
        ok: true,
        items: rawItems.map((m) => ({
          ...formatOushodhMedicine(m),
          category: m.dosage_form || m.category || 'Tablet',
        })),
        next: null,
        total: Number(res.data?.total ?? rawItems.length),
      };
    }

    const res = await client.listMedicines({
      form: cleanForm || undefined,
      manufacturer: cleanMfg || undefined,
      cursor: cursor || undefined,
      limit: 10,
    });
    if (!res.ok) {
      return {
        ok: false,
        unavailable: Boolean(res.unavailable),
        message: res.message || 'Medicine data is not available now.',
        items: [],
        next: null,
        total: 0,
      };
    }

    const rawItems = Array.isArray(res.data?.items) ? res.data.items : [];
    return {
      ok: true,
      items: rawItems.map((m) => ({
        ...formatOushodhMedicine(m),
        category: m.dosage_form || m.category || 'Tablet',
      })),
      next: res.data?.next || null,
      total: Number(res.data?.total ?? rawItems.length),
    };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: 'Medicine data is not available now.',
      items: [],
      next: null,
      total: 0,
    };
  }
}

export async function searchOushodhMedicines(query) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can search Oushodh.', items: [], total: 0 };
    }

    const client = getOushodhClient();
    const res = await client.searchMedicines(query, { limit: 10 });

    if (!res.ok) {
      return {
        ok: false,
        unavailable: Boolean(res.unavailable),
        code: res.code,
        message: res.message || 'Medicine data is not available now.',
        items: [],
        total: 0,
      };
    }

    const rawItems = Array.isArray(res.data?.items) ? res.data.items : [];
    const items = rawItems.map((m) => ({
      uuid: m.uuid,
      product_name: m.product_name ?? 'Not available',
      generic_name: m.generic_name ?? 'Not available',
      manufacturer_name: m.manufacturer?.name ?? 'Not available',
      category: m.dosage_form || 'Tablet',
      price:
        m.prices?.unit?.amount ??
        m.prices?.packs?.[0]?.amount ??
        m.prices?.strip?.amount ??
        0,
    }));

    return {
      ok: true,
      items,
      total: Number(res.data?.total ?? items.length),
    };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: 'Medicine data is not available now.',
      items: [],
      total: 0,
    };
  }
}

export async function linkProductToOushodhUuid(productId, oushodhUuid) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can link medicines.' };
    }

    if (!productId || productId.length !== 24) {
      return { ok: false, message: 'Invalid product ID.' };
    }

    const cleanUuid = String(oushodhUuid || '').trim();
    if (!cleanUuid) {
      return { ok: false, message: 'Oushodh UUID is required.' };
    }

    await dbConnect(collection.PRODUCT).updateOne(
      { _id: new ObjectId(productId) },
      { $set: { oushodhUuid: cleanUuid, updatedAt: new Date() } }
    );

    revalidatePath('/dashboard');
    revalidatePath(`/product/${productId}`);

    return { ok: true, oushodhUuid: cleanUuid };
  } catch {
    return { ok: false, message: 'Failed to link Oushodh UUID.' };
  }
}
