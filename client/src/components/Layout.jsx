import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { brand, whatsappLink } from '../lib/brand';
import { request } from '../lib/api';
import { useAuth, useReveal } from '../lib/auth';
import { countries } from '../lib/countries';
import { useRegion } from '../lib/region';
import { trackClick, trackPageview } from '../lib/analytics';
import { adsOn, attribution, getConsent, pixel, setConsent } from '../lib/meta';
import { useSettings } from '../lib/settings';
import Avatar from './Avatar';
import AdSlot from './AdSlot';
import { useTheme, useLanguage } from '../lib/preferences';

const nav = [
  ['Find a pet', '/pets'],
  ['Breeds', '/breeds'],
  ['Find your match', '/match'],
  ['Sell a pet', '/sell'],
  ['Help', '/help'],
  ['Journal', '/blog'],
];

export function RegionPicker() {
  const { region, setRegion } = useRegion();
  const [open, setOpen] = useState(false);
  const cur = countries.find((c) => c.code === region);
  useEffect(() => {
    const close = (e) => { if (!e.target.closest?.('.region')) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  return (
    <div className="region">
      <button className="region-btn" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}>
        <i className="fa-solid fa-globe" /> <span>{cur ? cur.code : 'All'}</span> <i className="fa-solid fa-chevron-down caret" />
      </button>
      {open && (
        <ul className="region-menu" role="listbox">
          <li><button className={!region ? 'on' : ''} onClick={() => { setRegion(''); setOpen(false); }}>All countries</button></li>
          {countries.map((c) => <li key={c.code}><button className={region === c.code ? 'on' : ''} onClick={() => { setRegion(c.code); setOpen(false); }}><b>{c.code}</b> {c.name} <small>{c.currency}</small></button></li>)}
        </ul>
      )}
    </div>
  );
}

export function CookieBanner() {
  useSettings();
  const [show, setShow] = useState(() => !getConsent());
  useEffect(() => { const h = () => setShow(true); window.addEventListener('open-consent', h); return () => window.removeEventListener('open-consent', h); }, []);
  if (!show) return null;
  const choose = (v) => { setConsent(v); setShow(false); };
  return (
    <div className="cookie" role="dialog" aria-label="Cookie notice">
      <i className="fa-solid fa-cookie-bite" />
      {adsOn()
        ? <p>We use one essential cookie to keep you signed in. With your OK, we also use Meta (Facebook) cookies to measure our adverts and show relevant ones. <Link to="/cookies">Learn more</Link></p>
        : <p>We only use one essential cookie to keep you signed in. No tracking or advertising cookies. <Link to="/cookies">Learn more</Link></p>}
      <div className="cookie-btns">
        {adsOn() && <button className="btn btn-outline-light btn-sm" onClick={() => choose('essential')}>Essential only</button>}
        <button className="btn btn-primary btn-sm" onClick={() => choose(adsOn() ? 'all' : 'essential')}>{adsOn() ? 'Accept all' : 'Got it'}</button>
      </div>
    </div>
  );
}

export function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', email: '', message: '', consent: false });
  const [st, setSt] = useState({ done: false, err: '', busy: false });
  useEffect(() => { const h = () => setOpen(true); window.addEventListener('open-chat', h); return () => window.removeEventListener('open-chat', h); }, []);
  useEffect(() => { if (user) setF((x) => ({ ...x, name: x.name || `${user.firstName} ${user.lastName}`.trim(), email: x.email || user.email })); }, [user]);
  async function send(e) {
    e.preventDefault(); setSt({ done: false, err: '', busy: true });
    try { const att = attribution(); await request('/contact', { method: 'POST', body: JSON.stringify({ ...f, message: `Chat question: ${f.message}`, attribution: att }) }); pixel('Lead', { content_name: 'chat' }, att.eventId); setSt({ done: true, err: '', busy: false }); setF((x) => ({ ...x, message: '', consent: false })); }
    catch (err) { setSt({ done: false, err: err.message, busy: false }); }
  }
  return (
    <>
      {open && (
        <div className="chat-panel" role="dialog" aria-label="Ask a question">
          <div className="chat-head"><span className="fc-icon"><i className="fa-solid fa-headset" /></span><div><b>Ask a specialist</b><small>We reply {brand.hours.toLowerCase()}</small></div><button onClick={() => setOpen(false)} aria-label="Close chat"><i className="fa-solid fa-xmark" /></button></div>
          {st.done ? <div className="chat-body"><p className="form-success"><i className="fa-solid fa-circle-check" /> Thanks, we have your message and will reply by email.</p><button className="btn btn-outline btn-sm" onClick={() => setSt({ done: false, err: '', busy: false })}>Ask another question</button></div> : (
            <form className="chat-body" onSubmit={send}>
              <p className="muted small">Questions about a pet, payments or delivery? Send us a message.</p>
              <input required minLength="2" placeholder="Your name" aria-label="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              <input required type="email" placeholder="Email address" aria-label="Email address" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              <textarea required minLength="10" rows="3" placeholder="How can we help?" aria-label="Message" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
              <label className="check"><input type="checkbox" required checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> I agree to be contacted about this message.</label>
              {st.err && <p className="form-error">{st.err}</p>}
              <button className="btn btn-primary btn-block" disabled={st.busy}>{st.busy ? 'Sending' : 'Send message'} <i className="fa-solid fa-paper-plane" /></button>
            </form>
          )}
        </div>
      )}
      <button className={`chat-fab${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-label={open ? 'Close chat' : 'Open chat'}><i className={`fa-solid ${open ? 'fa-xmark' : 'fa-comment-dots'}`} /></button>
    </>
  );
}

export function WhatsAppFab() {
  useSettings();
  const click = (e) => {
    e.preventDefault();
    const pet = document.body.dataset.pet;
    const text = pet ? `Hi Pawvilla, I'm interested in ${pet}: ${window.location.href}` : 'Hi Pawvilla, I have a question.';
    window.open(whatsappLink(text), '_blank', 'noopener,noreferrer');
  };
  return <a className="wa-fab" data-track="whatsapp" href={whatsappLink('Hi Pawvilla, I have a question.')} onClick={click} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"><i className="fa-brands fa-whatsapp" /><span>WhatsApp</span></a>;
}

function ToTop() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(window.scrollY > 700); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  return <button className={`to-top${on ? ' show' : ''}`} aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><i className="fa-solid fa-arrow-up" /></button>;
}

export function Logo({ light }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} to="/" aria-label={`${brand.name} home`}>
      <img className="brand-logo" src="/logo.png" alt={brand.name} width="180" height="56" style={{ aspectRatio: "900 / 281" }} />
    </Link>
  );
}

