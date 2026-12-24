import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stars, StarInput } from './Stars';
import { request } from '../lib/api';
import { useAuth } from '../lib/auth';

const when = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

export default function Reviews({ slug }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const load = () => request(`/listings/${slug}/reviews`).then((x) => setData(x.data)).catch(() => setData({ average: 0, count: 0, reviews: [] }));
  useEffect(() => { load(); }, [slug]);

  async function submit(e) {
    e.preventDefault(); setMsg({ ok: '', err: '' });
    try { await request(`/listings/${slug}/reviews`, { method: 'POST', body: JSON.stringify({ rating, comment }) }); setMsg({ ok: 'Thank you, your review has been saved.', err: '' }); setComment(''); load(); }
    catch (err) { setMsg({ ok: '', err: err.message }); }
  }
  if (!data) return null;
  return (
    <section className="reviews" id="reviews">
      <div className="reviews-head">
        <h2 className="h3">Reviews</h2>
        {data.count > 0 && <div className="avg"><strong>{data.average.toFixed(1)}</strong><div><Stars value={data.average} size="1.1rem" /><small>{data.count} review{data.count === 1 ? '' : 's'}{data.sample ? ' (sample)' : ''}</small></div></div>}
      </div>
      {data.reviews.length ? data.reviews.map((r) => (
        <article className="review" key={r.id}>
          <span className="avatar">{r.name[0]}</span>
          <div><div className="review-top"><b>{r.name}</b><Stars value={r.rating} size=".85rem" /><small>{when(r.createdAt)}</small></div><p>{r.comment}</p></div>
        </article>
      )) : <p className="muted">No reviews yet. Be the first to share your experience.</p>}
      <div className="review-form">
        <h3>Leave a review</h3>
        {user ? (
          <form className="form-stack" onSubmit={submit}>
            <StarInput value={rating} onChange={setRating} />
            <label className="field">Your experience <em>(optional)</em><textarea rows="3" maxLength="1000" value={comment} onChange={(e) => setComment(e.target.value)} /></label>
            {msg.ok && <p className="form-success"><i className="fa-solid fa-circle-check" /> {msg.ok}</p>}
            {msg.err && <p className="form-error">{msg.err}</p>}
            <div><button className="btn btn-primary" disabled={!rating}>Submit review</button></div>
          </form>
        ) : <p className="muted"><Link to="/login" state={{ from: `/pets/${slug}` }}>Sign in</Link> to rate this listing.</p>}
      </div>
    </section>
  );
}
