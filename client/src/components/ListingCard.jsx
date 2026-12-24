import { useState } from 'react';
import { Link } from 'react-router-dom';
import { mediaUrl, money, request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { pixel } from '../lib/meta';

export const fallbackImg = 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=80';

export default function ListingCard({ item, savedInitially = false, ask = false, compact = false, available = false }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(savedInitially);
  const [note, setNote] = useState('');
  const a = item.attributes || {};
  const image = mediaUrl(item.media?.[0]?.storageKey) || fallbackImg;

  async function toggle() {
    if (!user) { setNote('Sign in to save'); setTimeout(() => setNote(''), 2200); return; }
    try {
      await request(`/me/favourites/${item.id}`, { method: saved ? 'DELETE' : 'POST' });
      if (!saved) pixel('AddToWishlist', { content_ids: [item.id], content_name: item.title });
      setSaved(!saved);
    } catch (e) { setNote(e.message); setTimeout(() => setNote(''), 2200); }
  }

  return (
    <article className={`listing-card${compact ? ' compact' : ''}`}>
      <div className="lc-media">
        <Link to={`/pets/${item.slug}`} tabIndex={-1} aria-hidden="true">
          <img src={image} alt={item.media?.[0]?.altText || item.title} loading="lazy" onError={(e) => { e.currentTarget.src = fallbackImg; }} />
        </Link>
        {available ? <span className="lc-cat avail"><i className="dot-g" /> Available</span> : <span className="lc-cat">{item.category?.name || 'Pet'}</span>}
        {a.freeDelivery && <span className="lc-del"><i className="fa-solid fa-truck-fast" /> Free delivery</span>}
        <button className={`fav-btn${saved ? ' on' : ''}`} onClick={toggle} aria-label={saved ? 'Remove from saved' : 'Save listing'} aria-pressed={saved}>
          <i className={`${saved ? 'fa-solid' : 'fa-regular'} fa-heart`} />
        </button>
        {note && <span className="fav-note" role="status">{note}</span>}
      </div>
      <div className="lc-body">
        <div className="lc-top">
          <h3><Link to={`/pets/${item.slug}`}>{item.title}</Link></h3>
          <strong className="lc-price">{money(item.price, item.currency) || 'Enquire'}</strong>
        </div>
        <p className="lc-breed">{compact ? [a.gender === 'Male' ? 'Boy' : a.gender === 'Female' ? 'Girl' : a.gender, a.age].filter(Boolean).join(' · ') : item.breedOrType?.name || item.category?.name}</p>
        <ul className="tags">
          {a.age && <li><i className="fa-regular fa-calendar" /> {a.age}</li>}
          {a.gender && <li><i className={`fa-solid ${a.gender === 'Female' ? 'fa-venus' : 'fa-mars'}`} /> {a.gender}</li>}
          {a.size && <li><i className="fa-solid fa-ruler-vertical" /> {a.size}</li>}
        </ul>
        {ask && <Link to={`/pets/${item.slug}#enquiry`} className="btn btn-ask btn-block btn-sm"><i className="fa-regular fa-comment-dots" /> Ask About {item.title.split(' ')[0]}</Link>}
        <div className="lc-foot">
          <span><i className="fa-solid fa-location-dot" /> {item.locationPublic || 'On request'}{item.country ? `, ${item.country}` : ''}</span>
          <Link to={`/pets/${item.slug}`} className="lc-link">View <i className="fa-solid fa-arrow-right" /></Link>
        </div>
      </div>
    </article>
  );
}
