import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { fallbackImg } from '../components/ListingCard';
import { mediaUrl, money, request } from '../lib/api';
import { useAuth } from '../lib/auth';
import { countries, byCode } from '../lib/countries';
import { attribution, pixel } from '../lib/meta';

// Reservation deposit: 10% rounded up to the next £10, minimum £50 (matches the server).
export const depositFor = (price, custom) => (Number(custom) > 0 ? Math.min(price, Number(custom)) : Math.min(price, Math.max(50, Math.ceil((price * 0.1) / 10) * 10)));
const digits = (v) => v.replace(/\D/g, '');
const fmtCard = (v) => digits(v).slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
const fmtExp = (v) => { const d = digits(v).slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

export default function Checkout() {
  const { slug } = useParams();
  const { user, ready } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [item, setItem] = useState(null);
  const [plan, setPlan] = useState('deposit');
  const [method, setMethod] = useState('CARD');
  const [bill, setBill] = useState({ name: '', email: '', phone: '', address: '', city: '', postcode: '', country: '' });
  const [card, setCard] = useState({ holder: '', number: '', exp: '', cvc: '' });
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { request(`/listings/${slug}`).then((x) => { setItem(x.data); setBill((b) => ({ ...b, country: b.country || x.data.country || 'GB' })); }).catch((e) => setError(e.message)); }, [slug]);
  useEffect(() => { if (user) setBill((b) => ({ ...b, name: b.name || `${user.firstName} ${user.lastName}`.trim(), email: b.email || user.email })); }, [user]);

  const price = Number(item?.price || 0);
  useEffect(() => { if (item) pixel('InitiateCheckout', { content_ids: [item.id], content_name: item.title, value: Number(item.price) || undefined, currency: item.currency, num_items: 1 }); }, [item]); // eslint-disable-line
  const deposit = depositFor(price, item?.attributes?.deposit);
  const amount = plan === 'full' ? price : deposit;

  if (ready && !user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (!item) return error ? <div className="page-loading"><i className="fa-solid fa-circle-exclamation" /> {error} <Link to="/pets">Back to listings</Link></div> : <div className="page-loading"><span className="spinner" /> Loading</div>;
  if (!price) return <div className="page-loading">This pet is not available to buy online. <Link to={`/pets/${item.slug}`}>Send an enquiry instead</Link></div>;
  const image = mediaUrl(item.media?.[0]?.storageKey) || fallbackImg;
  const cur = item.currency || 'GBP';
  const mm = (v) => money(v, cur);
  const ctry = byCode(bill.country || item.country);

  const set = (k) => (e) => setBill({ ...bill, [k]: e.target.value });

  async function start(e) {
    e.preventDefault(); setError('');
    if (!ctry.re.test(bill.postcode.trim())) return setError(`Please enter a valid ${ctry.postcode.toLowerCase()}, for example ${ctry.example}.`);
    if (method === 'CARD') {
      if (digits(card.number).length < 13) return setError('Please check your card number.');
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(card.exp)) return setError('Enter the expiry date as MM/YY.');
      if (digits(card.cvc).length < 3) return setError('Please check the security code.');
    }
    setBusy(true);
    try {
      const res = await request('/orders', { method: 'POST', body: JSON.stringify({ listingId: item.id, plan, method, billing: bill, attribution: attribution() }) });
      if (method === 'CARD') { // Demo mode: card details above are never sent anywhere.
        const paid = await request(`/orders/${res.data.id}/confirm`, { method: 'POST' });
        setOrder(paid.data);
      } else setOrder(res.data);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (order?.status === 'PAID') return <Receipt order={order} />;
  if (order) return <BitcoinPay order={order} onPaid={setOrder} />;

  return (
    <section className="section tight account-bg">
      <div className="container">
        <nav className="crumbs dark"><Link to="/">Home</Link><i className="fa-solid fa-chevron-right" /><Link to={`/pets/${item.slug}`}>{item.title}</Link><i className="fa-solid fa-chevron-right" /><span>Checkout</span></nav>
        <h1 className="h2 co-title">Secure checkout</h1>
        <div className="checkout">
          <form className="co-main" onSubmit={start}>
            <div className="panel">
              <h2 className="co-h"><span>1</span> What would you like to pay?</h2>
              <div className="plan-grid">
                {[['deposit', 'Reserve with a deposit', deposit, 'Hold this pet while you arrange a visit. The balance is paid to the seller on collection.'], ['full', 'Pay in full', price, 'Pay the full price now and arrange collection with the seller.']].map(([k, t, a, d]) => (
                  <label key={k} className={`plan${plan === k ? ' on' : ''}`}>
                    <input type="radio" name="plan" checked={plan === k} onChange={() => setPlan(k)} />
                    <span className="plan-tick"><i className="fa-solid fa-check" /></span>
                    <b>{t}</b><strong>{mm(a)}</strong><small>{d}</small>
                  </label>
                ))}
              </div>
            </div>
            <div className="panel">
              <h2 className="co-h"><span>2</span> Your details</h2>
              <div className="form-stack">
                <div className="two-col"><label className="field">Full name<input required value={bill.name} onChange={set('name')} autoComplete="name" /></label><label className="field">Email address<input type="email" required value={bill.email} onChange={set('email')} autoComplete="email" /></label></div>
                <label className="field">Mobile number<input type="tel" value={bill.phone} onChange={set('phone')} placeholder={ctry.phone} autoComplete="tel" /></label>
                <label className="field">Country<span className="select-wrap"><select required value={bill.country} onChange={set('country')} autoComplete="country">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select><i className="fa-solid fa-chevron-down" /></span></label>
                <label className="field">Address<input required value={bill.address} onChange={set('address')} autoComplete="street-address" /></label>
                <div className="two-col"><label className="field">Town or city<input required value={bill.city} onChange={set('city')} autoComplete="address-level2" /></label><label className="field">{ctry.postcode}<input required value={bill.postcode} onChange={set('postcode')} placeholder={ctry.example} autoComplete="postal-code" style={{ textTransform: 'uppercase' }} /></label></div>
              </div>
            </div>
            <div className="panel">
              <h2 className="co-h"><span>3</span> Payment method</h2>
              <div className="method-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={method === 'CARD'} className={method === 'CARD' ? 'on' : ''} onClick={() => setMethod('CARD')}><i className="fa-regular fa-credit-card" /> Card</button>
                <button type="button" role="tab" aria-selected={method === 'BITCOIN'} className={method === 'BITCOIN' ? 'on' : ''} onClick={() => setMethod('BITCOIN')}><i className="fa-brands fa-bitcoin" /> Bitcoin</button>
              </div>
              {method === 'CARD' ? (
                <div className="form-stack">
                  <div className="card-brands"><i className="fa-brands fa-cc-visa" /><i className="fa-brands fa-cc-mastercard" /><i className="fa-brands fa-cc-amex" /><i className="fa-brands fa-apple-pay" /><i className="fa-brands fa-google-pay" /></div>
                  <label className="field">Name on card<input required value={card.holder} onChange={(e) => setCard({ ...card, holder: e.target.value })} autoComplete="cc-name" /></label>
                  <label className="field">Card number<span className="input-wrap"><i className="fa-regular fa-credit-card" /><input required inputMode="numeric" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} placeholder="1234 5678 9012 3456" autoComplete="cc-number" /></span></label>
                  <div className="two-col"><label className="field">Expiry<input required inputMode="numeric" value={card.exp} onChange={(e) => setCard({ ...card, exp: fmtExp(e.target.value) })} placeholder="MM/YY" autoComplete="cc-exp" /></label><label className="field">Security code<input required inputMode="numeric" maxLength="4" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: digits(e.target.value) })} placeholder="123" autoComplete="cc-csc" /></label></div>
                </div>
              ) : (
                <div className="btc-note"><span><i className="fa-brands fa-bitcoin" /></span><p>You will get a Bitcoin address and QR code on the next step, with the exact amount in BTC. The rate is locked for 15 minutes.</p></div>
              )}
              <div className="notice soft"><i className="fa-solid fa-flask" /> <span><b>Demo mode.</b> No real payment is taken and card details are never sent or stored. Live card and Bitcoin processing is switched on by connecting a payment provider.</span></div>
              {error && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {error}</p>}
              <button className="btn btn-primary btn-lg btn-block" disabled={busy}><i className="fa-solid fa-lock" /> {busy ? 'Processing' : method === 'CARD' ? `Pay ${mm(amount)}` : `Continue with Bitcoin`}</button>
            </div>
          </form>
          <aside className="co-summary">
            <h2>Order summary</h2>
            <div className="sum-item"><img src={image} alt="" onError={(e) => { e.currentTarget.src = fallbackImg; }} /><div><b>{item.title}</b><small>{item.breedOrType?.name} · {item.attributes?.age}</small><small><i className="fa-solid fa-location-dot" /> {item.locationPublic}{item.country ? `, ${item.country}` : ''}</small></div></div>
            <dl>
              <div><dt>Price</dt><dd>{mm(price)}</dd></div>
              <div><dt>{plan === 'full' ? 'Paying now (in full)' : 'Reservation deposit'}</dt><dd>{mm(amount)}</dd></div>
              {plan === 'deposit' && <div><dt>Balance on collection</dt><dd>{mm(price - deposit)}</dd></div>}
              <div className="total"><dt>Due today</dt><dd>{mm(amount)}</dd></div>
            </dl>
            <ul className="assure"><li><i className="fa-solid fa-lock" /> Encrypted and secure</li><li><i className="fa-solid fa-hand-holding-heart" /> See the pet before you collect</li><li><i className="fa-solid fa-scale-balanced" /> Prices shown in {cur}</li></ul>
          </aside>
        </div>
      </div>
    </section>
  );
}

