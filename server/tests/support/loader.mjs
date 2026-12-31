// Test helper: swaps the real database for an in-memory fake so the API can be tested without PostgreSQL.
export async function resolve(spec, ctx, next) {
  if (spec.endsWith('/db.js')) return { url: new URL('./fakedb.mjs', import.meta.url).href, shortCircuit: true };
  if (spec === 'connect-pg-simple') return { url: 'data:text/javascript,' + encodeURIComponent('export default (s) => class extends s.MemoryStore {};'), shortCircuit: true };
  return next(spec, ctx);
}
