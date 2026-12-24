// Runtime site settings (contact details, social links, ads) managed in Admin > Settings.
// They override the values in brand.js / .env as soon as they load, with no rebuild needed.
import { useSyncExternalStore } from 'react';
import { API, request } from './api';
import { brand } from './brand';
import { setPixelId } from './meta';

let version = 0;
const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = () => { version += 1; listeners.forEach((fn) => fn()); };

export function applySettings(s = {}) {
  if (s.whatsapp) brand.whatsapp = s.whatsapp;
  if (s.phone) brand.phone = s.phone;
  if (s.email) brand.email = s.email;
  if (s.facebook) brand.facebook = s.facebook;
  brand.instagram = s.instagram || brand.instagram;
  brand.youtube = s.youtube || brand.youtube;
  brand.x = s.x || brand.x;
  if (s.metaPixelId) setPixelId(s.metaPixelId);
  notify();
}
// Re-render any component that shows settings-driven values.
export const useSettings = () => useSyncExternalStore(subscribe, () => version);

export function loadSettings(timeoutMs = 1200) {
  const fetchIt = request('/settings/public').then((x) => applySettings(x.data)).catch(() => {});
  return Promise.race([fetchIt, new Promise((r) => setTimeout(r, timeoutMs))]);
}
export { API };
