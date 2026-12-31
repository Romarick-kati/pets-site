import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import ListingCard, { fallbackImg } from '../components/ListingCard';
import Reviews from '../components/Reviews';
import AdSlot from '../components/AdSlot';
import { Stars } from '../components/Stars';
import { mediaUrl, money, request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { countries, legalNotice } from '../lib/countries';
import { depositFor } from './Checkout';
import { brand, whatsappLink } from '../lib/brand';
import { attribution, pixel } from '../lib/meta';
import { useSettings } from '../lib/settings';

const incIcon = { 'Vet check': 'fa-stethoscope', Vaccinations: 'fa-syringe', Microchip: 'fa-microchip', 'Health records': 'fa-file-medical' };
const incSub = { 'Vet check': 'Nose-to-tail exam', Vaccinations: 'Up to date', Microchip: 'Included', 'Health records': 'Provided' };
const delSub = { 'Free ground transport': 'Ask the seller about safe, professional transport and dates.', 'Flight companion': 'For air delivery, ask how your puppy travels in the cabin with a companion.', 'In-person pickup': 'Pick up your puppy directly and meet the seller.' };
const careList = ['A welcoming start to daily care', 'Supervised discovery during waking hours', 'Meals suited to a growing puppy', 'A clean, comfortable space through the day', 'Gentle handling and time with people', 'A calm, quiet place to rest'];
const delIcon = { 'Free ground transport': 'fa-truck', 'Flight companion': 'fa-plane', 'In-person pickup': 'fa-handshake' };

function ShareBtn({ title }) {
  const [done, setDone] = useState(false);
  async function share() {
    const url = window.location.href;
    try { if (navigator.share) { await navigator.share({ title, url }); return; } await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* cancelled */ }
  }
  return <button className="share-fab" onClick={share} aria-label="Share this listing"><i className={`fa-solid ${done ? 'fa-check' : 'fa-share-nodes'}`} /></button>;
}

export default function PetPage() {
  useSettings();
  const { slug } = useParams();
  const { hash } = useLocation();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [siblings, setSiblings] = useState([]);
  const [rating, setRating] = useState(null);
  const [error, setError] = useState('');
  const [shot, setShot] = useState(0);
  const [more, setMore] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '', consent: false });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setItem(null); setShot(0); setSent(false); setMore(false); setError('');
    request(`/listings/${slug}`).then((x) => {
      setItem(x.data);
      const t = x.data.breedOrType?.slug;
      request(`/listings?${t ? `type=${t}` : `category=${x.data.category?.slug || ''}`}&limit=6`).then((s) => setSiblings(s.data.filter((y) => y.id !== x.data.id).slice(0, 4))).catch(() => {});
    }).catch((e) => setError(e.message));
    request(`/listings/${slug}/reviews`).then((x) => setRating(x.data)).catch(() => {});
  }, [slug]);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || `${user.firstName} ${user.lastName}`.trim(), email: f.email || user.email })); }, [user]);
  useEffect(() => { document.body.classList.add('has-mbar'); return () => { document.body.classList.remove('has-mbar'); delete document.body.dataset.pet; }; }, []);
  useEffect(() => {
    if (!item) return;
    document.body.dataset.pet = item.title;
    pixel('ViewContent', { content_ids: [item.id], content_name: item.title, content_type: 'product', content_category: item.category?.name, value: Number(item.price) || undefined, currency: item.currency });
  }, [item]);
  useEffect(() => { if (item && hash === '#enquiry') setTimeout(() => document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250); }, [item, hash]);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const att = attribution(); await request('/enquiries', { method: 'POST', body: JSON.stringify({ ...form, phone: form.phone || undefined, listingId: item.id, attribution: att }) }); pixel('Lead', { content_name: item.title, content_ids: [item.id], value: Number(item.price) || undefined, currency: item.currency }, att.eventId); setSent(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  if (!item) return error ? <div className="page-loading"><i className="fa-solid fa-circle-exclamation" /> {error} <Link to="/pets">Back to listings</Link></div> : <div className="page-loading"><span className="spinner" /> Loading</div>;

  const a = item.attributes || {};
  const media = item.media?.length ? item.media : [{ storageKey: fallbackImg, altText: item.title }];
  const country = countries.find((c) => c.code === item.country);
  const locale = item.country === 'US' ? 'en-US' : 'en-GB';
  const fmt = (d) => new Date(d).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
  const price = Number(item.price || 0);
  const dep = price ? depositFor(price, a.deposit) : 0;
  const long = (item.description || '').length > 220;
  const chips = [['Age', a.age], ['Born', a.born && fmt(a.born)], ['Exp adult weight', a.adultWeight]].filter((x) => x[1]);
  const facts = [['fa-venus-mars', 'Gender', a.gender], ['fa-palette', 'Colour', a.color], ['fa-ruler-vertical', 'Size', a.size], ['fa-syringe', 'Vaccinated', a.vaccinated], ['fa-microchip', 'Microchipped', a.microchipped], ['fa-location-dot', 'Location', [item.locationPublic, country?.name].filter(Boolean).join(', ')]].filter((x) => x[2]);
  const tagLine = [a.gender, a.color, item.breedOrType?.name].filter(Boolean);
  const first = item.title.split(' ')[0];
  const sellerMail = a.sellerEmail || brand.email;
  const mailHref = `mailto:${sellerMail}?subject=${encodeURIComponent(`Enquiry about ${item.title}`)}&body=${encodeURIComponent(`Hi, I'm interested in ${item.title}.\n${typeof window !== 'undefined' ? window.location.href : ''}\n\nMy name is `)}`;
  const inc = a.includes || [];
  const essentials = [
    inc.includes('Microchip') && ['fa-paw', 'Microchip enrolment', `Ask for ${first}’s microchip number so you can link it to your contact details and be reunited if you are ever separated.`],
    (inc.includes('Vet check') || inc.includes('Vaccinations')) && ['fa-shield-heart', 'Health check & vaccinations', `Ask the seller for ${first}’s veterinary exam and age-appropriate vaccination records before you collect.`],
    inc.includes('Health records') && ['fa-folder-medical', 'Health records', `Request ${first}’s veterinary and vaccination records so your own vet can support a healthy future.`],
  ].filter(Boolean);

  return (
    <>
      <div className="detail-top"><div className="container"><nav className="crumbs dark"><Link to="/pets">Pets</Link><i className="fa-solid fa-chevron-right" />{item.breedOrType && <><Link to={`/breeds/${item.breedOrType.slug}`}>{item.breedOrType.name}</Link><i className="fa-solid fa-chevron-right" /></>}<span>{item.title}</span></nav></div></div>
      <section className="section tight">
        <div className="container detail-grid">
          <div className="detail-main">
            <div className="gallery">
              <div className="gallery-main"><img src={mediaUrl(media[shot].storageKey)} alt={media[shot].altText || item.title} onError={(e) => { e.currentTarget.src = fallbackImg; }} /><ShareBtn title={item.title} />{item.isDemo && <span className="demo-pill">Demo listing</span>}</div>
              {media.length > 1 && <div className="thumbs">{media.map((m, i) => <button key={i} className={i === shot ? 'on' : ''} onClick={() => setShot(i)} aria-label={`Photo ${i + 1}`}><img src={mediaUrl(m.storageKey)} alt="" /></button>)}</div>}
            </div>

            <div className="detail-head">
              <h1>{item.title}</h1>
              <strong className="detail-price">{money(item.price, item.currency) || 'Price on enquiry'}</strong>
            </div>
            {rating && rating.count > 0 && <a href="#reviews" className="rate-line"><Stars value={rating.average} size="1.05rem" /> <b>{rating.average.toFixed(1)}</b><span>({rating.count} reviews{rating.sample ? ', sample' : ''})</span></a>}
            {(a.freeDelivery || a.goHome) && <div className="delivery-line">{a.freeDelivery && <span><i className="fa-solid fa-truck-fast" /> Free delivery</span>}{a.goHome && <span className="gohome"><i className="dot-g" /> Go-home date {fmt(a.goHome)}</span>}</div>}
            <p className="tagline">{tagLine.map((t, i) => <span key={t}>{i > 0 && <i className="sep">•</i>}{t}</span>)}</p>

            <p className={`prose clamp${more ? ' open' : ''}`}>{item.description}</p>
            {long && <button className="link-btn" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show more'}</button>}

            <AdSlot placement="PET_DETAIL" />
            {chips.length > 0 && <div className="chips-3">{chips.map(([k, v]) => <div key={k}><b>{v}</b><small>{k}</small></div>)}</div>}
            <div className="info-grid">{facts.map(([ic, k, v]) => <div className="info-item" key={k}><span><i className={`fa-solid ${ic}`} /></span><div><small>{k}</small><b>{v}</b></div></div>)}</div>

            {a.includes?.length > 0 && (
              <div className="inc-box"><span className="box-label">Included with {first}</span>
                <div className="inc-grid2">{a.includes.map((t) => <div key={t}><span><i className={`fa-solid ${incIcon[t] || 'fa-check'}`} /></span><div><b>{t}</b><small>{incSub[t] || 'Listed by seller'}</small></div></div>)}</div>
                <p className="muted small">Listed by the seller. Please confirm each item with them before you reserve.</p></div>
            )}

            <div className="d-card care-card">
              <span className="box-label">Raised with care</span>
              <h2 className="h3">{first}’s story starts here</h2>
              {a.sellerName && <p className="by-line"><i className="fa-solid fa-shield-heart" /> <span>Raised by <b>{a.sellerName}</b>{a.sellerLocation ? `, ${a.sellerLocation}` : ''}</span></p>}
              <div className="care-two">
                <div><span><i className="fa-solid fa-user-doctor" /></span><div><b>Veterinary care</b><small>Ask for the vet exam record before collection</small></div></div>
                <div><span><i className="fa-solid fa-heart" /></span><div><b>Early socialisation</b><small>Ask how {first} has been raised and handled</small></div></div>
              </div>
              <p>The first weeks shape a happy, confident dog. When you speak to {a.sellerName || 'the seller'}, ask how {first} has been raised and look for these signs of good early care:</p>
              <ul className="care-list">{careList.map((t) => <li key={t}><i className="fa-solid fa-check" /> {t}</li>)}</ul>
              {(a.sellerAbout || a.sellerFacebook) && <div className="care-seller">{a.sellerAbout && <p className="muted">{a.sellerAbout}</p>}
                <div className="row-actions left">
                  {a.sellerFacebook && <a className="btn btn-fb btn-sm" data-track="facebook" href={a.sellerFacebook} target="_blank" rel="noopener noreferrer"><i className="fa-brands fa-facebook" /> Visit on Facebook</a>}
                  <a className="btn btn-outline btn-sm" href="#enquiry"><i className="fa-regular fa-comment-dots" /> Ask about {first}</a>
                  <a className="btn btn-outline btn-sm" data-track="email" href={mailHref}><i className="fa-regular fa-envelope" /> Email {a.sellerName ? 'the breeder' : 'us'}</a>
                </div></div>}
            </div>

            {(a.parents?.length > 0 || siblings.length > 0) && (
              <div className="family">
                <h2 className="h3">Meet the family</h2><p className="muted">Get to know the parents and siblings.</p>
                {a.parents?.length > 0 && <><h3 className="fam-h">Parents</h3>
                  <div className="parent-grid">{a.parents.map((p) => (
                    <div className="parent" key={p.name}><span className="p-ic"><i className="fa-solid fa-dog" /></span>
                      <div><div className="p-top"><b>{p.name}</b><em className={p.role === 'Mom' ? 'mom' : 'dad'}>{p.role}</em></div><small className="muted">{item.breedOrType?.name}</small>
                        <div className="p-facts">{p.weight && <div><i className="fa-solid fa-weight-scale" /><small>Weight</small><b>{p.weight}</b></div>}{p.health && <div><i className="fa-solid fa-circle-check" /><small>Health testing</small><b>{p.health}</b></div>}{p.registration && <div><i className="fa-solid fa-certificate" /><small>Registration</small><b>{p.registration}</b></div>}</div></div></div>
                  ))}</div></>}
                {siblings.length > 0 && <><h3 className="fam-h">Siblings</h3><div className="sib-grid">{siblings.map((x) => <ListingCard key={x.id} item={x} ask compact available />)}</div></>}
              </div>
            )}

            {essentials.length > 0 && (
              <div className="d-card ess-card"><h2 className="h3"><span className="serif-mark">{first}</span>’s essentials</h2>
                <div className="ess-list">{essentials.map(([ic, t, d]) => <div key={t}><span><i className={`fa-solid ${ic}`} /></span><div><b>{t}</b><p>{d}</p></div></div>)}</div></div>
            )}

            <div className="support">
              <div className="sup-label"><i /> <span><i className="fa-regular fa-heart" /> Support beyond adoption</span> <i /></div>
              <div className="sup-grid">
                <Link to="/health-and-care" className="sup-card"><span><i className="fa-solid fa-graduation-cap" /></span><b>Care guides</b><small>Practical advice for the first weeks and beyond.</small></Link>
                <button className="sup-card" onClick={() => window.dispatchEvent(new Event('open-chat'))}><span><i className="fa-solid fa-headset" /></span><b>Ask a specialist</b><small>Questions after you bring {first} home? Message us.</small></button>
                <Link to="/safety" className="sup-card"><span><i className="fa-solid fa-user-shield" /></span><b>Buyer safety</b><small>Tips for safe, confident buying.</small></Link>
              </div>
              <div className="sup-hero"><span className="tag">Included</span><span className="sup-ic"><i className="fa-solid fa-hand-holding-heart" /></span><div><b>Pawvilla support</b><p>Your deposit is recorded with a receipt in your account, and our team is here every day, {brand.hours.replace('Daily, ', '').toLowerCase()}, to help you with questions about {first}.</p></div></div>
            </div>

            {a.delivery?.length > 0 && (
              <div className="deliv"><h2 className="h3 center">Getting {first} home</h2><p className="muted center">Flexible options, as offered by the seller. Ask them for details and dates.</p>
                <div className="del-cards">{a.delivery.map((t) => <div key={t}><span><i className={`fa-solid ${delIcon[t] || 'fa-check'}`} /></span><div><b>{t}</b><small>{delSub[t] || 'Ask the seller for details.'}</small></div></div>)}</div>
                <Link to="/how-it-works" className="video-card" style={media[1] || media[0] ? { backgroundImage: `url(${mediaUrl((media[1] || media[0]).storageKey)})` } : undefined}><span className="vc-label">See how it works</span><span className="vc-play"><i className="fa-solid fa-play" /></span></Link></div>
            )}

            <div className="notice soft"><i className="fa-solid fa-scale-balanced" /> <span><b>Local rules.</b> {legalNotice[item.country] || legalNotice.GB}</span></div>
            <Reviews slug={item.slug} />
          </div>

          <aside className="enquiry-card" id="enquiry">
            {price > 0 && <div className="buy-box"><div><small>Price</small><strong>{money(item.price, item.currency)}</strong></div><Link className="btn btn-accent btn-lg btn-block" data-track="reserve" to={`/checkout/${item.slug}`}><i className="fa-solid fa-bag-shopping" /> Reserve for {money(dep, item.currency)}</Link><p><i className="fa-regular fa-credit-card" /> Card <span>·</span> <i className="fa-brands fa-bitcoin" /> Bitcoin <span>·</span> Balance {money(price - dep, item.currency)} on collection</p></div>}
            <h2>Ask about {first}</h2>
            <p className="muted">Send a message and the seller will get back to you.</p>
            {sent ? <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> Your enquiry has been sent. We will be in touch soon.</p> : (
              <form className="form-stack" onSubmit={submit}>
                <label className="field">Your name<input required minLength="2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                <label className="field">Email address<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
                <label className="field">Phone <em>(optional)</em><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
                <label className="field">Message<textarea required minLength="10" rows="4" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder={`Hi, I would like to know more about ${first}.`} /></label>
                <label className="check"><input type="checkbox" required checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> I agree to be contacted about this enquiry.</label>
                {error && <p className="form-error">{error}</p>}
                <button disabled={busy} className="btn btn-primary btn-block btn-lg">{busy ? 'Sending' : 'Send enquiry'} <i className="fa-solid fa-paper-plane" /></button>
              </form>
            )}
            <a className="btn btn-wa btn-block" data-track="whatsapp_pet" href={whatsappLink(`Hi, I'm interested in ${item.title}: ${typeof window !== 'undefined' ? window.location.href : ''}`, a.sellerWhatsapp)} target="_blank" rel="noopener noreferrer"><i className="fa-brands fa-whatsapp" /> Chat on WhatsApp</a>
            <a className="btn btn-outline btn-block mail-btn" data-track="email" href={mailHref}><i className="fa-regular fa-envelope" /> Email {sellerMail}</a>
            <ul className="assure"><li><i className="fa-solid fa-lock" /> Your details are kept private</li><li><i className="fa-solid fa-ban" /> No obligation to buy</li></ul>
          </aside>
        </div>
      </section>

      <div className="mbar" role="region" aria-label="Quick actions">
        <a className="btn btn-ask" href="#enquiry" onClick={(e) => { e.preventDefault(); document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}><i className="fa-solid fa-wand-magic-sparkles" /> Ask About Me <i className="fa-solid fa-chevron-right" /></a>
        {price > 0 ? <Link className="btn btn-reserve" data-track="reserve" to={`/checkout/${item.slug}`}>Reserve for {money(dep, item.currency)}</Link> : <a className="btn btn-reserve" href="#enquiry">Enquire</a>}
      </div>
    </>
  );
}
