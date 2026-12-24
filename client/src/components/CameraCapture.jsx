import { useEffect, useRef, useState } from 'react';

// Webcam / phone camera preview with a capture button. Needs https or localhost.
export default function CameraCapture({ onCapture, onClose }) {
  const video = useRef(null);
  const stream = useRef(null);
  const [facing, setFacing] = useState('environment');
  const [err, setErr] = useState('');
  const [ready, setReady] = useState(false);

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => {
    let alive = true; setReady(false); setErr('');
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErr('The camera preview needs a secure page (https or localhost). On a phone, use “Take a photo” instead.'); return; }
      try {
        stop();
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 } }, audio: false });
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s; video.current.srcObject = s; await video.current.play(); setReady(true);
      } catch (e) { setErr(e.name === 'NotAllowedError' ? 'Camera access was blocked. Allow the camera in your browser’s address bar and try again.' : e.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera could not be started.'); }
    })();
    return () => { alive = false; stop(); };
  }, [facing]);

  function snap() {
    const v = video.current; const cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight;
    cv.getContext('2d').drawImage(v, 0, 0);
    cv.toBlob((b) => { stop(); onCapture(new File([b], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' })); }, 'image/jpeg', 0.92);
  }
  return (
    <div className="pe-back" role="dialog" aria-modal="true" aria-label="Take a photo">
      <div className="pe">
        <div className="pe-head"><h3>Take a photo</h3><button type="button" className="icon-btn" onClick={() => { stop(); onClose(); }} aria-label="Close camera"><i className="fa-solid fa-xmark" /></button></div>
        {err ? <p className="form-error"><i className="fa-solid fa-circle-exclamation" /> {err}</p> : <div className="cam-stage"><video ref={video} playsInline muted />{!ready && <span className="spinner" />}</div>}
        <div className="pe-foot">
          <button type="button" className="btn btn-outline" onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))} disabled={Boolean(err)}><i className="fa-solid fa-camera-rotate" /> Switch camera</button>
          <button type="button" className="btn btn-primary" onClick={snap} disabled={!ready}><i className="fa-solid fa-camera" /> Capture</button>
        </div>
      </div>
    </div>
  );
}
