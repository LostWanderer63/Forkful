import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApi, useTitle } from '../hooks';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { displayName, formatDate, labelize, timeAgo } from '../utils';
import Avatar from '../components/Avatar';
import Pagination from '../components/Pagination';
import { Stars } from '../components/Stars';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';

const SECTIONS = [['overview', 'Overview'], ['users', 'Users'], ['recipes', 'Recipes'], ['reviews', 'Reviews'], ['categories', 'Categories']];

export default function Admin() {
  useTitle('Admin');
  const [params, setParams] = useSearchParams();
  const section = params.get('section') || 'overview';

  return (
    <div className="container page admin">
      <h1>Admin</h1>
      <div className="admin-layout">
        <nav className="admin-nav" aria-label="Admin sections">
          {SECTIONS.map(([key, label]) => (
            <button key={key} type="button" className={section === key ? 'on' : ''} aria-current={section === key ? 'page' : undefined} onClick={() => setParams(key === 'overview' ? {} : { section: key })}>{label}</button>
          ))}
        </nav>
        <div className="admin-main">
          {section === 'overview' && <Overview go={(s, extra = {}) => setParams({ section: s, ...extra })} />}
          {section === 'users' && <Users initialStatus={params.get('status') || ''} />}
          {section === 'recipes' && <Recipes />}
          {section === 'reviews' && <Reviews />}
          {section === 'categories' && <Categories />}
        </div>
      </div>
    </div>
  );
}

