import { prisma } from './db.js';
import { requireAuth, requireRole } from './middleware.js';
import { bus, sendEmail, emailSettings, emailConfigured } from './notify.js';
import { pixelId, capiConfigured, capiTest } from './meta.js';
import { getSettings, saveSettings, publicView, adminView, validateSettings, merge } from './settings.js';
import { upload, saveImage, removeFile, ensureMedia, placeholderSvg, isPlaceholder } from './uploads.js';

const staff = [requireAuth, requireRole('ADMIN', 'STAFF')];
const adminOnly = [requireAuth, requireRole('ADMIN')];
const day = (d) => d.toISOString().slice(0, 10);
const wrap = (fn) => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };

export default function mountAdmin(router) {
  // Live stream (Server-Sent Events). The browser reconnects automatically.
  router.get('/admin/stream', ...staff, (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 4000\n\n: connected\n\n');
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const onN = (n) => send('notification', n), onL = (l) => send('login', l);
    bus.on('notification', onN); bus.on('login', onL);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); bus.off('notification', onN); bus.off('login', onL); });
  });

  router.get('/admin/notifications', ...staff, wrap(async (req, res) => {
    const where = req.query.unread === '1' ? { readAt: null } : {};
    const [rows, unread] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: Math.min(200, Number(req.query.limit) || 40) }),
      prisma.notification.count({ where: { readAt: null } }),
    ]);
    res.json({ data: rows, unread });
  }));
  router.post('/admin/notifications/read', ...staff, wrap(async (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : [];
    await prisma.notification.updateMany({ where: req.body.all ? { readAt: null } : { id: { in: ids }, readAt: null }, data: { readAt: new Date() } });
    res.json({ data: { unread: await prisma.notification.count({ where: { readAt: null } }) } });
  }));
  router.delete('/admin/notifications', ...adminOnly, wrap(async (_req, res) => { await prisma.notification.deleteMany({ where: { readAt: { not: null } } }); res.json({ data: { success: true } }); }));

  router.get('/admin/logins', ...staff, wrap(async (req, res) => {
    const where = req.query.failed === '1' ? { success: false } : {};
    const rows = await prisma.loginEvent.findMany({ where, orderBy: { createdAt: 'desc' }, take: Math.min(500, Number(req.query.limit) || 100), include: { user: { select: { firstName: true, lastName: true, role: true } } } });
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const [ok, failed] = await Promise.all([prisma.loginEvent.count({ where: { success: true, createdAt: { gte: since } } }), prisma.loginEvent.count({ where: { success: false, createdAt: { gte: since } } })]);
    res.json({ data: rows, summary: { ok24h: ok, failed24h: failed } });
  }));

  router.get('/admin/stats', ...staff, wrap(async (_req, res) => {
    const since = new Date(); since.setDate(since.getDate() - 13); since.setHours(0, 0, 0, 0);
    const [listings, pending, users, enquiries, newEnquiries, orders, paidOrders, orderRows, userRows, enqRows, recentOrders, recentEnq, revenue, subscribers, reviews] = await Promise.all([
      prisma.listing.count({ where: { status: 'PUBLISHED' } }), prisma.listing.count({ where: { status: 'PENDING' } }),
      prisma.user.count(), prisma.enquiry.count(), prisma.enquiry.count({ where: { status: 'NEW' } }),
      prisma.order.count(), prisma.order.count({ where: { status: 'PAID' } }),
      prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      prisma.enquiry.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: { listing: { select: { title: true } } } }),
      prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: { listing: { select: { title: true } } } }),
      prisma.order.groupBy({ by: ['currency'], where: { status: 'PAID' }, _sum: { amountPence: true } }),
      prisma.newsletterSubscriber.count({ where: { status: 'ACTIVE' } }), prisma.review.count(),
    ]);
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(since); d.setDate(d.getDate() + i); return day(d); });
    const bucket = (rows) => days.map((d) => rows.filter((r) => day(r.createdAt) === d).length);
    res.json({ data: {
      counts: { listings, pending, users, enquiries, newEnquiries, orders, paidOrders, subscribers, reviews },
      revenue: revenue.map((r) => ({ currency: r.currency, pence: r._sum.amountPence || 0 })),
      series: { days, orders: bucket(orderRows), users: bucket(userRows), enquiries: bucket(enqRows) },
      recentOrders, recentEnquiries: recentEnq,
    } });
  }));

  router.get('/admin/orders', ...staff, wrap(async (_req, res) => {
    res.json({ data: await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 300, include: { listing: { select: { title: true, slug: true } }, user: { select: { email: true, firstName: true, lastName: true } } } }) });
  }));
  router.patch('/admin/orders/:id', ...staff, wrap(async (req, res) => {
    const status = String(req.body.status || '');
    if (!['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
    const row = await prisma.order.update({ where: { id: req.params.id }, data: { status, paidAt: status === 'PAID' ? new Date() : undefined } });
    res.json({ data: row });
  }));

  router.get('/admin/reviews', ...staff, wrap(async (_req, res) => {
    res.json({ data: await prisma.review.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { listing: { select: { title: true } }, user: { select: { firstName: true, lastName: true, email: true } } } }) });
  }));
  router.delete('/admin/reviews/:id', ...staff, wrap(async (req, res) => { await prisma.review.delete({ where: { id: req.params.id } }); res.json({ data: { success: true } }); }));

  router.patch('/admin/users/:id', ...adminOnly, wrap(async (req, res) => {
    if (req.params.id === req.session.user.id) return res.status(400).json({ error: 'You cannot change your own role or status.' });
    const data = {};
    if (['ACTIVE', 'SUSPENDED'].includes(req.body.status)) data.status = req.body.status;
    if (['CUSTOMER', 'STAFF', 'ADMIN'].includes(req.body.role)) data.role = req.body.role;
    if (!Object.keys(data).length) return res.status(400).json({ error: 'Nothing to update.' });
    res.json({ data: await prisma.user.update({ where: { id: req.params.id }, data, select: { id: true, role: true, status: true } }) });
  }));

  // Reply to an enquiry by email through Resend
  router.post('/admin/enquiries/:id/reply', ...staff, wrap(async (req, res) => {
    const message = String(req.body.message || '').trim();
    if (message.length < 2) return res.status(400).json({ error: 'Write a reply first.' });
    if (!emailConfigured()) return res.status(503).json({ error: 'Email is not configured. Add RESEND_API_KEY to the server .env file.' });
    const e = await prisma.enquiry.findUnique({ where: { id: req.params.id } });
    if (!e) return res.status(404).json({ error: 'Enquiry not found.' });
    const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const r = await sendEmail({ to: e.email, subject: 'Re: your enquiry to Pawvilla', replyTo: emailSettings().adminTo || undefined, html: `<div style="font-family:Arial,sans-serif;color:#34433e"><p style="white-space:pre-wrap">${esc(message)}</p><hr style="border:0;border-top:1px solid #e2e9e5"><p style="color:#66756f;font-size:13px">Your message:<br>${esc(e.message)}</p></div>` });
    if (r.error) return res.status(502).json({ error: `Email could not be sent: ${r.error}` });
    await prisma.enquiry.update({ where: { id: e.id }, data: { status: 'IN_PROGRESS' } });
    res.json({ data: { sent: true } });
  }));

  // Photos: upload real pictures, or let the system generate one when none is chosen.
  router.post('/admin/listings/:id/media', ...staff, (req, res, next) => upload.array('images', 8)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 5 MB or smaller.' : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? 'You can upload up to 8 photos at a time.' : err.message });
    next();
  }), wrap(async (req, res) => {
    const l = await prisma.listing.findUnique({ where: { id: req.params.id }, include: { media: true } });
    if (!l) return res.status(404).json({ error: 'Listing not found.' });
    const files = req.files || [];
    const totalBytes = files.reduce((sum, file) => sum + (file.size || 0), 0);
    if (process.env.NETLIFY && totalBytes > 4 * 1024 * 1024) return res.status(413).json({ error: 'For serverless uploads, keep the combined photos in one request below 4 MB.' });
    const saved = [];
    try { for (const f of files) saved.push(await saveImage(f)); } catch (e) { await Promise.all(saved.map(removeFile)); return res.status(e.status || 500).json({ error: e.message }); }
    if (saved.length) {
      const generated = l.media.filter((m) => isPlaceholder(m.storageKey));
      if (generated.length) { await prisma.listingMedia.deleteMany({ where: { id: { in: generated.map((m) => m.id) } } }); await Promise.all(generated.map((m) => removeFile(m.storageKey))); }
      const base = l.media.length - generated.length;
      await prisma.listingMedia.createMany({ data: saved.map((k, i) => ({ listingId: l.id, storageKey: k, altText: `${l.title} photo ${base + i + 1}`, sortOrder: base + i })) });
    } else await ensureMedia(l.id);
    res.status(201).json({ data: await prisma.listingMedia.findMany({ where: { listingId: l.id }, orderBy: { sortOrder: 'asc' } }) });
  }));
  // Arrange the photos: the first id becomes the main photo.
  router.put('/admin/listings/:id/media/order', ...staff, wrap(async (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String).slice(0, 8) : [];
    if (!ids.length) return res.status(400).json({ error: 'Nothing to arrange.' });
    await Promise.all(ids.map((id, i) => prisma.listingMedia.updateMany({ where: { id, listingId: req.params.id }, data: { sortOrder: i } })));
    res.json({ data: await prisma.listingMedia.findMany({ where: { listingId: req.params.id }, orderBy: { sortOrder: 'asc' } }) });
  }));
  router.delete('/admin/media/:id', ...staff, wrap(async (req, res) => {
    const m = await prisma.listingMedia.findUnique({ where: { id: req.params.id } });
    if (!m) return res.status(404).json({ error: 'Photo not found.' });
    await prisma.listingMedia.delete({ where: { id: m.id } }); await removeFile(m.storageKey);
    await ensureMedia(m.listingId);
    res.json({ data: { success: true } });
  }));
  router.post('/admin/breeds', ...staff, wrap(async (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 60), categoryId = String(req.body.categoryId || '');
    if (name.length < 2) return res.status(400).json({ error: 'Enter the breed or type name.' });
    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const existing = await prisma.breedOrType.findFirst({ where: { categoryId, slug: slugBase } });
    if (existing) return res.json({ data: existing });
    const clash = await prisma.breedOrType.findUnique({ where: { slug: slugBase } });
    res.status(201).json({ data: await prisma.breedOrType.create({ data: { categoryId, name, slug: clash ? `${slugBase}-${Math.random().toString(36).slice(2, 6)}` : slugBase, description: '' } }) });
  }));

  // Generated pet image, drawn on demand (no file needed).
  router.get('/media/placeholder/:file', wrap(async (req, res) => {
    const id = req.params.file.replace(/\.svg$/, ''); if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(404).end();
    const l = await prisma.listing.findUnique({ where: { id }, include: { category: true, breedOrType: true } }); if (!l) return res.status(404).end();
    res.set({ 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*' });
    res.send(placeholderSvg({ title: l.title, breed: l.breedOrType?.name || l.category?.name, category: l.category?.slug }));
  }));
  // Photos and short videos stored in the database (used when no file storage is available). Supports video seeking.
  router.get('/media/:file', wrap(async (req, res) => {
    const id = req.params.file.split('.')[0]; if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(404).end();
    const row = await prisma.mediaFile.findUnique({ where: { id } }); if (!row) return res.status(404).end();
    const buf = Buffer.from(row.data); const total = buf.length;
    res.set({ 'Content-Type': row.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*' });
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : total - Number(m[2]); let end = m[1] && m[2] ? Number(m[2]) : total - 1; end = Math.min(end, total - 1);
      if (!(start >= 0 && start <= end)) return res.status(416).set('Content-Range', `bytes */${total}`).end();
      return res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': end - start + 1 }).end(buf.subarray(start, end + 1));
    }
    res.set('Content-Length', total).end(buf);
  }));

  // Public: contact details, social links and the Pixel ID the website should use.
  router.get('/settings/public', wrap(async (_req, res) => { res.set('Cache-Control', 'public, max-age=30'); res.json({ data: publicView(await getSettings()) }); }));
  router.get('/admin/settings', ...staff, wrap(async (_req, res) => res.json({ data: adminView(await getSettings(true)) })));
  router.put('/admin/settings', ...adminOnly, wrap(async (req, res) => {
    const { value, error } = validateSettings(req.body);
    if (error) return res.status(400).json({ error });
    const next = await saveSettings(merge(await getSettings(true), value));
    res.json({ data: adminView(next) });
  }));
  router.get('/admin/meta', ...staff, wrap(async (_req, res) => { const s = await getSettings(); res.json({ data: { pixelId: (await pixelId()) || null, capi: await capiConfigured(), testCode: Boolean(s.testCode || process.env.META_TEST_EVENT_CODE), site: process.env.CLIENT_URL || 'http://localhost:5173' } }); }));
  router.post('/admin/meta/test', ...adminOnly, wrap(async (req, res) => {
    const r = await capiTest(String(req.body.testCode || '').slice(0, 40) || undefined);
    if (r.error) return res.status(502).json({ error: r.error });
    res.json({ data: r });
  }));
  router.get('/admin/email', ...staff, wrap(async (_req, res) => res.json({ data: emailSettings() })));
  router.post('/admin/email/test', ...adminOnly, wrap(async (req, res) => {
    if (!emailConfigured()) return res.status(503).json({ error: 'RESEND_API_KEY is not set on the server.' });
    const to = String(req.body.to || req.session.user.email);
    const r = await sendEmail({ to, subject: 'Pawvilla test email', html: '<p>This is a test email from your Pawvilla admin. Email sending works.</p>' });
    if (r.error) return res.status(502).json({ error: r.error });
    res.json({ data: { sent: true, to } });
  }));
}
