import { useState } from 'react';
import Icon from './Icon';

export function Stars({ value = 0, size = 15 }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`star ${rounded >= n ? 'on' : rounded >= n - 0.5 ? 'half' : ''}`}>
          <Icon name="star" size={size} filled />
        </span>
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ['', 'Not for me', 'It was okay', 'Good', 'Really good', 'Loved it'];

  return (
    <div className="star-input">
      <div role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={shown >= n ? 'on' : ''} onMouseEnter={() => setHover(n)}>
            <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} />
            <Icon name="star" size={28} filled />
            <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
          </label>
        ))}
      </div>
      <span className="star-input-word">{words[shown]}</span>
    </div>
  );
}
