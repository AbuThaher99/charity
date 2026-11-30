import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection, query, getDocs, getCountFromServer, startAfter, limit,
} from 'firebase/firestore';
import { db } from './firebase';

export function useDebounce(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/**
 * Cursor-based Firestore pagination.
 * - buildConstraints(): where/orderBy constraints for the current filters
 * - queryKey: string that changes whenever the filters change (resets to page 1)
 */
export function usePaginatedQuery(collectionName, buildConstraints, queryKey, pageSize = 10) {
  const [page, setPage] = useState(0);
  const [tick, setTick] = useState(0);
  const [state, setState] = useState({ docs: [], loading: true, error: null, hasNext: false });
  const [total, setTotal] = useState(null);
  const cursors = useRef([]);
  const lastKey = useRef(null);
  const build = useRef(buildConstraints);
  build.current = buildConstraints;

  const fullKey = `${queryKey}|${pageSize}`;

  // Load the current page
  useEffect(() => {
    if (lastKey.current !== fullKey) {
      lastKey.current = fullKey;
      cursors.current = [];
      if (page !== 0) { setPage(0); return undefined; }
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    (async () => {
      try {
        const parts = [...build.current()];
        if (page > 0) {
          const c = cursors.current[page - 1];
          if (!c) { setPage(0); return; }
          parts.push(startAfter(c));
        }
        parts.push(limit(pageSize + 1));
        const snap = await getDocs(query(collection(db, collectionName), ...parts));
        if (cancelled) return;
        const pageDocs = snap.docs.slice(0, pageSize);
        // A page emptied by a delete: step back one page
        if (pageDocs.length === 0 && page > 0) { setPage((p) => p - 1); return; }
        cursors.current[page] = pageDocs[pageDocs.length - 1];
        setState({
          docs: pageDocs.map((d) => ({ id: d.id, ...d.data() })),
          loading: false,
          error: null,
          hasNext: snap.docs.length > pageSize,
        });
      } catch (e) {
        if (!cancelled) setState({ docs: [], loading: false, error: e, hasNext: false });
      }
    })();
    return () => { cancelled = true; };
  }, [collectionName, fullKey, page, pageSize, tick]);

  // Total count for the current filters (aggregation query, billed as 1 read per 1000)
  useEffect(() => {
    let cancelled = false;
    setTotal(null);
    getCountFromServer(query(collection(db, collectionName), ...build.current()))
      .then((r) => { if (!cancelled) setTotal(r.data().count); })
      .catch(() => { if (!cancelled) setTotal(null); });
    return () => { cancelled = true; };
  }, [collectionName, fullKey, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const reset = useCallback(() => { cursors.current = []; setPage(0); setTick((t) => t + 1); }, []);
  const next = useCallback(() => setPage((p) => p + 1), []);
  const prev = useCallback(() => setPage((p) => Math.max(0, p - 1)), []);

  return { ...state, page, pageSize, total, next, prev, reload, reset };
}