function DisplayPreferences() {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  return <div className="display-preferences" aria-label="Display preferences">
    <button className="icon-btn preference-theme" type="button" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
      <i className={`fa-solid ${theme === 'light' ? 'fa-moon' : 'fa-sun'}`} />
    </button>
    <label className="language-choice"><i className="fa-solid fa-language" /><select aria-label="Language" value={language} onChange={e => setLanguage(e.target.value)}><option value="en">EN</option><option value="fr">FR</option></select></label>
  </div>;
}

export function Layout() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, logout } = useAuth();
  useSettings();
  const { pathname } = useLocation();
  const go = useNavigate();
  useReveal(pathname);
  useEffect(() => { trackPageview(pathname); pixel('PageView'); }, [pathname]);
  useEffect(() => {
    const h = (e) => { const el = e.target.closest?.('[data-track]'); if (el) { trackClick(el.dataset.track); if (el.dataset.track.startsWith('whatsapp')) pixel('Contact', { content_name: 'whatsapp' }); } };
    document.addEventListener('click', h);
    return () => document.removeEventListener('click', h);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); setOpen(false); }, [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; }, [open]);

  return (
    <>
      <div className="topbar">
        <div className="container topbar-in">
          <span><i className="fa-solid fa-globe" /> <span className="tb-long">Pet lovers in the UK, Ireland, USA, Canada, Australia and more · </span>Secure card and Bitcoin payments</span>
          <span className="topbar-right">
            <a href={`mailto:${brand.email}`}><i className="fa-regular fa-envelope" /> {brand.email}</a>
            <a href={`tel:${brand.phone.replace(/\s/g, '')}`}><i className="fa-solid fa-phone" /> {brand.phone}</a>
          </span>
        </div>
      </div>
      <header className={`site-header${scrolled ? ' scrolled' : ''}`}>
        <div className="container header-in">
          <Logo />
          <nav className="main-nav" aria-label="Main">
            {nav.map(([t, p]) => <NavLink key={p} to={p}>{t}</NavLink>)}
          </nav>
          <div className="header-actions">
            <RegionPicker />
            <DisplayPreferences />
            <Link className="icon-btn" to="/account/saved" aria-label="Saved pets"><i className="fa-regular fa-heart" /></Link>
            {user ? (
              <>
                {['ADMIN', 'STAFF'].includes(user.role) && <Link className="btn btn-accent btn-sm" to="/admin"><i className="fa-solid fa-gauge-high" /> Dashboard</Link>}
                <Link className="btn btn-outline btn-sm acct-btn" to="/account"><Avatar user={user} size={26} /> {user.firstName || 'Account'}</Link>
                <button className="icon-btn" aria-label="Sign out" onClick={async () => { await logout(); go('/'); }}><i className="fa-solid fa-arrow-right-from-bracket" /></button>
              </>
            ) : (
              <>
                <Link className="link-plain" to="/login">Sign in</Link>
                <Link className="btn btn-primary btn-sm" to="/register">Create account</Link>
              </>
            )}
          </div>
          <a className="call-pill" href={`tel:${brand.phone.replace(/\s/g, '')}`}><span>{brand.hours.replace('Daily, ', '')}</span><b><i className="fa-solid fa-phone" /> Call Us</b></a>
          <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
            <i className={`fa-solid ${open ? 'fa-xmark' : 'fa-bars'}`} />
          </button>
        </div>
      </header>
      <div className={`drawer${open ? ' open' : ''}`}>
        {nav.map(([t, p]) => <NavLink key={p} to={p}>{t}<i className="fa-solid fa-chevron-right" /></NavLink>)}
        <div className="drawer-actions">
          <RegionPicker />
          <DisplayPreferences />
          {user
            ? <><Link className="btn btn-primary btn-block" to="/account">My account</Link><button className="btn btn-outline btn-block" onClick={async () => { await logout(); go('/'); }}>Sign out</button></>
            : <><Link className="btn btn-primary btn-block" to="/register">Create account</Link><Link className="btn btn-outline btn-block" to="/login">Sign in</Link></>}
        </div>
      </div>
      <main><Outlet />{!/^\/(checkout|login|register|forgot-password|account)/.test(pathname) && <div className="container"><AdSlot key={pathname} placement="SITE_BOTTOM" /></div>}</main>
      <Footer />
      <ToTop />
      <WhatsAppFab />
      <CookieBanner />
    </>
  );
}

