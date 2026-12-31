import { useEffect, useMemo, useRef, useState } from 'react';
import { mediaUrl, request, upload } from '../lib/api';
import { byCode, countries } from '../lib/countries';
import PhotoEditor from '../components/PhotoEditor';
import CameraCapture from '../components/CameraCapture';

const INCLUDES = ['Vet check', 'Vaccinations', 'Microchip', 'Health records'];
const DELIVERY = ['Free ground transport', 'Flight companion', 'In-person pickup'];
const FB_HOSTS = ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com', 'fb.com', 'www.fb.com', 'fb.me'];
const fbOk = (v) => { try { const u = new URL(v.startsWith('http') ? v : `https://${v}`); return u.protocol === 'https:' && FB_HOSTS.includes(u.hostname.toLowerCase()); } catch { return false; } };
const slugify = (t) => t.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const palette = { dogs: ['#0a2f0f', '#2e7a3c'], cats: ['#7a5410', '#c9972e'], 'small-pets': ['#173f6b', '#3b82c4'], birds: ['#5a2a68', '#b05cc0'] };

// Shows what will be generated when no photo is chosen (same artwork the server creates).
export function PlaceholderPreview({ title, breed, category }) {
  const [c1, c2] = palette[category] || palette.dogs;
  return (
    <svg viewBox="0 0 1000 800" className="ph-svg" role="img" aria-label="Auto-generated image preview">
      <defs><linearGradient id="phg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient></defs>
      <rect width="1000" height="800" fill="url(#phg)" />
      <g fill="#fff" opacity=".16"><ellipse cx="500" cy="440" rx="150" ry="125" /><ellipse cx="320" cy="290" rx="58" ry="78" transform="rotate(-18 320 290)" /><ellipse cx="430" cy="215" rx="58" ry="80" /><ellipse cx="570" cy="215" rx="58" ry="80" /><ellipse cx="680" cy="290" rx="58" ry="78" transform="rotate(18 680 290)" /></g>
      <text x="500" y="620" textAnchor="middle" fontFamily="Poppins,Arial,sans-serif" fontSize="68" fontWeight="700" fill="#fff">{(title || 'New pet').slice(0, 24)}</text>
      <text x="500" y="676" textAnchor="middle" fontFamily="Inter,Arial,sans-serif" fontSize="32" fill="#fff" opacity=".85">{(breed || '').slice(0, 36)}</text>
      <rect x="360" y="716" width="280" height="44" rx="22" fill="#fff" opacity=".18" />
      <text x="500" y="746" textAnchor="middle" fontFamily="Inter,Arial,sans-serif" fontSize="22" fill="#fff">Photo coming soon</text>
    </svg>
  );
}

