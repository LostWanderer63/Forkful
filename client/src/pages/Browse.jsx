import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi, useTitle } from '../hooks';
import { labelize } from '../utils';
import Icon from '../components/Icon';
import Pagination from '../components/Pagination';
import { RecipeGrid } from '../components/RecipeCard';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';

const SORT_LABELS = { newest: 'Newest', oldest: 'Oldest', rating: 'Top rated', popular: 'Most saved', quickest: 'Quickest' };
const PREP_OPTIONS = [['', 'Any'], ['10', '10 min'], ['20', '20 min'], ['30', '30 min']];
const TOTAL_OPTIONS = [['', 'Any'], ['30', '30 min'], ['60', '1 hour'], ['120', '2 hours']];
const FILTER_KEYS = ['q', 'ingredients', 'category', 'diet', 'difficulty', 'maxPrepTime', 'maxTotalTime', 'minRating', 'cuisine'];

const toList = (value) => (value ? value.split(',').filter(Boolean) : []);

export default function Browse() {
  useTitle(null);
  const [params, setParams] = useSearchParams();
  const query = Object.fromEntries(params);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const { data: meta } = useApi('/meta');
  const { data: recipes, pagination, loading, error, reload } = useApi('/recipes', { limit: 12, ...query });

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      const v = Array.isArray(value) ? value.join(',') : value;
      if (v === '' || v === undefined || v === null) next.delete(key);
      else next.set(key, v);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  function toggleInList(key, value) {
    const list = toList(query[key]);
    update({ [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] });
  }

  const activeFilterCount = FILTER_KEYS.filter((k) => k !== 'q' && query[k]).length;

  return (
    <>
      <SearchHero key={query.q || ''} query={query} onSearch={update} />

      {meta && (
        <div className="container">
          <div className="category-strip" role="group" aria-label="Categories">
            <button type="button" className={`cat-pill ${!query.category ? 'on' : ''}`} onClick={() => update({ category: '' })}>All</button>
            {meta.categories.filter((c) => c.recipeCount > 0).map((c) => (
              <button
                key={c.id}
                type="button"
                className={`cat-pill ${toList(query.category).includes(c.slug) ? 'on' : ''}`}
                aria-pressed={toList(query.category).includes(c.slug)}
                onClick={() => toggleInList('category', c.slug)}
              >
                {c.name} <span>{c.recipeCount}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="container browse">
        <aside className={`filters ${filtersOpen ? 'open' : ''}`} aria-label="Filters">
          <div className="filters-head">
            <h2>Filters</h2>
            {activeFilterCount > 0 && (
              <button type="button" className="link-btn" onClick={() => setParams(query.q ? { q: query.q } : {})}>Clear all</button>
            )}
          </div>

          <fieldset>
            <legend>Diet</legend>
            <div className="chip-set">
              {meta?.dietaryTags.map((tag) => (
                <button key={tag} type="button" className={`chip ${toList(query.diet).includes(tag) ? 'on' : ''}`} aria-pressed={toList(query.diet).includes(tag)} onClick={() => toggleInList('diet', tag)}>
                  {labelize(tag)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Difficulty</legend>
            <div className="chip-set">
              {meta?.difficulties.map((d) => (
                <button key={d} type="button" className={`chip ${toList(query.difficulty).includes(d) ? 'on' : ''}`} aria-pressed={toList(query.difficulty).includes(d)} onClick={() => toggleInList('difficulty', d)}>
                  {labelize(d)}
                </button>
              ))}
            </div>
          </fieldset>

          <Segmented legend="Prep time up to" name="maxPrepTime" options={PREP_OPTIONS} value={query.maxPrepTime || ''} onChange={(v) => update({ maxPrepTime: v })} />
          <Segmented legend="Ready in" name="maxTotalTime" options={TOTAL_OPTIONS} value={query.maxTotalTime || ''} onChange={(v) => update({ maxTotalTime: v })} />

          <fieldset>
            <legend>Rating</legend>
            <label className="check-row">
              <input type="checkbox" checked={query.minRating === '4'} onChange={(e) => update({ minRating: e.target.checked ? '4' : '' })} />
              4 stars and up
            </label>
          </fieldset>

          {meta?.cuisines.length > 0 && (
            <fieldset>
              <legend>Cuisine</legend>
              <select value={query.cuisine || ''} onChange={(e) => update({ cuisine: e.target.value })} aria-label="Cuisine">
                <option value="">Any cuisine</option>
                {meta.cuisines.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </fieldset>
          )}

          <button type="button" className="btn btn-primary filters-done" onClick={() => setFiltersOpen(false)}>Show recipes</button>
        </aside>

        <section className="results" aria-live="polite" aria-busy={loading}>
          <div className="results-bar">
            <p className="results-count">
              {pagination ? <><strong>{pagination.total}</strong> {pagination.total === 1 ? 'recipe' : 'recipes'}</> : ' '}
              {query.q && <> for “{query.q}”</>}
            </p>
            <button type="button" className="btn btn-outline btn-small filters-toggle" onClick={() => setFiltersOpen(true)}>
              Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
            </button>
            <label className="sort">
              <span>Sort by</span>
              <select value={query.sort || 'newest'} onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
                {(meta?.sorts || Object.keys(SORT_LABELS)).map((s) => <option key={s} value={s}>{SORT_LABELS[s] || labelize(s)}</option>)}
              </select>
            </label>
          </div>

          <ErrorMessage error={error} onRetry={reload} />
          {loading && !recipes ? <Loading /> : recipes?.length ? (
            <div className={loading ? 'is-refreshing' : ''}>
              <RecipeGrid recipes={recipes} />
              <Pagination pagination={pagination} onChange={(page) => { update({ page }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </div>
          ) : !error && (
            <EmptyState title="No recipes match these filters">
              Try removing a filter or searching for a single ingredient.
            </EmptyState>
          )}
        </section>
      </div>
    </>
  );
}

function SearchHero({ query, onSearch }) {
  const [keyword, setKeyword] = useState(query.q || '');
  const [draft, setDraft] = useState('');
  const ingredients = toList(query.ingredients);

  function addIngredient(e) {
    e.preventDefault();
    const name = draft.trim().toLowerCase().replace(/,/g, '');
    if (name && !ingredients.includes(name)) onSearch({ ingredients: [...ingredients, name] });
    setDraft('');
  }

  return (
    <section className="hero">
      <div className="container hero-inner">
        <h1>What are we cooking today?</h1>
        <form className="hero-search" role="search" onSubmit={(e) => { e.preventDefault(); onSearch({ q: keyword.trim() }); }}>
          <Icon name="search" size={20} />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Search dishes, cuisines or ingredients"
            aria-label="Search recipes"
          />
          <button className="btn btn-accent">Search</button>
        </form>

        <div className="pantry">
          <span className="pantry-label">Cook with what you have:</span>
          {ingredients.map((name) => (
            <span key={name} className="pantry-chip">
              {name}
              <button type="button" aria-label={`Remove ${name}`} onClick={() => onSearch({ ingredients: ingredients.filter((i) => i !== name) })}>
                <Icon name="x" size={13} />
              </button>
            </span>
          ))}
          <form onSubmit={addIngredient} className="pantry-add">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={ingredients.length ? 'Add another' : 'e.g. garlic, then Enter'} aria-label="Add an ingredient you have" maxLength={40} />
          </form>
        </div>
      </div>
    </section>
  );
}

function Segmented({ legend, name, options, value, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="segmented">
        {options.map(([v, label]) => (
          <label key={v} className={value === v ? 'on' : ''}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
