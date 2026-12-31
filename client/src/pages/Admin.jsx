import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { API, mediaUrl, money, request } from '../lib/api';
import ListingForm from './AdminListingForm';
import AdsPage from './AdminAds';
import { adsOn, getPixelId } from '../lib/meta';
import { applySettings, useSettings } from '../lib/settings';
import Avatar from '../components/Avatar';
import AvatarUploader from '../components/AvatarUploader';
import PasswordForm from '../components/PasswordForm';
import { ThemeToggle, ThemeSwitch } from '../components/ThemeToggle';
import { Stars } from '../components/Stars';

/* ---------- helpers ---------- */
const Ctx = createContext(null);
const useAdmin = () => useContext(Ctx);
const ago = (d) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const kinds = {
  order: ['fa-bag-shopping', 'blue'], payment: ['fa-circle-dollar-to-slot', 'green'], enquiry: ['fa-inbox', 'amber'], seller: ['fa-store', 'amber'],
  user: ['fa-user-plus', 'green'], login: ['fa-right-to-bracket', 'grey'], security: ['fa-triangle-exclamation', 'red'], review: ['fa-star', 'amber'], newsletter: ['fa-envelope-open-text', 'blue'],
};
const NIcon = ({ type }) => { const [ic, c] = kinds[type] || ['fa-bell', 'grey']; return <span className={`n-ic ${c}`}><i className={`fa-solid ${ic}`} /></span>; };
function device(ua = '') {
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return `${b}${o ? ` on ${o}` : ''}`;
}
// Run a callback when the live stream reports something (type: 'notification' | 'login').
function useLive(type, cb) {
  const ref = useRef(cb); ref.current = cb;
  useEffect(() => { const h = (e) => ref.current(e.detail); window.addEventListener(`admin:${type}`, h); return () => window.removeEventListener(`admin:${type}`, h); }, [type]);
}
function useLoad(path, deps = []) {
  const [state, set] = useState({ data: null, error: '', loading: true, extra: null });
  const load = useCallback(() => request(path).then((x) => set({ data: x.data, extra: x, error: '', loading: false })).catch((e) => set((s) => ({ ...s, error: e.message, loading: false }))), [path]);
  useEffect(() => { load(); }, [load, ...deps]);
  return { ...state, reload: load };
}
const Empty = ({ icon = 'fa-folder-open', text = 'Nothing here yet.' }) => <p className="empty-row"><i className={`fa-regular ${icon}`} /> {text}</p>;
const Head = ({ eyebrow, title, children }) => <div className="ad-head"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div><div className="ad-head-actions">{children}</div></div>;

/* ---------- shell ---------- */
export default function AdminShell() {
  const nav = useNavigate();
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState([]);
  const [unread, setUnread] = useState(0);
  const [live, setLive] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [menu, setMenu] = useState(false);
  const [bell, setBell] = useState(false);

  useEffect(() => {
    request('/auth/me').then((x) => { if (!x.data.user || !['ADMIN', 'STAFF'].includes(x.data.user.role)) nav('/admin/login'); else setUser(x.data.user); }).catch((e) => setError(e.message));
  }, []);

  const refresh = useCallback(() => request('/admin/notifications?limit=40').then((x) => { setNotes(x.data); setUnread(x.unread); }).catch(() => {}), []);
  useEffect(() => {
    if (!user) return undefined;
    refresh();
    const es = new EventSource(`${API}/admin/stream`, { withCredentials: true });
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('notification', (e) => {
      const n = JSON.parse(e.data);
      setNotes((p) => (p.some((x) => x.id === n.id) ? p : [n, ...p].slice(0, 60)));
      setUnread((u) => u + 1);
      setToasts((t) => [...t, n]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== n.id)), 6000);
      window.dispatchEvent(new CustomEvent('admin:notification', { detail: n }));
    });
    es.addEventListener('login', (e) => window.dispatchEvent(new CustomEvent('admin:login', { detail: JSON.parse(e.data) })));
    const poll = setInterval(refresh, 45000); // safety net if the stream is blocked by a proxy
    return () => { es.close(); clearInterval(poll); };
  }, [user, refresh]);

  useEffect(() => {
    const close = (e) => { if (!e.target.closest?.('.bell-wrap')) setBell(false); };
    document.addEventListener('click', close); return () => document.removeEventListener('click', close);
  }, []);

  const markRead = async (ids) => {
    setNotes((p) => p.map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, readAt: n.readAt || new Date().toISOString() } : n)));
    try { const r = await request('/admin/notifications/read', { method: 'POST', body: JSON.stringify(ids === 'all' ? { all: true } : { ids }) }); setUnread(r.data.unread); } catch { refresh(); }
  };
  const ctx = useMemo(() => ({ user, setUser, notes, unread, live, markRead, refresh, setNotes }), [user, notes, unread, live, refresh]);

  if (!user) return <div className="page-loading">{error ? <><i className="fa-solid fa-circle-exclamation" /> {error}</> : <><span className="spinner" /> Checking administrator access</>}</div>;
  if (user.mustChange) return <ForcePassword user={user} onDone={(u) => setUser({ ...user, ...u, mustChange: undefined })} />;
  const admin = user.role === 'ADMIN';
  const links = [['/admin', 'Dashboard', 'fa-gauge-high', true], ['/admin/orders', 'Orders', 'fa-bag-shopping'], ['/admin/listings', 'Listings', 'fa-paw'], ['/admin/enquiries', 'Enquiries', 'fa-inbox'], ['/admin/analytics', 'Analytics', 'fa-chart-line'], ['/admin/ads', 'Ads', 'fa-rectangle-ad'], ['/admin/reviews', 'Reviews', 'fa-star'], ...(admin ? [['/admin/users', 'Users', 'fa-users']] : []), ['/admin/logins', 'Login activity', 'fa-shield-halved'], ['/admin/notifications', 'Notifications', 'fa-bell'], ['/admin/settings', 'Settings', 'fa-gear']];
  const logout = async () => { await request('/auth/logout', { method: 'POST' }).catch(() => {}); nav('/admin/login'); };

  return (
    <Ctx.Provider value={ctx}>
      <div className={`ad${menu ? ' menu-open' : ''}`}>
        <aside className="ad-side">
          <Link to="/" className="logo-pill"><img className="brand-logo" src="/logo.png" alt="Pawvilla" /></Link>
          <small className="admin-tag">Admin console</small>
          <nav onClick={() => setMenu(false)}>
            {links.map(([to, t, ic, end]) => (
              <NavLink key={to} to={to} end={end}><i className={`fa-solid ${ic}`} /> {t}{t === 'Notifications' && unread > 0 && <b className="side-badge">{unread > 99 ? '99+' : unread}</b>}</NavLink>
            ))}
          </nav>
          <div className="side-foot"><Link to="/"><i className="fa-solid fa-arrow-up-right-from-square" /> View website</Link><button onClick={logout}><i className="fa-solid fa-arrow-right-from-bracket" /> Sign out</button></div>
        </aside>
        <div className="ad-scrim" onClick={() => setMenu(false)} />
        <div className="ad-main">
          <header className="ad-top">
            <button className="icon-btn ad-burger" onClick={() => setMenu(!menu)} aria-label="Menu"><i className="fa-solid fa-bars" /></button>
            <span className={`live-pill${live ? ' on' : ''}`} title={live ? 'Receiving updates in real time' : 'Reconnecting, refreshing every 45 seconds'}><i /> {live ? 'Live' : 'Reconnecting'}</span>
            <div className="ad-top-right">
              <ThemeToggle />
              <div className="bell-wrap">
                <button className={`icon-btn bell${unread ? ' ring' : ''}`} onClick={() => setBell(!bell)} aria-label={`Notifications, ${unread} unread`}>
                  <i className="fa-solid fa-bell" />{unread > 0 && <b className="bell-badge">{unread > 99 ? '99+' : unread}</b>}
                </button>
                {bell && (
                  <div className="notif-panel">
                    <div className="np-head"><b>Notifications</b>{unread > 0 && <button onClick={() => markRead('all')}>Mark all read</button>}</div>
                    <div className="np-list">
                      {notes.length ? notes.slice(0, 8).map((n) => (
                        <button key={n.id} className={`np-item${n.readAt ? '' : ' unread'}`} onClick={() => { markRead([n.id]); setBell(false); if (n.link) nav(n.link); }}>
                          <NIcon type={n.type} /><span><b>{n.title}</b><small>{n.body}</small><em>{ago(n.createdAt)}</em></span>
                        </button>
                      )) : <Empty icon="fa-bell" text="You are all caught up." />}
                    </div>
                    <Link className="np-foot" to="/admin/notifications" onClick={() => setBell(false)}>See all notifications <i className="fa-solid fa-arrow-right" /></Link>
                  </div>
                )}
              </div>
              <div className="ad-user"><Avatar user={user} size={40} /><span><b>{user.firstName || 'Admin'}</b><small>{user.role}</small></span></div>
            </div>
          </header>
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="listings" element={<Listings />} />
            <Route path="enquiries" element={<Enquiries />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="users" element={admin ? <Users /> : <Navigate to="/admin" replace />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="ads" element={<AdsPage />} />
            <Route path="logins" element={<Logins />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
        <div className="toast-stack" aria-live="polite">
          {toasts.map((n) => <div key={n.id} className="toast" onClick={() => n.link && nav(n.link)}><NIcon type={n.type} /><span><b>{n.title}</b><small>{n.body}</small></span><button aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); setToasts((t) => t.filter((x) => x.id !== n.id)); }}><i className="fa-solid fa-xmark" /></button></div>)}
        </div>
      </div>
    </Ctx.Provider>
  );
}

