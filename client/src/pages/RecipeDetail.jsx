import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { displayName, formatDate, formatMinutes, labelize, scaleQuantity } from '../utils';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import FavoriteButton from '../components/FavoriteButton';
import CollectionPicker from '../components/CollectionPicker';
import RecipeImage from '../components/RecipeImage';
import { DifficultyMeter } from '../components/RecipeCard';
import { Stars } from '../components/Stars';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';
import Reviews from './Reviews';

export default function RecipeDetail() {
  const { id } = useParams();
  const { data: recipe, loading, error, reload } = useApi(`/recipes/${id}`);
  useTitle(recipe?.title);

  if (loading && !recipe) return <Loading />;
  if (error?.status === 404) return <div className="container page"><EmptyState title="Recipe not found" action="Browse recipes" to="/">It may have been deleted or hidden by a moderator.</EmptyState></div>;
  if (error) return <div className="container page"><ErrorMessage error={error} onRetry={reload} /></div>;

  return <RecipeView key={recipe.id} recipe={recipe} onReviewsChanged={reload} />;
}

function RecipeView({ recipe, onReviewsChanged }) {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [servings, setServings] = useState(recipe.servings);
  const [gathered, setGathered] = useState(() => new Set());
  const [doneSteps, setDoneSteps] = useState(() => new Set());
  const [pickerOpen, setPickerOpen] = useState(false);

  const canEdit = user && (user.id === recipe.userId || isAdmin);
  const factor = servings / recipe.servings;

  const toggle = (setter, key) => setter((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  async function handleDelete() {
    if (!window.confirm(`Delete "${recipe.title}"? Its reviews and saves will be deleted too. This can't be undone.`)) return;
    try {
      await api.del(`/recipes/${recipe.id}`);
      toast('Recipe deleted');
      navigate(`/users/${recipe.userId}`);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <article className="recipe-page">
      {recipe.status === 'removed' && (
        <div className="container">
          <div className="alert alert-error" role="alert">
            This recipe was removed by a moderator{recipe.statusReason ? `: ${recipe.statusReason}` : ''}. Only you and admins can see it.
          </div>
        </div>
      )}

      <header className="container recipe-head">
        <div className="recipe-photo">
          <RecipeImage recipe={recipe} />
        </div>

        <div className="recipe-intro">
          {recipe.categories?.length > 0 && (
            <p className="recipe-cats">
              {recipe.categories.map((c) => <Link key={c.id} to={`/?category=${c.slug}`}>{c.name}</Link>)}
              {recipe.cuisine && <Link to={`/?cuisine=${encodeURIComponent(recipe.cuisine)}`}>{recipe.cuisine}</Link>}
            </p>
          )}
          <h1>{recipe.title}</h1>
          {recipe.description && <p className="recipe-lede">{recipe.description}</p>}

          <Link to={`/users/${recipe.author.id}`} className="byline">
            <Avatar user={recipe.author} size={40} />
            <span>
              <strong>{displayName(recipe.author)}</strong>
              <span className="muted small">Shared {formatDate(recipe.createdAt)}</span>
            </span>
          </Link>

          <dl className="facts">
            <div><dt>Prep</dt><dd>{formatMinutes(recipe.prepTimeMinutes)}</dd></div>
            <div><dt>Cook</dt><dd>{formatMinutes(recipe.cookTimeMinutes)}</dd></div>
            <div><dt>Total</dt><dd>{formatMinutes(recipe.totalTimeMinutes)}</dd></div>
            <div><dt>Level</dt><dd><DifficultyMeter level={recipe.difficulty} /></dd></div>
          </dl>

          <a href="#reviews" className="rating-link">
            {recipe.ratingCount > 0
              ? <><Stars value={recipe.avgRating} /> <strong>{recipe.avgRating.toFixed(1)}</strong> <span className="muted">from {recipe.ratingCount} review{recipe.ratingCount === 1 ? '' : 's'}</span></>
              : <span className="muted">No reviews yet. Be the first to rate it.</span>}
          </a>

          {recipe.dietaryTags?.length > 0 && (
            <ul className="diet-tags" aria-label="Dietary">
              {recipe.dietaryTags.map((t) => <li key={t}><Link to={`/?diet=${t}`}>{labelize(t)}</Link></li>)}
            </ul>
          )}

          <div className="recipe-actions">
            <FavoriteButton recipe={recipe} />
            {user && (
              <button type="button" className="btn btn-outline" onClick={() => setPickerOpen(true)}>
                <Icon name="bookmark" /> Add to collection
              </button>
            )}
            {canEdit && (
              <>
                <Link to={`/recipes/${recipe.id}/edit`} className="btn btn-ghost"><Icon name="edit" /> Edit</Link>
                <button type="button" className="btn btn-ghost btn-danger-text" onClick={handleDelete}><Icon name="trash" /> Delete</button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="container cook-grid">
        <section className="ingredients" aria-labelledby="ingredients-title">
          <div className="ingredients-head">
            <h2 id="ingredients-title">Ingredients</h2>
            <div className="stepper" role="group" aria-label="Servings">
              <button type="button" onClick={() => setServings((s) => Math.max(1, s - 1))} disabled={servings <= 1} aria-label="Fewer servings"><Icon name="minus" size={16} /></button>
              <span><strong>{servings}</strong> serving{servings === 1 ? '' : 's'}</span>
              <button type="button" onClick={() => setServings((s) => Math.min(100, s + 1))} aria-label="More servings"><Icon name="plus" size={16} /></button>
            </div>
          </div>
          {factor !== 1 && (
            <p className="scaled-note">
              Quantities scaled from {recipe.servings}. <button type="button" className="link-btn" onClick={() => setServings(recipe.servings)}>Reset</button>
            </p>
          )}
          <ul className="ingredient-list">
            {recipe.ingredients.map((ing) => (
              <li key={ing.id} className={gathered.has(ing.id) ? 'done' : ''}>
                <label>
                  <input type="checkbox" checked={gathered.has(ing.id)} onChange={() => toggle(setGathered, ing.id)} />
                  <span className="qty">{[scaleQuantity(ing.quantity, factor), ing.unit].filter(Boolean).join(' ')}</span>
                  <span className="ing-name">{ing.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="method" aria-labelledby="method-title">
          <h2 id="method-title">Method</h2>
          <p className="muted small method-hint">Tap a step when it's done.</p>
          <ol className="steps">
            {recipe.instructions.map((step, i) => (
              <li key={i} className={doneSteps.has(i) ? 'done' : ''}>
                <button type="button" onClick={() => toggle(setDoneSteps, i)} aria-pressed={doneSteps.has(i)}>
                  <span className="step-num" aria-hidden="true">{doneSteps.has(i) ? <Icon name="check" size={20} /> : i + 1}</span>
                  <span className="step-text"><span className="sr-only">Step {i + 1}: </span>{step}</span>
                </button>
              </li>
            ))}
          </ol>
          {doneSteps.size === recipe.instructions.length && (
            <p className="all-done">All done. Enjoy your meal, and leave a review below.</p>
          )}
        </section>
      </div>

      <Reviews recipe={recipe} onChanged={onReviewsChanged} />

      <Modal open={pickerOpen} title="Add to collection" onClose={() => setPickerOpen(false)}>
        <CollectionPicker recipeId={recipe.id} />
      </Modal>
    </article>
  );
}