function useAction(reload) {
  const toast = useToast();
  return async (request, message) => {
    try {
      await request();
      toast(message);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };
}

function Overview({ go }) {
  const { data: stats, loading } = useApi('/admin/stats');
  const pending = useApi('/admin/users', { status: 'pending', limit: 5 });
  const run = useAction(pending.reload);

  if (loading || !stats) return <Loading />;
  const tiles = [
    ['Cooks', stats.totalUsers, `${stats.newUsers7d} joined this week`, () => go('users')],
    ['Published recipes', stats.publishedRecipes, `${stats.newRecipes7d} added this week`, () => go('recipes')],
    ['Reviews', stats.totalReviews, 'across all recipes', () => go('reviews')],
    ['Collections', stats.totalCollections, 'created by cooks', null],
    ['Removed recipes', stats.removedRecipes, 'hidden by moderators', () => go('recipes')],
    ['Banned accounts', stats.bannedUsers, 'cannot log in', () => go('users', { status: 'banned' })],
  ];

  return (
    <>
      <div className="stat-grid">
        {tiles.map(([label, value, note, onClick]) => (
          <button key={label} type="button" className="stat" onClick={onClick || undefined} disabled={!onClick}>
            <span className="stat-value">{value}</span>
            <span className="stat-label">{label}</span>
            <span className="muted small">{note}</span>
          </button>
        ))}
      </div>
      <p className="muted small">Images are stored on {stats.storageDriver === 's3' ? 'Amazon S3' : 'local disk (set AWS_S3_BUCKET to use S3)'}.</p>

      <section className="panel">
        <h2>Waiting for approval {stats.pendingUsers > 0 && <span className="badge badge-warn">{stats.pendingUsers}</span>}</h2>
        {pending.data?.length ? (
          <ul className="admin-pending">
            {pending.data.map((u) => (
              <li key={u.id}>
                <Avatar user={u} size={32} />
                <span className="grow"><strong>{u.username}</strong> <span className="muted small">{u.email}, signed up {timeAgo(u.createdAt)}</span></span>
                <button type="button" className="btn btn-small btn-primary" onClick={() => run(() => api.post(`/admin/users/${u.id}/approve`), `Approved ${u.username}`)}>Approve</button>
              </li>
            ))}
          </ul>
        ) : <p className="muted">No accounts are waiting. New sign-ups need approval only when REQUIRE_USER_APPROVAL=true.</p>}
      </section>
    </>
  );
}

function Users({ initialStatus }) {
  const { user: me } = useAuth();
  const [filters, setFilters] = useState({ search: '', status: initialStatus, page: 1 });
  const [draft, setDraft] = useState('');
  const { data: users, pagination, loading, error, reload } = useApi('/admin/users', { ...filters, limit: 15 });
  const run = useAction(reload);

  function ban(u) {
    const reason = window.prompt(`Ban ${u.username}? They will be logged out and their recipes hidden.\n\nReason (shown to them):`, 'Violation of community guidelines');
    if (reason === null) return;
    run(() => api.post(`/admin/users/${u.id}/ban`, { reason: reason || undefined }), `Banned ${u.username}`);
  }

  function remove(u) {
    if (!window.confirm(`Permanently delete ${u.username} and all their recipes, reviews and collections? This can't be undone.`)) return;
    run(() => api.del(`/admin/users/${u.id}`), `Deleted ${u.username}`);
  }

  return (
    <section>
      <div className="admin-toolbar">
        <form onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, search: draft, page: 1 }); }}>
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search username, name or email" aria-label="Search users" />
        </form>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="banned">Banned</option>
        </select>
      </div>
      <ErrorMessage error={error} />
      {loading && !users ? <Loading /> : users?.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Cook</th><th>Status</th><th>Role</th><th>Content</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Link to={`/users/${u.id}`} className="table-user"><Avatar user={u} size={32} /><span><strong>{u.username}</strong><span className="muted small">{u.email}</span></span></Link>
                  </td>
                  <td>
                    <span className={`badge badge-${u.status}`}>{labelize(u.status)}</span>
                    {u.statusReason && <span className="muted small table-reason">{u.statusReason}</span>}
                  </td>
                  <td>{labelize(u.role)}</td>
                  <td className="muted small">{u.recipeCount} recipes, {u.reviewCount} reviews</td>
                  <td className="muted small">{formatDate(u.createdAt)}</td>
                  <td className="table-actions">
                    {u.id === me.id ? <span className="muted small">You</span> : (
                      <>
                        {u.status === 'pending' && <button type="button" className="btn btn-small btn-primary" onClick={() => run(() => api.post(`/admin/users/${u.id}/approve`), `Approved ${u.username}`)}>Approve</button>}
                        {u.status === 'banned'
                          ? <button type="button" className="btn btn-small btn-outline" onClick={() => run(() => api.post(`/admin/users/${u.id}/unban`), `Unbanned ${u.username}`)}>Unban</button>
                          : <button type="button" className="btn btn-small btn-outline btn-danger-text" onClick={() => ban(u)}>Ban</button>}
                        <button type="button" className="btn btn-small btn-ghost" onClick={() => run(() => api.patch(`/admin/users/${u.id}/role`, { role: u.role === 'admin' ? 'user' : 'admin' }), u.role === 'admin' ? `${u.username} is no longer an admin` : `${u.username} is now an admin`)}>
                          {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                        </button>
                        <button type="button" className="btn btn-small btn-ghost btn-danger-text" onClick={() => remove(u)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="No users match" />}
      <Pagination pagination={pagination} onChange={(page) => setFilters({ ...filters, page })} />
    </section>
  );
}

function Recipes() {
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 });
  const [draft, setDraft] = useState('');
  const { data: recipes, pagination, loading, error, reload } = useApi('/admin/recipes', { ...filters, limit: 15 });
  const run = useAction(reload);

  function hide(r) {
    const reason = window.prompt(`Remove "${r.title}" from the site? The author will still see it, with this reason:`, 'Inappropriate content');
    if (reason === null) return;
    run(() => api.patch(`/admin/recipes/${r.id}/status`, { status: 'removed', reason: reason || undefined }), `Removed ${r.title}`);
  }

  function remove(r) {
    if (!window.confirm(`Permanently delete "${r.title}"? This can't be undone.`)) return;
    run(() => api.del(`/admin/recipes/${r.id}`), `Deleted ${r.title}`);
  }

  return (
    <section>
      <div className="admin-toolbar">
        <form onSubmit={(e) => { e.preventDefault(); setFilters({ ...filters, search: draft, page: 1 }); }}>
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search title or author username" aria-label="Search recipes" />
        </form>
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Filter by status">
          <option value="">All recipes</option>
          <option value="published">Published</option>
          <option value="removed">Removed</option>
        </select>
      </div>
      <ErrorMessage error={error} />
      {loading && !recipes ? <Loading /> : recipes?.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Recipe</th><th>Author</th><th>Status</th><th>Rating</th><th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {recipes.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/recipes/${r.id}`} className="table-recipe">{r.imageUrl && <img src={r.imageUrl} alt="" />}<strong>{r.title}</strong></Link></td>
                  <td><Link to={`/users/${r.author.id}`}>{r.author.username}</Link></td>
                  <td>
                    <span className={`badge badge-${r.status}`}>{labelize(r.status)}</span>
                    {r.statusReason && <span className="muted small table-reason">{r.statusReason}</span>}
                  </td>
                  <td>{r.ratingCount ? <Stars value={r.avgRating} size={12} /> : <span className="muted small">None</span>}</td>
                  <td className="muted small">{formatDate(r.createdAt)}</td>
                  <td className="table-actions">
                    {r.status === 'removed'
                      ? <button type="button" className="btn btn-small btn-outline" onClick={() => run(() => api.patch(`/admin/recipes/${r.id}/status`, { status: 'published' }), `Restored ${r.title}`)}>Restore</button>
                      : <button type="button" className="btn btn-small btn-outline btn-danger-text" onClick={() => hide(r)}>Remove</button>}
                    <button type="button" className="btn btn-small btn-ghost btn-danger-text" onClick={() => remove(r)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="No recipes match" />}
      <Pagination pagination={pagination} onChange={(page) => setFilters({ ...filters, page })} />
    </section>
  );
}

function Reviews() {
  const [page, setPage] = useState(1);
  const { data: reviews, pagination, loading, reload } = useApi('/admin/reviews', { page, limit: 15 });
  const run = useAction(reload);

  if (loading && !reviews) return <Loading />;
  if (!reviews?.length) return <EmptyState title="No reviews yet" />;
  return (
    <section>
      <ul className="admin-reviews">
        {reviews.map((r) => (
          <li key={r.id} className="panel">
            <div className="row">
              <Avatar user={r.user} size={32} />
              <span className="grow">
                <Link to={`/users/${r.user.id}`} className="strong">{displayName(r.user)}</Link> on <Link to={`/recipes/${r.recipe.id}`} className="strong">{r.recipe.title}</Link>
                <span className="muted small"> {timeAgo(r.createdAt)}</span>
              </span>
              <button type="button" className="btn btn-small btn-ghost btn-danger-text" onClick={() => window.confirm('Delete this review?') && run(() => api.del(`/reviews/${r.id}`), 'Review deleted')}>Delete</button>
            </div>
            <Stars value={r.rating} size={13} />
            {r.comment && <p className="review-text">{r.comment}</p>}
          </li>
        ))}
      </ul>
      <Pagination pagination={pagination} onChange={setPage} />
    </section>
  );
}

function Categories() {
  const { data: categories, loading, reload } = useApi('/categories');
  const run = useAction(reload);
  const [name, setName] = useState('');

  function rename(c) {
    const next = window.prompt('New name', c.name);
    if (next && next.trim() !== c.name) run(() => api.patch(`/categories/${c.id}`, { name: next.trim() }), 'Category renamed');
  }

  if (loading && !categories) return <Loading />;
  return (
    <section>
      <form className="inline-form panel" onSubmit={(e) => { e.preventDefault(); run(() => api.post('/categories', { name: name.trim() }), `Added ${name.trim()}`); setName(''); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Street food" aria-label="New category name" maxLength={60} />
        <button className="btn btn-primary" disabled={name.trim().length < 2}>Add category</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Slug</th><th>Recipes</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td className="muted small">{c.slug}</td>
                <td>{c.recipeCount}</td>
                <td className="table-actions">
                  <button type="button" className="btn btn-small btn-ghost" onClick={() => rename(c)}>Rename</button>
                  <button type="button" className="btn btn-small btn-ghost btn-danger-text" onClick={() => window.confirm(`Delete ${c.name}? Recipes keep existing but lose this category.`) && run(() => api.del(`/categories/${c.id}`), `Deleted ${c.name}`)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