/* ---------- dashboard ---------- */
function Chart({ series, days }) {
  const tabs = [['orders', 'Orders'], ['users', 'Sign-ups'], ['enquiries', 'Enquiries']];
  const [tab, setTab] = useState('orders');
  const vals = series[tab]; const max = Math.max(1, ...vals);
  return (
    <div className="ad-panel">
      <div className="panel-head"><h2>Last 14 days</h2><div className="seg">{tabs.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div></div>
      <div className="chart" key={tab}>
        {vals.map((v, i) => (
          <div key={days[i]} className="bar" title={`${v} on ${days[i]}`}>
            <span className="bar-val">{v || ''}</span>
            <i style={{ height: `${Math.max(v ? 8 : 3, (v / max) * 100)}%`, animationDelay: `${i * 35}ms` }} className={v ? '' : 'zero'} />
            <small>{new Date(days[i]).getDate()}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function Dashboard() {
  const { user, notes } = useAdmin();
  const { data, error, reload } = useLoad('/admin/stats');
  useLive('notification', () => reload());
  const c = data?.counts;
  const hour = new Date().getHours();
  const cards = c && [
    ['Revenue', data.revenue.length ? data.revenue.map((r) => money(r.pence / 100, r.currency)).join(' · ') : '£0', 'fa-sack-dollar', 'green', `${c.paidOrders} paid orders`],
    ['Orders', c.orders, 'fa-bag-shopping', 'blue', `${c.orders - c.paidOrders} awaiting payment`],
    ['New enquiries', c.newEnquiries, 'fa-inbox', 'amber', `${c.enquiries} in total`],
    ['Customers', c.users, 'fa-users', 'green', `${c.subscribers} newsletter subscribers`],
    ['Live listings', c.listings, 'fa-paw', 'blue', `${c.pending} pending review`],
    ['Reviews', c.reviews, 'fa-star', 'amber', 'from buyers'],
  ];
  return (
    <div className="ad-page">
      <Head eyebrow={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} title={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${user.firstName || 'there'}`}>
        <Link className="btn btn-primary btn-sm" to="/admin/listings"><i className="fa-solid fa-plus" /> Add listing</Link>
      </Head>
      {error && <p className="form-error">{error}</p>}
      <div className="ad-cards">
        {cards ? cards.map(([t, v, ic, col, sub], i) => <div className="ad-card" style={{ '--i': i }} key={t}><span className={`n-ic ${col}`}><i className={`fa-solid ${ic}`} /></span><small>{t}</small><strong>{v}</strong><em>{sub}</em></div>) : [0, 1, 2, 3, 4, 5].map((n) => <div key={n} className="ad-card skeleton-card" />)}
      </div>
      {data && (
        <div className="ad-grid2">
          <Chart series={data.series} days={data.series.days} />
          <div className="ad-panel">
            <div className="panel-head"><h2>Live activity</h2><Link to="/admin/notifications">View all</Link></div>
            {notes.length ? <ul className="feed">{notes.slice(0, 7).map((n) => <li key={n.id}><NIcon type={n.type} /><span><b>{n.title}</b><small>{n.body}</small></span><em>{ago(n.createdAt)}</em></li>)}</ul> : <Empty icon="fa-bell" text="Activity will appear here as it happens." />}
          </div>
        </div>
      )}
      {data && (
        <div className="ad-grid2">
          <div className="ad-panel">
            <div className="panel-head"><h2>Recent orders</h2><Link to="/admin/orders">View all</Link></div>
            {data.recentOrders.length ? <div className="table-wrap flat"><table><tbody>{data.recentOrders.map((o) => <tr key={o.id}><td><b>{o.reference}</b><small>{o.listing?.title}</small></td><td>{money(o.amountPence / 100, o.currency, 2)}</td><td><span className={`status status-${o.status === 'PAID' ? 'published' : 'pending'}`}>{o.status}</span></td><td className="muted">{ago(o.createdAt)}</td></tr>)}</tbody></table></div> : <Empty icon="fa-bag-shopping" text="No orders yet." />}
          </div>
          <div className="ad-panel">
            <div className="panel-head"><h2>Latest enquiries</h2><Link to="/admin/enquiries">View all</Link></div>
            {data.recentEnquiries.length ? <ul className="feed">{data.recentEnquiries.map((e) => <li key={e.id}><span className="avatar">{e.name[0]}</span><span><b>{e.name}</b><small>{e.message.slice(0, 80)}</small></span><span className={`status status-${e.status === 'NEW' ? 'pending' : 'published'}`}>{e.status.replace('_', ' ')}</span></li>)}</ul> : <Empty icon="fa-inbox" text="No enquiries yet." />}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- orders ---------- */
function Orders() {
  const { data, error, reload } = useLoad('/admin/orders');
  const [tab, setTab] = useState('ALL');
  const [q, setQ] = useState('');
  useLive('notification', (n) => { if (['order', 'payment'].includes(n.type)) reload(); });
  const rows = (data || []).filter((o) => (tab === 'ALL' || o.status === tab) && `${o.reference} ${o.listing?.title} ${o.user?.email} ${o.billing?.name}`.toLowerCase().includes(q.toLowerCase()));
  const setStatus = async (id, status) => { await request(`/admin/orders/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); reload(); };
  return (
    <div className="ad-page">
      <Head eyebrow="Payments" title="Orders" />
      <div className="ad-toolbar"><div className="seg">{['ALL', 'PENDING', 'PAID', 'CANCELLED', 'REFUNDED'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'ALL' ? 'All' : t[0] + t.slice(1).toLowerCase()}</button>)}</div><div className="f-search"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Search orders" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {error && <p className="form-error">{error}</p>}
      <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Pet</th><th>Buyer</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>{rows.map((o) => (
          <tr key={o.id}><td><b>{o.reference}</b></td><td>{o.listing?.title}</td><td>{o.billing?.name || `${o.user?.firstName} ${o.user?.lastName}`}<small>{o.billing?.email || o.user?.email}</small></td>
            <td><b>{money(o.amountPence / 100, o.currency, 2)}</b><small>{o.plan === 'full' ? 'In full' : 'Deposit'}{o.btcAmount ? ` · ${o.btcAmount} BTC` : ''}</small></td>
            <td><i className={o.method === 'CARD' ? 'fa-regular fa-credit-card' : 'fa-brands fa-bitcoin'} /> {o.method === 'CARD' ? 'Card' : 'Bitcoin'}</td>
            <td><select className="mini-select" value={o.status} onChange={(e) => setStatus(o.id, e.target.value)}>{['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'].map((s) => <option key={s}>{s}</option>)}</select></td>
            <td className="muted">{when(o.createdAt)}</td></tr>
        ))}</tbody></table>{!rows.length && <Empty icon="fa-bag-shopping" text="No orders found." />}</div>
    </div>
  );
}

/* ---------- listings ---------- */
function Listings() {
  const { data: rows, error, reload } = useLoad('/admin/listings');
  const [form, setForm] = useState(null); // null = closed, {} = new, row = edit
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const toggle = async (r) => { try { await request(`/admin/listings/${r.id}`, { method: 'PATCH', body: JSON.stringify({ status: r.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }) }); reload(); } catch (e) { setMsg({ ok: '', err: e.message }); } };
  const archive = async (r) => { if (window.confirm(`Archive ${r.title}? It will disappear from the website.`)) { try { await request(`/admin/listings/${r.id}`, { method: 'DELETE' }); reload(); } catch (e) { setMsg({ ok: '', err: e.message }); } } };
  const saved = (note, keepOpen, slug, live) => { reload(); if (!keepOpen) { setForm(null); setMsg({ ok: note, err: '', link: live && slug ? `/pets/${slug}` : '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  const shown = (rows || []).filter((r) => `${r.title} ${r.category?.name} ${r.locationPublic}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="ad-page">
      <Head eyebrow="Catalogue" title="Listings">{!form && <button className="btn btn-primary btn-sm" onClick={() => { setMsg({ ok: '', err: '' }); setForm({}); }}><i className="fa-solid fa-plus" /> Add a pet for sale</button>}</Head>
      {(error || msg.err) && <p className="form-error">{error || msg.err}</p>}
      {msg.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {msg.ok}{msg.link && <Link className="view-link" to={msg.link} target="_blank">View it on the website <i className="fa-solid fa-arrow-up-right-from-square" /></Link>}</p>}
      {form && <ListingForm key={form.id || 'new'} initial={form.id ? form : null} onClose={() => setForm(null)} onSaved={saved} />}
      {!form && <>
        <div className="ad-toolbar"><div className="f-search"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Search listings" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
        <div className="table-wrap"><table><thead><tr><th>Listing</th><th>Price</th><th>Location</th><th>Status</th><th>Updated</th><th /></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id}><td><span className="cell-user"><img className="thumb" src={mediaUrl(r.media?.[0]?.storageKey)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><span><b>{r.title}</b><small>{r.category?.name}{r.breedOrType ? ` · ${r.breedOrType.name}` : ''}{r.isDemo ? ' · demo data' : ''}</small></span></span></td><td>{r.price ? money(r.price, r.currency) : '—'}</td><td>{r.locationPublic || '—'}{r.country ? `, ${r.country}` : ''}</td>
              <td><span className={`status status-${r.status.toLowerCase()}`}>{r.status}</span></td><td className="muted">{ago(r.updatedAt)}</td>
              <td className="row-btns"><button className="table-action" onClick={() => { setMsg({ ok: '', err: '' }); setForm(r); window.scrollTo({ top: 0 }); }}><i className="fa-solid fa-pen" /> Edit</button><Link className="table-action" to={`/pets/${r.slug}`} target="_blank">View</Link><button className="table-action" onClick={() => toggle(r)}>{r.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button><button className="table-action danger" onClick={() => archive(r)}>Archive</button></td></tr>
          ))}</tbody></table>{!shown.length && <Empty text="No listings found." />}</div>
      </>}
    </div>
  );
}

/* ---------- enquiries ---------- */
function Enquiries() {
  const { data, error, reload } = useLoad('/admin/enquiries');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [tab, setTab] = useState('ALL');
  useLive('notification', (n) => { if (['enquiry', 'seller'].includes(n.type)) reload(); });
  const rows = (data || []).filter((e) => tab === 'ALL' || e.status === tab);
  const setStatus = async (id, status) => { await request(`/admin/enquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); reload(); };
  async function send(e) {
    setMsg({ ok: '', err: '' });
    try { await request(`/admin/enquiries/${e.id}/reply`, { method: 'POST', body: JSON.stringify({ message: reply }) }); setMsg({ ok: `Reply sent to ${e.email}.`, err: '' }); setReply(''); reload(); }
    catch (err) { setMsg({ ok: '', err: err.message }); }
  }
  return (
    <div className="ad-page">
      <Head eyebrow="Customer messages" title="Enquiries" />
      <div className="ad-toolbar"><div className="seg">{['ALL', 'NEW', 'IN_PROGRESS', 'RESOLVED', 'SPAM'].map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t === 'ALL' ? 'All' : t.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</button>)}</div></div>
      {error && <p className="form-error">{error}</p>}
      <div className="enq-list">
        {rows.map((e) => (
          <article key={e.id} className={`enq${open === e.id ? ' open' : ''}${e.status === 'NEW' ? ' new' : ''}`}>
            <button className="enq-top" onClick={() => { setOpen(open === e.id ? null : e.id); setReply(''); setMsg({ ok: '', err: '' }); }}>
              <span className="avatar">{e.name[0]}</span>
              <span className="enq-who"><b>{e.name}</b><small>{e.email}</small></span>
              <span className="enq-sub">{e.listing?.title ? <><i className="fa-solid fa-paw" /> {e.listing.title}</> : /^Seller application/i.test(e.message) ? <><i className="fa-solid fa-store" /> Seller application</> : 'General'}</span>
              <span className="enq-prev">{e.message.replace(/\s+/g, ' ').slice(0, 70)}</span>
              <span className={`status status-${e.status === 'NEW' ? 'pending' : e.status === 'SPAM' ? 'spam' : 'published'}`}>{e.status.replace('_', ' ')}</span>
              <em>{ago(e.createdAt)}</em>
            </button>
            {open === e.id && (
              <div className="enq-body">
                <p className="enq-msg">{e.message}</p>
                {e.attribution?.campaign && <p className="muted"><i className="fa-brands fa-facebook-f" /> From campaign <b>{e.attribution.campaign}</b>{e.attribution.source ? ` (${e.attribution.source}${e.attribution.medium ? ` / ${e.attribution.medium}` : ''})` : ''}</p>}
                {e.phone && <p className="muted"><i className="fa-solid fa-phone" /> {e.phone}</p>}
                <div className="enq-actions">
                  <label>Status <select className="mini-select" value={e.status} onChange={(ev) => setStatus(e.id, ev.target.value)}><option value="NEW">New</option><option value="IN_PROGRESS">In progress</option><option value="RESOLVED">Resolved</option><option value="SPAM">Spam</option></select></label>
                  <a className="table-action" href={`mailto:${e.email}`}><i className="fa-regular fa-envelope" /> Open in email app</a>
                </div>
                <label className="field">Reply by email (sent with Resend)<textarea rows="4" value={reply} onChange={(ev) => setReply(ev.target.value)} placeholder={`Hi ${e.name.split(' ')[0]},`} /></label>
                {msg.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {msg.ok}</p>}
                {msg.err && <p className="form-error">{msg.err}</p>}
                <div><button className="btn btn-primary btn-sm" disabled={reply.trim().length < 2} onClick={() => send(e)}><i className="fa-solid fa-paper-plane" /> Send reply</button></div>
              </div>
            )}
          </article>
        ))}
        {!rows.length && <Empty icon="fa-inbox" text="No enquiries in this view." />}
      </div>
    </div>
  );
}

/* ---------- reviews ---------- */
function Reviews() {
  const { data, error, reload } = useLoad('/admin/reviews');
  useLive('notification', (n) => { if (n.type === 'review') reload(); });
  const del = async (id) => { if (window.confirm('Delete this review?')) { await request(`/admin/reviews/${id}`, { method: 'DELETE' }); reload(); } };
  return (
    <div className="ad-page">
      <Head eyebrow="Moderation" title="Reviews" />
      {error && <p className="form-error">{error}</p>}
      <div className="table-wrap"><table><thead><tr><th>Rating</th><th>Review</th><th>Pet</th><th>Customer</th><th>Date</th><th /></tr></thead>
        <tbody>{(data || []).map((r) => <tr key={r.id}><td><Stars value={r.rating} size=".9rem" /></td><td>{r.comment || <span className="muted">No comment</span>}</td><td>{r.listing?.title}</td><td>{r.user?.firstName} {r.user?.lastName}<small>{r.user?.email}</small></td><td className="muted">{ago(r.createdAt)}</td><td><button className="table-action danger" onClick={() => del(r.id)}>Delete</button></td></tr>)}</tbody></table>
        {!(data || []).length && <Empty icon="fa-star" text="No reviews yet." />}</div>
    </div>
  );
}

/* ---------- users ---------- */
function Users() {
  const { user: me } = useAdmin();
  const { data, error, reload } = useLoad('/admin/users');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  useLive('notification', (n) => { if (n.type === 'user') reload(); });
  const patch = async (id, body) => { setErr(''); try { await request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }); reload(); } catch (e) { setErr(e.message); } };
  const rows = (data || []).filter((u) => `${u.email} ${u.firstName} ${u.lastName}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="ad-page">
      <Head eyebrow="Accounts" title="Users" />
      <div className="ad-toolbar"><div className="f-search"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
      {(error || err) && <p className="form-error">{error || err}</p>}
      <div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id}><td><span className="cell-user"><span className="avatar">{(u.firstName || u.email)[0].toUpperCase()}</span><span><b>{u.firstName} {u.lastName}</b><small>{u.email}</small></span></span></td>
            <td><select className="mini-select" disabled={u.id === me.id} value={u.role} onChange={(e) => patch(u.id, { role: e.target.value })}>{['CUSTOMER', 'STAFF', 'ADMIN'].map((r) => <option key={r}>{r}</option>)}</select></td>
            <td><select className="mini-select" disabled={u.id === me.id} value={u.status} onChange={(e) => patch(u.id, { status: e.target.value })}>{['ACTIVE', 'SUSPENDED'].map((r) => <option key={r}>{r}</option>)}</select></td>
            <td className="muted">{new Date(u.createdAt).toLocaleDateString('en-GB')}</td></tr>
        ))}</tbody></table>{!rows.length && <Empty icon="fa-user" text="No users found." />}</div>
    </div>
  );
}

/* ---------- login activity ---------- */
function Logins() {
  const [failed, setFailed] = useState(false);
  const { data, extra, error, reload } = useLoad(`/admin/logins?limit=150${failed ? '&failed=1' : ''}`, [failed]);
  useLive('login', () => reload());
  const sum = extra?.summary;
  return (
    <div className="ad-page">
      <Head eyebrow="Security" title="Login activity" />
      <div className="ad-cards three">
        <div className="ad-card"><span className="n-ic green"><i className="fa-solid fa-circle-check" /></span><small>Successful (24h)</small><strong>{sum?.ok24h ?? '—'}</strong></div>
        <div className="ad-card"><span className="n-ic red"><i className="fa-solid fa-ban" /></span><small>Failed (24h)</small><strong>{sum?.failed24h ?? '—'}</strong></div>
        <div className="ad-card"><span className="n-ic blue"><i className="fa-solid fa-tower-broadcast" /></span><small>Updates</small><strong className="live-text">Live</strong></div>
      </div>
      <div className="ad-toolbar"><div className="seg"><button className={!failed ? 'on' : ''} onClick={() => setFailed(false)}>All</button><button className={failed ? 'on' : ''} onClick={() => setFailed(true)}>Failed only</button></div></div>
      {error && <p className="form-error">{error}</p>}
      <div className="table-wrap"><table><thead><tr><th>When</th><th>Account</th><th>Result</th><th>Method</th><th>IP address</th><th>Device</th></tr></thead>
        <tbody>{(data || []).map((l) => (
          <tr key={l.id} className={l.success ? '' : 'row-bad'}><td className="muted">{when(l.createdAt)}</td><td><b>{l.email}</b>{l.user && <small>{l.user.firstName} {l.user.lastName} · {l.user.role}</small>}</td>
            <td><span className={`status ${l.success ? 'status-published' : 'status-spam'}`}>{l.success ? 'Success' : 'Failed'}</span></td>
            <td><i className={l.method === 'google' ? 'fa-brands fa-google' : l.method === 'register' ? 'fa-solid fa-user-plus' : 'fa-solid fa-key'} /> {l.method === 'register' ? 'Sign-up' : l.method === 'google' ? 'Google' : 'Password'}</td>
            <td><code>{l.ip || '—'}</code></td><td className="muted">{device(l.userAgent)}</td></tr>
        ))}</tbody></table>{!(data || []).length && <Empty icon="fa-shield-halved" text="No sign-ins recorded yet." />}</div>
    </div>
  );
}

/* ---------- notifications ---------- */
function Notifications() {
  const { notes, unread, markRead, refresh } = useAdmin();
  const nav = useNavigate();
  const [only, setOnly] = useState(false);
  useEffect(() => { request('/admin/notifications?limit=200').then((x) => { /* refresh shared list with the longer history */ refresh(); }).catch(() => {}); }, []);
  const list = notes.filter((n) => !only || !n.readAt);
  const clear = async () => { await request('/admin/notifications', { method: 'DELETE' }).catch(() => {}); refresh(); };
  return (
    <div className="ad-page">
      <Head eyebrow="Inbox" title="Notifications">
        <div className="seg"><button className={!only ? 'on' : ''} onClick={() => setOnly(false)}>All</button><button className={only ? 'on' : ''} onClick={() => setOnly(true)}>Unread ({unread})</button></div>
        <button className="btn btn-outline btn-sm" disabled={!unread} onClick={() => markRead('all')}><i className="fa-solid fa-check-double" /> Mark all read</button>
        <button className="btn btn-outline btn-sm" onClick={clear}><i className="fa-regular fa-trash-can" /> Clear read</button>
      </Head>
      <div className="ad-panel flush">
        {list.length ? <ul className="notif-full">{list.map((n) => (
          <li key={n.id} className={n.readAt ? '' : 'unread'}><button onClick={() => { markRead([n.id]); if (n.link) nav(n.link); }}><NIcon type={n.type} /><span><b>{n.title}</b><small>{n.body}</small></span><em>{when(n.createdAt)}</em>{!n.readAt && <i className="dot" />}</button></li>
        ))}</ul> : <Empty icon="fa-bell" text={only ? 'No unread notifications.' : 'No notifications yet.'} />}
      </div>
    </div>
  );
}

/* ---------- analytics ---------- */
function BarList({ rows, link, icon }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return rows.length ? <ul className="bar-list">{rows.map((r) => <li key={r.name}><div className="bl-top"><span>{icon && <i className={`fa-solid ${icon}`} />} {link ? <Link to={link(r.name)} target="_blank">{r.name}</Link> : r.name}</span><b>{r.n}</b></div><div className="bl-bar"><i style={{ width: `${(r.n / max) * 100}%` }} /></div></li>)}</ul> : <Empty icon="fa-chart-simple" text="No data yet." />;
}
function Analytics() {
  const [days, setDays] = useState(14);
  const [metric, setMetric] = useState('views');
  const { data, error, reload } = useLoad(`/admin/analytics?days=${days}`, [days]);
  useEffect(() => { const t = setInterval(reload, 30000); return () => clearInterval(t); }, [reload]);
  const t = data?.totals;
  const cards = t && [['Visitors', t.visitors, 'fa-users', 'green', 'Unique visitors per day'], ['Page views', t.views, 'fa-eye', 'blue', `${t.visitors ? (t.views / t.visitors).toFixed(1) : 0} per visitor`], ['Pet page views', t.petViews, 'fa-paw', 'amber', 'Listings viewed'], ['WhatsApp clicks', t.whatsapp, 'fa-brands fa-whatsapp', 'green', 'Taps on WhatsApp'], ['Facebook clicks', t.facebook, 'fa-brands fa-facebook-f', 'blue', 'Taps on Facebook'], ['Reserve clicks', t.reserve, 'fa-bag-shopping', 'amber', 'Started a reservation'], ['Online now', t.activeNow, 'fa-tower-broadcast', 'red', 'Last 5 minutes']];
  const series = data ? data[metric] : [];
  const max = Math.max(1, ...series);
  const funnelMax = data ? Math.max(1, data.funnel[0][1]) : 1;
  return (
    <div className="ad-page">
      <Head eyebrow="Traffic" title="Analytics"><div className="seg">{[7, 14, 30, 90].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} days</button>)}</div></Head>
      {error && <p className="form-error">{error}</p>}
      <div className="ad-cards">{cards ? cards.map(([tt, v, ic, col, sub], i) => <div className="ad-card" style={{ '--i': i }} key={tt}><span className={`n-ic ${col}`}><i className={ic.startsWith('fa-brands') ? `${ic}` : `fa-solid ${ic}`} /></span><small>{tt}</small><strong>{v}</strong><em>{sub}</em></div>) : [0, 1, 2, 3, 4, 5, 6].map((n) => <div key={n} className="ad-card skeleton-card" />)}</div>
      {data && (
        <>
          <div className="ad-grid2">
            <div className="ad-panel">
              <div className="panel-head"><h2>Traffic over time</h2><div className="seg"><button className={metric === 'views' ? 'on' : ''} onClick={() => setMetric('views')}>Page views</button><button className={metric === 'visitors' ? 'on' : ''} onClick={() => setMetric('visitors')}>Visitors</button></div></div>
              <div className="chart" key={`${metric}${days}`}>
                {series.map((v, i) => (days > 30 && i % 3 ? null : <div key={data.days[i]} className="bar" title={`${v} on ${data.days[i]}`}><span className="bar-val">{days <= 14 && v ? v : ''}</span><i style={{ height: `${Math.max(v ? 8 : 3, (v / max) * 100)}%`, animationDelay: `${i * 12}ms` }} className={v ? '' : 'zero'} /><small>{days <= 14 ? new Date(data.days[i]).getDate() : ''}</small></div>))}
              </div>
              {days > 14 && <p className="muted small">Hover a bar to see the day and count.</p>}
            </div>
            <div className="ad-panel">
              <div className="panel-head"><h2>From visit to order</h2></div>
              <ul className="bar-list funnel">{data.funnel.map(([name, n]) => <li key={name}><div className="bl-top"><span>{name}</span><b>{n}</b></div><div className="bl-bar"><i style={{ width: `${(n / funnelMax) * 100}%` }} /></div></li>)}</ul>
              <p className="muted small">Visitors are counted once per day, without cookies or stored IP addresses.</p>
            </div>
          </div>
          <div className="ad-panel">
            <div className="panel-head"><h2><i className="fa-brands fa-facebook-f" /> Ad campaigns</h2><Link to="/admin/settings">Build tracked links</Link></div>
            {data.campaigns?.length ? <div className="table-wrap flat"><table><thead><tr><th>Campaign</th><th>Visitors</th><th>Page views</th><th>Contact clicks</th><th>Enquiries</th><th>Orders</th></tr></thead><tbody>{data.campaigns.map((c) => <tr key={c.name}><td><b>{c.name}</b></td><td>{c.visitors}</td><td>{c.views}</td><td>{c.clicks}</td><td>{c.leads}</td><td>{c.orders}</td></tr>)}</tbody></table></div>
              : <Empty icon="fa-bullhorn" text="No campaign traffic yet. Use a tracked link from Settings in your ads and results appear here." />}
          </div>
          <div className="ad-grid3">
            <div className="ad-panel"><div className="panel-head"><h2>Top pages</h2></div><BarList rows={data.topPages} link={(n) => n} /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Most viewed pets</h2></div><BarList rows={data.topPets} icon="fa-paw" link={(n) => `/pets/${n}`} /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Where visitors come from</h2></div><BarList rows={data.referrers} icon="fa-arrow-right-to-bracket" /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Ad sources (UTM)</h2></div><BarList rows={data.utmSources || []} icon="fa-bullhorn" /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Clicks on contact buttons</h2></div><BarList rows={data.clicks} icon="fa-hand-pointer" /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Devices</h2></div><BarList rows={data.devices} icon="fa-mobile-screen" /></div>
            <div className="ad-panel"><div className="panel-head"><h2>Browsers</h2></div><BarList rows={data.browsers} icon="fa-globe" /></div>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- website, contact and ads settings ---------- */
function MyAccount() {
  const { user, setUser } = useAdmin();
  return (
    <div className="ad-panel stack-lg">
      <div className="panel-head"><h2><i className="fa-solid fa-user-gear" /> My account</h2><span className="status status-published">{user.role}</span></div>
      <p className="muted">Signed in as <b>{user.email}</b>.</p>
      <AvatarUploader user={user} onChange={(u) => setUser({ ...user, ...u })} />
      <div><h3 className="h3"><i className="fa-solid fa-circle-half-stroke" /> Appearance</h3><ThemeSwitch /></div>
      <div><h3 className="h3"><i className="fa-solid fa-lock" /> Change password</h3><PasswordForm /></div>
    </div>
  );
}

// Shown instead of the admin area when someone signs in with a weak or temporary password.
function ForcePassword({ user, onDone }) {
  return (
    <div className="admin-login">
      <div className="al-card rise">
        <span className="logo-pill"><img className="brand-logo" src="/logo.png" alt="Pawvilla" /></span>
        <span className="eyebrow">One quick step</span>
        <h1>Choose a new password</h1>
        <p className="muted">You signed in with a temporary or easy-to-guess password. For the safety of your customers and orders, choose a new one before you continue.</p>
        <PasswordForm submitLabel="Save and continue" onDone={onDone} />
        <p className="muted small">Signed in as {user.email}</p>
      </div>
    </div>
  );
}

function SiteSettings() {
  const { user } = useAdmin();
  const { data, error, reload } = useLoad('/admin/settings');
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState({ ok: '', err: '', busy: false });
  useEffect(() => { if (data) setF({ whatsapp: data.whatsapp, phone: data.phone, email: data.email, facebook: data.facebook, instagram: data.instagram, youtube: data.youtube, x: data.x, metaPixelId: data.metaPixelId, testCode: data.testCode, capiToken: '' }); }, [data]);
  if (!f) return <div className="ad-panel"><h2><i className="fa-solid fa-sliders" /> Website and ads settings</h2>{error ? <p className="form-error">{error}</p> : <p className="muted">Loading</p>}</div>;
  const isAdmin = user.role === 'ADMIN';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save(e, extra = {}) {
    e?.preventDefault(); setMsg({ ok: '', err: '', busy: true });
    try { const r = await request('/admin/settings', { method: 'PUT', body: JSON.stringify({ ...f, ...extra }) }); applySettings(r.data); setF((p) => ({ ...p, capiToken: '' })); setMsg({ ok: 'Saved. The website is using these settings now.', err: '', busy: false }); reload(); }
    catch (err) { setMsg({ ok: '', err: err.message, busy: false }); }
  }
  return (
    <form className="ad-panel" onSubmit={save}>
      <div className="panel-head"><h2><i className="fa-solid fa-sliders" /> Website and ads settings</h2>{!isAdmin && <span className="status status-pending">View only</span>}</div>
      <p className="muted">These change the live website straight away. No files to edit and no restart.</p>
      <fieldset className="set-grid" disabled={!isAdmin}>
        <h3 className="wide">Contact and social links</h3>
        <label className="field">WhatsApp number<input value={f.whatsapp} onChange={set('whatsapp')} placeholder="447700900123" inputMode="numeric" /><small className="muted">Country code first, digits only. Powers the floating WhatsApp button.</small></label>
        <label className="field">Phone number<input value={f.phone} onChange={set('phone')} placeholder="+44 20 7946 0142" /></label>
        <label className="field">Contact email<input type="email" value={f.email} onChange={set('email')} placeholder="hello@yourdomain.com" /></label>
        <label className="field">Facebook page<input value={f.facebook} onChange={set('facebook')} placeholder="https://www.facebook.com/yourpage" /><small className="muted">Copy it from your browser’s address bar. Tracking bits are removed automatically.</small></label>
        <label className="field">Instagram<input value={f.instagram} onChange={set('instagram')} placeholder="https://www.instagram.com/yourpage" /></label>
        <label className="field">YouTube<input value={f.youtube} onChange={set('youtube')} placeholder="https://www.youtube.com/@yourchannel" /></label>
        <label className="field">X (Twitter)<input value={f.x} onChange={set('x')} placeholder="https://x.com/yourpage" /></label>
        <h3 className="wide">Facebook ads (Meta)</h3>
        <label className="field">Pixel ID<input value={f.metaPixelId} onChange={set('metaPixelId')} placeholder="1234567890123456" inputMode="numeric" /><small className="muted">Meta Events Manager &gt; your Pixel &gt; Settings.</small></label>
        <label className="field">Conversions API token <em>{data.capiTokenSet ? '(saved)' : '(optional)'}</em><input type="password" autoComplete="new-password" value={f.capiToken} onChange={set('capiToken')} placeholder={data.capiTokenSet ? 'Leave blank to keep the saved token' : 'Paste the access token'} /><small className="muted">Stored on the server and never shown again.{data.capiTokenSet && <> <button type="button" className="link-btn" onClick={(e) => save(e, { clearCapiToken: true })}>Remove saved token</button></>}</small></label>
        <label className="field">Test event code <em>(only while testing)</em><input value={f.testCode} onChange={set('testCode')} placeholder="TEST12345" /></label>
      </fieldset>
      {msg.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {msg.ok}</p>}{msg.err && <p className="form-error">{msg.err}</p>}
      {isAdmin && <div><button className="btn btn-primary" disabled={msg.busy}>{msg.busy ? 'Saving' : 'Save settings'}</button></div>}
    </form>
  );
}

/* ---------- Facebook ads ---------- */
function FacebookAds() {
  useSettings();
  const adsEnabled = adsOn(), pixelId = getPixelId();
  const { user } = useAdmin();
  const { data: meta } = useLoad('/admin/meta');
  const { data: listings } = useLoad('/admin/listings');
  const origin = window.location.origin;
  const [page, setPage] = useState('/');
  const [pet, setPet] = useState('');
  const [campaign, setCampaign] = useState('french-bulldogs');
  const [content, setContent] = useState('photo-1');
  const [copied, setCopied] = useState('');
  const [test, setTest] = useState({ ok: '', err: '', busy: false });
  const [code, setCode] = useState('');
  const path = page === 'pet' ? `/pets/${pet || (listings?.[0]?.slug ?? '')}` : page;
  const slug = (v) => v.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/(^-|-$)/g, '');
  const link = `${origin}${path}?utm_source=facebook&utm_medium=paid_social&utm_campaign=${encodeURIComponent(slug(campaign) || 'campaign')}&utm_content=${encodeURIComponent(slug(content) || 'ad')}`;
  const macros = 'utm_source=facebook&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}&utm_term={{adset.name}}';
  const copy = (k, v) => { navigator.clipboard?.writeText(v); setCopied(k); setTimeout(() => setCopied(''), 1500); };
  async function sendTest() {
    setTest({ ok: '', err: '', busy: true });
    try { const r = await request('/admin/meta/test', { method: 'POST', body: JSON.stringify({ testCode: code }) }); setTest({ ok: `Meta received the test event (${r.data.received ?? 1}). Check Events Manager > Test events.`, err: '', busy: false }); }
    catch (e) { setTest({ ok: '', err: e.message, busy: false }); }
  }
  const row = (ok, label, hint) => <li className={ok ? 'ok' : ''}><i className={`fa-solid ${ok ? 'fa-circle-check' : 'fa-circle-xmark'}`} /><span><b>{label}</b><small>{hint}</small></span></li>;
  return (
    <div className="ad-panel">
      <div className="panel-head"><h2><i className="fa-brands fa-facebook" /> Facebook ads</h2><span className={`status ${adsEnabled ? 'status-published' : 'status-pending'}`}>{adsEnabled ? 'Pixel on' : 'Pixel not set'}</span></div>
      <ul className="checks">
        {row(adsEnabled, 'Meta Pixel', adsEnabled ? `Installed, ID ${pixelId}. Loads only after a visitor accepts marketing cookies.` : 'Paste your Pixel ID in “Website and ads settings” above and save.')}
        {row(meta?.capi, 'Conversions API (server events)', meta?.capi ? 'Connected. Leads and real payments are also sent from the server.' : 'Optional. Add the Conversions API token above for more accurate tracking.')}
        {row(true, 'Campaign tracking', 'Visits, enquiries and orders from tagged links appear in Analytics > Ad campaigns.')}
      </ul>
      <div className="ad-grid2 inner">
        <div>
          <h3 className="h3">Tracked link builder</h3>
          <div className="form-stack">
            <label className="field">Landing page<select value={page} onChange={(e) => setPage(e.target.value)}><option value="/">Home page</option><option value="/pets">All pets</option><option value="/breeds/french-bulldog">French Bulldog page</option><option value="/sell">Sell a pet</option><option value="pet">A specific pet…</option></select></label>
            {page === 'pet' && <label className="field">Pet<select value={pet} onChange={(e) => setPet(e.target.value)}>{(listings || []).filter((l) => l.status === 'PUBLISHED').map((l) => <option key={l.id} value={l.slug}>{l.title}</option>)}</select></label>}
            <div className="two-col"><label className="field">Campaign name<input value={campaign} onChange={(e) => setCampaign(e.target.value)} /></label><label className="field">Ad name<input value={content} onChange={(e) => setContent(e.target.value)} /></label></div>
            <label className="field">Your tracked link<span className="copy-row"><code>{link}</code><button type="button" onClick={() => copy('l', link)} aria-label="Copy link"><i className={`fa-regular ${copied === 'l' ? 'fa-circle-check' : 'fa-copy'}`} /></button></span></label>
            <label className="field">Or paste once into Ads Manager (fills in names automatically)<span className="copy-row"><code>{macros}</code><button type="button" onClick={() => copy('m', macros)} aria-label="Copy parameters"><i className={`fa-regular ${copied === 'm' ? 'fa-circle-check' : 'fa-copy'}`} /></button></span></label>
          </div>
        </div>
        <div>
          <h3 className="h3">Go live checklist</h3>
          <ol className="steps-list">
            <li>In Meta Events Manager create a Pixel and paste its ID into “Website and ads settings” above. It works straight away.</li>
            <li>Install the “Meta Pixel Helper” browser extension, open your site, choose <b>Accept all</b> and check it shows PageView and ViewContent.</li>
            <li>Verify your domain in Business Settings and set up your events (Lead and Purchase) in Aggregated Event Measurement.</li>
            <li>Make ads that link to your tracked link, or paste the parameters above into the ad’s “URL parameters” field.</li>
            <li>Optional: create a Conversions API token, paste it above, and use the test button below to confirm it works.</li>
          </ol>
          {user.role === 'ADMIN' && <div className="form-stack mt"><label className="field">Test event code <em>(from Events Manager &gt; Test events, optional)</em><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="TEST12345" /></label>
            {test.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {test.ok}</p>}{test.err && <p className="form-error">{test.err}</p>}
            <div><button className="btn btn-outline btn-sm" onClick={sendTest} disabled={test.busy || !meta?.capi}>{test.busy ? 'Sending' : 'Send a test event to Meta'}</button></div></div>}
          <div className="notice soft"><i className="fa-solid fa-circle-info" /> <span>Orders made in demo mode are never reported as purchases. Meta’s rules on advertising animals and pet sales are strict, so check its Advertising Standards and Commerce Policies before you spend.</span></div>
        </div>
      </div>
    </div>
  );
}

/* ---------- settings ---------- */
function Settings() {
  const { user, live } = useAdmin();
  const { data: email } = useLoad('/admin/email');
  const [to, setTo] = useState(user.email);
  const [res, setRes] = useState({ ok: '', err: '', busy: false });
  async function test(e) {
    e.preventDefault(); setRes({ ok: '', err: '', busy: true });
    try { await request('/admin/email/test', { method: 'POST', body: JSON.stringify({ to }) }); setRes({ ok: `Test email sent to ${to}. Check the inbox.`, err: '', busy: false }); }
    catch (err) { setRes({ ok: '', err: err.message, busy: false }); }
  }
  return (
    <div className="ad-page">
      <Head eyebrow="Configuration" title="Settings" />
      <div className="ad-grid2">
        <div className="ad-panel">
          <div className="panel-head"><h2><i className="fa-solid fa-envelope" /> Email with Resend</h2><span className={`status ${email?.configured ? 'status-published' : 'status-pending'}`}>{email ? (email.configured ? 'Connected' : 'Not connected') : '…'}</span></div>
          <dl className="kv"><div><dt>Sender</dt><dd>{email?.from || '—'}</dd></div><div><dt>Admin alerts go to</dt><dd>{email?.adminTo || <span className="muted">Not set (ADMIN_NOTIFY_EMAIL)</span>}</dd></div></dl>
          {user.role === 'ADMIN' ? (
            <form className="form-stack" onSubmit={test}>
              <label className="field">Send a test email to<input type="email" required value={to} onChange={(e) => setTo(e.target.value)} /></label>
              {res.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {res.ok}</p>}
              {res.err && <p className="form-error">{res.err}</p>}
              <div><button className="btn btn-primary btn-sm" disabled={res.busy}><i className="fa-solid fa-paper-plane" /> {res.busy ? 'Sending' : 'Send test email'}</button></div>
            </form>
          ) : <p className="muted">Only administrators can send test emails.</p>}
        </div>
        <div className="ad-panel">
          <div className="panel-head"><h2><i className="fa-solid fa-circle-info" /> What gets emailed</h2></div>
          <ul className="check-list">
            <li><i className="fa-solid fa-check" /> Customers: welcome email, enquiry confirmation, payment receipt.</li>
            <li><i className="fa-solid fa-check" /> You: new enquiries, seller applications and payments.</li>
            <li><i className="fa-solid fa-check" /> Replies sent from the Enquiries page.</li>
          </ul>
          <h3 className="h3 mt">Set it up</h3>
          <ol className="steps-list"><li>Create an API key at resend.com and verify your sending domain.</li><li>Add <code>RESEND_API_KEY</code>, <code>RESEND_FROM</code> and <code>ADMIN_NOTIFY_EMAIL</code> to the server <code>.env</code>.</li><li>Restart the server, then send a test email here.</li></ol>
          <p className="muted small">Without a verified domain, Resend only delivers to the email address on your Resend account.</p>
        </div>
      </div>
      <MyAccount />
      <SiteSettings />
      <FacebookAds />
      <div className="ad-panel">
        <div className="panel-head"><h2><i className="fa-solid fa-tower-broadcast" /> Live updates</h2><span className={`status ${live ? 'status-published' : 'status-pending'}`}>{live ? 'Connected' : 'Reconnecting'}</span></div>
        <p className="muted">New orders, enquiries, sign-ups, reviews and login activity appear instantly through a live connection. If it drops, the page refreshes every 45 seconds.</p>
      </div>
    </div>
  );
}

/* ---------- login ---------- */
export function AdminLogin() {
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const x = await request('/auth/login', { method: 'POST', body: JSON.stringify(form) });
      if (!['ADMIN', 'STAFF'].includes(x.data.user.role)) { await request('/auth/logout', { method: 'POST' }); throw new Error('This account does not have administrator access.'); }
      nav('/admin');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <div className="admin-login">
      <div className="al-card rise">
        <Link to="/" className="logo-pill"><img className="brand-logo" src="/logo.png" alt="Pawvilla" /></Link>
        <span className="eyebrow">Staff access</span>
        <h1>Admin sign in</h1>
        <p className="muted">Manage listings, orders, enquiries and your team.</p>
        <form className="form-stack" onSubmit={submit}>
          <label className="field">Email<span className="input-wrap"><i className="fa-regular fa-envelope" /><input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></span></label>
          <label className="field">Password<span className="input-wrap"><i className="fa-solid fa-lock" /><input type={show ? 'text' : 'password'} required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /><button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Show password"><i className={`fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}`} /></button></span></label>
          {error && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {error}</p>}
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
        </form>
        <Link className="back-link" to="/"><i className="fa-solid fa-arrow-left" /> Back to website</Link>
      </div>
    </div>
  );
}