export default function ListingForm({ initial, onClose, onSaved }) {
  const edit = Boolean(initial);
  const a0 = initial?.attributes || {};
  const [cats, setCats] = useState({ list: [], offline: false });
  const [breeds, setBreeds] = useState([]);
  const [f, setF] = useState({
    title: initial?.title || '', categoryId: initial?.categoryId || '', breedId: initial?.breedOrTypeId || '', newBreed: '', status: !initial ? 'PUBLISHED' : initial.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
    gender: a0.gender || '', color: a0.color || '', age: a0.age || '', born: a0.born || '', adultWeight: a0.adultWeight || '', size: a0.size || '', vaccinated: a0.vaccinated || 'Yes', microchipped: a0.microchipped || 'Yes',
    country: initial?.country || 'GB', price: initial?.price ? String(Number(initial.price)) : '', deposit: a0.deposit ? String(a0.deposit) : '', locationPublic: initial?.locationPublic || '', goHome: a0.goHome || '', freeDelivery: Boolean(a0.freeDelivery),
    includes: a0.includes || [], delivery: a0.delivery || [],
    sellerName: a0.sellerName || '', sellerLocation: a0.sellerLocation || '', sellerFacebook: a0.sellerFacebook || '', sellerEmail: a0.sellerEmail || '', sellerWhatsapp: a0.sellerWhatsapp || '', sellerAbout: a0.sellerAbout || '',
    parents: a0.parents?.length ? a0.parents : [], description: initial?.description || '',
  });
  // One ordered list for everything: photos already saved + new ones. The order here is the order customers see.
  const isGenerated = (k = '') => k.includes('/placeholder-') || k.includes('/media/placeholder/');
  const real = (initial?.media || []).filter((m) => !isGenerated(m.storageKey));
  const [photos, setPhotos] = useState(real.map((m) => ({ key: m.id, kind: 'existing', id: m.id, url: mediaUrl(m.storageKey) })));
  const [removed, setRemoved] = useState([]);   // saved photos to delete when you press save
  const [queue, setQueue] = useState([]);       // chosen files waiting to be edited
  const [editing, setEditing] = useState(null); // { index } when re-editing a photo that is already in the list
  const [cam, setCam] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const toggle = (k, v) => setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));

  useEffect(() => { request('/categories').then((x) => setCats({ list: x.data, offline: Boolean(x.offline) })).catch(() => {}); request('/breeds-or-types').then((x) => setBreeds(x.data)).catch(() => {}); }, []);
  useEffect(() => { if (!f.categoryId && cats.list[0] && !edit) setF((p) => ({ ...p, categoryId: cats.list[0].id })); }, [cats, edit]);
  const photosRef = useRef(photos); photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((x) => x.kind === 'new' && URL.revokeObjectURL(x.url)), []);
  const gallery = useRef(null); const camInput = useRef(null);

  const cat = cats.list.find((c) => c.id === f.categoryId);
  const myBreeds = breeds.filter((b) => b.category?.id === f.categoryId);
  const breedName = f.breedId === 'new' ? f.newBreed : breeds.find((b) => b.id === f.breedId)?.name || '';
  const currency = byCode(f.country).currency;

  function addFiles(list) {
    const ok = []; let msg = '';
    for (const file of Array.from(list)) {
      if (!/^image\//.test(file.type)) { msg = `"${file.name}" is not an image.`; continue; }
      if (file.size > 25 * 1024 * 1024) { msg = `"${file.name}" is larger than 25 MB.`; continue; }
      if (photos.length + queue.length + ok.length >= 8) { msg = 'You can have up to 8 photos per listing.'; break; }
      ok.push({ file, src: URL.createObjectURL(file) });
    }
    setErr(msg); if (ok.length) setQueue((q) => [...q, ...ok]);
  }
  const pickCamera = () => { if (window.matchMedia?.('(pointer: coarse)').matches) camInput.current?.click(); else setCam(true); };
  const addPhoto = (file, original, src) => setPhotos((p) => [...p, { key: `n${Date.now()}${Math.random()}`, kind: 'new', file, original, url: URL.createObjectURL(file), src }]);
  function finishEdit(file) {
    if (editing) {
      const old = photos[editing.index];
      const item = { key: `n${Date.now()}${Math.random()}`, kind: 'new', file, original: old.original || null, src: old.src || old.url, url: URL.createObjectURL(file) };
      if (old.kind === 'existing') setRemoved((r) => [...r, old.id]); else URL.revokeObjectURL(old.url);
      setPhotos((p) => p.map((x, i) => (i === editing.index ? item : x))); setEditing(null);
    } else { const cur = queue[0]; addPhoto(file, cur.file, cur.src); setQueue((q) => q.slice(1)); }
  }
  const discardEdit = () => { if (editing) setEditing(null); else { URL.revokeObjectURL(queue[0].src); setQueue((q) => q.slice(1)); } };
  const move = (i, d) => setPhotos((p) => { const n = [...p]; const j = i + d; if (j < 0 || j >= n.length) return p; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const makeMain = (i) => setPhotos((p) => (i ? [p[i], ...p.filter((_, x) => x !== i)] : p));
  function removePhoto(i) { const x = photos[i]; if (x.kind === 'existing') setRemoved((r) => [...r, x.id]); else URL.revokeObjectURL(x.url); setPhotos((p) => p.filter((_, k) => k !== i)); }
  function draft() {
    const bits = [f.gender.toLowerCase(), f.color.toLowerCase(), breedName].filter(Boolean).join(' ') || 'pet';
    setF((p) => ({ ...p, description: `Meet ${f.title || 'this pet'}, ${/^[aeiou]/i.test(bits) ? 'an' : 'a'} ${bits}. ${f.adultWeight ? `Expected adult weight is ${f.adultWeight}. ` : ''}${f.microchipped === 'Yes' ? 'Microchipped. ' : ''}${f.vaccinated === 'Yes' ? 'Vaccinations are up to date. ' : ''}Ask the seller about health records, registration and the go-home date before you reserve.` }));
  }

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (f.title.trim().length < 3) return setErr('Enter the pet’s name (at least 3 characters).');
    if (!f.categoryId) return setErr('Choose a pet type.');
    if (f.description.trim().length < 10) return setErr('Add a description of at least 10 characters, or press “Write it for me”.');
    if (f.price && !(Number(f.price) >= 0)) return setErr('The price must be a number.');
    if (f.sellerFacebook && !fbOk(f.sellerFacebook)) return setErr('The Facebook link must be a facebook.com address, for example https://www.facebook.com/yourpage.');
    if (f.sellerWhatsapp && !/^\d{8,15}$/.test(f.sellerWhatsapp.replace(/\D/g, ''))) return setErr('The WhatsApp number needs 8 to 15 digits including the country code, for example 447700900123.');
    setBusy(true);
    try {
      let breedOrTypeId = f.breedId && f.breedId !== 'new' ? f.breedId : null;
      if (f.breedId === 'new') {
        if (f.newBreed.trim().length < 2) throw new Error('Type the new breed name.');
        breedOrTypeId = (await request('/admin/breeds', { method: 'POST', body: JSON.stringify({ name: f.newBreed, categoryId: f.categoryId }) })).data.id;
      }
      let age = f.age;
      if (!age && f.born) { const w = Math.max(1, Math.round((Date.now() - new Date(f.born)) / 604800000)); age = `${w} week${w === 1 ? '' : 's'}`; }
      const managed = ['age', 'gender', 'color', 'size', 'born', 'adultWeight', 'goHome', 'freeDelivery', 'deposit', 'vaccinated', 'microchipped', 'includes', 'delivery', 'sellerName', 'sellerLocation', 'sellerFacebook', 'sellerEmail', 'sellerWhatsapp', 'sellerAbout', 'parents'];
      const kept = Object.fromEntries(Object.entries(a0).filter(([k]) => !managed.includes(k)));
      const attrs = { ...kept, age, gender: f.gender, color: f.color, size: f.size, born: f.born, adultWeight: f.adultWeight, goHome: f.goHome, freeDelivery: f.freeDelivery || undefined, deposit: f.deposit, vaccinated: f.vaccinated, microchipped: f.microchipped, includes: f.includes, delivery: f.delivery, sellerName: f.sellerName, sellerLocation: f.sellerLocation, sellerFacebook: f.sellerFacebook.trim(), sellerEmail: f.sellerEmail.trim(), sellerWhatsapp: f.sellerWhatsapp.replace(/\D/g, ''), sellerAbout: f.sellerAbout, parents: f.parents };
      Object.keys(attrs).forEach((k) => { if (attrs[k] === '' || attrs[k] === undefined || (Array.isArray(attrs[k]) && !attrs[k].length)) delete attrs[k]; });
      const body = { title: f.title.trim(), description: f.description.trim(), categoryId: f.categoryId, breedOrTypeId, status: f.status, price: f.price ? Number(f.price) : null, currency, country: f.country, locationPublic: f.locationPublic || null, attributes: attrs };
      let row;
      if (edit) row = (await request(`/admin/listings/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) })).data;
      else row = (await request('/admin/listings', { method: 'POST', body: JSON.stringify({ ...body, slug: `${slugify(`${f.title} ${breedName}`)}-${Math.random().toString(36).slice(2, 6)}` }) })).data;
      let note = '';
      try {
        const before = new Set((initial?.media || []).map((m) => m.id));
        const fresh = photos.filter((x) => x.kind === 'new');
        let created = [];
        if (fresh.length) {
          const fd = new FormData(); fresh.forEach((x) => fd.append('images', x.file));
          const up = await upload(`/admin/listings/${row.id}/media`, fd);
          created = up.data.filter((m) => !before.has(m.id)).map((m) => m.id);
        }
        for (const id of removed) await request(`/admin/media/${id}`, { method: 'DELETE' }).catch(() => {});
        const order = []; let k = 0;
        photos.forEach((x) => order.push(x.kind === 'existing' ? x.id : created[k++]));
        if (order.filter(Boolean).length > 1 || (order.length && removed.length)) await request(`/admin/listings/${row.id}/media/order`, { method: 'PUT', body: JSON.stringify({ ids: order.filter(Boolean) }) });
      } catch (ue) { note = `Saved, but the photos did not finish saving: ${ue.message} Open Edit to check them.`; }
      onSaved(note || `${row.title} ${edit ? 'was updated' : 'was added'}${f.status === 'PUBLISHED' ? ' and is now showing on the website' : ' as a draft'}.${photos.length ? '' : ' No photo was chosen, so an image was generated automatically.'}`, false, row.slug, f.status === 'PUBLISHED');
    } catch (er) { setErr(er.message); setBusy(false); }
  }

  const heading = useMemo(() => (edit ? `Edit ${initial.title}` : 'Add a new pet for sale'), [edit, initial]);
  return (
    <form className="ad-panel lf" onSubmit={submit}>
      <div className="lf-top"><div><h2>{heading}</h2><p className="muted">Fill in what you know. Only the name, type and description are required.</p></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close form"><i className="fa-solid fa-xmark" /></button></div>
      {cats.offline && <p className="notice soft"><i className="fa-solid fa-triangle-exclamation" /> The database has no pet types yet. Run <code>npm run db:seed --workspace server</code> first.</p>}

      <section className="lf-sec"><h3><span>1</span> Photos</h3>
        {(queue[0] || editing) && (() => {
        const cur = editing ? photos[editing.index] : null;
        return <PhotoEditor inline title="Adjust your photo" applyLabel={!editing && queue.length > 1 ? 'Save photo and continue' : 'Save photo'} skipLabel="Keep as it is" key={editing ? `e${editing.index}` : queue[0].src} src={cur ? (cur.src || cur.url) : queue[0].src} file={cur ? cur.original : queue[0].file} name={cur ? 'photo' : queue[0].file.name} step={!editing && queue.length > 1 ? `(${queue.length} left)` : ''} onApply={finishEdit} onSkip={finishEdit} onCancel={discardEdit} />;
      })()}
        <div className="photo-actions">
          <button type="button" className="btn btn-outline" onClick={() => gallery.current?.click()}><i className="fa-solid fa-images" /> Choose from gallery</button>
          <button type="button" className="btn btn-outline" onClick={pickCamera}><i className="fa-solid fa-camera" /> Take a photo</button>
        </div>
        <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        <input ref={camInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        <div className={`drop${drag ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}>
          <i className="fa-solid fa-cloud-arrow-up" /><b>Or drop photos here</b><small>Every photo opens in the editor so you can crop, zoom and rotate it. Up to 8 photos; the first one is the main photo.</small>
        </div>
        <div className="photo-grid">
          {photos.map((x, i) => (
            <figure className="photo new" key={x.key}><img src={x.url} alt="" />{i === 0 && <span className="ph-tag main">Main photo</span>}
              <div className="ph-bar">
                <button type="button" onClick={() => setEditing({ index: i })} aria-label="Edit photo" title="Crop, zoom, rotate"><i className="fa-solid fa-crop-simple" /></button>
                {i > 0 && <button type="button" onClick={() => makeMain(i)} aria-label="Make main photo" title="Make main photo"><i className="fa-solid fa-star" /></button>}
                {i > 0 && <button type="button" onClick={() => move(i, -1)} aria-label="Move earlier" title="Move earlier"><i className="fa-solid fa-arrow-left" /></button>}
                {i < photos.length - 1 && <button type="button" onClick={() => move(i, 1)} aria-label="Move later" title="Move later"><i className="fa-solid fa-arrow-right" /></button>}
                <button type="button" className="danger" onClick={() => removePhoto(i)} aria-label="Remove photo" title="Remove"><i className="fa-solid fa-trash-can" /></button>
              </div></figure>
          ))}
          {!photos.length && (
            <figure className="photo auto"><PlaceholderPreview title={f.title} breed={breedName || cat?.name} category={cat?.slug} /><figcaption><i className="fa-solid fa-wand-magic-sparkles" /> No photo chosen: this image will be generated automatically</figcaption></figure>
          )}
        </div>
      </section>

      <section className="lf-sec"><h3><span>2</span> The pet</h3>
        <div className="lf-grid">
          <label className="field">Name<input required value={f.title} onChange={set('title')} placeholder="e.g. Taco" /></label>
          <label className="field">Pet type<select required value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value, breedId: '' })}>{cats.list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">Breed<select value={f.breedId} onChange={set('breedId')}><option value="">Not listed / mixed</option>{myBreeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}<option value="new">+ Add a new breed…</option></select></label>
          {f.breedId === 'new' && <label className="field">New breed name<input value={f.newBreed} onChange={set('newBreed')} placeholder="e.g. Shih Tzu" /></label>}
          <label className="field">Gender<select value={f.gender} onChange={set('gender')}><option value="">Not specified</option><option>Male</option><option>Female</option></select></label>
          <label className="field">Colour<input value={f.color} onChange={set('color')} placeholder="e.g. Blue merle" /></label>
          <label className="field">Born<input type="date" value={f.born} onChange={set('born')} /></label>
          <label className="field">Age <em>(auto from birth date)</em><input value={f.age} onChange={set('age')} placeholder="e.g. 12 weeks" /></label>
          <label className="field">Expected adult weight<input value={f.adultWeight} onChange={set('adultWeight')} placeholder="e.g. 24–28 lbs" /></label>
          <label className="field">Size<select value={f.size} onChange={set('size')}><option value="">Not specified</option><option>Small</option><option>Medium</option><option>Large</option></select></label>
          <label className="field">Vaccinated<select value={f.vaccinated} onChange={set('vaccinated')}><option>Yes</option><option>No</option><option>In progress</option></select></label>
          <label className="field">Microchipped<select value={f.microchipped} onChange={set('microchipped')}><option>Yes</option><option>No</option></select></label>
          <label className="field wide">Description<textarea rows="4" value={f.description} onChange={set('description')} placeholder="Describe the pet's personality, health and what is included." /></label>
          <div className="wide"><button type="button" className="btn btn-outline btn-sm" onClick={draft}><i className="fa-solid fa-wand-magic-sparkles" /> Write it for me</button></div>
        </div>
      </section>

      <section className="lf-sec"><h3><span>3</span> Price and delivery</h3>
        <div className="lf-grid">
          <label className="field">Country<select value={f.country} onChange={set('country')}>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label className="field">Price ({currency})<input type="number" min="0" step="1" value={f.price} onChange={set('price')} /></label>
          <label className="field">Deposit to reserve ({currency}) <em>(blank = 10%)</em><input type="number" min="0" step="1" value={f.deposit} onChange={set('deposit')} /></label>
          <label className="field">City or town<input value={f.locationPublic} onChange={set('locationPublic')} placeholder="e.g. Miami" /></label>
          <label className="field">Go-home date<input type="date" value={f.goHome} onChange={set('goHome')} /></label>
          <label className="check wide"><input type="checkbox" checked={f.freeDelivery} onChange={(e) => setF({ ...f, freeDelivery: e.target.checked })} /> Free delivery</label>
          <div className="wide"><span className="lbl">Included with the pet</span><div className="pills">{INCLUDES.map((x) => <label key={x} className={f.includes.includes(x) ? 'on' : ''}><input type="checkbox" checked={f.includes.includes(x)} onChange={() => toggle('includes', x)} /> {x}</label>)}</div></div>
          <div className="wide"><span className="lbl">Delivery options</span><div className="pills">{DELIVERY.map((x) => <label key={x} className={f.delivery.includes(x) ? 'on' : ''}><input type="checkbox" checked={f.delivery.includes(x)} onChange={() => toggle('delivery', x)} /> {x}</label>)}</div></div>
        </div>
      </section>

      <section className="lf-sec"><h3><span>4</span> Seller and contact links</h3>
        <div className="lf-grid">
          <label className="field">Seller or breeder name<input value={f.sellerName} onChange={set('sellerName')} placeholder="e.g. Tato’s Frenchies" /></label>
          <label className="field">Seller location<input value={f.sellerLocation} onChange={set('sellerLocation')} placeholder="e.g. Florida, USA" /></label>
          <label className="field wide">Facebook page link<input value={f.sellerFacebook} onChange={set('sellerFacebook')} placeholder="https://www.facebook.com/yourpage" /><small className="muted">Open the page in your browser and copy the address from the address bar. Tracking bits like “?mibextid=…” are removed automatically.</small></label>
          <label className="field">Seller email <em>(customers can click to email)</em><input type="email" value={f.sellerEmail} onChange={set('sellerEmail')} placeholder="seller@example.com" /></label>
          <label className="field">WhatsApp number <em>(optional)</em><input value={f.sellerWhatsapp} onChange={set('sellerWhatsapp')} placeholder="447700900123" inputMode="numeric" /><small className="muted">Country code first, digits only.</small></label>
          <label className="field">About the seller<input value={f.sellerAbout} onChange={set('sellerAbout')} placeholder="One or two sentences" /></label>
        </div>
      </section>

      <section className="lf-sec"><h3><span>5</span> Parents <em>(optional)</em></h3>
        {f.parents.map((p, i) => (
          <div className="parent-row" key={i}>
            <input placeholder="Name" value={p.name} onChange={(e) => setF((s) => ({ ...s, parents: s.parents.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }))} />
            <select value={p.role} onChange={(e) => setF((s) => ({ ...s, parents: s.parents.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) }))}><option>Mom</option><option>Dad</option></select>
            <input placeholder="Weight" value={p.weight} onChange={(e) => setF((s) => ({ ...s, parents: s.parents.map((x, j) => (j === i ? { ...x, weight: e.target.value } : x)) }))} />
            <input placeholder="Health testing" value={p.health} onChange={(e) => setF((s) => ({ ...s, parents: s.parents.map((x, j) => (j === i ? { ...x, health: e.target.value } : x)) }))} />
            <input placeholder="Registration" value={p.registration} onChange={(e) => setF((s) => ({ ...s, parents: s.parents.map((x, j) => (j === i ? { ...x, registration: e.target.value } : x)) }))} />
            <button type="button" className="icon-btn" onClick={() => setF((s) => ({ ...s, parents: s.parents.filter((_, j) => j !== i) }))} aria-label="Remove parent"><i className="fa-regular fa-trash-can" /></button>
          </div>
        ))}
        {f.parents.length < 2 && <button type="button" className="btn btn-outline btn-sm" onClick={() => setF((s) => ({ ...s, parents: [...s.parents, { name: '', role: s.parents.length ? 'Dad' : 'Mom', weight: '', health: '', registration: '' }] }))}><i className="fa-solid fa-plus" /> Add a parent</button>}
      </section>

      <section className="lf-sec"><h3><span>6</span> Show on the website</h3>
        <div className="switch-row"><div><b>{f.status === 'PUBLISHED' ? 'Visible to customers' : 'Hidden (draft)'}</b><small>{f.status === 'PUBLISHED' ? 'It appears on the website as soon as you save.' : 'Only you can see it here. Turn this on when you are ready.'}</small></div><span className="switch"><input type="checkbox" role="switch" aria-label="Show on the website" checked={f.status === 'PUBLISHED'} onChange={(e) => setF({ ...f, status: e.target.checked ? 'PUBLISHED' : 'DRAFT' })} /><i /></span></div>
      </section>

      {err && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {err}</p>}
      <div className="lf-actions"><button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <><span className="spinner sm" /> Saving</> : <><i className="fa-solid fa-floppy-disk" /> {f.status === 'PUBLISHED' ? (edit ? 'Save and publish' : 'Save and publish') : 'Save as draft'}</>}</button><button type="button" className="btn btn-outline btn-lg" onClick={onClose}>Cancel</button></div>
      {cam && <CameraCapture onClose={() => setCam(false)} onCapture={(file) => { setCam(false); setQueue((q) => [...q, { file, src: URL.createObjectURL(file) }]); }} />}
    </form>
  );
}
