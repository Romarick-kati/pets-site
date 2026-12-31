import { useEffect, useRef, useState } from 'react';
import AdSenseSlot from './AdSenseSlot';
import { API, mediaUrl, request } from '../lib/api';

const ping = (id, what) => { try { fetch(`${API}/ads/${id}/${what}`, { method: 'POST', keepalive: true, credentials: 'omit' }).catch(() => {}); } catch { /* never break the page */ } };

// The ad itself (also used for the live preview in the admin, where nothing is counted).
export function AdCard({ ad, preview = false }) {
  const box = useRef(null);
  const seen = useRef(false);
  useEffect(() => {
    if (preview || !ad.id || !box.current || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !seen.current) { seen.current = true; ping(ad.id, 'impression'); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(box.current); return () => io.disconnect();
  }, [ad.id, preview]);
  const click = () => { if (!preview) ping(ad.id, 'click'); };
  const link = ad.linkUrl && !preview ? { href: ad.linkUrl, target: '_blank', rel: 'sponsored noopener noreferrer', onClick: click } : null;
  // Only the picture is wrapped in a link; buttons and headlines carry their own link, so links are never nested.
  const Pic = ({ children }) => (link ? <a className="ad-media" aria-label={ad.headline || 'Open the sponsor link'} {...link}>{children}</a> : <div className="ad-media">{children}</div>);
  const video = ad.videoEmbed
    ? <div className="ad-video"><iframe src={ad.videoEmbed} title={ad.headline || 'Sponsored video'} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
    : ad.videoSrc ? <div className="ad-video"><video controls playsInline preload="metadata" src={mediaUrl(ad.videoSrc)} /></div> : null;
  const cta = ad.buttonLabel && ad.linkUrl && (preview ? <span className="btn btn-accent btn-sm">{ad.buttonLabel}</span> : <a className="btn btn-accent btn-sm" href={ad.linkUrl} target="_blank" rel="sponsored noopener noreferrer" onClick={click}>{ad.buttonLabel} <i className="fa-solid fa-arrow-up-right-from-square" /></a>);
  const caption = (ad.headline || ad.body || cta) && (
    <div className="ad-copy">
      {ad.headline && <h3>{ad.headline}</h3>}{ad.body && <p>{ad.body}</p>}{cta}
    </div>
  );
  return (
    <aside ref={box} className={`ad-card ad-${String(ad.kind).toLowerCase()} ad-theme-${ad.theme || 'green'}`} aria-label="Sponsored">
      <span className="ad-label">Sponsored</span>
      {ad.kind === 'IMAGE' && ad.imageUrl && <><Pic><img src={mediaUrl(ad.imageUrl)} alt={ad.headline || 'Sponsored'} loading="lazy" /></Pic>{caption}</>}
      {ad.kind === 'VIDEO' && <>{video}{caption}</>}
      {ad.kind === 'TEXT' && <div className="ad-text">{caption}</div>}
    </aside>
  );
}

// A place on the website where ads can appear. Your own ad first, then Google AdSense if you set it up,
// otherwise nothing at all (no empty space).
export default function AdSlot({ placement }) {
  const [state, setState] = useState({ done: false, ad: null });
  useEffect(() => {
    let on = true;
    request(`/ads?placement=${placement}`).then((x) => on && setState({ done: true, ad: x.data })).catch(() => on && setState({ done: true, ad: null }));
    return () => { on = false; };
  }, [placement]);
  if (!state.done) return null;
  return <div className="ad-slot" data-placement={placement}>{state.ad ? <AdCard ad={state.ad} /> : <AdSenseSlot placement={placement} />}</div>;
}
