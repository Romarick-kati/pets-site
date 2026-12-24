import { useEffect, useRef, useState } from 'react';
import { request } from '../lib/api';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// Uses Google Identity Services. The ID token is verified on the server (POST /auth/google).
export default function GoogleButton({ onSuccess, label = 'signin_with' }) {
  const box = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    const init = () => {
      if (!window.google?.accounts?.id || !box.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: async ({ credential }) => {
          try { const res = await request('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }); onSuccess(res.data.user); }
          catch (e) { setError(e.message); }
        },
      });
      window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text: label, width: Math.min(box.current.offsetWidth || 400, 400), logo_alignment: 'center' });
      setReady(true);
    };
    if (window.google?.accounts?.id) return init();
    let s = document.querySelector('script[data-gsi]');
    if (!s) { s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true; s.dataset.gsi = '1'; document.head.appendChild(s); }
    s.addEventListener('load', init);
    return () => s.removeEventListener('load', init);
  }, []);

  if (!CLIENT_ID) {
    return (
      <div>
        <button type="button" className="btn btn-google btn-block btn-lg" onClick={() => setError('Google sign-in is not set up yet. Add VITE_GOOGLE_CLIENT_ID to your .env file.')}>
          <i className="fa-brands fa-google" /> Continue with Google
        </button>
        {error && <p className="form-error" style={{ marginTop: '.7rem' }}>{error}</p>}
      </div>
    );
  }
  return <div><div ref={box} className="gsi-box" />{!ready && <p className="muted small">Loading Google sign-in</p>}{error && <p className="form-error" style={{ marginTop: '.7rem' }}>{error}</p>}</div>;
}
