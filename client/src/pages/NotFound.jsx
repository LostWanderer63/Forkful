import { useTitle } from '../hooks';
import { EmptyState } from '../components/Feedback';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <div className="container page">
      <EmptyState title="This page doesn't exist" action="Back to recipes" to="/">The link may be broken or the page was moved.</EmptyState>
    </div>
  );
}
