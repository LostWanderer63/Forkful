import { useState } from 'react';
import { api } from '../api';
import { useApi } from '../hooks';
import { useToast } from '../context/ToastContext';
import { Loading } from './Feedback';
import Icon from './Icon';

export default function CollectionPicker({ recipeId }) {
  const toast = useToast();
  const { data: collections, loading, setData } = useApi('/collections', { recipeId });
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  async function toggle(collection) {
    const adding = !collection.containsRecipe;
    try {
      if (adding) await api.post(`/collections/${collection.id}/recipes`, { recipeId });
      else await api.del(`/collections/${collection.id}/recipes/${recipeId}`);
      setData((list) => list.map((c) => (c.id === collection.id
        ? { ...c, containsRecipe: adding, recipeCount: c.recipeCount + (adding ? 1 : -1) }
        : c)));
      toast(adding ? `Added to ${collection.name}` : `Removed from ${collection.name}`);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const { data: created } = await api.post('/collections', { name: name.trim() });
      await api.post(`/collections/${created.id}/recipes`, { recipeId });
      setData((list) => [{ ...created, recipeCount: 1, containsRecipe: true }, ...list]);
      setName('');
      toast(`Added to ${created.name}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  }

  if (loading && !collections) return <Loading />;

  return (
    <div className="collection-picker">
      {collections?.length ? (
        <ul>
          {collections.map((c) => (
            <li key={c.id}>
              <label className="check-row">
                <input type="checkbox" checked={c.containsRecipe} onChange={() => toggle(c)} />
                <span className="grow">{c.name}</span>
                <span className="muted small">{c.recipeCount} recipe{c.recipeCount === 1 ? '' : 's'}</span>
                {!c.isPublic && <Icon name="lock" size={14} label="Private" />}
              </label>
            </li>
          ))}
        </ul>
      ) : <p className="muted">You have no collections yet. Name your first one below.</p>}

      <form className="inline-form" onSubmit={create}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New collection, e.g. Sunday baking" maxLength={60} aria-label="New collection name" />
        <button className="btn btn-primary" disabled={creating || !name.trim()}>Create</button>
      </form>
    </div>
  );
}
