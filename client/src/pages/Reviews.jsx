import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useApi } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { displayName, timeAgo } from '../utils';
import Avatar from '../components/Avatar';
import Pagination from '../components/Pagination';
import { Stars, StarInput } from '../components/Stars';

export default function Reviews({ recipe, onChanged }) {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const { data: reviews, extra, pagination, reload } = useApi(`/recipes/${recipe.id}/reviews`, { page, limit: 5 });

  const summary = extra?.summary;
  const myReview = recipe.myReview;
  const isAuthor = user?.id === recipe.userId;

  async function refresh() {
    setEditing(false);
    await Promise.all([reload(), onChanged()]);
  }

  async function remove(review) {
    if (!window.confirm('Delete this review?')) return;
    try {
      await api.del(`/reviews/${review.id}`);
      toast('Review deleted');
      refresh();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  return (
    <section id="reviews" className="container reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title">Reviews</h2>

      <div className="reviews-grid">
        <div className="review-summary">
          <p className="big-rating">{summary?.ratingCount ? summary.avgRating.toFixed(1) : '–'}</p>
          <Stars value={summary?.avgRating || 0} size={18} />
          <p className="muted small">{summary?.ratingCount || 0} rating{summary?.ratingCount === 1 ? '' : 's'}</p>
          <ul className="dist" aria-label="Rating breakdown">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = summary?.distribution?.[n] || 0;
              const pct = summary?.ratingCount ? (count / summary.ratingCount) * 100 : 0;
              return (
                <li key={n}>
                  <span>{n}</span>
                  <span className="dist-bar"><i style={{ width: `${pct}%` }} /></span>
                  <span className="muted">{count}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="review-main">
          {!user && <p className="review-cta"><Link to="/login" state={{ from: `/recipes/${recipe.id}` }}>Log in</Link> to rate this recipe and leave a tip for other cooks.</p>}
          {user && isAuthor && <p className="muted">This is your recipe, so you can't review it. Reviews from other cooks appear here.</p>}
          {user && !isAuthor && (!myReview || editing) && (
            <ReviewForm recipeId={recipe.id} existing={editing ? myReview : null} onSaved={refresh} onCancel={editing ? () => setEditing(false) : null} />
          )}

          {reviews?.length ? (
            <ul className="review-list">
              {reviews.map((r) => {
                const mine = r.user?.id === user?.id;
                return (
                  <li key={r.id} className={mine ? 'mine' : ''}>
                    <Link to={`/users/${r.user.id}`}><Avatar user={r.user} size={40} /></Link>
                    <div>
                      <p className="review-who">
                        <Link to={`/users/${r.user.id}`} className="strong">{displayName(r.user)}</Link>
                        {mine && <span className="badge">Your review</span>}
                        <time className="muted small" dateTime={r.createdAt}>{timeAgo(r.createdAt)}</time>
                      </p>
                      <Stars value={r.rating} size={14} />
                      {r.comment && <p className="review-text">{r.comment}</p>}
                      {(mine || isAdmin) && (
                        <p className="review-tools">
                          {mine && !editing && <button type="button" className="link-btn" onClick={() => setEditing(true)}>Edit</button>}
                          <button type="button" className="link-btn danger" onClick={() => remove(r)}>Delete</button>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted">No reviews yet.</p>}
          <Pagination pagination={pagination} onChange={setPage} />
        </div>
      </div>
    </section>
  );
}

function ReviewForm({ recipeId, existing, onSaved, onCancel }) {
  const toast = useToast();
  const [rating, setRating] = useState(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || '');
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!rating) return toast('Pick a star rating first', 'error');
    setSaving(true);
    try {
      if (existing) await api.patch(`/reviews/${existing.id}`, { rating, comment });
      else await api.post(`/recipes/${recipeId}/reviews`, { rating, comment });
      toast(existing ? 'Review updated' : 'Review posted');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <h3>{existing ? 'Edit your review' : 'Cooked this? Rate it'}</h3>
      <StarInput value={rating} onChange={setRating} />
      <label className="field">
        <span>Comment or tip (optional)</span>
        <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="What worked, what you changed…" />
      </label>
      <div className="row">
        <button className="btn btn-primary" disabled={saving}>{existing ? 'Save review' : 'Post review'}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
