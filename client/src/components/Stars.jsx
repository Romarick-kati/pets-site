import { useState } from 'react';

// Read-only stars; supports half stars (e.g. 4.5).
export function Stars({ value = 0, size = '1em', label }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={label || `${v} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={`fa-star ${v >= n ? 'fa-solid' : v >= n - 0.5 ? 'fa-solid fa-star-half-stroke' : 'fa-regular'}`} />
      ))}
    </span>
  );
}

// Clickable star picker for the review form.
export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="star-input" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onMouseEnter={() => setHover(n)} onClick={() => onChange(n)} className={(hover || value) >= n ? 'on' : ''}>
          <i className={`${(hover || value) >= n ? 'fa-solid' : 'fa-regular'} fa-star`} />
        </button>
      ))}
    </div>
  );
}
