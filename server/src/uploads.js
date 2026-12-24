// Image uploads for listings, plus an auto-generated placeholder when no photo is chosen.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import { prisma } from './db.js';

export const UPLOAD_DIR = (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) ? '/tmp/uploads' : fileURLToPath(new URL('../uploads/', import.meta.url));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const uploadsStatic = express.static(UPLOAD_DIR, {
  maxAge: '7d', index: false, dotfiles: 'deny',
  setHeaders(res, file) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Access-Control-Allow-Origin', '*'); // lets the admin photo editor re-open saved photos
    if (file.endsWith('.svg')) res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  },
});

export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 8 } });

// Never trust the browser's mime type: check the file's first bytes.
function detect(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
async function storageRequest(method, objectPath, body, contentType) {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || process.env.MEDIA_STORAGE_BUCKET;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.MEDIA_STORAGE_SECRET_KEY;
  if (!base || !bucket || !key) throw new Error('Persistent image storage is not configured. Set SUPABASE_URL, SUPABASE_STORAGE_BUCKET and SUPABASE_SERVICE_ROLE_KEY.');
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  const url = method === 'DELETE' ? `${base}/storage/v1/object/${encodeURIComponent(bucket)}` : `${base}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
  const requestBody = method === 'DELETE' ? JSON.stringify({ prefixes: [objectPath] }) : body;
  const response = await fetch(url, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, ...(contentType || method === 'DELETE' ? { 'Content-Type': contentType || 'application/json' } : {}), 'x-upsert': 'true' }, ...(requestBody ? { body: requestBody } : {}) });
  if (!response.ok && !(method === 'DELETE' && response.status === 404)) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Supabase Storage request failed (${response.status}): ${detail.slice(0, 240)}`);
  }
  return `${base}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
}

export async function saveImage(file) {
  const ext = detect(file.buffer);
  if (!ext) throw Object.assign(new Error(`"${file.originalname}" is not a JPG, PNG or WebP image.`), { status: 400 });
  const name = `listing-media/${crypto.randomUUID()}.${ext}`;
  if (process.env.NODE_ENV === 'production') return storageRequest('POST', name, file.buffer, ext === 'jpg' ? 'image/jpeg' : `image/${ext}`);
  const localName = name.split('/').pop();
  fs.writeFileSync(path.join(UPLOAD_DIR, localName), file.buffer);
  return `/uploads/${localName}`;
}
export async function removeFile(storageKey) {
  if (!storageKey) return;
  if (storageKey.startsWith('/uploads/')) {
    const full = path.join(UPLOAD_DIR, path.basename(storageKey));
    if (full.startsWith(UPLOAD_DIR)) fs.rm(full, { force: true }, () => {});
    return;
  }
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || process.env.MEDIA_STORAGE_BUCKET;
  const prefix = `${base}/storage/v1/object/public/${bucket}/`;
  if (base && bucket && storageKey.startsWith(prefix)) {
    const objectPath = decodeURIComponent(storageKey.slice(prefix.length));
    await storageRequest('DELETE', objectPath);
  }
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const palette = { dogs: ['#0a2f0f', '#2e7a3c'], cats: ['#7a5410', '#c9972e'], 'small-pets': ['#173f6b', '#3b82c4'], birds: ['#5a2a68', '#b05cc0'] };
export function placeholderSvg({ title, breed, category }) {
  const [c1, c2] = palette[category] || palette.dogs;
  const t = esc(String(title || 'New pet').slice(0, 24));
  const b = esc(String(breed || '').slice(0, 36));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 800" width="1000" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="1000" height="800" fill="url(#g)"/><g fill="#fff" opacity=".16"><ellipse cx="500" cy="440" rx="150" ry="125"/><ellipse cx="320" cy="290" rx="58" ry="78" transform="rotate(-18 320 290)"/><ellipse cx="430" cy="215" rx="58" ry="80"/><ellipse cx="570" cy="215" rx="58" ry="80"/><ellipse cx="680" cy="290" rx="58" ry="78" transform="rotate(18 680 290)"/></g><text x="500" y="620" text-anchor="middle" font-family="Poppins,Arial,Helvetica,sans-serif" font-size="68" font-weight="700" fill="#fff">${t}</text><text x="500" y="676" text-anchor="middle" font-family="Inter,Arial,Helvetica,sans-serif" font-size="32" fill="#fff" opacity=".85">${b}</text><rect x="360" y="716" width="280" height="44" rx="22" fill="#fff" opacity=".18"/><text x="500" y="746" text-anchor="middle" font-family="Inter,Arial,Helvetica,sans-serif" font-size="22" fill="#fff">Photo coming soon</text></svg>`;
}

