import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fieldErrors, labelize } from '../utils';
import Icon from '../components/Icon';
import { ErrorMessage, Loading } from '../components/Feedback';

const emptyIngredient = () => ({ key: Math.random(), quantity: '', unit: '', name: '' });
const emptyStep = () => ({ key: Math.random(), text: '' });

const BLANK = {
  title: '', description: '', cuisine: '', prepTimeMinutes: 15, cookTimeMinutes: 30, servings: 4,
  difficulty: 'easy', dietaryTags: [], categoryIds: [],
  ingredients: [emptyIngredient(), emptyIngredient(), emptyIngredient()],
  steps: [emptyStep(), emptyStep()],
};

function toForm(recipe) {
  return {
    title: recipe.title,
    description: recipe.description || '',
    cuisine: recipe.cuisine || '',
    prepTimeMinutes: recipe.prepTimeMinutes,
    cookTimeMinutes: recipe.cookTimeMinutes,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    dietaryTags: recipe.dietaryTags || [],
    categoryIds: recipe.categories.map((c) => c.id),
    ingredients: recipe.ingredients.map((i) => ({ key: i.id, quantity: i.quantity || '', unit: i.unit || '', name: i.name })),
    steps: recipe.instructions.map((text, i) => ({ key: i, text })),
  };
}

