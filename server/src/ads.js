// Ads you create yourself (image, video or text) and place on the website, with view and click counts.
// Raw HTML is never accepted: ads are drawn by the site from these safe fields only.
import { prisma } from './db.js';
import { requireAuth, requireRole } from './middleware.js';
import { upload, saveImage, saveVideo, removeFile } from './uploads.js';

export const PLACEMENTS = {
  HOME_TOP: 'Home page, under the trust bar',
  HOME_MID: 'Home page, between latest pets and how it works',
  PETS_TOP: 'Pets list, above the results',
  PET_DETAIL: 'Pet page, under the description',
  BLOG: 'Journal list and articles',
  SITE_BOTTOM: 'Bottom of every public page, above the footer',
};
const KINDS = ['IMAGE', 'VIDEO', 'TEXT'], THEMES = ['green', 'gold', 'dark', 'light'], STATUSES = ['ACTIVE', 'PAUSED'];
const staff = [requireAuth, requireRole('ADMIN', 'STAFF')];
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests/i;
const UUID = /^[0-9a-f-]{36}$/;

export function cleanLink(raw) {
  try { const u = new URL(String(raw).trim()); return ['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol) && String(raw).length <= 500 ? u.toString() : null; } catch { return null; }
}
// YouTube / Vimeo page links become safe embed addresses; direct .mp4 / .webm links play in a normal video tag.
export function videoSource(raw) {
  try {
    const u = new URL(String(raw).trim()); const h = u.hostname.replace(/^www\.|^m\./, '');
    if (u.protocol !== 'https:') return null;
    if (h === 'youtu.be') { const id = u.pathname.slice(1); return /^[\w-]{6,20}$/.test(id) ? { embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0` } : null; }
    if (h === 'youtube.com') { const id = u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{6,20})/)?.[1]; return id && /^[\w-]{6,20}$/.test(id) ? { embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0` } : null; }
    if (h === 'vimeo.com' || h === 'player.vimeo.com') { const id = u.pathname.match(/(\d{5,12})/)?.[1]; return id ? { embed: `https://player.vimeo.com/video/${id}` } : null; }
    if (/\.(mp4|webm)$/i.test(u.pathname)) return { src: u.toString() };
  } catch { /* not a URL */ }
  return null;
}
export function cleanAd(b = {}, partial = false) {
  const out = {}; const str = (k, n) => (typeof b[k] === 'string' ? b[k].trim().slice(0, n) : undefined);
  const name = str('name', 80); if (name !== undefined) { if (name.length < 2) return { error: 'Give the ad a name so you can find it later.' }; out.name = name; } else if (!partial) return { error: 'Give the ad a name so you can find it later.' };
  if (b.placement !== undefined || !partial) { if (!PLACEMENTS[b.placement]) return { error: 'Choose where the ad should appear.' }; out.placement = b.placement; }
  if (b.kind !== undefined || !partial) { if (!KINDS.includes(b.kind)) return { error: 'Choose image, video or text.' }; out.kind = b.kind; }
  if (b.theme !== undefined) { if (!THEMES.includes(b.theme)) return { error: 'Unknown colour theme.' }; out.theme = b.theme; }
  for (const [k, n] of [['headline', 120], ['body', 400], ['buttonLabel', 30]]) { const v = str(k, n); if (v !== undefined) out[k] = v; }
  if (b.linkUrl !== undefined) { const v = String(b.linkUrl || '').trim(); if (!v) out.linkUrl = null; else { const c = cleanLink(v); if (!c) return { error: 'The ad link must start with https:// (or http://, mailto: or tel:).' }; out.linkUrl = c; } }
  if (b.videoUrl !== undefined) { const v = String(b.videoUrl || '').trim(); if (!v) out.videoUrl = null; else { if (!videoSource(v)) return { error: 'Paste a YouTube or Vimeo link, or a direct https link to an .mp4 or .webm file.' }; out.videoUrl = v; } }
  if (b.status !== undefined) { if (!STATUSES.includes(b.status)) return { error: 'Status must be active or paused.' }; out.status = b.status; }
  if (b.weight !== undefined) { const w = Number(b.weight); if (!Number.isInteger(w) || w < 1 || w > 10) return { error: 'Priority must be a whole number from 1 to 10.' }; out.weight = w; }
  for (const k of ['startsAt', 'endsAt']) if (b[k] !== undefined) { if (!b[k]) out[k] = null; else { const d = new Date(b[k]); if (Number.isNaN(d.getTime())) return { error: 'Enter valid start and end dates.' }; out[k] = d; } }
  if (out.startsAt && out.endsAt && out.endsAt <= out.startsAt) return { error: 'The end date must be after the start date.' };
  return { value: out };
}
const complete = (a) => (a.kind === 'IMAGE' ? Boolean(a.imageKey) : a.kind === 'VIDEO' ? Boolean(a.videoKey || (a.videoUrl && videoSource(a.videoUrl))) : Boolean(a.headline || a.body));
const live = (a, now = new Date()) => a.status === 'ACTIVE' && (!a.startsAt || a.startsAt <= now) && (!a.endsAt || a.endsAt >= now) && complete(a);
export function publicAd(a) {
  const v = a.videoUrl ? videoSource(a.videoUrl) : null;
  return { id: a.id, placement: a.placement, kind: a.kind, theme: a.theme, headline: a.headline, body: a.body, buttonLabel: a.buttonLabel, linkUrl: a.linkUrl, imageUrl: a.imageKey, videoEmbed: v?.embed || null, videoSrc: a.videoKey || v?.src || null };
}
export function pick(ads) { // weighted random
  const total = ads.reduce((n, a) => n + (a.weight || 1), 0); let r = Math.random() * total;
  for (const a of ads) { r -= a.weight || 1; if (r <= 0) return a; } return ads[0];
}

export default function mountAds(router) {
  router.get('/ads', wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const placement = String(req.query.placement || ''); if (!PLACEMENTS[placement]) return res.json({ data: null });
    const ads = (await prisma.ad.findMany({ where: { placement, status: 'ACTIVE' } })).filter((a) => live(a));
    res.json({ data: ads.length ? publicAd(pick(ads)) : null });
  }));
  for (const [kind, field] of [['impression', 'impressions'], ['click', 'clicks']]) {
    router.post(`/ads/:id/${kind}`, wrap(async (req, res) => {
      res.status(204).end();
      if (BOT.test(String(req.headers['user-agent'] || '')) || !UUID.test(req.params.id)) return;
      await prisma.ad.updateMany({ where: { id: req.params.id }, data: { [field]: { increment: 1 } } }).catch(() => {});
    }));
  }
  router.get('/admin/ads', ...staff, wrap(async (_req, res) => res.json({ data: await prisma.ad.findMany({ orderBy: { createdAt: 'desc' } }), placements: PLACEMENTS })));
  router.post('/admin/ads', ...staff, wrap(async (req, res) => {
    const { value, error } = cleanAd(req.body); if (error) return res.status(400).json({ error });
    res.status(201).json({ data: await prisma.ad.create({ data: value }) });
  }));
  router.patch('/admin/ads/:id', ...staff, wrap(async (req, res) => {
    const { value, error } = cleanAd(req.body, true); if (error) return res.status(400).json({ error });
    res.json({ data: await prisma.ad.update({ where: { id: req.params.id }, data: value }) });
  }));
  router.delete('/admin/ads/:id', ...staff, wrap(async (req, res) => {
    const ad = await prisma.ad.findUnique({ where: { id: req.params.id } }); if (!ad) return res.status(404).json({ error: 'Ad not found.' });
    await prisma.ad.delete({ where: { id: ad.id } }); await removeFile(ad.imageKey); await removeFile(ad.videoKey);
    res.json({ data: { success: true } });
  }));
  for (const [what, saver, field] of [['image', saveImage, 'imageKey'], ['video', saveVideo, 'videoKey']]) {
    router.post(`/admin/ads/:id/${what}`, ...staff, (req, res, next) => upload.single('file')(req, res, (err) => (err ? res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large.' : 'Upload failed. Please try again.' }) : next())), wrap(async (req, res) => {
      const ad = await prisma.ad.findUnique({ where: { id: req.params.id } }); if (!ad) return res.status(404).json({ error: 'Ad not found.' });
      if (!req.file) return res.status(400).json({ error: `Choose ${what === 'image' ? 'a picture' : 'a video'} first.` });
      let key; try { key = await saver(req.file); } catch (e) { return res.status(e.status || 500).json({ error: e.message }); }
      const row = await prisma.ad.update({ where: { id: ad.id }, data: { [field]: key } }); await removeFile(ad[field]);
      res.json({ data: row });
    }));
    router.delete(`/admin/ads/:id/${what}`, ...staff, wrap(async (req, res) => {
      const ad = await prisma.ad.findUnique({ where: { id: req.params.id } }); if (!ad) return res.status(404).json({ error: 'Ad not found.' });
      const row = await prisma.ad.update({ where: { id: ad.id }, data: { [field]: null } }); await removeFile(ad[field]); res.json({ data: row });
    }));
  }
}