// Make sure a listing always has at least one picture.
export async function ensureMedia(listingId) {
  const listing = await prisma.listing.findUnique({ where: { id: listingId }, include: { media: true, category: true, breedOrType: true } });
  if (!listing || listing.media.length) return null;
  const name = `placeholder-${listing.id}.svg`;
  const svg = Buffer.from(placeholderSvg({ title: listing.title, breed: listing.breedOrType?.name || listing.category?.name, category: listing.category?.slug }));
  let storageKey;
  if (process.env.NODE_ENV === 'production') storageKey = await storageRequest('POST', `listing-media/${name}`, svg, 'image/svg+xml');
  else { fs.writeFileSync(path.join(UPLOAD_DIR, name), svg); storageKey = `/uploads/${name}`; }
  return prisma.listingMedia.create({ data: { listingId, storageKey, altText: `${listing.title} (placeholder image)`, sortOrder: 0 } });
}

// ----- listing body clean-up (Facebook link, WhatsApp number, text lengths) -----
const FB_HOSTS = ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com', 'fb.com', 'www.fb.com', 'fb.me'];
export function cleanFacebook(raw) {
  try {
    const u = new URL(String(raw).trim().startsWith('http') ? String(raw).trim() : `https://${String(raw).trim()}`);
    if (u.protocol !== 'https:' || !FB_HOSTS.includes(u.hostname.toLowerCase())) return null;
    ['mibextid', 'fbclid', 'rdid', 'sfnsn', 'ref', '__tn__', '_rdr'].forEach((k) => u.searchParams.delete(k)); // tracking junk that can trigger redirects
    u.hash = '';
    return u.toString().replace(/\?$/, '');
  } catch { return null; }
}
export function normalizeListing(req, res, next) {
  const a = req.validated?.attributes;
  if (a) {
    if (a.sellerFacebook) { const fb = cleanFacebook(a.sellerFacebook); if (!fb) return res.status(400).json({ error: 'The Facebook link must be a facebook.com address, for example https://www.facebook.com/yourpage.' }); a.sellerFacebook = fb; } else delete a.sellerFacebook;
    if (a.sellerWhatsapp) { const d = String(a.sellerWhatsapp).replace(/\D/g, ''); if (d.length < 8 || d.length > 15) return res.status(400).json({ error: 'The WhatsApp number must be 8 to 15 digits with the country code, for example 447700900123.' }); a.sellerWhatsapp = d; } else delete a.sellerWhatsapp;
    for (const k of ['sellerAbout', 'sellerName', 'sellerLocation']) if (typeof a[k] === 'string') a[k] = a[k].slice(0, 600);
    for (const k of ['includes', 'delivery']) if (Array.isArray(a[k])) a[k] = a[k].map(String).slice(0, 10);
    if (Array.isArray(a.parents)) a.parents = a.parents.filter((p) => p && String(p.name || '').trim()).slice(0, 2).map((p) => ({ name: String(p.name || '').slice(0, 60), role: p.role === 'Dad' ? 'Dad' : 'Mom', weight: String(p.weight || '').slice(0, 30), health: String(p.health || '').slice(0, 60), registration: String(p.registration || '').slice(0, 60) }));
    if (a.deposit !== undefined && a.deposit !== '') { a.deposit = Number(a.deposit); if (!(a.deposit >= 0)) delete a.deposit; } else delete a.deposit;
  }
  next();
}
