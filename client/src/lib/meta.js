// Facebook (Meta) Pixel, consent and campaign attribution.
// Nothing from Meta is loaded until the visitor chooses "Accept all" (and never if Do Not Track is on).
let PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID || '';
export const adsOn = () => Boolean(PIXEL_ID);
export const getPixelId = () => PIXEL_ID;
// Called when the admin saves a Pixel ID (or the site settings load).
export function setPixelId(id) { const v = String(id || ''); if (v === PIXEL_ID) return; PIXEL_ID = v; if (v && !ready) { initPixel(); if (ready) pixel('PageView'); } }

const KEY = 'kp-consent'; // 'all' | 'essential' | ''
export const getConsent = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
let ready = false;

export function initPixel() {
  if (!PIXEL_ID || ready || getConsent() !== 'all' || navigator.doNotTrack === '1') return;
  ready = true;
  // Standard Meta Pixel loader
  (function (f, b, e, v) { if (f.fbq) return; const n = (f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }); if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []; const t = b.createElement(e); t.async = true; t.src = v; const s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', PIXEL_ID);
}
// While the visitor has not chosen yet, events for the CURRENT page are held in memory (nothing is sent).
// They are sent if the visitor accepts, and dropped if they decline or move to another page.
let pending = [];
export function setConsent(value) {
  try { localStorage.setItem(KEY, value); } catch { /* storage blocked */ }
  if (value === 'all') {
    initPixel();
    const had = pending.some((p) => p[0] === 'PageView');
    if (!had) pixel('PageView');
    pending.forEach(([e, p, id]) => pixel(e, p, id));
  } else if (ready) { try { window.fbq('consent', 'revoke'); } catch { /* ignore */ } }
  pending = [];
}
export function pixel(event, params, eventId) {
  if (!adsOn()) return;
  if (!ready) {
    if (getConsent() === '') { if (event === 'PageView') pending = []; pending.push([event, params, eventId]); }
    return;
  }
  if (!window.fbq) return;
  try { window.fbq('track', event, params || {}, eventId ? { eventID: eventId } : undefined); } catch { /* never break the page */ }
}

// ---- campaign attribution (UTM tags and fbclid from the ad link), kept for this browser session only ----
const AK = 'kp-attr';
export function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search);
    const map = { source: 'utm_source', medium: 'utm_medium', campaign: 'utm_campaign', content: 'utm_content', term: 'utm_term', fbclid: 'fbclid' };
    const found = {};
    Object.entries(map).forEach(([k, p]) => { if (q.get(p)) found[k] = q.get(p).slice(0, 120); });
    if (!Object.keys(found).length) return;
    if (found.fbclid && !found.source) { found.source = 'facebook'; found.medium = 'paid_social'; }
    sessionStorage.setItem(AK, JSON.stringify(found));
  } catch { /* ignore */ }
}
export const utm = () => { try { return JSON.parse(sessionStorage.getItem(AK) || '{}'); } catch { return {}; } };
const cookie = (n) => document.cookie.split('; ').find((c) => c.startsWith(`${n}=`))?.split('=')[1];
export const newId = () => (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// Sent with enquiries and orders so each lead can be traced to its campaign, and so the
// server can report the same event to Meta (deduplicated by eventId).
export function attribution() {
  const u = { ...utm() };
  const consent = adsOn() && getConsent() === 'all' && navigator.doNotTrack !== '1';
  if (!consent) delete u.fbclid;
  return { ...u, ...(consent ? { fbp: cookie('_fbp'), fbc: cookie('_fbc') || (u.fbclid ? `fb.1.${Date.now()}.${u.fbclid}` : undefined) } : {}), consent, url: window.location.href.split('#')[0], eventId: newId() };
}
