import { useEffect, useRef, useState } from 'react';
import PhotoEditor from '../components/PhotoEditor';
import { AdCard } from '../components/AdSlot';
import { mediaUrl, request, upload } from '../lib/api';

const PLACES = {
  HOME_TOP: ['Home page, under the trust bar', 'Wide banner, about 1200 x 300', 'fa-house'],
  HOME_MID: ['Home page, between latest pets and how it works', 'Wide banner, about 1200 x 300', 'fa-house'],
  PETS_TOP: ['Pets list, above the results', 'Wide banner, about 1200 x 300', 'fa-paw'],
  PET_DETAIL: ['Pet page, under the description', 'Wide banner, about 1200 x 300', 'fa-dog'],
  BLOG: ['Journal list and articles', 'Wide banner, about 1200 x 300', 'fa-newspaper'],
  SITE_BOTTOM: ['Bottom of every public page, above the footer', 'Wide banner, about 1200 x 300', 'fa-arrow-down-long'],
};
const KIND_ICON = { IMAGE: 'fa-image', VIDEO: 'fa-circle-play', TEXT: 'fa-align-left' };
const THEMES = [['green', 'Green'], ['gold', 'Gold'], ['dark', 'Dark'], ['light', 'Soft']];
const ago = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function videoPreview(url = '') {
  try {
    const u = new URL(url.trim()); const h = u.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be') return { videoEmbed: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
    if (h === 'youtube.com') { const id = u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1]; return id ? { videoEmbed: `https://www.youtube-nocookie.com/embed/${id}?rel=0` } : {}; }
    if (h === 'vimeo.com' || h === 'player.vimeo.com') { const id = u.pathname.match(/(\d{5,12})/)?.[1]; return id ? { videoEmbed: `https://player.vimeo.com/video/${id}` } : {}; }
    if (/\.(mp4|webm)$/i.test(u.pathname)) return { videoSrc: u.toString() };
  } catch { /* typing in progress */ }
  return {};
}

