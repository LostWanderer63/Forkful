import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { displayName } from '../utils';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import RecipeCard from '../components/RecipeCard';
import { EmptyState, Loading } from '../components/Feedback';
import { Field } from './RecipeForm';

export default function CollectionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { data: collection, loading, error, setData } = useApi(`/collections/${id}`);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  useTitle(collection?.name);

  const isOwner = user && collection?.userId === user.id;

  function startEdit() {
    setForm({ name: collection.name, description: collection.description || '', isPublic: collection.isPublic });
    setEditing(true);
  }

  async function save(e) {
    e.preventDefault();
    try {
      const { data } = await api.patch(`/collections/${id}`, form);
      setData((c) => ({ ...c, ...data }));
      setEditing(false);
      toast('Collection updated');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function removeRecipe(recipe) {
    try {
      await api.del(`/collections/${id}/recipes/${recipe.id}`);
      setData((c) => ({ ...c, recipes: c.recipes.filter((r) => r.id !== recipe.id), recipeCount: c.recipeCount - 1 }));
      toast(`Removed ${recipe.title}`);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the collection "${collection.name}"? The recipes themselves are kept.`)) return;
    await api.del(`/collections/${id}`);
    toast('Collection deleted');
    navigate('/collections');
  }

  if (loading && !collection) return <Loading />;
  if (error) return <div className="container page"><EmptyState title="Collection not found" action="Browse recipes" to="/">It may be private or deleted.</EmptyState></div>;

  return (
    <div className="container page">
      {editing ? (
        <form className="panel edit-collection" onSubmit={save}>
          <Field label="Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={60} /></Field>
          <Field label="Description" hint="Optional"><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} /></Field>
          <label className="check-row"><input type="checkbox" checked={!form.isPublic} onChange={(e) => setForm({ ...form, isPublic: !e.target.checked })} /> Keep it private</label>
          <div className="row">
            <button className="btn btn-primary">Save changes</button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="page-head">
          <div>
            <h1>{collection.name} {!collection.isPublic && <Icon name="lock" size={20} label="Private collection" />}</h1>
            {collection.description && <p className="page-lede">{collection.description}</p>}
            <Link to={`/users/${collection.owner.id}`} className="byline small">
              <Avatar user={collection.owner} size={28} /> <span>{displayName(collection.owner)}, {collection.recipeCount} recipe{collection.recipeCount === 1 ? '' : 's'}</span>
            </Link>
          </div>
          {isOwner && (
            <div className="row">
              <button type="button" className="btn btn-outline" onClick={startEdit}><Icon name="edit" /> Edit</button>
              <button type="button" className="btn btn-ghost btn-danger-text" onClick={remove}><Icon name="trash" /> Delete</button>
            </div>
          )}
        </div>
      )}

      {collection.recipes.length ? (
        <div className="recipe-grid">
          {collection.recipes.map((r) => (
            <div key={r.id} className="collection-item">
              <RecipeCard recipe={r} />
              {isOwner && <button type="button" className="link-btn danger small" onClick={() => removeRecipe(r)}>Remove from collection</button>}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="This collection is empty" action={isOwner ? 'Find recipes' : undefined} to="/">
          {isOwner ? 'Open any recipe and choose “Add to collection”.' : null}
        </EmptyState>
      )}
    </div>
  );
}
