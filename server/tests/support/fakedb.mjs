// Fake PostgreSQL: just enough behaviour for the API tests. Records what the server tried to write.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../package.json', import.meta.url));
const argon2 = require('argon2');
export const log = (globalThis.__log = []);
const store = (globalThis.__store = { media: [] });
const settingsRow = (globalThis.__settings = { value: null });
const LID = '11111111-1111-4111-8111-111111111111';
const listing = () => ({ id: LID, title: 'Taco', slug: 'taco', status: 'PUBLISHED', price: 4300, currency: 'USD', country: 'US', attributes: { deposit: 449 }, media: store.media, category: { slug: 'dogs', name: 'Dogs' }, breedOrType: { name: 'French Bulldog' } });
const users = []; let seeded = false;
async function seedUsers() {
  if (seeded) return; seeded = true;
  const mk = async (id, email, role, pw) => users.push({ id, email, firstName: id === 'u-cust' ? 'Casey' : 'Site', lastName: 'Tester', role, status: 'ACTIVE', avatarUrl: null, marketingOptIn: false, passwordHash: await argon2.hash(pw, { type: argon2.argon2id }) });
  await mk('u-admin', 'admin@example.com', 'ADMIN', 'Admin!2345678'); await mk('u-weak', 'weak@example.com', 'ADMIN', 'password'); await mk('u-cust', 'cust@example.com', 'CUSTOMER', 'Str0ng!Passw0rd');
}
const files = (globalThis.__files = new Map()); const adsDb = (globalThis.__ads = []); let adSeq = 0;
const applyData = (row, data) => { for (const [k, v] of Object.entries(data)) row[k] = v && typeof v === 'object' && 'increment' in v ? (row[k] || 0) + v.increment : v; return row; };
const over = {
  mediaFile: {
    create: async ({ data }) => { const id = `f0000000-0000-4000-8000-${String(files.size + 1).padStart(12, '0')}`; files.set(id, { id, ...data }); return { id }; },
    findUnique: async ({ where }) => files.get(where.id) || null,
    deleteMany: async ({ where }) => { const had = files.delete(where.id); return { count: had ? 1 : 0 }; },
  },
  ad: {
    create: async ({ data }) => { const row = { id: `a0000000-0000-4000-8000-${String(++adSeq).padStart(12, '0')}`, status: 'ACTIVE', weight: 1, theme: 'green', headline: '', body: '', buttonLabel: '', impressions: 0, clicks: 0, createdAt: new Date(), ...data }; adsDb.push(row); return { ...row }; },
    findMany: async ({ where } = {}) => adsDb.filter((a) => (!where?.placement || a.placement === where.placement) && (!where?.status || a.status === where.status)).map((a) => ({ ...a })),
    findUnique: async ({ where }) => { const a = adsDb.find((x) => x.id === where.id); return a ? { ...a } : null; },
    update: async ({ where, data }) => { const a = adsDb.find((x) => x.id === where.id); applyData(a, data); return { ...a }; },
    updateMany: async ({ where, data }) => { const a = adsDb.find((x) => x.id === where.id); if (a) applyData(a, data); return { count: a ? 1 : 0 }; },
    delete: async ({ where }) => { const i = adsDb.findIndex((x) => x.id === where.id); if (i >= 0) adsDb.splice(i, 1); return {}; },
  },
  siteSetting: { findUnique: async () => (settingsRow.value ? { key: 'site', value: settingsRow.value } : null), upsert: async ({ create }) => { settingsRow.value = create.value; return { key: 'site', value: create.value }; } },
  user: {
    findUnique: async ({ where }) => { await seedUsers(); const u = users.find((x) => (where.email ? x.email === where.email : x.id === where.id)); return u ? { ...u } : null; }, // a copy, like a real database row
    update: async ({ where, data }) => { await seedUsers(); const u = users.find((x) => x.id === where.id); Object.assign(u, data); return { ...u }; },
  },
  listing: { create: async ({ data }) => { log.push(['listing.create', data]); return { id: LID, ...data }; }, findUnique: async () => listing(), findFirst: async () => listing(), findMany: async () => [listing()] },
  listingMedia: {
    createMany: async ({ data }) => { store.media.push(...data.map((d, i) => ({ id: `m${store.media.length + i}`, ...d }))); },
    create: async ({ data }) => { const m = { id: `m${store.media.length}`, ...data }; store.media.push(m); return m; },
    updateMany: async ({ where, data }) => { const m = store.media.find((x) => x.id === where.id); if (m) m.sortOrder = data.sortOrder; return { count: m ? 1 : 0 }; },
    findMany: async () => [...store.media].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    deleteMany: async ({ where }) => { store.media = store.media.filter((m) => !where.id.in.includes(m.id)); },
    findUnique: async ({ where }) => store.media.find((m) => m.id === where.id) || null, delete: async ({ where }) => { store.media = store.media.filter((m) => m.id !== where.id); },
  },
  order: { create: async ({ data }) => { log.push(['order.create', data]); return { id: 'o1', ...data, listing: { title: 'Taco', slug: 'taco' } }; }, findFirst: async () => ({ id: 'o1', userId: 'u-admin' }), update: async ({ data }) => ({ id: 'o1', reference: 'KP-TEST', userId: 'u-admin', listingId: LID, amountPence: 44900, currency: 'USD', method: 'CARD', plan: 'deposit', demo: true, billing: { name: 'A', email: 'a@b.com' }, ...data, listing: { title: 'Taco' } }) },
  enquiry: { create: async ({ data }) => { log.push(['enquiry.create', data]); return { id: 'e1', ...data }; } },
};
const generic = (model, op) => async (args) => {
  if (op === 'count') return 0; if (['findMany', 'groupBy'].includes(op)) return []; if (op === 'aggregate') return { _avg: { rating: null }, _count: { rating: 0 } };
  if (['create', 'upsert', 'update'].includes(op)) return { id: '00000000-0000-4000-8000-0000000000aa', ...(args?.data || {}), createdAt: new Date() }; return null;
};
export const prisma = new Proxy({}, { get: (_t, model) => new Proxy({}, { get: (_m, op) => over[model]?.[op] || generic(model, op) }) });
