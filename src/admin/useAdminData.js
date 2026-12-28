import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from './api';

/** Load `path` from `app`'s admin API; returns { data, error, loading, reload }. */
export default function useAdminData(app, path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    return adminFetch(app, path)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => setState({ data: null, error, loading: false }));
  }, [app, path]);

  useEffect(() => {
    let alive = true;
    adminFetch(app, path)
      .then((data) => alive && setState({ data, error: null, loading: false }))
      .catch((error) => alive && setState({ data: null, error, loading: false }));
    return () => {
      alive = false;
    };
  }, [app, path]);

  return { ...state, reload };
}