export function Footer() {
  useSettings();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-about">
          <Logo light />
          <p>A trusted place to meet your next companion, with clear information and real conversations at every step.</p>
          <div className="social">
            {[['facebook-f', brand.facebook, 'Facebook'], ['whatsapp', whatsappLink('Hi Pawvilla, I have a question.'), 'WhatsApp'], ['instagram', brand.instagram, 'Instagram'], ['x-twitter', brand.x, 'X'], ['youtube', brand.youtube, 'YouTube']].filter((x) => x[1]).map(([ic, href, label]) => <a key={ic} data-track={ic === 'whatsapp' ? 'whatsapp' : ic === 'facebook-f' ? 'facebook' : ic} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}><i className={`fa-brands fa-${ic}`} /></a>)}
          </div>
        </div>
        <div><h4>Discover</h4><Link to="/pets">Available pets</Link><Link to="/breeds">Breeds and types</Link><Link to="/match">Find your match</Link><Link to="/sell">Sell a pet</Link><Link to="/blog">Journal</Link></div>
        <div><h4>Company</h4><Link to="/about">About us</Link><Link to="/how-it-works">How it works</Link><Link to="/standards">Our standards</Link><Link to="/reviews">Reviews</Link><Link to="/contact">Contact</Link></div>
        <div><h4>Support</h4><Link to="/help">Help centre</Link><Link to="/faq">FAQs</Link><Link to="/safety">Buyer safety</Link><Link to="/health-and-care">Health and care</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div>
        <div className="footer-contact">
          <h4>Get in touch</h4>
          <p><i className="fa-solid fa-location-dot" /> {brand.address}</p>
          <p><i className="fa-solid fa-phone" /> {brand.phone}</p>
          <p><i className="fa-regular fa-envelope" /> <a className="mail-link" href={`mailto:${brand.email}`} data-track="email">{brand.email}</a></p>
          <p><i className="fa-regular fa-clock" /> {brand.hours}</p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {brand.name}. All rights reserved.{adsOn() && <> · <button className="link-foot" onClick={() => window.dispatchEvent(new Event('open-consent'))}>Cookie settings</button></>}</span>
        <span className="pay-icons" role="img" aria-label="Accepted payments: Visa, Mastercard, American Express, Apple Pay, Google Pay and Bitcoin"><i className="fa-brands fa-cc-visa" /><i className="fa-brands fa-cc-mastercard" /><i className="fa-brands fa-cc-amex" /><i className="fa-brands fa-apple-pay" /><i className="fa-brands fa-google-pay" /><i className="fa-brands fa-bitcoin" /></span>
      </div>
    </footer>
  );
}

export function Newsletter() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ done: false, error: '', busy: false });
  async function submit(e) {
    e.preventDefault();
    setState({ done: false, error: '', busy: true });
    try {
      await request('/newsletter', { method: 'POST', body: JSON.stringify({ email, consent: true }) });
      setState({ done: true, error: '', busy: false });
    } catch (err) { setState({ done: false, error: err.message, busy: false }); }
  }
  return (
    <section className="newsletter">
      <div className="container newsletter-in reveal">
        <div>
          <span className="eyebrow eyebrow-light">Newsletter</span>
          <h2>New arrivals and care tips, once a month</h2>
          <p>Join our community of pet owners. No spam, unsubscribe at any time.</p>
        </div>
        {state.done ? (
          <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> Thanks for subscribing. Please check your inbox.</p>
        ) : (
          <form onSubmit={submit}>
            <div className="newsletter-input">
              <input type="email" required placeholder="Your email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button className="btn btn-accent" disabled={state.busy}>{state.busy ? 'Subscribing' : 'Subscribe'}</button>
            </div>
            {state.error && <p className="form-error light">{state.error}</p>}
            <small>By subscribing you agree to our <Link to="/privacy">privacy notice</Link>.</small>
          </form>
        )}
      </div>
    </section>
  );
}
