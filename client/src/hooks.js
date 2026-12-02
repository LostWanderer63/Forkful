import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

export function useApi(path, query) {
  const [state, setState] = useState({ data: null, pagination: null, extra: {}, loading: Boolean(path), error: null });
  const queryKey = JSON.stringify(query || {});

  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const { data, pagination, success, ...extra } = await api.get(path, JSON.parse(queryKey));
      setState({ data, pagination, extra, loading: false, error: null });
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error }));
    }
  }, [path, queryKey]);

  useEffect(() => { load(); }, [load]);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload: load, setData };
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Forkful` : 'Forkful — community recipes';
  }, [title]);
}
