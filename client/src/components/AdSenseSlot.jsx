import { useEffect, useRef } from 'react';

// Load the official AdSense library once, even when several placements are on the same page.
const loadAdSense = (client) => {
  if (typeof window === 'undefined' || !client) return Promise.resolve();
  const selector = 'script[data-pawvilla-adsense="true"]';
  let script = document.querySelector(selector);
  if (script?.dataset.loaded === 'true') return Promise.resolve();
  if (script) {
    return new Promise((resolve, reject) => {
      script.addEventListener('load', resolve, { once: true });
      script.addEventListener('error', reject, { once: true });
    });
  }
  return new Promise((resolve, reject) => {
    script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.pawvillaAdsense = 'true';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

// Google AdSense, used only when you have no ad of your own for a place. Needs an approved AdSense account and
// an ad-unit ID. If Google does not fill the space, the whole block stays hidden (no blank gap).
export default function AdSenseSlot({ placement = 'HOME_TOP', slot, label = 'Advertisement' }) {
  const ref = useRef(null);
  const client = import.meta.env.VITE_GOOGLE_ADSENSE_CLIENT_ID;
  const slotId = slot || import.meta.env[`VITE_GOOGLE_ADSENSE_SLOT_${placement}`] || import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_HOME;
  const ready = client && /^ca-pub-[0-9]+$/.test(client) && slotId;

  useEffect(() => {
    if (!ready || !ref.current) return undefined;
    let active = true;
    loadAdSense(client).then(() => {
      if (!active || !ref.current || ref.current.dataset.requested === 'true') return;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        ref.current.dataset.requested = 'true';
      } catch { /* blocked, not approved, or the ad unit is unavailable */ }
    }).catch(() => { /* AdSense may be blocked by the browser or network */ });
    return () => { active = false; };
  }, [ready, client, slotId]);

  if (!ready) return null;
  return (
    <aside className="ad-placement" aria-label={label}>
      <small>{label}</small>
      <ins ref={ref} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={client} data-ad-slot={slotId} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
