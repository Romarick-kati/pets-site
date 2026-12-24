import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fortawesome/fontawesome-free/css/all.min.css';
import App from './App';
import './styles.css';
import { captureAttribution, initPixel } from './lib/meta';
import { loadSettings } from './lib/settings';

captureAttribution();
initPixel();

// Google AdSense is only loaded when a real publisher ID is supplied at build time.
const adsenseId = import.meta.env.VITE_GOOGLE_ADSENSE_CLIENT_ID;
if (adsenseId && /^ca-pub-[0-9]+$/.test(adsenseId)) {
  const accountMeta = document.createElement('meta');
  accountMeta.name = 'google-adsense-account';
  accountMeta.content = adsenseId;
  document.head.appendChild(accountMeta);
  const ads = document.createElement('script');
  ads.async = true;
  ads.crossOrigin = 'anonymous';
  ads.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`;
  document.head.appendChild(ads);
}

// Render immediately; runtime settings load in the background so a slow/offline API
// cannot leave the entire public site on a blank screen.
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
loadSettings();
