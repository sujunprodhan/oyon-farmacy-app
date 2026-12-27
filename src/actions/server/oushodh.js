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
  offset = 0,
  pages = 1,
} = {}) {
  try {
    const client = getOushodhClient();
    const cleanQ = String(q || '').trim();
    const cleanForm = String(form || '').trim();
    const cleanMfg = String(manufacturer || '').trim();
    const maxPages = Math.min(5, Math.max(1, Number(pages) || 1));

    if (cleanQ.length >= 2) {
      const collected = [];
      let total = 0;
      let currentOffset = Math.max(0, Number(offset) || 0);
      let lastError = null;

      for (let p = 0; p < maxPages; p += 1) {
        const res = await client.searchMedicines(cleanQ, {
          limit: 10,
          offset: currentOffset,
          form: cleanForm || undefined,
          manufacturer: cleanMfg || undefined,
        });
        if (!res.ok) {
          lastError = res;
          break;
        }
        const rawItems = Array.isArray(res.data?.items) ? res.data.items : [];
        total = Number(res.data?.total ?? total);
        collected.push(
          ...rawItems.map((m) => ({
            ...formatOushodhMedicine(m),
            category: m.dosage_form || m.category || 'Tablet',
          }))
        );
        currentOffset += rawItems.length;
        if (rawItems.length < 10 || collected.length >= total) break;
      }

      if (collected.length === 0 && lastError) {
        return {
          ok: false,
          unavailable: Boolean(lastError.unavailable),
          message: lastError.message || 'Medicine data is not available now.',
          items: [],
          next: null,
          nextOffset: null,
          total: 0,
        };
      }

      return {
        ok: true,
        items: collected,
        next: null,
        nextOffset: currentOffset < total ? currentOffset : null,
        total,
      };
    }

    const collected = [];
    let currentCursor = cursor || undefined;
    let total = 0;
    let lastError = null;

    for (let p = 0; p < maxPages; p += 1) {
      const res = await client.listMedicines({
        form: cleanForm || undefined,
        manufacturer: cleanMfg || undefined,
        cursor: currentCursor,
        limit: 10,
      });
      if (!res.ok) {
        lastError = res;
        break;
      }
      const rawItems = Array.isArray(res.data?.items) ? res.data.items : [];
      total = Number(res.data?.total ?? total);
      collected.push(
        ...rawItems.map((m) => ({
          ...formatOushodhMedicine(m),
          category: m.dosage_form || m.category || 'Tablet',
        }))
      );
      currentCursor = res.data?.next || null;
      if (!currentCursor || rawItems.length === 0) break;
    }

    if (collected.length === 0 && lastError) {
      return {
        ok: false,
        unavailable: Boolean(lastError.unavailable),
        message: lastError.message || 'Medicine data is not available now.',
        items: [],
        next: null,
        nextOffset: null,
        total: 0,
      };
    }

    return {
      ok: true,
      items: collected,
      next: currentCursor || null,
      nextOffset: null,
      total,
    };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: 'Medicine data is not available now.',
      items: [],
      next: null,
      nextOffset: null,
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

export async function syncOushodhPrices(productIds = []) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can sync prices.', updated: [] };
    }

    const validIds = (Array.isArray(productIds) ? productIds : [])
      .filter((id) => typeof id === 'string' && id.length === 24)
      .slice(0, 10);

    if (validIds.length === 0) {
      return { ok: false, message: 'No linked products selected to sync.', updated: [] };
    }

    const col = dbConnect(collection.PRODUCT);
    const docs = await col
      .find({
        _id: { $in: validIds.map((id) => new ObjectId(id)) },
        oushodhUuid: { $exists: true, $ne: '' },
      })
      .toArray();

    if (docs.length === 0) {
      return {
        ok: false,
        message: 'Selected medicines do not have Oushodh UUID linked.',
        updated: [],
      };
    }

    const refs = docs.map((d) => d.oushodhUuid);
    const client = getOushodhClient();
    const res = await client.lookupMedicines(refs);

    if (!res.ok) {
      return {
        ok: false,
        unavailable: Boolean(res.unavailable),
        message: res.message || 'Medicine data is not available now.',
        updated: [],
      };
    }

    const lookupItems = Array.isArray(res.data?.items) ? res.data.items : [];
    const updated = [];
    let unchangedCount = 0;

    for (let i = 0; i < docs.length; i += 1) {
      const doc = docs[i];
      const item = lookupItems.find((x) => x.ref === doc.oushodhUuid) || lookupItems[i];
      const med = item?.medicine;
      if (!med) continue;

      const nextUuid = med.uuid && med.uuid !== doc.oushodhUuid ? med.uuid : doc.oushodhUuid;
      const sourcePrice =
        med.prices?.unit?.amount ??
        med.prices?.packs?.[0]?.amount ??
        med.prices?.strip?.amount ??
        null;

      const updateFields = {};
      if (nextUuid !== doc.oushodhUuid) {
        updateFields.oushodhUuid = nextUuid;
      }
      if (sourcePrice !== null && Number(sourcePrice) > 0 && Number(sourcePrice) !== Number(doc.price)) {
        updateFields.price = Number(sourcePrice);
      }

      if (Object.keys(updateFields).length > 0) {
        updateFields.updatedAt = new Date();
        await col.updateOne({ _id: doc._id }, { $set: updateFields });
        if (updateFields.price !== undefined) {
          updated.push({
            _id: doc._id.toString(),
            name: doc.name,
            oldPrice: Number(doc.price ?? 0),
            newPrice: updateFields.price,
            oushodhUuid: nextUuid,
          });
        }
      } else {
        unchangedCount += 1;
      }
    }

    revalidatePath('/dashboard');
    revalidatePath('/product');
    revalidatePath('/pos');

    return {
      ok: true,
      updated,
      unchangedCount,
    };
  } catch {
    return {
      ok: false,
      unavailable: true,
      message: 'Medicine data is not available now.',
      updated: [],
    };
  }
}
