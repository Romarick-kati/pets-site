import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ListingCard from '../components/ListingCard';
import { Newsletter } from '../components/Layout';
import { useSettings } from '../lib/settings';
import { brand } from '../lib/brand';
import { request } from '../lib/api';
import { categories as demoCats, sampleReviews } from '../lib/demoData';
import { Stars } from '../components/Stars';
import AdSlot from '../components/AdSlot';

const icons = { dogs: 'fa-dog', cats: 'fa-cat', 'small-pets': 'fa-otter', birds: 'fa-dove' };
const steps = [
  ['fa-magnifying-glass', 'Search', 'Browse by pet type, breed and location, then narrow it down with filters.'],
  ['fa-comments', 'Ask', 'Send an enquiry straight from the listing and talk to the seller directly.'],
  ['fa-house-chimney', 'Meet', 'Visit, ask your questions and see how the animal has been raised.'],
  ['fa-heart', 'Welcome home', 'Decide in your own time, with the answers you need.'],
];

export default function Home() {
  useSettings();
  const [items, setItems] = useState(null);
  const [cats, setCats] = useState(demoCats);
  const [posts, setPosts] = useState([]);
  const [rev, setRev] = useState({ average: 4.8, count: 128, sample: true, recent: sampleReviews });
  const [f, setF] = useState({ q: '', category: '' });
  const go = useNavigate();

  useEffect(() => {
    request('/listings?limit=6').then((x) => setItems(x.data)).catch(() => setItems([]));
    request('/categories').then((x) => x.data.length && setCats(x.data)).catch(() => {});
    request('/reviews/summary').then((x) => x.data.count > 0 ? setRev(x.data) : null).catch(() => {});
    request('/blog').then((x) => setPosts(x.data.slice(0, 3))).catch(() => {});
  }, []);

  const search = (e) => { e.preventDefault(); go(`/pets?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`); };

  return (
    <>
      <section className="hero">
        <i className="fa-solid fa-paw hero-paw p1" /><i className="fa-solid fa-paw hero-paw p2" /><i className="fa-solid fa-paw hero-paw p3" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow rise" style={{ '--d': '0ms' }}>Trusted pet marketplace</span>
            <h1 className="rise" style={{ '--d': '80ms' }}>Find the pet that fits <span className="hl">your life</span></h1>
            <p className="lead rise" style={{ '--d': '160ms' }}>Browse reviewed listings, talk to sellers directly and take your time. From puppies and kittens to small pets and birds, start your search here.</p>
            <form className="hero-search rise" style={{ '--d': '240ms' }} onSubmit={search}>
              <label className="hs-field">
                <i className="fa-solid fa-magnifying-glass" />
                <input placeholder="Breed or name" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
              </label>
              <label className="hs-field">
                <i className="fa-solid fa-paw" />
                <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} aria-label="Pet type">
                  <option value="">All pets</option>
                  {cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <button className="btn btn-primary">Search</button>
            </form>
            <div className="rating-row rise" style={{ '--d': '300ms' }}><Stars value={rev.average} size="1.15rem" /><b>{rev.average.toFixed(1)}</b><span>out of 5 from {rev.count} buyer reviews{rev.sample ? ' (sample)' : ''}</span></div>
            <ul className="hero-points rise" style={{ '--d': '360ms' }}>
              <li><i className="fa-solid fa-circle-check" /> Free to browse</li>
              <li><i className="fa-solid fa-circle-check" /> Contact sellers directly</li>
              <li><i className="fa-solid fa-circle-check" /> No obligation</li>
            </ul>
          </div>
          <div className="hero-media rise" style={{ '--d': '200ms' }}>
            <img src="/pets/taco-2.jpg" alt="Taco, a blue merle French Bulldog puppy in a mustard bow tie" />
            <div className="float-card fc-a"><span className="fc-icon"><i className="fa-solid fa-shield-heart" /></span><div><b>Reviewed listings</b><small>Checked before publishing</small></div></div>
            <div className="float-card fc-b fc-rating"><div className="fc-score">{rev.average.toFixed(1)}</div><div><Stars value={rev.average} size="1rem" /><small>{rev.count} happy buyers</small></div></div>
            <div className="float-card fc-c"><span className="fc-icon accent"><i className="fa-solid fa-hand-holding-heart" /></span><div><b>Reserve online</b><small>Card or Bitcoin</small></div></div>
          </div>
        </div>
      </section>

      <section className="trust-bar">
        <div className="container trust-in">
          {[['fa-scale-balanced', 'Responsible selling', 'Standards that follow local animal welfare rules'], ['fa-lock', 'Secure payments', 'Reserve online by card or Bitcoin'], ['fa-clipboard-check', 'Reviewed listings', 'Checked before they go live'], ['fa-globe', 'Worldwide', 'UK, Ireland, USA, Canada, Australia and more']].map(([ic, t, d]) => <div key={t}><span><i className={`fa-solid ${ic}`} /></span><div><b>{t}</b><small>{d}</small></div></div>)}
        </div>
      </section>

      <div className="container"><AdSlot placement="HOME_TOP" /></div>

      <section className="section">
        <div className="container">
          <div className="section-head reveal"><span className="eyebrow">Browse by type</span><h2>What are you looking for?</h2></div>
          <div className="cat-grid">
            {cats.map((c, i) => (
              <Link key={c.id} to={`/pets?category=${c.slug}`} className="cat-tile reveal" style={{ '--i': i }}>
                <span className="cat-icon"><i className={`fa-solid ${icons[c.slug] || 'fa-paw'}`} /></span>
                <h3>{c.name}</h3><p>{c.description}</p>
                <span className="cat-go">Browse <i className="fa-solid fa-arrow-right" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-row reveal">
            <div className="section-head left"><span className="eyebrow">Just listed</span><h2>Latest companions</h2></div>
            <Link to="/pets" className="btn btn-outline">View all pets <i className="fa-solid fa-arrow-right" /></Link>
          </div>
          {items === null ? <div className="skeleton-grid">{[0, 1, 2].map((n) => <div key={n} className="skeleton" />)}</div>
            : items.length ? <div className="listing-grid">{items.map((i, n) => <div className="reveal" style={{ '--i': n % 3 }} key={i.id}><ListingCard item={i} /></div>)}</div>
            : <div className="empty-state"><span className="empty-icon"><i className="fa-solid fa-paw" /></span><h2>New pets are on their way</h2><p>Check back soon or browse everything we have.</p><Link to="/pets" className="btn btn-primary">Browse pets</Link></div>}
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <div className="breeder-band reveal">
            <div className="bb-photos"><img src="/pets/taco-1.jpg" alt="Taco the French Bulldog" /><img src="/pets/mochi-1.jpg" alt="Mochi the French Bulldog" /></div>
            <div className="bb-copy">
              <span className="eyebrow">Featured breeder</span>
              <h2>Tato’s Frenchies</h2>
              <p className="muted"><i className="fa-solid fa-location-dot" /> Florida, USA</p>
              <p>French Bulldog breeder in Florida. Meet their puppies here, ask questions directly and reserve online, or follow their updates on Facebook.</p>
              <div className="row-actions left">
                <Link className="btn btn-primary" to="/breeds/french-bulldog">See French Bulldog puppies <i className="fa-solid fa-arrow-right" /></Link>
                <a className="btn btn-fb" data-track="facebook" href={brand.facebook} target="_blank" rel="noopener noreferrer"><i className="fa-brands fa-facebook" /> Facebook</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container"><AdSlot placement="HOME_MID" /></div>

      <section className="section">
        <div className="container">
          <div className="section-head reveal"><span className="eyebrow">How it works</span><h2>From first search to welcome home</h2></div>
          <div className="steps">
            {steps.map(([ic, t, d], i) => (
              <article className="step reveal" style={{ '--i': i }} key={t}>
                <span className="step-num">{i + 1}</span>
                <span className="step-icon"><i className={`fa-solid ${ic}`} /></span>
                <h3>{t}</h3><p>{d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section tight">
        <div className="container">
          <div className="pay-band reveal">
            <div className="pay-copy"><span className="eyebrow">Pay your way</span><h2>Reserve securely, online</h2><p>Hold your new companion with a small deposit or pay in full. Choose a debit or credit card, or pay with Bitcoin.</p></div>
            <div className="pay-methods">
              <div><i className="fa-regular fa-credit-card" /><b>Card</b><span><i className="fa-brands fa-cc-visa" /> <i className="fa-brands fa-cc-mastercard" /> <i className="fa-brands fa-cc-amex" /> <i className="fa-brands fa-apple-pay" /> <i className="fa-brands fa-google-pay" /></span></div>
              <div><i className="fa-brands fa-bitcoin" /><b>Bitcoin</b><span>Pay by QR code or address</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="match-banner reveal">
            <div><span className="eyebrow">Not sure where to start?</span><h2>Take the two-minute match quiz</h2><p>Answer a few questions about your home and routine and we will suggest the pets that suit you best.</p></div>
            <Link to="/match" className="btn btn-primary btn-lg">Start the quiz <i className="fa-solid fa-arrow-right" /></Link>
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head reveal"><span className="eyebrow">Reviews</span><h2>Loved by pet owners around the world</h2>
            <div className="big-rating"><strong>{rev.average.toFixed(1)}</strong><Stars value={rev.average} size="1.5rem" /><span>Based on {rev.count} reviews{rev.sample ? ' · sample data' : ''}</span></div></div>
          <div className="quote-grid">
            {rev.recent.slice(0, 3).map((r, i) => (
              <figure className="quote reveal" style={{ '--i': i }} key={r.id}>
                <Stars value={r.rating} />
                <blockquote>{r.comment}</blockquote>
                <figcaption><span className="avatar">{r.name[0]}</span><span><b>{r.name}</b><small>{r.city || r.listing || 'Verified buyer'}</small></span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {posts.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-row reveal">
              <div className="section-head left"><span className="eyebrow">Journal</span><h2>Advice for new owners</h2></div>
              <Link to="/blog" className="btn btn-outline">All articles <i className="fa-solid fa-arrow-right" /></Link>
            </div>
            <div className="blog-grid">
              {posts.map((p, i) => (
                <Link className="blog-card reveal" style={{ '--i': i }} to={`/blog/${p.slug}`} key={p.id}>
                  <div className="bc-img" style={{ backgroundImage: `url(${p.image || 'https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=900&q=80'})` }} />
                  <div className="bc-body"><small>{new Date(p.publishedAt || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</small><h3>{p.title}</h3><p>{p.excerpt}</p><span className="lc-link">Read more <i className="fa-solid fa-arrow-right" /></span></div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <Newsletter />
    </>
  );
}
