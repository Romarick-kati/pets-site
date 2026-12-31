import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import ListingCard, { fallbackImg } from '../components/ListingCard';
import PageHero from '../components/PageHero';
import { Newsletter } from '../components/Layout';
import { money, request } from '../lib/api';
import { useAuth } from '../lib/auth';
import Reviews from '../components/Reviews';
import { Stars } from '../components/Stars';
import { depositFor } from './Checkout';
import { brand, whatsappLink } from '../lib/brand';
import { countries, legalNotice } from '../lib/countries';
import { useRegion } from '../lib/region';
import { attribution, pixel } from '../lib/meta';
import { useSettings } from '../lib/settings';
import AdSlot from '../components/AdSlot';

export { SimplePage, Match } from './Content';

/* ---------- Browse ---------- */
export function Pets() {
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [cats, setCats] = useState([]);
  const [types, setTypes] = useState([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { region } = useRegion();
  const country = params.has('country') ? params.get('country') : region || 'all';
  const q = params.get('q') || '', category = params.get('category') || '', type = params.get('type') || '', sort = params.get('sort') || 'newest', place = params.get('location') || '';

  useEffect(() => {
    request('/categories').then((x) => setCats(x.data)).catch(() => {});
    request('/breeds-or-types').then((x) => setTypes(x.data)).catch(() => {});
  }, []);
  useEffect(() => { if (q) pixel('Search', { search_string: q }); }, [q]);
  useEffect(() => {
    setLoading(true);
    request(`/listings?${new URLSearchParams({ q, category, type, sort, location: place, country: country === 'all' ? '' : country, page: String(page), limit: '9' })}`)
      .then((x) => { setItems(x.data); setMeta({ pages: x.pagination.pages, total: x.pagination.total }); setError(''); })
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [q, category, type, sort, place, country, page]);

  const change = (k, v) => { const n = new URLSearchParams(params); v ? n.set(k, v) : n.delete(k); if (k === 'category') n.delete('type'); setParams(n); setPage(1); };
  const shownTypes = types.filter((t) => !category || t.category?.slug === category);
  const active = [q, category, type, place, country !== 'all' ? country : ''].filter(Boolean).length;

  return (
    <>
      <PageHero title="Find your new best friend" crumb="Find a pet" sub="Browse every available companion. Filter by type and breed, then message the seller directly." image="https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight">
        <div className="container browse">
          <button className="btn btn-outline filters-toggle" onClick={() => setFiltersOpen(!filtersOpen)}><i className="fa-solid fa-sliders" /> Filters{active ? ` (${active})` : ''}</button>
          <aside className={`filters${filtersOpen ? ' open' : ''}`}>
            <form className="f-search" onSubmit={(e) => { e.preventDefault(); change('q', e.currentTarget.elements.q.value.trim()); }}>
              <i className="fa-solid fa-magnifying-glass" />
              <input name="q" key={q} defaultValue={q} placeholder="Search name or keyword" aria-label="Search" />
            </form>
            <div className="f-group">
              <h4>Pet type</h4>
              <button className={`chip${!category ? ' on' : ''}`} onClick={() => change('category', '')}>All</button>
              {cats.map((c) => <button key={c.id} className={`chip${category === c.slug ? ' on' : ''}`} onClick={() => change('category', c.slug)}>{c.name}</button>)}
            </div>
            <div className="f-group">
              <h4>Country</h4>
              <div className="select-wrap">
                <select value={country} onChange={(e) => change('country', e.target.value)} aria-label="Country">
                  <option value="all">All countries</option>
                  {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
                <i className="fa-solid fa-chevron-down" />
              </div>
            </div>
            <div className="f-group">
              <h4>City or town</h4>
              <div className="f-search"><i className="fa-solid fa-location-dot" /><input key={place} defaultValue={place} placeholder="e.g. London, Toronto, Sydney" aria-label="Location" onKeyDown={(e) => e.key === 'Enter' && change('location', e.currentTarget.value.trim())} onBlur={(e) => e.currentTarget.value.trim() !== place && change('location', e.currentTarget.value.trim())} /></div>
              <div className="chips-sm">{['London', 'Dublin', 'Toronto', 'Sydney', 'Dubai'].map((c) => <button key={c} className={`chip${place === c ? ' on' : ''}`} onClick={() => change('location', place === c ? '' : c)}>{c}</button>)}</div>
            </div>
            <div className="f-group">
              <h4>Breed</h4>
              <div className="select-wrap">
                <select value={type} onChange={(e) => change('type', e.target.value)} aria-label="Breed">
                  <option value="">All breeds</option>
                  {shownTypes.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
                </select>
                <i className="fa-solid fa-chevron-down" />
              </div>
            </div>
            <div className="f-group">
              <h4>Sort by</h4>
              <div className="select-wrap">
                <select value={sort} onChange={(e) => change('sort', e.target.value)} aria-label="Sort">
                  <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
                  <option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option>
                </select>
                <i className="fa-solid fa-chevron-down" />
              </div>
            </div>
            {active > 0 && <button className="btn btn-outline btn-block" onClick={() => { setParams({}); setPage(1); }}><i className="fa-solid fa-rotate-left" /> Clear filters</button>}
          </aside>
          <div className="results">
            <AdSlot placement="PETS_TOP" />
            <div className="results-bar"><span>{loading ? 'Searching' : <><b>{meta.total}</b> pet{meta.total === 1 ? '' : 's'} found</>}</span></div>
            {error ? <div className="notice"><i className="fa-solid fa-circle-exclamation" /> {error}</div>
              : loading ? <div className="skeleton-grid two">{[0, 1, 2, 3].map((n) => <div key={n} className="skeleton" />)}</div>
              : items.length ? <div className="listing-grid two">{items.map((i) => <ListingCard key={i.id} item={i} />)}</div>
              : <div className="empty-state"><span className="empty-icon"><i className="fa-solid fa-paw" /></span><h2>No pets match your search</h2><p>Try a different breed or clear your filters.</p><button className="btn btn-primary" onClick={() => setParams({})}>Clear filters</button></div>}
            {meta.pages > 1 && (
              <div className="pagination">
                <button disabled={page <= 1} onClick={() => setPage(page - 1)}><i className="fa-solid fa-chevron-left" /> Previous</button>
                <span>Page {page} of {meta.pages}</span>
                <button disabled={page >= meta.pages} onClick={() => setPage(page + 1)}>Next <i className="fa-solid fa-chevron-right" /></button>
              </div>
            )}
          </div>
        </div>
      </section>
      <Newsletter />
    </>
  );
}

export { default as PetDetail } from './PetPage';

/* ---------- Breeds ---------- */
export function Breeds() {
  const [types, setTypes] = useState([]);
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  useEffect(() => {
    request('/breeds-or-types').then((x) => setTypes(x.data)).catch(() => {});
    request('/categories').then((x) => setCats(x.data)).catch(() => {});
  }, []);
  const shown = types.filter((t) => t.name.toLowerCase().includes(q.toLowerCase()) && (!cat || t.category?.slug === cat));
  return (
    <>
      <PageHero title="Breeds and types" sub="Explore the breeds available on the platform and jump straight to the listings for each." image="https://images.unsplash.com/photo-1477884213360-7e9d7dcc1e48?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container">
        <div className="toolbar">
          <div className="f-search wide"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Find a breed or type" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search breeds" /></div>
          <div className="chips"><button className={`chip${!cat ? ' on' : ''}`} onClick={() => setCat('')}>All</button>{cats.map((c) => <button key={c.id} className={`chip${cat === c.slug ? ' on' : ''}`} onClick={() => setCat(c.slug)}>{c.name}</button>)}</div>
        </div>
        <div className="type-grid">
          {shown.map((t, i) => (
            <Link to={`/breeds/${t.slug}`} key={t.id} className="type-card reveal" style={{ '--i': i % 4 }}>
              <span className="type-icon"><i className="fa-solid fa-paw" /></span>
              <div><h3>{t.name}</h3><small>{t.category?.name}</small></div>
              <i className="fa-solid fa-arrow-right go" />
            </Link>
          ))}
        </div>
        {!shown.length && <div className="empty-state"><h2>No breeds match</h2><p>Try a different search.</p></div>}
      </div></section>
    </>
  );
}

/* ---------- Contact ---------- */
export function Contact() {
  useSettings();
  const [form, setForm] = useState({ name: '', email: '', message: '', consent: false });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const att = attribution(); await request('/contact', { method: 'POST', body: JSON.stringify({ ...form, attribution: att }) }); pixel('Lead', { content_name: 'contact page' }, att.eventId); setDone(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const info = [['fa-location-dot', 'Visit', brand.address], ['fa-phone', 'Call', brand.phone], ['fa-envelope', 'Email', brand.email], ['fa-clock', 'Hours', brand.hours]];
  return (
    <>
      <PageHero title="Get in touch" sub="Questions about a listing, your account or how the platform works? We are happy to help." image="https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container contact-grid">
        <div className="contact-info">
          <h2>We usually reply within one working day</h2>
          <div className="ci-list">{info.map(([ic, k, v]) => { const content = <><span><i className={`fa-solid ${ic}`} /></span><div><small>{k}</small><b>{v}</b></div></>; return k === 'Email' ? <a key={k} className="ci ci-link" data-track="email" href={`mailto:${brand.email}?subject=${encodeURIComponent('Question about a pet')}`} aria-label={`Email ${brand.email}`}>{content}</a> : k === 'Call' ? <a key={k} className="ci ci-link" href={`tel:${String(brand.phone).replace(/[^+0-9]/g, '')}`}>{content}</a> : <div key={k} className="ci">{content}</div>; })}
            <a className="ci ci-link" data-track="whatsapp" href={whatsappLink('Hi Pawvilla, I have a question.')} target="_blank" rel="noopener noreferrer"><span className="wa"><i className="fa-brands fa-whatsapp" /></span><div><small>WhatsApp</small><b>Chat with us now</b></div></a>
            <a className="ci ci-link" data-track="facebook" href={brand.facebook} target="_blank" rel="noopener noreferrer"><span className="fb"><i className="fa-brands fa-facebook-f" /></span><div><small>Facebook</small><b>Message us on Facebook</b></div></a></div>
        </div>
        <div className="enquiry-card flat">
          <h2>Send us a message</h2>
          {done ? <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> Thanks for reaching out. Your message has been received.</p> : (
            <form className="form-stack" onSubmit={submit}>
              <label className="field">Your name<input required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="field">Email address<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="field">How can we help?<textarea rows="5" required minLength="10" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
              <label className="check"><input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> I agree to be contacted about this message.</label>
              {error && <p className="form-error">{error}</p>}
              <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending' : 'Send message'} <i className="fa-solid fa-paper-plane" /></button>
            </form>
          )}
        </div>
      </div></section>
    </>
  );
}

/* ---------- FAQ ---------- */
export function FAQ() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(0);
  useEffect(() => { request('/faqs').then((x) => setItems(x.data)).catch(() => {}); }, []);
  const groups = [...new Set(items.map((i) => i.category || 'General'))];
  let n = -1;
  return (
    <>
      <PageHero title="Frequently asked questions" sub="Quick answers about buying, accounts and how the platform works." image="https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container narrow">
        {groups.map((g) => (
          <div key={g} className="faq-group"><h2 className="h3">{g}</h2>
            {items.filter((i) => (i.category || 'General') === g).map((f) => { n += 1; const idx = n; const on = open === idx; return (
              <article className={`faq-item${on ? ' open' : ''}`} key={f.id}>
                <button onClick={() => setOpen(on ? -1 : idx)} aria-expanded={on}><span>{f.question}</span><i className="fa-solid fa-plus" /></button>
                <div className="faq-body"><p>{f.answer}</p></div>
              </article>); })}
          </div>
        ))}
        <div className="cta-inline"><h3>Still have a question?</h3><Link to="/contact" className="btn btn-primary">Contact us</Link></div>
      </div></section>
    </>
  );
}

/* ---------- Blog ---------- */
const blogImg = 'https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=900&q=80';
const fmt = (d) => new Date(d || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export function Blog() {
  const [posts, setPosts] = useState([]);
  useEffect(() => { request('/blog').then((x) => setPosts(x.data)).catch(() => {}); }, []);
  return (
    <>
      <PageHero title="The journal" crumb="Journal" sub="Practical advice on choosing, raising and caring for your pet." image="https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container">
        <AdSlot placement="BLOG" />
        {posts.length ? <div className="blog-grid">{posts.map((p, i) => (
          <Link className="blog-card reveal" style={{ '--i': i % 3 }} to={`/blog/${p.slug}`} key={p.id}>
            <div className="bc-img" style={{ backgroundImage: `url(${p.image || blogImg})` }} />
            <div className="bc-body"><small>{fmt(p.publishedAt)}</small><h3>{p.title}</h3><p>{p.excerpt}</p><span className="lc-link">Read article <i className="fa-solid fa-arrow-right" /></span></div>
          </Link>))}</div>
          : <div className="empty-state"><span className="empty-icon"><i className="fa-regular fa-newspaper" /></span><h2>No articles yet</h2><p>Check back soon.</p></div>}
      </div></section>
      <Newsletter />
    </>
  );
}
export function BlogDetail() {
  const { slug } = useParams();
  const [post, setPost] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { request(`/blog/${slug}`).then((x) => setPost(x.data)).catch(() => setMissing(true)); }, [slug]);
  if (missing) return <div className="page-loading">Article not found. <Link to="/blog">Back to the journal</Link></div>;
  if (!post) return <div className="page-loading"><span className="spinner" /> Loading</div>;
  return (
    <>
      <PageHero title={post.title} crumb="Article" sub={`${fmt(post.publishedAt)} · ${brand.name} journal`} />
      <article className="section tight"><div className="container narrow article">
        {post.image && <img className="article-img" src={post.image} alt="" />}
        {String(post.body).split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
        <AdSlot placement="BLOG" />
        <Link to="/blog" className="btn btn-outline"><i className="fa-solid fa-arrow-left" /> Back to the journal</Link>
      </div></article>
    </>
  );
}
