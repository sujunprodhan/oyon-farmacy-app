import { formatExpiryMonth, getExpiryEndDate } from '@/lib/expiryFormat';

const CATEGORY_BN = {
  tablet: 'ট্যাবলেট',
  capsule: 'ক্যাপসুল',
  syrup: 'সিরাপ',
  injection: 'ইনজেকশন',
  ointment: 'মলম / অয়েন্টমেন্ট',
  cream: 'ক্রিম',
  drops: 'ড্রপস',
  inhaler: 'ইনহেলার',
  suspension: 'সাসপেনশন',
  powder: 'পাউডার',
  suppository: 'সাপোজিটরি',
  gel: 'জেল',
  spray: 'স্প্রে',
};

const UNIT_BN = {
  pcs: 'পিস',
  pc: 'পিস',
  strip: 'পাতা / স্ট্রিপ',
  box: 'বক্স',
  bottle: 'বোতল',
  vial: 'ভায়াল',
  tube: 'টিউব',
  pack: 'প্যাক',
};

export const getCategoryBangla = (category) => {
  if (!category) return 'ট্যাবলেট';
  const key = category.trim().toLowerCase();
  return CATEGORY_BN[key] || category;
};

export const getUnitBangla = (unit) => {
  if (!unit) return 'পিস';
  const key = unit.trim().toLowerCase();
  return UNIT_BN[key] || unit;
};

export const getExpiryStatusBangla = (expiryDate) => {
  if (!expiryDate) {
    return {
      label: 'উল্লেখ নেই',
      tone: 'neutral',
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = getExpiryEndDate(expiryDate);
  const display = formatExpiryMonth(expiryDate) || expiryDate;
  if (!exp) {
    return { label: display, tone: 'neutral' };
  }
  const soon = new Date(today);
  soon.setDate(today.getDate() + 30);

  if (exp < today) {
    return { label: `মেয়াদ উত্তীর্ণ (${display})`, tone: 'expired' };
  }
  if (exp <= soon) {
    return { label: `শীঘ্রই মেয়াদ শেষ হবে (${display})`, tone: 'soon' };
  }
  return { label: `মেয়াদ ঠিক আছে (${display})`, tone: 'ok' };
};

export const getStockStatusBangla = (stock) => {
  const count = Number(stock ?? 0);
  if (count <= 0) {
    return { label: 'স্টক শেষ (পাওয়া যাচ্ছে না)', tone: 'empty', count };
  }
  if (count <= 10) {
    return { label: `সীমিত স্টক (${count} টি বাকি)`, tone: 'low', count };
  }
  return { label: `স্টকে আছে (${count} টি)`, tone: 'ok', count };
};
