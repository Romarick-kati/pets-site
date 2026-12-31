import { mediaUrl } from '../lib/api';

// Profile picture, or the person's initial when they have not added one.
export default function Avatar({ user, size = 44, className = '' }) {
  const initial = (user?.firstName || user?.email || '?')[0].toUpperCase();
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {user?.avatarUrl ? <img src={mediaUrl(user.avatarUrl)} alt="" /> : initial}
    </span>
  );
}
