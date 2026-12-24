import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import { Logo } from '../components/Layout';
import GoogleButton from '../components/GoogleButton';
import { request, money } from '../lib/api';
import { useAuth } from '../lib/auth';
import { brand } from '../lib/brand';
import { pixel } from '../lib/meta';

function strength(p) {
  let s = 0;
  if (p.length >= 10) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

/* ---------- Login / Sign up ---------- */
export function Auth({ mode = 'login' }) {
  const register = mode === 'register';
  const { setUser } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || '/account';
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '' });
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const s = useMemo(() => strength(form.password), [form.password]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = register ? form : { email: form.email, password: form.password };
      const res = await request(`/auth/${register ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(body) });
      if (register) pixel('CompleteRegistration', { status: true });
      setUser(res.data.user); nav(from, { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  const perks = register
    ? [['fa-heart', 'Save the pets you love'], ['fa-comments', 'Track every enquiry in one place'], ['fa-bell', 'Hear about new arrivals first']]
    : [['fa-heart', 'Your saved pets are waiting'], ['fa-inbox', 'Pick up your conversations'], ['fa-user-gear', 'Manage your details']];

  return (
    <section className="auth-page">
      <aside className="auth-aside">
        <Logo light />
        <div className="aside-copy">
          <h2>{register ? 'Join a community of pet lovers' : 'Welcome back'}</h2>
          <p>{register ? 'Create your free account and start your search today.' : 'Sign in to continue your search.'}</p>
          <ul>{perks.map(([ic, t]) => <li key={t}><span><i className={`fa-solid ${ic}`} /></span>{t}</li>)}</ul>
        </div>
        <small>© {new Date().getFullYear()} {brand.name}</small>
      </aside>
      <div className="auth-main">
        <div className="auth-box rise">
          <h1>{register ? 'Create your account' : 'Sign in'}</h1>
          <p className="muted">{register ? 'It only takes a minute.' : 'Enter your details to access your account.'}</p>
          <GoogleButton label={register ? 'signup_with' : 'signin_with'} onSuccess={(u) => { setUser(u); nav(from, { replace: true }); }} />
          <div className="or-divider"><span>or continue with email</span></div>
          <form className="form-stack" onSubmit={submit}>
            {register && (
              <div className="two-col">
                <label className="field">First name<span className="input-wrap"><i className="fa-regular fa-user" /><input required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} /></span></label>
                <label className="field">Last name<span className="input-wrap"><i className="fa-regular fa-user" /><input required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} /></span></label>
              </div>
            )}
            <label className="field">Email address<span className="input-wrap"><i className="fa-regular fa-envelope" /><input type="email" required autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></span></label>
            <label className="field">
              <span className="field-row">Password{!register && <Link to="/forgot-password" className="small">Forgot password?</Link>}</span>
              <span className="input-wrap"><i className="fa-solid fa-lock" />
                <input type={show ? 'text' : 'password'} required minLength={register ? 10 : 1} autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
                <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><i className={`fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}`} /></button>
              </span>
              {register && form.password && (<><span className={`pw-meter s${s}`}><i /><i /><i /><i /></span><small className="muted">{['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][s]}. Use 10+ characters with upper and lower case, a number and a symbol.</small></>)}
            </label>
            {register && <label className="check"><input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I agree to the <Link to="/terms">terms</Link> and <Link to="/privacy">privacy notice</Link>.</label>}
            {error && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {error}</p>}
            <button disabled={busy} className="btn btn-primary btn-block btn-lg">{busy ? 'Please wait' : register ? 'Create account' : 'Sign in'}</button>
          </form>
          <p className="auth-switch">{register ? 'Already have an account?' : 'New here?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
        </div>
      </div>
    </section>
  );
}

/* ---------- Account area ---------- */
export function AccountShell() {
  const { user, ready, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  if (!ready) return <div className="page-loading"><span className="spinner" /> Loading</div>;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  const links = [['/account', 'Overview', 'fa-table-columns', true], ['/account/saved', 'Saved pets', 'fa-heart'], ['/account/orders', 'Orders', 'fa-bag-shopping'], ['/account/enquiries', 'Enquiries', 'fa-inbox'], ['/account/profile', 'Profile', 'fa-user-gear']];
  return (
    <section className="section tight account-bg"><div className="container account-layout">
      <aside className="account-side">
        <div className="who"><span className="avatar lg">{(user.firstName || user.email)[0].toUpperCase()}</span><div><b>{user.firstName} {user.lastName}</b><small>{user.email}</small></div></div>
        <nav>{links.map(([to, t, ic, end]) => <NavLink key={to} to={to} end={end}><i className={`fa-solid ${ic}`} /> {t}</NavLink>)}
          {['ADMIN', 'STAFF'].includes(user.role) && <Link to="/admin"><i className="fa-solid fa-gauge" /> Admin dashboard</Link>}
          <button onClick={async () => { await logout(); nav('/'); }}><i className="fa-solid fa-arrow-right-from-bracket" /> Sign out</button></nav>
      </aside>
      <div className="account-content"><Outlet /></div>
    </div></section>
  );
}

export function Account() {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ saved: '–', enq: '–', ord: '–' });
  useEffect(() => {
    Promise.all([request('/me/favourites'), request('/me/enquiries'), request('/me/orders')]).then(([a, b, c]) => setCounts({ saved: a.data.length, enq: b.data.length, ord: c.data.length })).catch(() => {});
  }, []);
  return (
    <>
      <div className="panel hello"><h1>Hello, {user.firstName || 'there'}</h1><p className="muted">Here is a quick look at your account.</p></div>
      <div className="stat-grid">
        <Link to="/account/saved" className="stat-card"><span className="stat-ic"><i className="fa-solid fa-heart" /></span><strong>{counts.saved}</strong><span>Saved pets</span></Link>
        <Link to="/account/enquiries" className="stat-card"><span className="stat-ic"><i className="fa-solid fa-inbox" /></span><strong>{counts.enq}</strong><span>Enquiries</span></Link>
        <Link to="/account/orders" className="stat-card"><span className="stat-ic"><i className="fa-solid fa-bag-shopping" /></span><strong>{counts.ord}</strong><span>Orders</span></Link>
      </div>
    </>
  );
}

export function Saved() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/me/favourites').then((x) => setRows(x.data)).catch((e) => setError(e.message)); }, []);
  return (
    <div className="panel"><h1 className="h2">Saved pets</h1>
      {error ? <p className="form-error">{error}</p> : !rows ? <p className="muted">Loading</p> : rows.length
        ? <div className="listing-grid two">{rows.map((x) => <ListingCard key={x.id} item={x.listing} savedInitially />)}</div>
        : <div className="empty-state flat"><span className="empty-icon"><i className="fa-regular fa-heart" /></span><h2>Nothing saved yet</h2><p>Tap the heart on any listing to keep it here.</p><Link to="/pets" className="btn btn-primary">Browse pets</Link></div>}
    </div>
  );
}

export function Enquiries() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/me/enquiries').then((x) => setRows(x.data)).catch((e) => setError(e.message)); }, []);
  return (
    <div className="panel"><h1 className="h2">Your enquiries</h1>
      {error ? <p className="form-error">{error}</p> : !rows ? <p className="muted">Loading</p> : rows.length
        ? <div className="table-wrap"><table><thead><tr><th>Pet</th><th>Message</th><th>Status</th><th>Sent</th></tr></thead><tbody>{rows.map((x) => <tr key={x.id}><td><b>{x.listing?.title || 'General enquiry'}</b></td><td>{x.message.slice(0, 70)}{x.message.length > 70 ? '…' : ''}</td><td><span className={`status status-${x.status.toLowerCase()}`}>{x.status.replace('_', ' ')}</span></td><td>{new Date(x.createdAt).toLocaleDateString('en-GB')}</td></tr>)}</tbody></table></div>
        : <div className="empty-state flat"><span className="empty-icon"><i className="fa-regular fa-comments" /></span><h2>No enquiries yet</h2><p>When you message a seller, the conversation is listed here.</p></div>}
    </div>
  );
}

export function Orders() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { request('/me/orders').then((x) => setRows(x.data)).catch((e) => setError(e.message)); }, []);
  return (
    <div className="panel"><h1 className="h2">Your orders</h1>
      {error ? <p className="form-error">{error}</p> : !rows ? <p className="muted">Loading</p> : rows.length
        ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Pet</th><th>Paid</th><th>Method</th><th>Status</th><th>Date</th></tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><b>{o.reference}</b></td><td>{o.listing?.title}</td><td>{money(o.amountPence / 100, o.currency, 2)}<small>{o.plan === 'full' ? 'In full' : 'Deposit'}</small></td><td><i className={o.method === 'CARD' ? 'fa-regular fa-credit-card' : 'fa-brands fa-bitcoin'} /> {o.method === 'CARD' ? 'Card' : 'Bitcoin'}</td><td><span className={`status status-${o.status === 'PAID' ? 'published' : 'pending'}`}>{o.status}</span></td><td>{new Date(o.createdAt).toLocaleDateString('en-GB')}</td></tr>)}</tbody></table></div>
        : <div className="empty-state flat"><span className="empty-icon"><i className="fa-solid fa-bag-shopping" /></span><h2>No orders yet</h2><p>When you reserve or buy a pet, your receipt appears here.</p><Link to="/pets" className="btn btn-primary">Browse pets</Link></div>}
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ firstName: user.firstName || '', lastName: user.lastName || '', phone: '' });
  const [msg, setMsg] = useState({ ok: '', err: '' });
  useEffect(() => { request('/me').then((x) => setF((p) => ({ ...p, phone: x.data.user.phone || '' }))).catch(() => {}); }, []);
  async function save(e) {
    e.preventDefault(); setMsg({ ok: '', err: '' });
    try { const r = await request('/me', { method: 'PATCH', body: JSON.stringify(f) }); setUser(r.data.user); setMsg({ ok: 'Your details have been updated.', err: '' }); }
    catch (err) { setMsg({ ok: '', err: err.message }); }
  }
  return (
    <div className="panel"><h1 className="h2">Profile</h1>
      <form className="form-stack" onSubmit={save}>
        <div className="two-col"><label className="field">First name<input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></label><label className="field">Last name<input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></label></div>
        <label className="field">Email address<input value={user.email} disabled /></label>
        <label className="field">Phone<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        {msg.ok && <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> {msg.ok}</p>}
        {msg.err && <p className="form-error">{msg.err}</p>}
        <div><button className="btn btn-primary">Save changes</button></div>
      </form>
    </div>
  );
}