function AdForm({ initial, onClose, onSaved }) {
  const edit = Boolean(initial);
  const [f, setF] = useState({ name: initial?.name || '', placement: initial?.placement || 'HOME_TOP', kind: initial?.kind || 'IMAGE', theme: initial?.theme || 'green', headline: initial?.headline || '', body: initial?.body || '', buttonLabel: initial?.buttonLabel || '', linkUrl: initial?.linkUrl || '', videoUrl: initial?.videoUrl || '', active: initial ? initial.status === 'ACTIVE' : true, weight: initial?.weight || 1, startsAt: initial?.startsAt?.slice(0, 10) || '', endsAt: initial?.endsAt?.slice(0, 10) || '' });
  const [img, setImg] = useState(null);       // { file, url } picked and edited, waiting to be saved
  const [editing, setEditing] = useState(null); // { file, src } open in the editor
  const [dropImage, setDropImage] = useState(false);
  const [clip, setClip] = useState(null);     // short video file
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const gal = useRef(null); const vid = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const existingImage = !dropImage && initial?.imageKey;
  const preview = {
    kind: f.kind, theme: f.theme, headline: f.headline, body: f.body, buttonLabel: f.buttonLabel, linkUrl: f.linkUrl,
    imageUrl: img?.url || existingImage || null,
    ...(f.kind === 'VIDEO' ? { ...videoPreview(f.videoUrl), ...(clip ? { videoSrc: clip.url } : !f.videoUrl && initial?.videoKey ? { videoSrc: initial.videoKey } : {}) } : {}),
  };
  function pickImage(files) { const file = files?.[0]; if (!file) return; if (!/^image\//.test(file.type)) return setErr('Please choose a picture.'); setErr(''); setEditing({ file, src: URL.createObjectURL(file) }); }
  function pickClip(files) { const file = files?.[0]; if (!file) return; if (!/^video\/(mp4|webm)$/.test(file.type)) return setErr('Choose an MP4 or WebM video.'); if (file.size > 4 * 1024 * 1024) return setErr('That clip is over 4 MB. Paste a YouTube or Vimeo link for longer videos.'); setErr(''); setClip({ file, url: URL.createObjectURL(file) }); }

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr('Give the ad a name so you can find it later.');
    if (f.kind === 'IMAGE' && !img && !existingImage) return setErr('Add a picture for this image ad.');
    if (f.kind === 'VIDEO' && !f.videoUrl.trim() && !clip && !initial?.videoKey) return setErr('Paste a YouTube or Vimeo link, or choose a short video clip.');
    if (f.kind === 'TEXT' && !f.headline.trim() && !f.body.trim()) return setErr('Write a headline or some text for this ad.');
    setBusy(true);
    try {
      const body = { name: f.name, placement: f.placement, kind: f.kind, theme: f.theme, headline: f.headline, body: f.body, buttonLabel: f.buttonLabel, linkUrl: f.linkUrl, videoUrl: f.kind === 'VIDEO' ? f.videoUrl : '', status: f.active ? 'ACTIVE' : 'PAUSED', weight: Number(f.weight) || 1, startsAt: f.startsAt || null, endsAt: f.endsAt || null };
      const row = (await request(edit ? `/admin/ads/${initial.id}` : '/admin/ads', { method: edit ? 'PATCH' : 'POST', body: JSON.stringify(body) })).data;
      let note = '';
      try {
        if (img) { const fd = new FormData(); fd.append('file', img.file); await upload(`/admin/ads/${row.id}/image`, fd); }
        else if (dropImage && initial?.imageKey) await request(`/admin/ads/${row.id}/image`, { method: 'DELETE' });
        if (clip && f.kind === 'VIDEO') { const fd = new FormData(); fd.append('file', clip.file); await upload(`/admin/ads/${row.id}/video`, fd); }
      } catch (ue) { note = `The ad was saved, but a file did not upload: ${ue.message} Open Edit to add it again.`; }
      onSaved(note || `“${row.name}” was ${edit ? 'updated' : 'created'}${f.active ? ' and is live on the website' : ' but is paused'}.`);
    } catch (er) { setErr(er.message); setBusy(false); }
  }
  return (
    <form className="ad-panel lf" onSubmit={submit}>
      <div className="lf-top"><div><h2>{edit ? `Edit “${initial.name}”` : 'Create an ad'}</h2><p className="muted">Pick where it shows, what it looks like, and where it links. You will see a live preview.</p></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Close form"><i className="fa-solid fa-xmark" /></button></div>
      <div className="ad-split">
        <div className="lf">
          <label className="field">Ad name <em>(only you see this)</em><input required value={f.name} onChange={set('name')} placeholder="e.g. Spring litter banner" /></label>
          <label className="field">Where should it appear?<select value={f.placement} onChange={set('placement')}>{Object.entries(PLACES).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select><small className="muted">{PLACES[f.placement][1]}.</small></label>
          <div><span className="lbl">Type of ad</span><div className="kind-tabs" role="tablist">{[['IMAGE', 'Image'], ['VIDEO', 'Video'], ['TEXT', 'Text']].map(([k, t]) => <button type="button" role="tab" aria-selected={f.kind === k} key={k} className={f.kind === k ? 'on' : ''} onClick={() => setF({ ...f, kind: k })}><i className={`fa-solid ${KIND_ICON[k]}`} /> {t}</button>)}</div></div>

          {f.kind === 'IMAGE' && (
            <div className="lf-sec"><span className="lbl">Picture</span>
              {editing ? <PhotoEditor inline title="Adjust your ad picture" startAspect={4} applyLabel="Use this picture" skipLabel={null} src={editing.src} file={editing.file} name="ad" onApply={(file) => { setImg({ file, url: URL.createObjectURL(file) }); setDropImage(false); setEditing(null); }} onCancel={() => setEditing(null)} /> : (
                <div className="photo-actions"><button type="button" className="btn btn-outline" onClick={() => gal.current?.click()}><i className="fa-solid fa-images" /> {img || existingImage ? 'Choose a different picture' : 'Choose from gallery'}</button>{(img || existingImage) && <button type="button" className="btn btn-outline" onClick={() => { setImg(null); setDropImage(true); }}><i className="fa-regular fa-trash-can" /> Remove</button>}</div>)}
              <input ref={gal} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pickImage(e.target.files); e.target.value = ''; }} />
              <small className="muted">A wide picture (4:1) works best. You can crop it after choosing.</small>
            </div>
          )}
          {f.kind === 'VIDEO' && (
            <div className="lf-sec">
              <label className="field">Video link<input value={f.videoUrl} onChange={set('videoUrl')} placeholder="https://www.youtube.com/watch?v=…  or a Vimeo link" /><small className="muted">YouTube, Vimeo, or a direct https link to an .mp4 / .webm file.</small></label>
              <div><span className="lbl">Or upload a short clip (up to 4 MB)</span><div className="photo-actions"><button type="button" className="btn btn-outline" onClick={() => vid.current?.click()}><i className="fa-solid fa-film" /> {clip ? clip.file.name : initial?.videoKey ? 'Replace the saved clip' : 'Choose a video'}</button></div><input ref={vid} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => { pickClip(e.target.files); e.target.value = ''; }} /><small className="muted">A link is used first if you give both.</small></div>
            </div>
          )}
          {f.kind === 'TEXT' && <div><span className="lbl">Colour</span><div className="pills">{THEMES.map(([k, t]) => <label key={k} className={f.theme === k ? 'on' : ''}><input type="radio" name="theme" checked={f.theme === k} onChange={() => setF({ ...f, theme: k })} /> {t}</label>)}</div></div>}

          <label className="field">Headline <em>{f.kind === 'TEXT' ? '' : '(optional)'}</em><input maxLength="120" value={f.headline} onChange={set('headline')} placeholder="e.g. Meet our spring litter" /></label>
          <label className="field">Short text <em>(optional)</em><textarea rows="3" maxLength="400" value={f.body} onChange={set('body')} /></label>
          <div className="two-col"><label className="field">Button text <em>(optional)</em><input maxLength="30" value={f.buttonLabel} onChange={set('buttonLabel')} placeholder="See puppies" /></label>
            <label className="field">Where it links to<input value={f.linkUrl} onChange={set('linkUrl')} placeholder="https://…" /></label></div>
          <div className="lf-grid"><label className="field">Start date <em>(optional)</em><input type="date" value={f.startsAt} onChange={set('startsAt')} /></label><label className="field">End date <em>(optional)</em><input type="date" value={f.endsAt} onChange={set('endsAt')} /></label><label className="field">Priority (1 to 10)<input type="number" min="1" max="10" value={f.weight} onChange={set('weight')} /><small className="muted">Higher shows more often when several ads share a place.</small></label></div>
          <div className="switch-row"><div><b>{f.active ? 'Show it on the website' : 'Paused'}</b><small>{f.active ? 'Customers see it as soon as you save.' : 'Saved but hidden until you turn it on.'}</small></div><span className="switch"><input type="checkbox" role="switch" aria-label="Show on the website" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><i /></span></div>
        </div>
        <div className="ad-preview"><span className="lbl">Live preview</span>{(f.kind === 'IMAGE' && !preview.imageUrl) ? <p className="muted">Choose a picture to see the preview.</p> : (f.kind === 'VIDEO' && !preview.videoEmbed && !preview.videoSrc) ? <p className="muted">Paste a video link to see the preview.</p> : (f.kind === 'TEXT' && !f.headline && !f.body) ? <p className="muted">Write some text to see the preview.</p> : <AdCard ad={preview} preview />}</div>
      </div>
      {err && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {err}</p>}
      <div className="lf-actions"><button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <><span className="spinner sm" /> Saving</> : <><i className="fa-solid fa-floppy-disk" /> {f.active ? 'Save and publish ad' : 'Save ad'}</>}</button><button type="button" className="btn btn-outline btn-lg" onClick={onClose}>Cancel</button></div>
    </form>
  );
}

