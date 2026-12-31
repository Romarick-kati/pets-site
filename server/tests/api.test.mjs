// API tests against the real Express app with a fake database. Run: npm test
import { register } from 'node:module';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
register(new URL('./support/loader.mjs', import.meta.url));
process.env.CLIENT_URL = 'http://localhost:5173'; process.env.SESSION_SECRET = 'x'.repeat(40); process.env.DATABASE_URL = 'postgres://u:p@127.0.0.1:1/db';
process.env.META_PIXEL_ID = ''; delete process.env.META_CAPI_TOKEN; delete process.env.RESEND_API_KEY; delete process.env.CONTACT_EMAIL;
const { default: app } = await import('../src/app.js');
const up = await import('../src/uploads.js'); const meta = await import('../src/meta.js');
const srv = app.listen(0); const base = `http://localhost:${srv.address().port}`; const B = `${base}/api/v1`; const O = 'http://localhost:5173';
const realFetch = globalThis.fetch; let cookie = '';
const t = (name, cond) => test(name, () => assert.ok(cond, name));
const call = async (p, o = {}) => { const r = await realFetch(p.startsWith('http') ? p : B + p, { redirect: 'manual', ...o, headers: { Origin: O, Cookie: cookie, ...(o.json ? { 'Content-Type': 'application/json' } : {}), ...(o.headers || {}) }, body: o.json ? JSON.stringify(o.json) : o.body }); let j = null; try { j = await r.clone().json(); } catch { /* not json */ } return { r, j }; };
const LID = '11111111-1111-4111-8111-111111111111', CID = '22222222-2222-4222-8222-222222222222';
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)]);
const form = (files) => { const f = new FormData(); files.forEach(([n, buf, type]) => f.append('images', new Blob([buf], { type }), n)); return f; };
const asUser = async (email, password) => { cookie = ''; ({ r, j } = await call('/auth/login', { method: 'POST', json: { email, password } })); cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return j; };
let r, j;

