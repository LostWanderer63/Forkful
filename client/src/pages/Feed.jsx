import { useState } from 'react';
import { useApi, useTitle } from '../hooks';
import ActivityItem from '../components/ActivityItem';
import Pagination from '../components/Pagination';
import { EmptyState, ErrorMessage, Loading } from '../components/Feedback';

export default function Feed() {
  useTitle('Following');
  const [page, setPage] = useState(1);
  const { data, pagination, loading, error, reload } = useApi('/feed', { page, limit: 15 });

  return (
    <div className="container page feed">
      <h1>From cooks you follow</h1>
      <p className="page-lede">New recipes, reviews and saves, newest first.</p>
      <ErrorMessage error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data?.length ? (
        <>
          <ul className="activity-list">{data.map((a) => <ActivityItem key={a.id} activity={a} />)}</ul>
          <Pagination pagination={pagination} onChange={(p) => { setPage(p); window.scrollTo(0, 0); }} />
        </>
      ) : (
        <EmptyState title="Your feed is quiet" action="Find cooks to follow" to="/cooks">
          Follow a few cooks and their new recipes and reviews will show up here.
        </EmptyState>
      )}
    </div>
  );
}