export default function AdsPage() {
  const [ads, setAds] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  const load = () => request('/admin/ads').then((x) => setAds(x.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const toggle = async (a) => { try { await request(`/admin/ads/${a.id}`, { method: 'PATCH', body: JSON.stringify({ status: a.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }) }); load(); } catch (e) { setError(e.message); } };
  const del = async (a) => { if (window.confirm(`Delete the ad “${a.name}”?`)) { try { await request(`/admin/ads/${a.id}`, { method: 'DELETE' }); load(); } catch (e) { setError(e.message); } } };
  return (
    <div className="ad-page">
      <div className="ad-head"><div><span className="eyebrow">Advertising</span><h1>Ads</h1></div><div className="ad-head-actions">{!form && <button className="btn btn-primary btn-sm" onClick={() => { setMsg(''); setForm({}); }}><i className="fa-solid fa-plus" /> Create an ad</button>}</div></div>
      {error && <p className="form-error">{error}</p>}{msg && <p className="form-success"><i className="fa-solid fa-circle-check" /> {msg}</p>}
      {form ? <AdForm key={form.id || 'new'} initial={form.id ? form : null} onClose={() => setForm(null)} onSaved={(m) => { setForm(null); setMsg(m); load(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /> : (
        <>
          <details className="ad-panel" open={ads && !ads.length}><summary className="panel-head" style={{ cursor: 'pointer' }}><h2><i className="fa-solid fa-map-location-dot" /> Where ads appear on your website</h2></summary>
            <ul className="ad-guide">{Object.entries(PLACES).map(([k, [t, size, ic]]) => <li key={k}><i className={`fa-solid ${ic}`} /><span><b>{t}</b><small>{size}</small></span></li>)}</ul>
            <p className="muted small">Each place shows one of your active ads (if several share a place they take turns). If a place has no ad of yours, Google AdSense fills it when you have set that up. Otherwise the place stays hidden, so there is never an empty gap.</p></details>
          <div className="table-wrap"><table><thead><tr><th>Ad</th><th>Where</th><th>Status</th><th>Views</th><th>Clicks</th><th>Click rate</th><th>Dates</th><th /></tr></thead>
            <tbody>{(ads || []).map((a) => (
              <tr key={a.id}><td><span className="cell-user">{a.kind === 'IMAGE' && a.imageKey ? <img className="mini-thumb" src={mediaUrl(a.imageKey)} alt="" /> : <span className="mini-thumb"><i className={`fa-solid ${KIND_ICON[a.kind]}`} /></span>}<span><b>{a.name}</b><small>{a.kind.charAt(0) + a.kind.slice(1).toLowerCase()} ad</small></span></span></td>
                <td>{PLACES[a.placement]?.[0] || a.placement}</td>
                <td><span className={`status ${a.status === 'ACTIVE' ? 'status-published' : 'status-pending'}`}>{a.status === 'ACTIVE' ? 'Live' : 'Paused'}</span> <button className="table-action" onClick={() => toggle(a)}>{a.status === 'ACTIVE' ? 'Pause' : 'Resume'}</button></td>
                <td>{a.impressions}</td><td>{a.clicks}</td><td>{a.impressions ? `${((a.clicks / a.impressions) * 100).toFixed(1)}%` : '—'}</td>
                <td className="muted">{a.startsAt || a.endsAt ? `${a.startsAt ? ago(a.startsAt) : 'Now'} to ${a.endsAt ? ago(a.endsAt) : 'no end'}` : 'Always'}</td>
                <td className="row-btns"><button className="table-action" onClick={() => { setMsg(''); setForm(a); window.scrollTo({ top: 0 }); }}><i className="fa-solid fa-pen" /> Edit</button><button className="table-action danger" onClick={() => del(a)}>Delete</button></td></tr>
            ))}</tbody></table>
            {ads && !ads.length && <p className="empty-row"><i className="fa-regular fa-rectangle-ad" /> No ads yet. Press “Create an ad” to add your first one.</p>}</div>
        </>
      )}
    </div>
  );
}