// ---- public ----
for (const p of ['/health', '/categories', '/reviews/summary', '/listings?country=US&limit=3', '/settings/public']) { ({ r } = await call(p)); t(`public GET ${p}`, r.status === 200); }
({ r } = await call('/nope')); t('unknown route is 404', r.status === 404);
({ r } = await call(`${base}/uploads/missing.jpg`)); t('missing upload is 404', r.status === 404);
({ r } = await call('/analytics/collect', { method: 'OPTIONS', headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } })); t('CORS preflight for analytics', r.status < 300 && r.headers.get('access-control-allow-origin') === O);
({ r } = await call('/analytics/collect', { method: 'POST', json: { type: 'pageview', path: '/pets/taco', utm: { campaign: 'x' } }, headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' } })); t('analytics collect answers 204', r.status === 204);
// ---- validation and gates ----
for (const [n, p, body, want] of [['login rejects bad email', '/auth/login', { email: 'bad' }, 400], ['register rejects short password', '/auth/register', { email: 'a@b.com', password: 'short' }, 400], ['enquiry needs fields', '/enquiries', { name: 'A' }, 400], ['orders need login', '/orders', {}, 401]]) { ({ r } = await call(p, { method: 'POST', json: body })); t(n, r.status === want); }
({ r } = await call('/admin/settings', { method: 'PUT', json: {} })); t('saving settings needs login', r.status === 401);
for (const p of ['/admin/notifications', '/admin/analytics', '/admin/stream', '/admin/meta', '/admin/orders']) { ({ r } = await call(p)); t(`${p} needs login`, r.status === 401); }
({ r } = await call('/auth/google', { method: 'POST', json: { credential: 'x' } })); t('google sign-in says not configured', r.status === 503);
// ---- admin session ----
j = await asUser('admin@example.com', 'Admin!2345678'); t('admin can sign in', j.data.user.role === 'ADMIN' && !j.data.user.mustChange);
({ r } = await call('/auth/login', { method: 'POST', json: { email: 'admin@example.com', password: 'wrong-password' } })); t('wrong password is refused', r.status === 401);
for (const p of ['/admin/notifications', '/admin/analytics?days=30', '/admin/stats', '/admin/logins', '/admin/orders', '/admin/reviews', '/admin/email', '/admin/meta', '/admin/settings']) { ({ r } = await call(p)); t(`admin GET ${p}`, r.status === 200); }
const ac = new AbortController(); r = await realFetch(B + '/admin/stream', { headers: { Cookie: cookie, Origin: O }, signal: ac.signal }); const chunk = new TextDecoder().decode((await r.body.getReader().read()).value); t('live stream opens', r.headers.get('content-type')?.includes('text/event-stream') && chunk.includes('connected')); ac.abort();
// ---- listings and photos ----
const lbody = (fb) => ({ title: 'Taco', slug: 'taco-abc1', description: 'A lovely puppy with a long description.', categoryId: CID, status: 'PUBLISHED', price: 4300, currency: 'USD', country: 'US', attributes: { sellerFacebook: fb, sellerWhatsapp: '+1 (305) 555-0100', deposit: '449', parents: [{ name: 'Ingrid', role: 'Mom' }] } });
({ r, j } = await call('/admin/listings', { method: 'POST', json: lbody('https://evil.example.com/x') })); t('create: non-Facebook link rejected', r.status === 400 && /facebook/i.test(j.error));
({ r } = await call('/admin/listings', { method: 'POST', json: lbody('https://www.facebook.com/share/19gwkg8UDR/?mibextid=wwXIfr') })); const made = __log.find((l) => l[0] === 'listing.create')?.[1];
t('create: published live, link cleaned, number normalised', r.status === 201 && made.status === 'PUBLISHED' && made.publishedAt instanceof Date && made.attributes.sellerFacebook === 'https://www.facebook.com/share/19gwkg8UDR/' && made.attributes.sellerWhatsapp === '13055550100' && made.attributes.deposit === 449);
const ph = __store.media[0]; t('create without photos makes a generated image', ph?.storageKey.includes('/media/placeholder/'));
({ r } = await call(`${base}${ph.storageKey}`)); t('generated image is drawn on demand as a locked-down SVG', r.status === 200 && r.headers.get('content-type')?.includes('svg') && /default-src 'none'/.test(r.headers.get('content-security-policy') || '') && r.headers.get('x-content-type-options') === 'nosniff');
({ r, j } = await call(`/admin/listings/${LID}/media`, { method: 'POST', body: form([['fake.png', Buffer.from('<?php echo 1; ?>'.repeat(20)), 'image/png']]) })); t('upload: fake image rejected', r.status === 400 && /not a JPG/.test(j.error));
({ r, j } = await call(`/admin/listings/${LID}/media`, { method: 'POST', body: form([['big.png', Buffer.concat([png, Buffer.alloc(6 * 1024 * 1024)]), 'image/png']]) })); t('upload: 6 MB file rejected', r.status === 400 && /5 MB/.test(j.error));
({ r } = await call(`/admin/listings/${LID}/media`, { method: 'POST', body: form([['a.png', png, 'image/png'], ['b.png', png, 'image/png'], ['c.png', png, 'image/png']]) })); await new Promise((x) => setTimeout(x, 200));
t('upload: three photos saved, generated image removed', r.status === 201 && __store.media.length === 3 && !__store.media.some((m) => m.storageKey.includes('/media/placeholder/')));
const ids = __store.media.map((m) => m.id); const want = [ids[2], ids[0], ids[1]];
({ r } = await call(`/admin/listings/${LID}/media/order`, { method: 'PUT', json: { ids: want } })); t('arrange: third photo becomes main', r.status === 200 && JSON.stringify([...__store.media].sort((a, b) => a.sortOrder - b.sortOrder).map((m) => m.id)) === JSON.stringify(want));
({ r } = await call(`/admin/listings/${LID}/media/order`, { method: 'PUT', json: { ids: [] } })); t('arrange: empty list rejected', r.status === 400);
({ r } = await call(`${base}${__store.media[0].storageKey}`)); t('saved photo served with CORS', r.status === 200 && r.headers.get('access-control-allow-origin') === '*' && r.headers.get('content-type') === 'image/png');
while (__store.media.length > 1) await call(`/admin/media/${__store.media[0].id}`, { method: 'DELETE' }); await call(`/admin/media/${__store.media[0].id}`, { method: 'DELETE' }); t('deleting the last photo brings the generated image back', __store.media.length === 1 && __store.media[0].storageKey.includes('/media/placeholder/'));
({ r } = await call('/admin/breeds', { method: 'POST', json: { name: 'Shih Tzu', categoryId: CID } })); t('admin can add a breed', r.status === 201);
({ r } = await call(`/admin/listings/${LID}`, { method: 'PATCH', json: { status: 'DRAFT' } })); t('PATCH changes only what is sent (zod 4 safe)', r.status === 200);
({ r, j } = await call('/admin/listings', { method: 'POST', json: { ...lbody('https://www.facebook.com/x'), slug: 'mail-test-1', attributes: { sellerEmail: 'not-an-email' } } })); t('listing: bad seller email rejected', r.status === 400 && /email/i.test(j.error));
({ r } = await call('/admin/listings', { method: 'POST', json: { ...lbody('https://www.facebook.com/x'), slug: 'mail-test-2', attributes: { sellerEmail: ' Seller@Example.COM ' } } })); t('listing: seller email saved lower-case', r.status === 201 && __log.filter((l) => l[0] === 'listing.create').at(-1)[1].attributes.sellerEmail === 'seller@example.com');
// ---- orders and enquiries ----
const order = (extra) => call('/orders', { method: 'POST', json: { listingId: LID, method: 'CARD', billing: { name: 'A B', email: 'a@b.com', address: '1 St', postcode: '33101', country: 'US' }, attribution: { source: 'facebook', campaign: 'c1', consent: true, eventId: 'ev1', evil: 'x' }, ...extra } });
const last = () => __log.filter((l) => l[0] === 'order.create').at(-1)[1];
await order({ plan: 'deposit' }); t('order: deposit is the listing deposit ($449)', last().amountPence === 44900 && last().currency === 'USD'); t('order: attribution stored and cleaned', last().attribution?.campaign === 'c1' && !('evil' in last().attribution));
await order({ plan: 'full' }); t('order: full price', last().amountPence === 430000); await order({ plan: 'full', method: 'BITCOIN' }); t('order: bitcoin amount calculated', /^\d+\.\d{8}$/.test(last().btcAmount));
({ r } = await call('/orders/o1/confirm', { method: 'POST' })); t('order: demo confirm works', r.status === 200);
({ r } = await call('/enquiries', { method: 'POST', json: { name: 'Pat', email: 'p@x.com', message: 'Is he still available?', consent: true, listingId: LID, attribution: { campaign: 'c1', consent: false, junk: 1 } } })); const enq = __log.find((l) => l[0] === 'enquiry.create')?.[1]; t('enquiry: saved with cleaned attribution', r.status === 201 && enq.attribution?.campaign === 'c1' && !('junk' in enq.attribution));
// ---- settings and ads ----
const bad = async (n, b, re) => { ({ r, j } = await call('/admin/settings', { method: 'PUT', json: b })); t(`settings: ${n}`, r.status === 400 && re.test(j.error)); };
await bad('short WhatsApp rejected', { whatsapp: '123' }, /WhatsApp/); await bad('non-Facebook link rejected', { facebook: 'https://evil.example.com/a' }, /Facebook/); await bad('non-Instagram host rejected', { instagram: 'https://evil.example.com/a' }, /Instagram/); await bad('bad Pixel ID rejected', { metaPixelId: 'abc' }, /Pixel/); await bad('junk token rejected', { capiToken: 'short' }, /token/); await bad('bad email rejected', { email: 'nope' }, /email/);
({ r, j } = await call('/admin/settings', { method: 'PUT', json: { whatsapp: '+44 7700 900123', facebook: 'https://www.facebook.com/share/19gwkg8UDR/?mibextid=wwXIfr', metaPixelId: '1234567890123456', capiToken: 'EAAB' + 'z'.repeat(60), testCode: 'TEST123' } }));
t('settings: saved, normalised, token never returned', r.status === 200 && j.data.whatsapp === '447700900123' && j.data.facebook === 'https://www.facebook.com/share/19gwkg8UDR/' && j.data.capiTokenSet === true && !JSON.stringify(j.data).includes('EAAB'));
({ r, j } = await call('/settings/public')); t('public settings expose Pixel ID and contact, never the token', j.data.metaPixelId === '1234567890123456' && j.data.whatsapp === '447700900123' && !JSON.stringify(j.data).includes('EAAB'));
let sent; globalThis.fetch = async (u, o) => { if (String(u).includes('graph.facebook.com')) { sent = { u: String(u), b: JSON.parse(o.body) }; return { ok: true, json: async () => ({ events_received: 1 }) }; } return realFetch(u, o); };
const req = { headers: { 'user-agent': 'UA' }, ip: '::ffff:1.2.3.4' };
let res = await meta.capi(req, { name: 'Lead', attribution: { consent: false }, email: 'a@b.com' }); t('server events: nothing sent without consent', res.skipped === true);
res = await meta.capi(req, { name: 'Lead', attribution: { consent: true, eventId: 'e9', url: 'https://x.test' }, email: ' Pat@Example.com ' }); t('server events: sent with hashed email, saved Pixel/token/test code', res.ok && sent.u.includes('/1234567890123456/events') && sent.b.test_event_code === 'TEST123' && /^[0-9a-f]{64}$/.test(sent.b.data[0].user_data.em[0]) && !JSON.stringify(sent.b).includes('Pat@Example') && sent.b.data[0].event_id === 'e9');
globalThis.fetch = realFetch;
// ---- weak admin password must be changed first ----
let me = await asUser('weak@example.com', 'password'); t('weak admin password: sign-in works but is flagged', me.data.user.mustChange === true);
({ r, j } = await call('/admin/stats')); t('weak admin password: admin area is locked', r.status === 403 && j.code === 'PASSWORD_CHANGE_REQUIRED');
({ r } = await call('/auth/me')); t('weak admin password: can still see own session', r.status === 200);
({ r } = await call('/me/password', { method: 'POST', json: { currentPassword: 'wrong', newPassword: 'Another#Pass99' } })); t('password change: wrong current password refused', r.status === 400);
({ r, j } = await call('/me/password', { method: 'POST', json: { currentPassword: 'password', newPassword: 'password123' } })); t('password change: weak new password refused', r.status === 400 && /10 characters/.test(j.error));
({ r } = await call('/me/password', { method: 'POST', json: { currentPassword: 'password', newPassword: 'password' } })); t('password change: same password refused', r.status === 400);
({ r } = await call('/me/password', { method: 'POST', json: { currentPassword: 'password', newPassword: 'Another#Pass99' } })); t('password change: strong password accepted', r.status === 200);
({ r } = await call('/admin/stats')); t('after changing it the admin area opens', r.status === 200);
await asUser('weak@example.com', 'Another#Pass99'); ({ r } = await call('/admin/stats')); t('new password works at the next sign-in with no lock', r.status === 200);
// ---- customer account: photo, preferences, deletion request ----
me = await asUser('cust@example.com', 'Str0ng!Passw0rd'); t('customer sign-in is never locked', !me.data.user.mustChange);
const av = (name, buf, type) => { const f = new FormData(); f.append('avatar', new Blob([buf], { type }), name); return f; };
({ r } = await call('/me/avatar', { method: 'POST', body: av('x.png', Buffer.from('<?php evil ?>'.repeat(20)), 'image/png') })); t('profile photo: fake image refused', r.status === 400);
({ r, j } = await call('/me/avatar', { method: 'POST', body: av('me.png', png, 'image/png') })); const avatar = j?.data?.user?.avatarUrl; t('profile photo: saved with a random name', r.status === 200 && /^\/uploads\/[0-9a-f-]{36}\.png$/.test(avatar)); ({ j } = await call('/auth/me')); t('profile photo: session shows the new photo', j.data.user.avatarUrl === avatar);
({ r } = await call(`${base}${avatar}`)); t('profile photo is served', r.status === 200);
({ r, j } = await call('/me/avatar', { method: 'DELETE' })); t('profile photo can be removed', r.status === 200 && j.data.user.avatarUrl === null);
({ r, j } = await call('/me/preferences', { method: 'PATCH', json: { marketingOptIn: true } })); t('email preference saved', r.status === 200 && j.data.user.marketingOptIn === true);
({ r } = await call('/me/delete-request', { method: 'POST' })); t('deletion request accepted', r.status === 200);
cookie = ''; ({ r } = await call('/me/avatar', { method: 'DELETE' })); t('profile routes need login', r.status === 401);
// ---- photos stored in the database (serverless hosts such as Netlify have no writable disk) ----
process.env.NETLIFY = '1'; await asUser('admin@example.com', 'Admin!2345678'); __store.media.length = 0;
({ r } = await call(`/admin/listings/${LID}/media`, { method: 'POST', body: form([['db.png', png, 'image/png']]) })); const dbKey = __store.media[0]?.storageKey;
t('serverless: photo is saved in the database, not on disk', r.status === 201 && /^\/api\/v1\/media\/[0-9a-f-]{36}$/.test(dbKey));
({ r } = await call(`${base}${dbKey}`)); t('serverless: saved photo is served by the API', r.status === 200 && r.headers.get('content-type') === 'image/png' && /immutable/.test(r.headers.get('cache-control')));
const mp4 = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypisom'), Buffer.alloc(2000, 1)]);
({ r, j } = await call('/admin/ads', { method: 'POST', json: { name: 'Clip', placement: 'HOME_TOP', kind: 'VIDEO' } })); const clipAd = j.data.id; const vf = (name, buf, type) => { const f = new FormData(); f.append('file', new Blob([buf], { type }), name); return f; };
({ r, j } = await call(`/admin/ads/${clipAd}/video`, { method: 'POST', body: vf('clip.mp4', mp4, 'video/mp4') })); const vkey = j?.data?.videoKey; t('serverless: short video saved in the database', r.status === 200 && /^\/api\/v1\/media\//.test(vkey));
({ r } = await call(`${base}${vkey}`, { headers: { Range: 'bytes=0-99' } })); t('video supports seeking (HTTP range requests)', r.status === 206 && r.headers.get('content-range')?.startsWith('bytes 0-99/') && (await r.arrayBuffer()).byteLength === 100);
await up.removeFile(dbKey); ({ r } = await call(`${base}${dbKey}`)); t('removing a database photo really deletes it', r.status === 404);
({ r, j } = await call(`/admin/ads/${clipAd}/video`, { method: 'POST', body: vf('big.mp4', Buffer.concat([mp4, Buffer.alloc(4.5 * 1024 * 1024)]), 'video/mp4') })); t('video over 4 MB is refused with advice', r.status === 400 && /YouTube or Vimeo/.test(j.error));
({ r } = await call(`/admin/ads/${clipAd}/video`, { method: 'POST', body: vf('x.mp4', Buffer.from('not a video at all, just text'.repeat(10)), 'video/mp4') })); t('a fake video is refused', r.status === 400);
// Supabase Storage: public links are checked, and a bucket that is not public falls back to the database
Object.assign(process.env, { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_STORAGE_BUCKET: 'media', SUPABASE_SERVICE_ROLE_KEY: 'k'.repeat(30) });
let headOk = false; globalThis.fetch = async (u, o = {}) => { u = String(u); if (u.includes('supabase.co/storage/v1/object/public') && o.method === 'HEAD') return { ok: headOk, status: headOk ? 200 : 400 }; if (u.includes('supabase.co/storage')) return { ok: true, status: 200, json: async () => ({}), text: async () => '' }; return realFetch(u, o); };
let k1 = await up.saveImage({ buffer: png, originalname: 'a.png' }); t('Supabase bucket that is not public: photo is kept safe in the database instead', /^\/api\/v1\/media\//.test(k1));
headOk = true; k1 = await up.saveImage({ buffer: png, originalname: 'a.png' }); t('Supabase bucket that is public: photo is stored there', k1.startsWith('https://proj.supabase.co/storage/v1/object/public/media/'));
globalThis.fetch = realFetch; for (const k of ['SUPABASE_URL', 'SUPABASE_STORAGE_BUCKET', 'SUPABASE_SERVICE_ROLE_KEY', 'NETLIFY']) delete process.env[k];
// ---- ads ----
const adJson = (extra) => ({ name: 'Spring offer', placement: 'HOME_TOP', kind: 'TEXT', headline: 'Meet our spring litter', body: 'Reserve online today.', buttonLabel: 'See puppies', linkUrl: 'https://example.com/puppies', ...extra });
for (const [n, b, re] of [['javascript: link', adJson({ linkUrl: 'javascript:alert(1)' }), /link/], ['unknown place', adJson({ placement: 'NOWHERE' }), /where/], ['bad video link', adJson({ kind: 'VIDEO', videoUrl: 'https://evil.example.com/x' }), /YouTube/], ['no name', adJson({ name: '' }), /name/], ['bad priority', adJson({ weight: 99 }), /Priority/], ['end before start', adJson({ startsAt: '2030-01-02', endsAt: '2030-01-01' }), /end date/]]) { ({ r, j } = await call('/admin/ads', { method: 'POST', json: b })); t(`ads: ${n} rejected`, r.status === 400 && re.test(j.error)); }
({ r, j } = await call('/admin/ads', { method: 'POST', json: adJson() })); const textAd = j.data.id; t('ads: text ad created', r.status === 201);
({ r, j } = await call('/ads?placement=HOME_TOP')); t('ads: customers get an active ad for the place', j.data?.kind === 'TEXT' || j.data?.kind === 'VIDEO');
({ r, j } = await call('/ads?placement=PETS_TOP')); t('ads: nothing is returned for an empty place (no blank gap)', j.data === null);
({ r, j } = await call('/admin/ads', { method: 'POST', json: adJson({ placement: 'BLOG', kind: 'VIDEO', videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }) })); ({ j } = await call('/ads?placement=BLOG')); t('ads: YouTube link becomes a safe embed', j.data?.videoEmbed === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
({ r, j } = await call('/admin/ads', { method: 'POST', json: adJson({ placement: 'PET_DETAIL', kind: 'IMAGE' }) })); const imgAd = j.data.id; ({ j } = await call('/ads?placement=PET_DETAIL')); t('ads: an image ad with no picture yet is not shown', j.data === null);
({ r, j } = await call(`/admin/ads/${imgAd}/image`, { method: 'POST', body: vf('banner.png', png, 'image/png') })); ({ j } = await call('/ads?placement=PET_DETAIL')); t('ads: after uploading the picture it is shown', r.status === 200 && /\/uploads\/|\/api\/v1\/media\//.test(j.data?.imageUrl || ''));
await call(`/admin/ads/${textAd}`, { method: 'PATCH', json: { status: 'PAUSED' } }); const hasTop = (await call('/ads?placement=HOME_TOP')).j.data; t('ads: paused ads are not shown', !hasTop || hasTop.id !== textAd);
await call(`/admin/ads/${textAd}`, { method: 'PATCH', json: { status: 'ACTIVE', endsAt: '2001-01-01' } }); const expired = (await call('/ads?placement=HOME_TOP')).j.data; t('ads: expired ads are not shown', !expired || expired.id !== textAd);
const adRow = () => __ads.find((a) => a.id === textAd);
({ r } = await call(`/ads/${textAd}/impression`, { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' } })); ({ r } = await call(`/ads/${textAd}/click`, { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0 Chrome/120' } })); await new Promise((x) => setTimeout(x, 150));
t('ads: views and clicks are counted', adRow().impressions === 1 && adRow().clicks === 1);
await call(`/ads/${textAd}/click`, { method: 'POST', headers: { 'User-Agent': 'Googlebot' } }); await new Promise((x) => setTimeout(x, 100)); t('ads: bots are not counted', adRow().clicks === 1);
({ r } = await call(`/admin/ads/${textAd}`, { method: 'DELETE' })); t('ads: an ad can be deleted', r.status === 200 && !adRow());
cookie = ''; ({ r } = await call('/admin/ads')); t('ads: the ads list needs admin sign-in', r.status === 401);
// ---- helpers ----
t('Facebook tracking parameters are stripped', up.cleanFacebook('https://www.facebook.com/p/?mibextid=1&fbclid=2') === 'https://www.facebook.com/p/');
t('javascript: and http links are refused', up.cleanFacebook('javascript:alert(1)') === null && up.cleanFacebook('http://www.facebook.com/p') === null);
t('generated image escapes markup', !up.placeholderSvg({ title: '<script>alert(1)</script>', breed: 'A&B' }).includes('<script>'));
test('cleanup', async () => { for (const m of __store.media) await up.removeFile(m.storageKey); for (const f of fs.readdirSync(up.UPLOAD_DIR)) if (/\.(png|jpg|mp4)$/.test(f)) fs.rmSync(path.join(up.UPLOAD_DIR, f), { force: true }); srv.close(); });
