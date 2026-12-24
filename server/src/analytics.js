// First-party, cookie-free analytics. No raw IP is stored: a visitor is a daily-rotating hash.
import crypto from 'node:crypto';
import { prisma } from './db.js';
import { requireAuth, requireRole } from './middleware.js';

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests/i;
const device = (ua) => (/iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop');
const browser = (ua) => (/Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Other');
const day = (d) => d.toISOString().slice(0, 10);
const tally = (rows, key, n = 8) => Object.entries(rows.reduce((m, r) => { const k = key(r); if (k) m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, n);

export default function mountAnalytics(router) {
  router.post('/analytics/collect', async (req, res) => {
    res.status(204).end(); // never make the visitor wait
    try {
      const ua = String(req.headers['user-agent'] || '');
      if (BOT.test(ua) || req.headers.dnt === '1') return;
      const { type, path = '/', referrer = '', label = '', utm = {} } = req.body || {};
      const u = (v) => (typeof v === 'string' && v ? v.slice(0, 80) : null);
      if (!['pageview', 'click'].includes(type) || typeof path !== 'string' || !path.startsWith('/') || path.length > 300 || path.startsWith('/admin')) return;
      let ref = null;
      try { if (referrer) { const h = new URL(referrer).hostname.replace(/^www\./, ''); if (h !== new URL(process.env.CLIENT_URL || 'http://localhost:5173').hostname.replace(/^www\./, '')) ref = h; } } catch { /* bad referrer */ }
      const secret = process.env.SESSION_SECRET || 'analytics';
      const visitor = crypto.createHash('sha256').update(`${secret}:${day(new Date())}:${req.ip}:${ua}`).digest('hex').slice(0, 20);
      const m = path.match(/^\/pets\/([a-z0-9-]+)/);
      await prisma.analyticsEvent.create({ data: { type, path: path.split('?')[0], listingSlug: m ? m[1] : null, label: type === 'click' ? String(label).slice(0, 40) : null, referrer: ref, utmSource: u(utm?.source), utmMedium: u(utm?.medium), utmCampaign: u(utm?.campaign), visitor, device: device(ua), browser: browser(ua) } });
      if (Math.random() < 0.002) await prisma.analyticsEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 180 * 86400000) } } });
    } catch (e) { console.error('analytics failed:', e.message); }
  });

  router.get('/admin/analytics', requireAuth, requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
    try {
      const range = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 14;
      const since = new Date(); since.setDate(since.getDate() - (range - 1)); since.setHours(0, 0, 0, 0);
      const ev = await prisma.analyticsEvent.findMany({ where: { createdAt: { gte: since } }, select: { utmSource: true, utmCampaign: true, type: true, path: true, listingSlug: true, label: true, referrer: true, visitor: true, device: true, browser: true, createdAt: true }, take: 200000 });
      const views = ev.filter((e) => e.type === 'pageview'), clicks = ev.filter((e) => e.type === 'click');
      const days = Array.from({ length: range }, (_, i) => { const d = new Date(since); d.setDate(d.getDate() + i); return day(d); });
      const perDay = days.map((d) => { const v = views.filter((e) => day(e.createdAt) === d); return { views: v.length, visitors: new Set(v.map((e) => e.visitor)).size }; });
      const visitorDays = new Set(views.map((e) => `${day(e.createdAt)}:${e.visitor}`)).size;
      const count = (label) => clicks.filter((c) => c.label === label || c.label?.startsWith(label)).length;
      const [enquiries, orders, paid, active] = await Promise.all([
        prisma.enquiry.count({ where: { createdAt: { gte: since } } }), prisma.order.count({ where: { createdAt: { gte: since } } }), prisma.order.count({ where: { createdAt: { gte: since }, status: 'PAID' } }),
        prisma.analyticsEvent.findMany({ where: { createdAt: { gte: new Date(Date.now() - 5 * 60000) } }, select: { visitor: true } }),
      ]);
      const petViews = views.filter((e) => e.listingSlug);
      const [enqRows, ordRows] = await Promise.all([prisma.enquiry.findMany({ where: { createdAt: { gte: since } }, select: { attribution: true } }), prisma.order.findMany({ where: { createdAt: { gte: since } }, select: { attribution: true, status: true } })]);
      const names = new Set([...ev.map((e) => e.utmCampaign), ...enqRows.map((e) => e.attribution?.campaign), ...ordRows.map((e) => e.attribution?.campaign)].filter(Boolean));
      const campaigns = [...names].map((name) => { const v = views.filter((e) => e.utmCampaign === name); return { name, views: v.length, visitors: new Set(v.map((e) => `${day(e.createdAt)}:${e.visitor}`)).size, clicks: clicks.filter((c) => c.utmCampaign === name).length, leads: enqRows.filter((e) => e.attribution?.campaign === name).length, orders: ordRows.filter((e) => e.attribution?.campaign === name).length }; }).sort((a, b) => b.visitors - a.visitors).slice(0, 12);
      res.json({ data: {
        range, days, views: perDay.map((x) => x.views), visitors: perDay.map((x) => x.visitors),
        totals: { views: views.length, visitors: visitorDays, petViews: petViews.length, whatsapp: count('whatsapp'), facebook: count('facebook'), reserve: count('reserve'), activeNow: new Set(active.map((a) => a.visitor)).size },
        campaigns, utmSources: tally(views, (e) => e.utmSource, 6).map(([name, n]) => ({ name, n })),
        topPages: tally(views, (e) => e.path, 8).map(([name, n]) => ({ name, n })),
        topPets: tally(petViews, (e) => e.listingSlug, 8).map(([name, n]) => ({ name, n })),
        referrers: tally(views, (e) => e.referrer || 'Direct', 6).map(([name, n]) => ({ name, n })),
        devices: tally(views, (e) => e.device, 3).map(([name, n]) => ({ name, n })),
        browsers: tally(views, (e) => e.browser, 5).map(([name, n]) => ({ name, n })),
        clicks: tally(clicks, (e) => e.label, 8).map(([name, n]) => ({ name, n })),
        funnel: [['Visitors', visitorDays], ['Viewed a pet', new Set(petViews.map((e) => `${day(e.createdAt)}:${e.visitor}`)).size], ['Sent an enquiry', enquiries], ['Placed an order', orders], ['Paid', paid]],
      } });
    } catch (e) { next(e); }
  });
}
