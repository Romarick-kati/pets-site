import { useRef, useState } from 'react';
import Avatar from './Avatar';
import PhotoEditor from './PhotoEditor';
import { request, upload } from '../lib/api';

// Choose or take a profile photo, crop it to a square, save it.
export default function AvatarUploader({ user, onChange }) {
  const [pending, setPending] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const gallery = useRef(null); const camera = useRef(null);

  function pick(files) {
    const f = files?.[0]; if (!f) return;
    if (!/^image\//.test(f.type)) return setErr('Please choose an image file.');
    if (f.size > 25 * 1024 * 1024) return setErr('That photo is larger than 25 MB.');
    setErr(''); setPending({ file: f, src: URL.createObjectURL(f) });
  }
  async function save(file) {
    setBusy(true); setErr('');
    try { const fd = new FormData(); fd.append('avatar', file); const r = await upload('/me/avatar', fd); onChange(r.data.user); URL.revokeObjectURL(pending.src); setPending(null); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true); setErr('');
    try { const r = await request('/me/avatar', { method: 'DELETE' }); onChange(r.data.user); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="avatar-box">
      <div className="avatar-row">
        <Avatar user={user} size={96} />
        <div>
          <h3 className="h3">Profile photo</h3>
          <p className="muted small">Shown next to your name. A clear, square-cropped photo works best.</p>
          <div className="photo-actions">
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => gallery.current?.click()}><i className="fa-solid fa-images" /> Choose from gallery</button>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => camera.current?.click()}><i className="fa-solid fa-camera" /> Take a photo</button>
            {user?.avatarUrl && <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={remove}><i className="fa-regular fa-trash-can" /> Remove</button>}
          </div>
        </div>
      </div>
      <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      {err && <p className="form-error" role="alert"><i className="fa-solid fa-circle-exclamation" /> {err}</p>}
      {pending && <PhotoEditor inline lockAspect={1} outSize={600} title="Crop your profile photo" applyLabel={busy ? 'Saving' : 'Save profile photo'} skipLabel={null} src={pending.src} file={pending.file} name="profile" onApply={save} onCancel={() => { URL.revokeObjectURL(pending.src); setPending(null); }} />}
    </div>
  );
}
