// Same idea as the server rule: 10+ characters, letters plus a number or symbol, no common passwords.
const COMMON = ['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwertyuiop', 'iloveyou', 'admin123', 'letmein', 'welcome', 'changeme'];
export function strength(p = '') {
  let s = 0;
  if (p.length >= 10) s += 1; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s += 1; if (/\d/.test(p)) s += 1; if (/[^A-Za-z0-9]/.test(p)) s += 1;
  if (COMMON.includes(p.toLowerCase())) return 0;
  return s;
}
export const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
export const acceptable = (p) => p.length >= 10 && /[a-z]/i.test(p) && /[0-9\W_]/.test(p) && !COMMON.includes(p.toLowerCase());
