const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

const BN_MULTI = [
  ['য়', ''],
  ['ড়', 'r'],
  ['ঢ়', 'r'],
];

const BN_CHAR = {
  'ক': 'k', 'খ': 'k', 'গ': 'g', 'ঘ': 'g', 'ঙ': 'ng',
  'চ': 'c', 'ছ': 'c', 'জ': 'j', 'ঝ': 'j', 'ঞ': 'n',
  'ট': 't', 'ঠ': 't', 'ড': 'd', 'ঢ': 'd', 'ণ': 'n',
  'ত': 't', 'থ': 't', 'দ': 'd', 'ধ': 'd', 'ন': 'n',
  'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'b', 'ম': 'm',
  'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 's', 'ষ': 's', 'স': 's', 'হ': '',
  'ৎ': 't', 'ং': 'ng', 'ঃ': '', 'ঁ': '', '্': '', '়': '',
  'অ': '', 'আ': '', 'ই': '', 'ঈ': '', 'উ': '', 'ঊ': '', 'ঋ': 'r', 'এ': '', 'ঐ': '', 'ও': '', 'ঔ': '',
  'া': '', 'ি': '', 'ী': '', 'ু': '', 'ূ': '', 'ৃ': 'r', 'ে': '', 'ৈ': '', 'ো': '', 'ৌ': '',
};

const banglaToSkeleton = (text) => {
  let out = text;
  for (const [from, to] of BN_MULTI) out = out.split(from).join(to);
  let res = '';
  for (const ch of out) {
    if (BN_DIGITS[ch]) res += BN_DIGITS[ch];
    else if (ch in BN_CHAR) res += BN_CHAR[ch];
    else res += ch;
  }
  return res;
};

const englishToSkeleton = (text) =>
  text
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/ch/g, 'C')
    .replace(/jh/g, 'j')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/sh/g, 's')
    .replace(/c/g, 'k')
    .replace(/C/g, 'c')
    .replace(/q/g, 'k')
    .replace(/z/g, 'j')
    .replace(/x/g, 'ks')
    .replace(/v/g, 'b')
    .replace(/[aeiouwyh]/g, '');

export const toSearchSkeleton = (value = '') => {
  const lower = String(value || '').toLowerCase();
  const fromBn = banglaToSkeleton(lower);
  return englishToSkeleton(fromBn)
    .replace(/(.)\1+/g, '$1')
    .replace(/[^a-z0-9]/g, '');
};

export const normalizeDigits = (value = '') =>
  String(value || '')
    .split('')
    .map((ch) => BN_DIGITS[ch] ?? ch)
    .join('');

export const matchesBilingual = (query, ...fields) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;

  const qDigits = normalizeDigits(q);
  const plainHit = fields.some((f) => {
    const val = String(f || '').toLowerCase();
    return val.includes(q) || normalizeDigits(val).includes(qDigits);
  });
  if (plainHit) return true;

  const qSkel = toSearchSkeleton(q);
  if (qSkel.length < 2) return false;
  return fields.some((f) => toSearchSkeleton(f).includes(qSkel));
};
