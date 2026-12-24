import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { request } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    request('/auth/me').then((x) => setUser(x.data?.user || null)).catch(() => {}).finally(() => setReady(true));
  }, []);
  const logout = useCallback(async () => {
    try { await request('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    setUser(null);
  }, []);
  return <Ctx.Provider value={{ user, setUser, ready, logout }}>{children}</Ctx.Provider>;
}

// Fades in elements with .reveal as they scroll into view. Watches the DOM so content that
// arrives later (after an API call) is picked up too, and a failsafe means nothing stays hidden.
export function useReveal(dep) {
  useEffect(() => {
    const show = (el) => el.classList.add('in');
    if (!('IntersectionObserver' in window)) { document.querySelectorAll('.reveal').forEach(show); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    }), { threshold: 0.05, rootMargin: '0px 0px -30px 0px' });
    const scan = () => document.querySelectorAll('.reveal:not(.in):not([data-ro])').forEach((el) => { el.dataset.ro = '1'; io.observe(el); });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    const failsafe = setTimeout(() => document.querySelectorAll('.reveal:not(.in)').forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight + 200) show(el); }), 1800);
    return () => { io.disconnect(); mo.disconnect(); clearTimeout(failsafe); };
  }, [dep]);
}
