import { useTheme } from '../lib/preferences';

// One-tap light/dark button (used in the admin bar).
export function ThemeToggle({ className = 'icon-btn' }) {
  const { dark, toggleTheme } = useTheme();
  return <button type="button" className={className} onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}><i className={`fa-solid ${dark ? 'fa-sun' : 'fa-moon'}`} /></button>;
}

// Light / Dark picker for settings pages.
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  const opts = [['light', 'Light', 'fa-sun'], ['dark', 'Dark', 'fa-moon']];
  return <div className="theme-opts" role="radiogroup" aria-label="Appearance">{opts.map(([k, t, ic]) => <button type="button" key={k} role="radio" aria-checked={theme === k} className={theme === k ? 'on' : ''} onClick={() => setTheme(k)}><i className={`fa-solid ${ic}`} /> {t}</button>)}</div>;
}
