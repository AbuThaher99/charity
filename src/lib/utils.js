import { t, getLocale } from './i18n';

export const CURRENCIES = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'ILS', label: 'Israeli Shekel', symbol: '₪' },
  { code: 'JOD', label: 'Jordanian Dinar', symbol: 'JD' },
];

export const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'member', label: 'Charity Member' },
];

export function roleLabel(r) {
  return r ? t(`role.${r}`) : '';
}

export function formatMoney(amount, currency) {
  const n = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(getLocale(), { style: 'currency', currency, maximumFractionDigits: 3 }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

export function toDate(v) {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  return v instanceof Date ? v : new Date(v);
}

export function formatDate(v) {
  const d = toDate(v);
  return d ? d.toLocaleDateString(getLocale(), { year: 'numeric', month: 'short', day: '2-digit' }) : '—';
}

/** yyyy-mm-dd (local) for <input type="date"> */
export function toInputDate(v) {
  const d = toDate(v) || new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parse yyyy-mm-dd as local midnight (optionally shifted by N days) */
export function fromInputDate(s, addDays = 0) {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d + addDays);
}

/**
 * Search tokens stored on documents so Firestore can run an indexed
 * "array-contains" lookup: prefixes of the full text and of each word.
 */
export function buildKeywords(...texts) {
  const set = new Set();
  for (const raw of texts) {
    const text = normalizeSearch(raw);
    if (!text) continue;
    for (let i = 1; i <= text.length; i++) set.add(text.slice(0, i));
    for (const word of text.split(/[\s@._-]+/)) {
      for (let i = 1; i <= Math.min(word.length, 20); i++) set.add(word.slice(0, i));
    }
  }
  return [...set];
}

export function normalizeSearch(s) {
  return (s || '').toString().toLowerCase().trim().replace(/\s+/g, ' ').slice(0, 40);
}

const ERROR_KEYS = {
  'auth/invalid-credential': 'err.wrongCreds',
  'auth/wrong-password': 'err.wrongCreds',
  'auth/user-not-found': 'err.wrongCreds',
  'auth/invalid-email': 'err.invalidEmail',
  'auth/email-already-in-use': 'err.emailInUse',
  'auth/weak-password': 'err.weakPassword',
  'auth/too-many-requests': 'err.tooMany',
  'auth/network-request-failed': 'err.network',
  'auth/invalid-api-key': 'err.apiKey',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'err.apiKey',
  'auth/operation-not-allowed': 'err.notAllowed',
  'permission-denied': 'err.permission',
};

/** Error thrown with an i18n key so the message is shown in the current language. */
export class AppError extends Error {
  constructor(key, vars) {
    super(t(key, vars));
    this.i18nKey = key;
    this.vars = vars;
  }
}

export function friendlyError(e) {
  if (!e) return '';
  if (typeof e === 'string') return e;
  if (e.i18nKey) return t(e.i18nKey, e.vars);
  return ERROR_KEYS[e.code] ? t(ERROR_KEYS[e.code]) : (e.message || String(e));
}
