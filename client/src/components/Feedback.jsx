import { Link } from 'react-router-dom';

export function Loading({ label = 'Loading' }) {
  return <div className="loading" role="status"><span className="spinner" /><span className="sr-only">{label}</span></div>;
}

export function EmptyState({ title, children, action, to }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && to && <Link className="btn btn-primary" to={to}>{action}</Link>}
    </div>
  );
}

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <span>{error.message}</span>
      {onRetry && <button type="button" className="btn btn-small btn-outline" onClick={onRetry}>Try again</button>}
    </div>
  );
}
