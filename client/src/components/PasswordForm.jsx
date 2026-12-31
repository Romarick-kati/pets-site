import { useState } from 'react';
import { request } from '../lib/api';
import { acceptable, labels, strength } from '../lib/password';

export default function PasswordForm({ onDone, submitLabel = 'Change password' }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState({ ok: '', err: '' });
  const [busy, setBusy] = useState(false);
  const s = strength(f.next);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setMsg({ ok: '', err: '' });
    if (!acceptable(f.next)) return setMsg({ ok: '', err: 'Use at least 10 characters with letters and a number or symbol, and avoid common passwords.' });
    if (f.next !== f.again) return setMsg({ ok: '', err: 'The two new passwords do not match.' });
    setBusy(true);
    try { const r = await request('/me/password', { method: 'POST', body: JSON.stringify({ currentPassword: f.current, newPassword: f.next }) }); setF({ current: '', next: '', again: '' }); setMsg({ ok: 'Your password has been changed.', err: '' }); onDone?.(r.data.user); }
    catch (er) { setMsg({ ok: '', err: er.message }); } finally { setBusy(false); }
  }
  const eye = <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide passwords' : 'Show passwords'}><i className={`fa-regular ${show ? 'fa-eye-slash' : 'fa-eye'}`} /></button>;
  return (
    <form className="form-stack" onSubmit={submit}>
      <label className="field">Current password<span className="input-wrap"><i className="fa-solid fa-lock" /><input type={show ? 'text' : 'password'} required autoComplete="current-password" value={f.current} onChange={set('current')} />{eye}</span></label>
      <label className="field">New password<span className="input-wrap"><i className="fa-solid fa-key" /><input type={show ? 'text' : 'password'} required autoComplete="new-password" value={f.next} onChange={set('next')} /></span>
        {f.next && <><span className={`pw-meter s${s}`}><i /><i /><i /><i /></span><small className="muted">{labels[s]}. Use 10+ characters with upper and lower case, a number and a symbol.</small></>}</label>
      <label className="field">Repeat the new password<span className="input-wrap"><i className="fa-solid fa-key" /><input type={show ? 'text' : 'password'} required autoComplete="new-password" value={f.again} onChange={set('again')} /></span></label>
      {msg.ok && <p className="form-success" role="status"><i className="fa-solid fa-circle-check" /> {msg.ok}</p>}
      {msg.err && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {msg.err}</p>}
      <div><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving' : submitLabel}</button></div>
    </form>
  );
}
