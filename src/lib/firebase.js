import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, initializeAuth, inMemoryPersistence, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const STORAGE_KEY = 'charity.firebaseConfig';

export const CONFIG_FIELDS = [
  { key: 'apiKey', label: 'API Key', required: true },
  { key: 'authDomain', label: 'Auth Domain', required: true },
  { key: 'projectId', label: 'Project ID', required: true },
  { key: 'storageBucket', label: 'Storage Bucket' },
  { key: 'messagingSenderId', label: 'Messaging Sender ID' },
  { key: 'appId', label: 'App ID', required: true },
];

function envConfig() {
  const e = import.meta.env;
  const c = cleanConfig({
    apiKey: e.VITE_FIREBASE_API_KEY,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: e.VITE_FIREBASE_PROJECT_ID,
    storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: e.VITE_FIREBASE_APP_ID,
  });
  return isConfigValid(c) ? c : null;
}

export function cleanConfig(c) {
  const out = {};
  for (const { key } of CONFIG_FIELDS) {
    const v = (c?.[key] ?? '').toString().trim();
    if (v) out[key] = v;
  }
  return out;
}

export function isConfigValid(c) {
  return CONFIG_FIELDS.filter((f) => f.required).every((f) => c?.[f.key]);
}

export function getLocalConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      if (isConfigValid(c)) return c;
    }
  } catch { /* ignore */ }
  return null;
}

export function getStoredConfig() {
  return getLocalConfig() || envConfig();
}

export function saveConfig(c) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanConfig(c)));
}

export function clearConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

/** Accepts JSON or the JS snippet copied from the Firebase console. */
export function parseConfigText(text) {
  const t = (text || '').trim();
  try {
    return cleanConfig(JSON.parse(t));
  } catch { /* not JSON */ }
  const out = {};
  const re = /(\w+)\s*:\s*["'`]([^"'`]*)["'`]/g;
  let m;
  while ((m = re.exec(t))) out[m[1]] = m[2];
  return cleanConfig(out);
}

export function encodeSetupLink(c) {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(cleanConfig(c)))));
  return `${window.location.origin}/setup?config=${encodeURIComponent(b64)}`;
}

export function decodeSetupParam(param) {
  try {
    const c = cleanConfig(JSON.parse(decodeURIComponent(escape(atob(param)))));
    return isConfigValid(c) ? c : null;
  } catch {
    return null;
  }
}

// ---- Main app instance (initialized once; the page reloads when config changes) ----
export const activeConfig = getStoredConfig();
let _app = null, _auth = null, _db = null, _initError = null;
if (activeConfig) {
  try {
    _app = initializeApp(activeConfig);
    _auth = getAuth(_app);
    _db = getFirestore(_app);
  } catch (e) {
    _initError = e;
    _app = null;
    console.error('Firebase init failed', e);
  }
}
export const app = _app;
export const auth = _auth;
export const db = _db;
export const initError = _initError;
export const isConfigured = !!_app;

/**
 * Runs `fn` against a temporary, isolated Firebase app so that creating a user
 * does NOT sign the current admin out of the main app.
 */
export async function withSecondaryApp(fn, config = activeConfig) {
  const sec = initializeApp(config, `secondary-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const secAuth = initializeAuth(sec, { persistence: inMemoryPersistence });
  const secDb = getFirestore(sec);
  try {
    return await fn({ auth: secAuth, db: secDb });
  } finally {
    try { await signOut(secAuth); } catch { /* ignore */ }
    try { await deleteApp(sec); } catch { /* ignore */ }
  }
}
