// Password rules shared by sign-up, password change and the weak-password check at sign-in.
const COMMON = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwertyuiop', 'iloveyou', 'admin', 'admin123', 'letmein', 'welcome', 'changeme', 'abc123456']);
export function isWeakPassword(pw = '') {
  const p = String(pw);
  if (p.length < 10) return true;
  if (COMMON.has(p.toLowerCase())) return true;
  if (new Set(p).size < 5) return true;
  return !(/[a-z]/i.test(p) && /[0-9\W_]/.test(p));
}
export const passwordProblem = (pw) => (isWeakPassword(pw) ? 'Use at least 10 characters with letters and a number or symbol, and avoid common passwords.' : '');
