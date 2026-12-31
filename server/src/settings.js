// Site settings editable from the admin (contact details, social links, ads). Stored in the
// site_settings table so nothing has to be edited in files or rebuilt.
import { prisma } from './db.js';
import { cleanFacebook } from './uploads.js';

const KEY = 'site';
let cache = { at: 0, value: {} };

export async function getSettings(force = false) {
  if (!force && Date.now() - cache.at < 30000) return cache.value;
  try { const row = await prisma.siteSetting.findUnique({ where: { key: KEY } }); cache = { at: Date.now(), value: row?.value || {} }; }
  catch (e) { cache = { at: Date.now(), value: cache.value }; console.error('settings read failed:', e.message); }
  return cache.value;
}
export async function saveSettings(next) {
  await prisma.siteSetting.upsert({ where: { key: KEY }, update: { value: next }, create: { key: KEY, value: next } });
  cache = { at: Date.now(), value: next };
  return next;
}

const envPixel = () => process.env.META_PIXEL_ID || process.env.VITE_META_PIXEL_ID || '';
export const publicView = (s) => ({ whatsapp: s.whatsapp || '', phone: s.phone || '', email: s.email || process.env.CONTACT_EMAIL || '', facebook: s.facebook || '', instagram: s.instagram || '', youtube: s.youtube || '', x: s.x || '', metaPixelId: s.metaPixelId || envPixel() });
export const adminView = (s) => ({ ...publicView(s), capiTokenSet: Boolean(s.capiToken || process.env.META_CAPI_TOKEN), testCode: s.testCode || '' });
export async function pixelId() { return (await getSettings()).metaPixelId || envPixel(); }
export async function capiToken() { return (await getSettings()).capiToken || process.env.META_CAPI_TOKEN || ''; }
export async function testEventCode() { return (await getSettings()).testCode || process.env.META_TEST_EVENT_CODE || ''; }

const HOSTS = { instagram: ['instagram.com', 'www.instagram.com'], youtube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'], x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'] };
function cleanUrl(raw, hosts) {
  try {
    const u = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    if (u.protocol !== 'https:' || !hosts.includes(u.hostname.toLowerCase())) return null;
    u.hash = ''; return u.toString().replace(/\?$/, '');
  } catch { return null; }
}

// Returns { value } (the cleaned patch; '' means clear) or { error }.
export function validateSettings(b = {}) {
  const out = {}; const str = (k, n = 200) => (typeof b[k] === 'string' ? b[k].trim().slice(0, n) : undefined);
  const wa = str('whatsapp', 40); if (wa !== undefined) { const d = wa.replace(/\D/g, ''); if (d && (d.length < 8 || d.length > 15)) return { error: 'The WhatsApp number must be 8 to 15 digits including the country code, for example 447700900123.' }; out.whatsapp = d; }
  const phone = str('phone', 40); if (phone !== undefined) out.phone = phone;
  const email = str('email', 200); if (email !== undefined) { if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid contact email address.' }; out.email = email; }
  const fb = str('facebook', 300); if (fb !== undefined) { if (fb) { const c = cleanFacebook(fb); if (!c) return { error: 'The Facebook link must be a facebook.com address, for example https://www.facebook.com/yourpage.' }; out.facebook = c; } else out.facebook = ''; }
  for (const k of ['instagram', 'youtube', 'x']) { const v = str(k, 300); if (v !== undefined) { if (v) { const c = cleanUrl(v, HOSTS[k]); if (!c) return { error: `The ${k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1)} link must be an https address on ${HOSTS[k][0]}.` }; out[k] = c; } else out[k] = ''; } }
  const px = str('metaPixelId', 40); if (px !== undefined) { if (px && !/^\d{8,20}$/.test(px)) return { error: 'The Meta Pixel ID is a number with 8 to 20 digits (find it in Meta Events Manager).' }; out.metaPixelId = px; }
  const tc = str('testCode', 40); if (tc !== undefined) { if (tc && !/^[A-Za-z0-9_-]+$/.test(tc)) return { error: 'The test event code can only contain letters and numbers.' }; out.testCode = tc; }
  if (typeof b.capiToken === 'string' && b.capiToken.trim()) { const t = b.capiToken.trim(); if (t.length < 20 || t.length > 600 || /\s/.test(t)) return { error: 'That does not look like a Conversions API access token.' }; out.capiToken = t; }
  if (b.clearCapiToken === true) out.capiToken = '';
  return { value: out };
}
export function merge(cur, patch) { const n = { ...cur, ...patch }; Object.keys(n).forEach((k) => (n[k] === '' || n[k] === undefined) && delete n[k]); return n; }
