import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Icon from './Icon';

export default function FavoriteButton({ recipe, compact = false, onChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(Boolean(recipe.isFavorited));
  const [count, setCount] = useState(recipe.favoriteCount || 0);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!user) return navigate('/login', { state: { from: `/recipes/${recipe.id}` } });
    if (busy) return;
    const next = !saved;
    setBusy(true);
    setSaved(next);
    setCount((c) => c + (next ? 1 : -1));
    try {
      if (next) await api.post(`/favorites/${recipe.id}`);
      else await api.del(`/favorites/${recipe.id}`);
      onChange?.(next);
      if (!compact) toast(next ? 'Saved to your favorites' : 'Removed from favorites');
    } catch (err) {
      if (err.status === 409 || err.status === 404) return;
      setSaved(!next);
      setCount((c) => c + (next ? -1 : 1));
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  if (compact) {
    if (!('isFavorited' in recipe)) return null;
    return (
      <button type="button" className={`heart-btn ${saved ? 'on' : ''}`} onClick={toggle} aria-pressed={saved} aria-label={saved ? 'Remove from favorites' : 'Save to favorites'}>
        <Icon name="heart" filled={saved} size={18} />
      </button>
    );
  }

  return (
    <button type="button" className={`btn ${saved ? 'btn-saved' : 'btn-outline'}`} onClick={toggle} aria-pressed={saved}>
      <Icon name="heart" filled={saved} /> {saved ? 'Saved' : 'Save'} <span className="btn-count">{count}</span>
    </button>
  );
}