function BitcoinPay({ order, onPaid }) {
  const [left, setLeft] = useState(15 * 60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  // Placeholder demo address (not a wallet we control). A live build gets a fresh address per order from the provider.
  const address = useMemo(() => `bc1q${order.reference.replace('KP-', '').toLowerCase()}demo0000000000000000000000`.slice(0, 42), [order]);
  const uri = `bitcoin:${address}?amount=${order.btcAmount}`;
  useEffect(() => { const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(t); }, []);
  const copy = (k, v) => { navigator.clipboard?.writeText(v); setCopied(k); setTimeout(() => setCopied(''), 1600); };
  async function simulate() {
    setBusy(true); setError('');
    try { await new Promise((r) => setTimeout(r, 1400)); const res = await request(`/orders/${order.id}/confirm`, { method: 'POST' }); onPaid(res.data); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <section className="section tight account-bg"><div className="container narrow">
      <div className="panel btc-panel">
        <span className="btc-badge"><i className="fa-brands fa-bitcoin" /></span>
        <h1 className="h2">Pay with Bitcoin</h1>
        <p className="muted">Order <b>{order.reference}</b> · {order.listing?.title}</p>
        <div className="btc-grid">
          <div className="qr"><QRCodeSVG value={uri} size={200} level="M" marginSize={2} /></div>
          <div className="btc-details">
            <label>Amount<div className="copy-row"><b>{order.btcAmount} BTC</b><button type="button" onClick={() => copy('a', order.btcAmount)}><i className={`fa-regular ${copied === 'a' ? 'fa-circle-check' : 'fa-copy'}`} /></button></div><small>≈ {money(order.amountPence / 100, order.currency)}</small></label>
            <label>Send to this address<div className="copy-row"><code>{address}</code><button type="button" onClick={() => copy('b', address)}><i className={`fa-regular ${copied === 'b' ? 'fa-circle-check' : 'fa-copy'}`} /></button></div></label>
            <div className={`timer${left === 0 ? ' out' : ''}`}><i className="fa-regular fa-clock" /> {left === 0 ? 'Rate expired' : `Rate locked for ${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`}</div>
          </div>
        </div>
        <div className="notice soft"><i className="fa-solid fa-flask" /> <span><b>Demo mode.</b> This address is a placeholder, so do not send real Bitcoin. Use the button below to simulate the network confirming your payment.</span></div>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-lg btn-block" onClick={simulate} disabled={busy || left === 0}>{busy ? <><span className="spinner sm" /> Waiting for confirmation</> : <><i className="fa-solid fa-circle-check" /> Simulate payment received</>}</button>
      </div>
    </div></section>
  );
}

function Receipt({ order }) {
  // Demo-mode payments are not real sales, so they are not reported to Meta.
  useEffect(() => { if (order.demo === false) pixel('Purchase', { value: order.amountPence / 100, currency: order.currency, content_ids: [order.listingId], content_type: 'product' }, order.attribution?.eventId); }, []); // eslint-disable-line
  return (
    <section className="section tight account-bg"><div className="container narrow">
      <div className="panel receipt">
        <span className="ok-badge"><i className="fa-solid fa-check" /></span>
        <h1>Payment successful</h1>
        <p className="muted">Thank you. A confirmation has been recorded against your account.</p>
        <dl className="receipt-list">
          <div><dt>Reference</dt><dd>{order.reference}</dd></div>
          <div><dt>Pet</dt><dd>{order.listing?.title}</dd></div>
          <div><dt>Paid</dt><dd>{money(order.amountPence / 100, order.currency, 2)} ({order.plan === 'full' ? 'in full' : 'deposit'})</dd></div>
          <div><dt>Method</dt><dd><i className={order.method === 'CARD' ? 'fa-regular fa-credit-card' : 'fa-brands fa-bitcoin'} /> {order.method === 'CARD' ? 'Card' : `Bitcoin (${order.btcAmount} BTC)`}</dd></div>
          <div><dt>Date</dt><dd>{new Date(order.paidAt || Date.now()).toLocaleString('en-GB')}</dd></div>
        </dl>
        <div className="row-actions"><Link className="btn btn-primary" to="/account/orders">View my orders</Link><Link className="btn btn-outline" to="/pets">Keep browsing</Link></div>
      </div>
    </div></section>
  );
}
