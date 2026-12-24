// Meta (Facebook) ads support: sanitising campaign attribution and the server-side Conversions API.
// Browser Pixel + Conversions API events share an event_id so Meta counts each conversion once.
import crypto from 'node:crypto';
import { pixelId as getPixelId, capiToken, testEventCode } from './settings.js';

const sha = (v) => crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex');
export const pixelId = getPixelId;
export const capiConfigured = async () => Boolean((await getPixelId()) && (await capiToken()));

const cut = (v, n = 100) => (v === undefined || v === null ? undefined : String(v).slice(0, n));
export function cleanAttribution(a) {
  if (!a || typeof a !== 'object') return undefined;
  const out = { source: cut(a.source, 80), medium: cut(a.medium, 80), campaign: cut(a.campaign, 120), content: cut(a.content, 120), term: cut(a.term, 120), fbclid: cut(a.fbclid, 200), fbp: cut(a.fbp, 120), fbc: cut(a.fbc, 250), eventId: cut(a.eventId, 80), url: cut(a.url, 300), consent: a.consent === true };
  Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
  return Object.keys(out).length ? out : undefined;
}

// Sends one server event. Only runs when configured AND the visitor accepted marketing cookies.
export async function capi(req, { name, attribution, email, phone, firstName, lastName, custom = {}, eventId }) {
  try {
    if (attribution?.consent !== true || !(await capiConfigured())) return { skipped: true };
    const [pid, token, testCode] = await Promise.all([getPixelId(), capiToken(), testEventCode()]);
    const user = { client_user_agent: String(req?.headers?.['user-agent'] || '').slice(0, 300), client_ip_address: (req?.ip || '').replace('::ffff:', '') || undefined, fbp: attribution.fbp, fbc: attribution.fbc };
    if (email) user.em = [sha(email)];
    if (phone) user.ph = [sha(String(phone).replace(/\D/g, ''))];
    if (firstName) user.fn = [sha(firstName)];
    if (lastName) user.ln = [sha(lastName)];
    Object.keys(user).forEach((k) => (user[k] === undefined || user[k] === '') && delete user[k]);
    const body = { data: [{ event_name: name, event_time: Math.floor(Date.now() / 1000), event_id: eventId || attribution.eventId, event_source_url: attribution.url, action_source: 'website', user_data: user, custom_data: custom }] };
    if (testCode) body.test_event_code = testCode;
    const res = await fetch(`https://graph.facebook.com/v21.0/${pid}/events?access_token=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { console.error('Meta CAPI error', res.status, j?.error?.message); return { error: j?.error?.message || `Meta returned ${res.status}` }; }
    return { ok: true, received: j.events_received };
  } catch (e) { console.error('Meta CAPI failed:', e.message); return { error: e.message }; }
}

// Used by the admin "send test event" button (always sends, using the test event code if set).
export async function capiTest(testCode) {
  if (!(await capiConfigured())) return { error: 'Add the Pixel ID and the Conversions API token in Settings first.' };
  try {
    const [pid, token, envCode] = await Promise.all([getPixelId(), capiToken(), testEventCode()]);
    const body = { data: [{ event_name: 'PageView', event_time: Math.floor(Date.now() / 1000), event_id: `test-${Date.now()}`, action_source: 'website', event_source_url: process.env.CLIENT_URL || 'http://localhost:5173', user_data: { client_user_agent: 'Pawvilla admin test', client_ip_address: '203.0.113.1' } }], ...(testCode || envCode ? { test_event_code: testCode || envCode } : {}) };
    const res = await fetch(`https://graph.facebook.com/v21.0/${pid}/events?access_token=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    const j = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, received: j.events_received } : { error: j?.error?.message || `Meta returned ${res.status}` };
  } catch (e) { return { error: e.message }; }
}