export default function RecipeForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  useTitle(isEdit ? 'Edit recipe' : 'Share a recipe');

  const { data: meta } = useApi('/meta');
  const { data: existing, error: loadError } = useApi(isEdit ? `/recipes/${id}` : null);
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState(BLANK);
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!existing) return;
    if (existing.userId !== user?.id && !isAdmin) { navigate(`/recipes/${id}`, { replace: true }); return; }
    setForm(toForm(existing));
    setPreview(existing.imageUrl);
  }, [existing, user, isAdmin, id, navigate]);

  useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const toggleIn = (field, value) => set(field, form[field].includes(value) ? form[field].filter((v) => v !== value) : [...form[field], value]);

  const setRow = (field, key, changes) => set(field, form[field].map((row) => (row.key === key ? { ...row, ...changes } : row)));
  const removeRow = (field, key) => set(field, form[field].filter((row) => row.key !== key));

  function pickImage(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast('Photos must be 5 MB or smaller', 'error');
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setRemoveImage(false);
  }

  function clearImage() {
    setImage(null);
    setPreview(null);
    setRemoveImage(isEdit && Boolean(existing?.imageUrl));
  }

  async function submit(e) {
    e.preventDefault();
    setErrors({});
    setSubmitError(null);

    const ingredients = form.ingredients
      .filter((i) => i.name.trim())
      .map(({ quantity, unit, name }) => ({ quantity: quantity.trim() || null, unit: unit.trim() || null, name: name.trim() }));
    const instructions = form.steps.map((s) => s.text.trim()).filter(Boolean);

    const body = new FormData();
    for (const field of ['title', 'description', 'cuisine', 'prepTimeMinutes', 'cookTimeMinutes', 'servings', 'difficulty']) {
      body.append(field, form[field]);
    }
    body.append('ingredients', JSON.stringify(ingredients));
    body.append('instructions', JSON.stringify(instructions));
    body.append('dietaryTags', JSON.stringify(form.dietaryTags));
    body.append('categoryIds', JSON.stringify(form.categoryIds));
    if (image) body.append('image', image);
    if (removeImage && !image) body.append('removeImage', 'true');

    setSaving(true);
    try {
      const { data } = isEdit ? await api.patch(`/recipes/${id}`, body) : await api.post('/recipes', body);
      toast(isEdit ? 'Recipe updated' : 'Recipe published');
      navigate(`/recipes/${data.id}`);
    } catch (err) {
      setErrors(fieldErrors(err));
      setSubmitError(err);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <div className="container page"><ErrorMessage error={loadError} /></div>;
  if (isEdit && !existing) return <Loading />;

  return (
    <div className="container page narrow">
      <h1>{isEdit ? 'Edit recipe' : 'Share a recipe'}</h1>
      <p className="page-lede">{isEdit ? 'Changes are visible as soon as you save.' : 'Write it the way you would explain it to a friend in your kitchen.'}</p>

      <ErrorMessage error={submitError} />

      <form className="recipe-form" onSubmit={submit} noValidate>
        <section className="form-section">
          <div className="photo-field">
            {preview ? (
              <div className="photo-preview">
                <img src={preview} alt="Recipe preview" />
                <div className="photo-actions">
                  <label className="btn btn-small btn-outline">Replace<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickImage(e.target.files[0])} hidden /></label>
                  <button type="button" className="btn btn-small btn-outline" onClick={clearImage}>Remove</button>
                </div>
              </div>
            ) : (
              <label
                className="photo-drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pickImage(e.dataTransfer.files[0]); }}
              >
                <Icon name="camera" size={28} />
                <strong>Add a photo</strong>
                <span className="muted small">Drop an image here or click to choose. JPEG, PNG, WEBP or GIF, up to 5 MB.</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickImage(e.target.files[0])} className="sr-only" />
              </label>
            )}
          </div>

          <Field label="Title" error={errors.title}>
            <input value={form.title} onChange={(e) => set('title', e.target.value)} required maxLength={150} placeholder="e.g. Grandma's lemon drizzle cake" />
          </Field>
          <Field label="Short description" hint="Optional" error={errors.description}>
            <textarea rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} placeholder="What makes it good, when you make it…" />
          </Field>
        </section>

        <section className="form-section">
          <h2>The basics</h2>
          <div className="form-grid">
            <Field label="Prep time (min)" error={errors.prepTimeMinutes}>
              <input type="number" min="0" value={form.prepTimeMinutes} onChange={(e) => set('prepTimeMinutes', e.target.value)} />
            </Field>
            <Field label="Cook time (min)" error={errors.cookTimeMinutes}>
              <input type="number" min="0" value={form.cookTimeMinutes} onChange={(e) => set('cookTimeMinutes', e.target.value)} />
            </Field>
            <Field label="Servings" error={errors.servings}>
              <input type="number" min="1" value={form.servings} onChange={(e) => set('servings', e.target.value)} />
            </Field>
            <Field label="Cuisine" hint="Optional" error={errors.cuisine}>
              <input value={form.cuisine} onChange={(e) => set('cuisine', e.target.value)} maxLength={60} placeholder="e.g. Mexican" list="cuisines" />
              <datalist id="cuisines">{meta?.cuisines.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
          </div>

          <fieldset className="field">
            <legend>Difficulty</legend>
            <div className="segmented">
              {(meta?.difficulties || ['easy', 'medium', 'hard']).map((d) => (
                <label key={d} className={form.difficulty === d ? 'on' : ''}>
                  <input type="radio" name="difficulty" value={d} checked={form.difficulty === d} onChange={() => set('difficulty', d)} />
                  {labelize(d)}
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="form-section">
          <h2>Ingredients</h2>
          {errors.ingredients && <p className="field-error">{errors.ingredients}</p>}
          <div className="ingredient-rows">
            <div className="ingredient-row ingredient-row-head" aria-hidden="true"><span>Amount</span><span>Unit</span><span>Ingredient</span><span /></div>
            {form.ingredients.map((row, i) => (
              <div key={row.key} className="ingredient-row">
                <input value={row.quantity} onChange={(e) => setRow('ingredients', row.key, { quantity: e.target.value })} placeholder="200" aria-label={`Amount for ingredient ${i + 1}`} />
                <input value={row.unit} onChange={(e) => setRow('ingredients', row.key, { unit: e.target.value })} placeholder="g" aria-label={`Unit for ingredient ${i + 1}`} />
                <input value={row.name} onChange={(e) => setRow('ingredients', row.key, { name: e.target.value })} placeholder="plain flour" aria-label={`Ingredient ${i + 1}`} />
                <button type="button" className="icon-btn" onClick={() => removeRow('ingredients', row.key)} disabled={form.ingredients.length === 1} aria-label={`Remove ingredient ${i + 1}`}><Icon name="x" size={16} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => set('ingredients', [...form.ingredients, emptyIngredient()])}><Icon name="plus" size={16} /> Add ingredient</button>
        </section>

        <section className="form-section">
          <h2>Method</h2>
          {errors.instructions && <p className="field-error">{errors.instructions}</p>}
          <ol className="step-rows">
            {form.steps.map((row, i) => (
              <li key={row.key}>
                <span className="step-num" aria-hidden="true">{i + 1}</span>
                <textarea rows={2} value={row.text} onChange={(e) => setRow('steps', row.key, { text: e.target.value })} placeholder={i === 0 ? 'Preheat the oven to 180°C…' : 'Next…'} aria-label={`Step ${i + 1}`} />
                <button type="button" className="icon-btn" onClick={() => removeRow('steps', row.key)} disabled={form.steps.length === 1} aria-label={`Remove step ${i + 1}`}><Icon name="x" size={16} /></button>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => set('steps', [...form.steps, emptyStep()])}><Icon name="plus" size={16} /> Add step</button>
        </section>

        <section className="form-section">
          <h2>Help people find it</h2>
          <fieldset className="field">
            <legend>Categories <span className="muted">(up to 10)</span></legend>
            <div className="chip-set">
              {meta?.categories.map((c) => (
                <button key={c.id} type="button" className={`chip ${form.categoryIds.includes(c.id) ? 'on' : ''}`} aria-pressed={form.categoryIds.includes(c.id)} onClick={() => toggleIn('categoryIds', c.id)}>{c.name}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>Dietary</legend>
            <div className="chip-set">
              {meta?.dietaryTags.map((t) => (
                <button key={t} type="button" className={`chip ${form.dietaryTags.includes(t) ? 'on' : ''}`} aria-pressed={form.dietaryTags.includes(t)} onClick={() => toggleIn('dietaryTags', t)}>{labelize(t)}</button>
              ))}
            </div>
          </fieldset>
        </section>

        <div className="form-submit">
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
          <button className="btn btn-primary btn-large" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish recipe'}</button>
        </div>
      </form>
    </div>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field-label">{label}{hint && <span className="muted"> ({hint.toLowerCase()})</span>}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
