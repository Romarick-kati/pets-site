import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import ListingCard from '../components/ListingCard';
import { Stars } from '../components/Stars';
import { Newsletter } from '../components/Layout';
import { mediaUrl, money, request } from '../lib/api';
import { countries } from '../lib/countries';
import { attribution, pixel } from '../lib/meta';

/* ---------- Sell a pet ---------- */
export function Sell() {
  const [f, setF] = useState({ name: '', email: '', country: 'GB', selling: 'Dogs', about: '', consent: false });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    const country = countries.find((c) => c.code === f.country)?.name;
    const message = `Seller application\nCountry: ${country}\nSelling: ${f.selling}\n\n${f.about}`;
    try { const att = attribution(); await request('/contact', { method: 'POST', body: JSON.stringify({ name: f.name, email: f.email, message, consent: f.consent, attribution: att }) }); pixel('Lead', { content_name: 'seller application' }, att.eventId); setDone(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const perks = [['fa-earth-europe', 'Reach buyers worldwide', 'Your listings are seen by pet lovers in the UK, Ireland, USA, Canada, Australia and beyond.'], ['fa-shield-halved', 'Get paid securely', 'Take deposits and payments by card or Bitcoin through our checkout.'], ['fa-star', 'Build your reputation', 'Collect star ratings and reviews from happy owners.'], ['fa-clipboard-check', 'Simple listing tools', 'Add photos, health details and pricing in minutes.']];
  const steps = [['Apply', 'Tell us about you and the animals you sell.'], ['Get verified', 'We review your details and welfare standards.'], ['List your pets', 'Publish listings with photos and full information.'], ['Meet buyers', 'Answer enquiries and receive deposits online.']];
  return (
    <>
      <PageHero title="Sell your pets with confidence" crumb="Sell a pet" sub="Join responsible breeders and rehoming centres on a platform buyers trust." image="https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container">
        <div className="about-grid four">{perks.map(([ic, t, d], i) => <div className="about-card reveal" style={{ '--i': i }} key={t}><span className="step-icon"><i className={`fa-solid ${ic}`} /></span><h2 className="h3">{t}</h2><p>{d}</p></div>)}</div>
      </div></section>
      <section className="section section-alt"><div className="container contact-grid">
        <div>
          <span className="eyebrow">How selling works</span><h2>Four steps to your first listing</h2>
          <div className="timeline left">{steps.map(([t, d], i) => <div className="tl-item reveal" key={t}><span className="tl-num">{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}</div>
        </div>
        <div className="enquiry-card flat">
          <h2>Apply to sell</h2>
          {done ? <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> Thanks. We have your application and will be in touch soon.</p> : (
            <form className="form-stack" onSubmit={submit}>
              <label className="field">Your name or business<input required minLength="2" value={f.name} onChange={set('name')} /></label>
              <label className="field">Email address<input type="email" required value={f.email} onChange={set('email')} /></label>
              <div className="two-col">
                <label className="field">Country<span className="select-wrap"><select value={f.country} onChange={set('country')}>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select><i className="fa-solid fa-chevron-down" /></span></label>
                <label className="field">You sell<span className="select-wrap"><select value={f.selling} onChange={set('selling')}>{['Dogs', 'Cats', 'Small pets', 'Birds', 'Several types'].map((x) => <option key={x}>{x}</option>)}</select><i className="fa-solid fa-chevron-down" /></span></label>
              </div>
              <label className="field">Tell us about your setup<textarea rows="4" required minLength="10" value={f.about} onChange={set('about')} placeholder="Experience, where animals are raised, licences or registrations" /></label>
              <label className="check"><input type="checkbox" required checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /> I agree to be contacted about my application.</label>
              {error && <p className="form-error">{error}</p>}
              <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'Sending' : 'Submit application'} <i className="fa-solid fa-paper-plane" /></button>
            </form>
          )}
        </div>
      </div></section>
      <Newsletter />
    </>
  );
}

/* ---------- Help centre ---------- */
export function Help() {
  const topics = [['fa-circle-question', 'FAQs', 'Quick answers to common questions', '/faq'], ['fa-user-shield', 'Buyer safety', 'Avoid scams and buy with confidence', '/safety'], ['fa-route', 'How it works', 'From search to welcome home', '/how-it-works'], ['fa-stethoscope', 'Health and care', 'Guidance for new owners', '/health-and-care'], ['fa-shield-heart', 'Our standards', 'What we expect from every listing', '/standards'], ['fa-envelope', 'Contact us', 'Talk to a real person', '/contact']];
  return (
    <>
      <PageHero title="How can we help?" crumb="Help centre" sub="Find answers, safety advice and ways to get in touch." image="https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container">
        <div className="help-grid">{topics.map(([ic, t, d, to], i) => <Link to={to} className="help-card reveal" style={{ '--i': i % 3 }} key={t}><span className="type-icon"><i className={`fa-solid ${ic}`} /></span><div><h3>{t}</h3><p>{d}</p></div><i className="fa-solid fa-arrow-right go" /></Link>)}</div>
      </div></section>
      <Newsletter />
    </>
  );
}

/* ---------- All reviews ---------- */
export function ReviewsPage() {
  const [d, setD] = useState(null);
  useEffect(() => { request('/reviews/summary?limit=50').then((x) => setD(x.data)).catch(() => {}); }, []);
  const rows = d?.recent || [];
  const dist = [5, 4, 3, 2, 1].map((n) => [n, rows.filter((r) => r.rating === n).length]);
  const max = Math.max(1, ...dist.map((x) => x[1]));
  return (
    <>
      <PageHero title="Reviews from our community" crumb="Reviews" sub="Honest feedback from people who found their companion through the platform." image="https://images.unsplash.com/photo-1601979031925-424e53b6caaa?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container">
        {!d ? <div className="page-loading"><span className="spinner" /> Loading</div> : (
          <div className="reviews-layout">
            <aside className="rating-card">
              <strong>{d.average.toFixed(1)}</strong><Stars value={d.average} size="1.4rem" /><small>{d.count} reviews{d.sample ? ' (sample data)' : ''}</small>
              <div className="bars">{dist.map(([n, c]) => <div key={n}><span>{n} <i className="fa-solid fa-star" /></span><div><i style={{ width: `${(c / max) * 100}%` }} /></div><em>{c}</em></div>)}</div>
            </aside>
            <div className="quote-grid two">{rows.map((r, i) => (
              <figure className="quote reveal" style={{ '--i': i % 2 }} key={r.id}><Stars value={r.rating} /><blockquote>{r.comment}</blockquote><figcaption><span className="avatar">{r.name[0]}</span><span><b>{r.name}</b><small>{r.city || r.listing || 'Verified buyer'}</small></span></figcaption></figure>
            ))}{!rows.length && <p className="muted">No written reviews yet.</p>}</div>
          </div>
        )}
      </div></section>
      <Newsletter />
    </>
  );
}

/* ---------- Breed landing page ---------- */
export function BreedDetail() {
  const { slug } = useParams();
  const [breed, setBreed] = useState(undefined);
  const [items, setItems] = useState(null);
  const [rating, setRating] = useState(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [chip, setChip] = useState('all');
  useEffect(() => {
    setBreed(undefined); setItems(null); setChip('all'); setQ('');
    request('/breeds-or-types').then((x) => setBreed(x.data.find((b) => b.slug === slug) || null)).catch(() => setBreed(null));
    request(`/listings?type=${slug}&limit=24`).then((x) => setItems(x.data)).catch(() => setItems([]));
    request('/reviews/summary').then((x) => setRating(x.data)).catch(() => {});
  }, [slug]);
  if (breed === undefined) return <div className="page-loading"><span className="spinner" /> Loading</div>;
  if (!breed) return <div className="page-loading">Breed not found. <Link to="/breeds">Back to breeds</Link></div>;

  const all = items || [];
  const cheapest = all.filter((i) => i.price).sort((x, y) => x.price - y.price)[0];
  const free = all.some((i) => i.attributes?.freeDelivery);
  const shown = all
    .filter((i) => (chip === 'all' || (chip === 'boys' && i.attributes?.gender === 'Male') || (chip === 'girls' && i.attributes?.gender === 'Female') || (chip === 'delivery' && i.attributes?.freeDelivery)) && `${i.title} ${i.description}`.toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => (sort === 'low' ? x.price - y.price : sort === 'high' ? y.price - x.price : new Date(y.createdAt) - new Date(x.createdAt)));
  const hero = mediaUrl(all[0]?.media?.[0]?.storageKey);
  const chips = [['all', 'All'], ['boys', 'Boys'], ['girls', 'Girls'], ...(free ? [['delivery', 'Free delivery']] : [])];
  return (
    <>
      <section className="breed-hero">
        <div className="container bh-grid">
          <div className="bh-copy">
            <nav className="crumbs dark"><Link to="/">Home</Link><i className="fa-solid fa-chevron-right" /><Link to="/breeds">Breeds</Link><i className="fa-solid fa-chevron-right" /><span>{breed.name}</span></nav>
            <span className="eyebrow rise">Your next family member</span>
            <h1 className="rise" style={{ '--d': '80ms' }}>{breed.name} Puppies <span className="hl2">for Sale</span></h1>
            <p className="bh-count rise" style={{ '--d': '140ms' }}><b>{all.length} available today</b>{cheapest && <> · From {money(cheapest.price, cheapest.currency)}</>}</p>
            {rating && <p className="rate-line rise" style={{ '--d': '180ms' }}><Stars value={rating.average} size="1.05rem" /> <b>{rating.average.toFixed(1)}</b><span>from {rating.count} reviews{rating.sample ? ' (sample)' : ''}</span></p>}
            <ul className="bh-points rise" style={{ '--d': '220ms' }}><li><i className="fa-solid fa-clipboard-check" /> Listings reviewed before they go live</li><li><i className="fa-solid fa-lock" /> Reserve online by card or Bitcoin</li>{free && <li><i className="fa-solid fa-truck-fast" /> Free delivery on selected puppies</li>}</ul>
            <div className="row-actions left rise" style={{ '--d': '280ms' }}>
              <a className="btn btn-primary" href="#available" onClick={(e) => { e.preventDefault(); document.getElementById('available')?.scrollIntoView({ behavior: 'smooth' }); }}>See available {breed.name}s <i className="fa-solid fa-arrow-down" /></a>
              <button className="btn btn-outline" onClick={() => window.dispatchEvent(new Event('open-chat'))}><i className="fa-solid fa-headset" /> Ask a specialist</button>
            </div>
          </div>
          {hero && <div className="bh-media rise" style={{ '--d': '160ms' }}><img src={hero} alt={`${breed.name} puppy`} /></div>}
        </div>
      </section>
      <section className="section tight" id="available"><div className="container">
        <div className="section-head left"><span className="eyebrow">The little faces behind the breed</span><h2>Meet your kind of {breed.name}.</h2></div>
        <div className="breed-bar">
          <div className="chips">{chips.map(([k, t]) => <button key={k} className={`chip${chip === k ? ' on' : ''}`} onClick={() => setChip(k)}>{t}</button>)}</div>
          <div className="bb-tools">
            <div className="select-wrap"><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="newest">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select><i className="fa-solid fa-chevron-down" /></div>
            <div className="f-search"><i className="fa-solid fa-magnifying-glass" /><input placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          </div>
        </div>
        {items === null ? <div className="skeleton-grid">{[0, 1, 2].map((n) => <div key={n} className="skeleton" />)}</div>
          : shown.length ? <div className="listing-grid compact-grid">{shown.map((i) => <ListingCard key={i.id} item={i} ask compact />)}</div>
          : <div className="empty-state"><span className="empty-icon"><i className="fa-solid fa-paw" /></span><h2>No {breed.name} match right now</h2><p>Try another filter, or browse every pet.</p><Link className="btn btn-primary" to="/pets">Browse all pets</Link></div>}
      </div></section>
      <Newsletter />
    </>
  );
}
