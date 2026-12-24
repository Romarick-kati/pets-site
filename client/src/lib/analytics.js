// Cookie-free analytics: sends a tiny event to our own API. Nothing is sent for admin pages
// or when the browser has Do Not Track switched on.
import { API } from './api';
import { utm } from './meta';

function send(body) {
  try {
    if (navigator.doNotTrack === '1' || window.location.pathname.startsWith('/admin')) return;
    fetch(`${API}/analytics/collect`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, utm: utm() }), keepalive: true, credentials: 'omit' }).catch(() => {});
  } catch { /* analytics must never break the page */ }
}
let lastPath = '';
export function trackPageview(path) {
  if (path === lastPath) return; // ignore double-fires
  lastPath = path;
  send({ type: 'pageview', path, referrer: document.referrer });
}
export const trackClick = (label) => send({ type: 'click', path: window.location.pathname, label });
