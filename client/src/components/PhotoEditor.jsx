import { useCallback, useEffect, useRef, useState } from 'react';

const ASPECTS = [['Card 4:3', 4 / 3], ['Square', 1], ['Portrait', 3 / 4], ['Wide 16:9', 16 / 9], ['Banner 4:1', 4], ['Original', 0]];
const rad = (d) => (d * Math.PI) / 180;

// Crop, zoom, rotate and straighten a photo, then export it as a compressed JPEG file.
export default function PhotoEditor({ src, name = 'photo', file, step = '', inline = false, lockAspect = null, startAspect = null, outSize = 1600, applyLabel = 'Use this photo', skipLabel = 'Use without editing', title = 'Edit photo', onApply, onSkip, onCancel }) {
  const [img, setImg] = useState(null);
  const [error, setError] = useState('');
  const [ai, setAi] = useState(lockAspect ?? startAspect ?? 0);
  const root = useRef(null);
  const [quarter, setQuarter] = useState(0);
  const [fine, setFine] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const canvas = useRef(null);
  const drag = useRef(null);
  useEffect(() => { if (inline) root.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [inline]);

  useEffect(() => {
    const im = new Image();
    if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
    im.onload = () => setImg(im);
    im.onerror = () => setError('This photo could not be opened. Try another file.');
    im.src = src;
  }, [src]);

  const iw = img?.naturalWidth || 1, ih = img?.naturalHeight || 1;
  const theta = quarter * 90 + fine;
  const origAspect = quarter % 2 ? ih / iw : iw / ih;
  const aspect = ASPECTS[ai][1] || origAspect;
  const maxW = Math.min(480, (typeof window !== 'undefined' ? window.innerWidth : 480) - 56), maxH = 360;
  const W = aspect >= maxW / maxH ? maxW : maxH * aspect, H = aspect >= maxW / maxH ? maxW / aspect : maxH;
  const c = Math.abs(Math.cos(rad(theta))), s_ = Math.abs(Math.sin(rad(theta)));
  const base = Math.max((W * c + H * s_) / iw, (W * s_ + H * c) / ih); // smallest scale that still covers the frame
  const scale = base * zoom;

  // Is every corner of the crop frame still inside the picture for this offset?
  const valid = useCallback((ox, oy) => {
    const cs = Math.cos(rad(theta)), sn = Math.sin(rad(theta));
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => {
      const px = (sx * W) / 2 - ox, py = (sy * H) / 2 - oy;
      const x = (px * cs + py * sn) / scale, y = (-px * sn + py * cs) / scale;
      return Math.abs(x) <= iw / 2 + 0.5 && Math.abs(y) <= ih / 2 + 0.5;
    });
  }, [theta, W, H, scale, iw, ih]);

  // Keep the picture covering the frame after zoom / rotate / ratio changes.
  useEffect(() => {
    if (!img || valid(off.x, off.y)) return;
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i += 1) { const m = (lo + hi) / 2; if (valid(off.x * m, off.y * m)) lo = m; else hi = m; }
    setOff({ x: off.x * lo, y: off.y * lo });
  }, [img, valid, off]);

  useEffect(() => {
    const cv = canvas.current; if (!cv || !img) return;
    cv.width = Math.round(W * 2); cv.height = Math.round(H * 2); // 2x for sharpness on phones
    const g = cv.getContext('2d'); g.fillStyle = '#e9edea'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.translate(W / 2 + off.x, H / 2 + off.y); g.rotate(rad(theta)); g.scale(scale, scale); g.drawImage(img, -iw / 2, -ih / 2);
  }, [img, W, H, off, theta, scale, iw, ih]);

  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y }; };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const nx = d.ox + e.clientX - d.x, ny = d.oy + e.clientY - d.y;
    if (valid(nx, ny)) setOff({ x: nx, y: ny }); else if (valid(nx, off.y)) setOff({ x: nx, y: off.y }); else if (valid(off.x, ny)) setOff({ x: off.x, y: ny });
  };
  const up = () => { drag.current = null; };
  const wheel = (e) => { e.preventDefault(); setZoom((z) => Math.min(4, Math.max(1, +(z - e.deltaY * 0.002).toFixed(2)))); };
  const reset = () => { setQuarter(0); setFine(0); setZoom(1); setOff({ x: 0, y: 0 }); setAi(lockAspect ?? 0); };

  function exportFile(keepOriginalFraming = false) {
    return new Promise((resolve) => {
      const long = outSize; const w = keepOriginalFraming ? iw : W, h = keepOriginalFraming ? ih : H;
      const f = Math.min(1, long / Math.max(iw, ih));
      const k = keepOriginalFraming ? f : long / Math.max(W, H);
      const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      if (keepOriginalFraming) g.drawImage(img, 0, 0, cv.width, cv.height);
      else { g.translate(cv.width / 2 + off.x * k, cv.height / 2 + off.y * k); g.rotate(rad(theta)); g.scale(scale * k, scale * k); g.drawImage(img, -iw / 2, -ih / 2); }
      cv.toBlob((b) => resolve(new File([b], `${name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', 0.9);
    });
  }
  const apply = async () => onApply(await exportFile(false));
  const skip = async () => {
    if (file && file.size <= 4 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type)) return onSkip(file);
    onSkip(await exportFile(true)); // too big or an unusual format: shrink it without cropping
  };

  return (
    <div className={inline ? 'pe-wrap' : 'pe-back'} {...(inline ? {} : { role: 'dialog', 'aria-modal': 'true', 'aria-label': title })}>
      <div className={`pe${inline ? ' pe-inline' : ''}`} ref={root}>
        <div className="pe-head"><h3>{title} {step && <small>{step}</small>}</h3><button type="button" className="icon-btn" onClick={onCancel} aria-label="Discard this photo"><i className="fa-solid fa-xmark" /></button></div>
        {error ? <p className="form-error">{error}</p> : (
          <>
            <div className="pe-stage" style={{ width: W, height: H }} onWheel={wheel}>
              <canvas ref={canvas} style={{ width: W, height: H }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
              {!img && <span className="spinner" />}
            </div>
            <p className="pe-hint"><i className="fa-solid fa-hand" /> Drag the photo to move it. Use the sliders to zoom and straighten.</p>
            {lockAspect === null && <div className="pe-row pe-aspects">{ASPECTS.map(([t], i) => <button type="button" key={t} className={`chip${ai === i ? ' on' : ''}`} onClick={() => setAi(i)}>{t}</button>)}</div>}
            <div className="pe-row"><label><i className="fa-solid fa-magnifying-glass-minus" /><input type="range" min="1" max="4" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" /><i className="fa-solid fa-magnifying-glass-plus" /></label><b>{Math.round(zoom * 100)}%</b></div>
            <div className="pe-row"><label><i className="fa-solid fa-ruler" /><input type="range" min="-15" max="15" step="0.5" value={fine} onChange={(e) => setFine(Number(e.target.value))} aria-label="Straighten" /><span className="pe-lab">Straighten</span></label><b>{fine}°</b></div>
            <div className="pe-row pe-tools">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuarter((q) => q - 1)}><i className="fa-solid fa-rotate-left" /> Rotate left</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setQuarter((q) => q + 1)}><i className="fa-solid fa-rotate-right" /> Rotate right</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={reset}><i className="fa-solid fa-arrows-rotate" /> Reset</button>
            </div>
          </>
        )}
        <div className="pe-foot">
          <button type="button" className="btn btn-outline" onClick={onCancel}>Discard</button>
          {!error && skipLabel && <button type="button" className="btn btn-outline" onClick={skip} disabled={!img}>{skipLabel}</button>}
          {!error && <button type="button" className="btn btn-primary" onClick={apply} disabled={!img}><i className="fa-solid fa-check" /> {applyLabel}</button>}
        </div>
      </div>
    </div>
  );
}
