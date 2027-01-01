const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const normalizeExpiryMonth = (value = '') => {
  const clean = String(value || '').trim();
  if (!clean) return '';
  const match = clean.match(/^(\d{4})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}`;
  const slashMatch = clean.match(/^(\d{2})\/(\d{4})$/);
  if (slashMatch) return `${slashMatch[2]}-${slashMatch[1]}`;
  return clean;
};

export const formatExpiryMonth = (value = '') => {
  const norm = normalizeExpiryMonth(value);
  if (!norm) return '';
  const match = norm.match(/^(\d{4})-(\d{2})$/);
  if (!match) return norm;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return norm;
  return `${MONTH_NAMES[monthIdx]} ${year}`;
};

export const getExpiryEndDate = (value = '') => {
  const norm = normalizeExpiryMonth(value);
  if (!norm) return null;
  const match = norm.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    return new Date(year, month, 0, 23, 59, 59, 999);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};
