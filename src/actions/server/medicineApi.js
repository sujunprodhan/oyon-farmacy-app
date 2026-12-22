'use server';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/authOptions';

const extractStrength = (genericWithStrength = '') => {
  const match = genericWithStrength.match(
    /(\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)?\s*(?:mg|mcg|g|ml|iu|%)(?:\/\s*(?:ml|5ml|g))?)/i
  );
  return match ? match[1].trim() : '';
};

const normalizeMedicine = (item) => {
  const genericRaw =
    item['Generic Name With Strength'] ||
    item.generic_name ||
    item.genericName ||
    item.generic ||
    '';

  return {
    name:
      item['Trade Name'] ||
      item.brand_name ||
      item.brandName ||
      item.medicine_name ||
      item.name ||
      item.title ||
      '',
    companyName:
      item['Company'] ||
      item.manufacturer ||
      item.company_name ||
      item.companyName ||
      item.company ||
      '',
    genericName: genericRaw,
    category:
      item['Dosage Form'] ||
      item.dosage_form ||
      item.dosageForm ||
      item.category ||
      item.type ||
      'Tablet',
    mg: item.strength || item.mg || item.dosage || extractStrength(genericRaw),
    darNo: item['DAR No'] || item.darNo || '',
    price: Number(item.unit_price ?? item.price ?? item.mrp ?? 0) || 0,
    unit: item.package_container || item.unit || 'Pcs',
  };
};

/**
 * Searches the external Bangladesh Medicine API (/api/medicine/search) using X-API-Key from .env.
 */
export const searchExternalMedicines = async (query) => {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== 'admin') {
      return { ok: false, message: 'Only Admin can search external medicine API.', items: [] };
    }

    const q = query?.trim();
    if (!q || q.length < 3) {
      return { ok: false, message: 'Please enter at least 3 characters to search.', items: [] };
    }

    const baseUrl = (
      process.env.MEDICINE_API_BASE_URL || 'https://medicine-api.medicine-api-bd.workers.dev'
    ).replace(/\/+$/, '');
    const apiKey = process.env.MEDICINE_API_KEY;

    if (!apiKey) {
      return { ok: false, message: 'MEDICINE_API_KEY is not set in .env.', items: [] };
    }

    const isDarNo = /^\d{2,4}-\d{2,5}-\d{2,4}$/.test(q);
    const url = isDarNo
      ? `${baseUrl}/api/medicine/dar/${encodeURIComponent(q)}`
      : `${baseUrl}/api/medicine/search?q=${encodeURIComponent(q)}&limit=2000`;
    const res = await fetch(url, {
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    const data = await res.json();
    console.log('[Medicine API] Response:', data);

    if (!res.ok) {
      return {
        ok: false,
        message: data?.error || `Medicine API returned status ${res.status}.`,
        items: [],
      };
    }

    const rawList = Array.isArray(data)
      ? data
      : data.results || data.data || (data['Trade Name'] ? [data] : []);
    const items = rawList.map(normalizeMedicine).filter((m) => m.name);

    return { ok: true, items, rawCount: data.count ?? items.length };
  } catch (error) {
    console.error('Error searching external medicine API:', error);
    return { ok: false, message: 'Failed to query Medicine API.', items: [] };
  }
};
