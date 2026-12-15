// Helpers for logging Apple Pay taps sent by an iOS Shortcut.
// The Shortcut writes straight to Firestore's REST API (no server needed, so
// GitHub Pages hosting still works). Each user has a long random "wallet code";
// only someone who knows it can drop items into walletInbox/{code}/items,
// and only the signed-in owner can read and file them.

import { db } from '../firebase';

export const generateWalletCode = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  // URL-safe base64 without padding (32 chars)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const walletInboxUrl = (code) => {
  const { projectId, apiKey } = db.app.options;
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/walletInbox/${code}/items?key=${apiKey}`;
};

export const widgetApiUrl = (uid, code) => {
  const { projectId, apiKey } = db.app.options;
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/widgetApi/${uid}/tokens/${code}?key=${apiKey}`;
};

// Shortcuts sends localized amounts like "€12,34", "1.234,56 €", "$1,234.56" or "-12.5".
export const parseWalletAmount = (raw) => {
  if (typeof raw === 'number') return Math.abs(raw);
  if (typeof raw !== 'string') return NaN;
  // Dinar-style currencies use 3 decimals ("JOD 7.250", "7,250 د.ا").
  const maxDec = /JOD|KWD|BHD|OMR|TND|IQD|LYD|د\.ا|د\.ك/i.test(raw) ? 3 : 2;
  let s = raw.replace(/[^\d.,-]/g, '');
  s = s.replace(/-/g, '').replace(/^[.,]+|[.,]+$/g, '');
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) {
    // comma is the decimal separator if followed by 1-2 digits
    const decimals = s.length - lastComma - 1;
    s = decimals > 0 && decimals <= maxDec
      ? s.slice(0, lastComma).replace(/[.,]/g, '') + '.' + s.slice(lastComma + 1)
      : s.replace(/[.,]/g, '');
  } else if (lastDot > -1) {
    const decimals = s.length - lastDot - 1;
    s = decimals > 0 && decimals <= maxDec
      ? s.slice(0, lastDot).replace(/[.,]/g, '') + '.' + s.slice(lastDot + 1)
      : s.replace(/[.,]/g, '');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : NaN;
};

export const matchCardToAccount = (card, sideAccounts) => {
  if (!card) return null;
  const c = card.trim().toLowerCase();
  if (!c) return null;
  return sideAccounts.find((a) => {
    const w = (a.walletCard || '').trim().toLowerCase();
    return w && (c.includes(w) || w.includes(c));
  }) || null;
};

// Keep Wallet-imported categories aligned with the user's current category list.
export const resolveWalletCategory = (candidate, previousCategory, categories) => {
  const available = Array.isArray(categories)
    ? categories.map((category) => String(category).trim()).filter(Boolean)
    : [];
  const findAvailable = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    return normalized
      ? available.find((category) => category.toLowerCase() === normalized)
      : undefined;
  };

  return findAvailable(candidate)
    || findAvailable(previousCategory)
    || findAvailable('Other')
    || available[0]
    || 'General';
};

export const localDateTime = (d = new Date()) => {
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
};
