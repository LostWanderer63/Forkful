import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi, useTitle } from '../hooks';
import Icon from '../components/Icon';
import Pagination from '../components/Pagination';
import { PeopleList } from './Profile';
import { EmptyState, Loading } from '../components/Feedback';

export default function Cooks() {
  useTitle('Cooks');
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const [draft, setDraft] = useState(search);
  const [page, setPage] = useState(1);
  const { data, pagination, loading } = useApi('/users', { search, page, limit: 20 });

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>Cooks</h1>
          <p className="page-lede">Follow people whose food you like. Their new recipes show up in your feed.</p>
        </div>
        <form className="search-inline" role="search" onSubmit={(e) => { e.preventDefault(); setPage(1); setParams(draft.trim() ? { search: draft.trim() } : {}); }}>
          <Icon name="search" />
          <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search by name or username" aria-label="Search cooks" />
        </form>
      </div>
      {loading && !data ? <Loading /> : data?.length ? (
        <>
          <PeopleList people={data} />
          <Pagination pagination={pagination} onChange={setPage} />
        </>
      ) : <EmptyState title={`No cooks match “${search}”`}>Check the spelling or try part of the name.</EmptyState>}
    </div>
  );
}
