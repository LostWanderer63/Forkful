import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useToast } from '../context/ToastContext';
import Icon from '../components/Icon';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import { Field } from './RecipeForm';

export function CollectionGrid({ collections }) {
  return (
    <ul className="collection-grid">
      {collections.map((c) => (
        <li key={c.id}>
          <Link to={`/collections/${c.id}`} className="collection-tile">
            <span className="collection-cover">
              {c.coverImageUrl ? <img src={c.coverImageUrl} alt="" loading="lazy" /> : <Icon name="bookmark" size={30} />}
            </span>
            <span className="collection-name">{c.name}{!c.isPublic && <Icon name="lock" size={14} label="Private" />}</span>
            <span className="muted small">{c.recipeCount} recipe{c.recipeCount === 1 ? '' : 's'}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Collections() {
  useTitle('Your collections');
  const toast = useToast();
  const { data: collections, loading, error, reload, setData } = useApi('/collections');
  const [form, setForm] = useState({ name: '', description: '', isPublic: true });
  const [saving, setSaving] = useState(false);

  async function create(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/collections', form);
      setData((list) => [{ ...data, coverImageUrl: null }, ...(list || [])]);
      setForm({ name: '', description: '', isPublic: true });
      toast(`Created ${data.name}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>Your collections</h1>
          <p className="page-lede">Group recipes the way you cook: weeknights, birthdays, things to try.</p>
        </div>
      </div>

      <div className="collections-layout">
        <form className="panel new-collection" onSubmit={create}>
          <h2>New collection</h2>
          <Field label="Name">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} placeholder="e.g. Desserts" />
          </Field>
          <Field label="Description" hint="Optional">
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
          </Field>
          <label className="check-row">
            <input type="checkbox" checked={!form.isPublic} onChange={(e) => setForm({ ...form, isPublic: !e.target.checked })} />
            Keep it private
          </label>
          <button className="btn btn-primary" disabled={saving || !form.name.trim()}>Create collection</button>
        </form>

        <div>
          <ErrorMessage error={error} onRetry={reload} />
          {loading && !collections ? <Loading /> : collections?.length ? <CollectionGrid collections={collections} /> : (
            <EmptyState title="No collections yet">Create one here, or use “Add to collection” on any recipe.</EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}
