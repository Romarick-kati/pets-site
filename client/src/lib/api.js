import { fallback } from './demoData';
export const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

export async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  let res;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 5500);
    try {
      res = await fetch(`${API}${path}`, {
        credentials: 'include',
        ...options,
        signal: options.signal || controller.signal,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      });
    } finally { clearTimeout(timeout); }
  } catch (networkError) {
    // API unreachable: serve read-only demo content so the site still presents.
    const demo = method === 'GET' ? fallback(path) : null;
    if (demo) return { ...demo, offline: true };
    throw new Error('Cannot reach the server. Start the API and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (method === 'GET' && res.status >= 500) { const demo = fallback(path); if (demo) return { ...demo, offline: true }; }
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  // Database reachable but not seeded yet: show demo content instead of an empty page.
  if (method === 'GET' && Array.isArray(data.data) && data.data.length === 0 && ['/breeds-or-types', '/faqs', '/blog', '/categories', '/listings'].some((x) => path === x || path.startsWith(`${x}?`))) {
    const demo = fallback(path);
    if (demo?.data?.length) return { ...demo, offline: true };
  }
  return data;
}

export const money = (value, currency = 'GBP', digits = 0) =>
  value ? new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: digits }).format(Number(value)) : null;

// Photos uploaded by admins live on the API server (/uploads/...); bundled photos live on this site (/pets/...).
const API_ORIGIN = API.replace(/\/api\/v1\/?$/, '');
export const mediaUrl = (key) => (key && (key.startsWith('/uploads/') || key.startsWith('/api/')) ? `${API_ORIGIN}${key}` : key);

// multipart upload (the browser sets the boundary, so no JSON content type)
export async function upload(path, formData) {
  let res;
  try { res = await fetch(`${API}${path}`, { method: 'POST', credentials: 'include', body: formData }); }
  catch { throw new Error('Cannot reach the server. Start the API and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed. Please try again.');
  return data;
}
