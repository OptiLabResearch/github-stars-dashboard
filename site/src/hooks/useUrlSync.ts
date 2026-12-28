import { useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';
import type { ViewMode } from '../types';
import {
  parseCsvParam,
  parseSortParam,
  serializeCsvParam,
  serializeSortParam,
} from '../lib/urlState';

const VALID_MODES: ViewMode[] = ['all', 'watch', 'discover', 'compare', 'cleanup', 'analytics'];

function readStateFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const nav = params.get('nav');
  return {
    viewMode: nav && VALID_MODES.includes(nav as ViewMode) ? (nav as ViewMode) : ('all' as ViewMode),
    searchQuery: params.get('q') ?? '',
    categories: parseCsvParam(params.get('categories')),
    sortCriteria: parseSortParam(params.get('sort')),
  };
}

/** Synchronize dashboard navigation, search, category filter, and sort state with URL query params. */
export function useUrlSync() {
  const {
    viewMode,
    setViewMode,
    filters,
    setFilter,
    searchQuery,
    setSearchQuery,
    sortCriteria,
    setSortCriteria,
  } = useStore();
  const initializedRef = useRef(false);

  // Hydrate once on mount and react to browser back/forward navigation
  useEffect(() => {
    const applyFromUrl = () => {
      const next = readStateFromLocation();
      setViewMode(next.viewMode);
      setSearchQuery(next.searchQuery);
      setFilter('category', next.categories);
      setSortCriteria(next.sortCriteria);
    };

    if (!initializedRef.current) {
      initializedRef.current = true;
      applyFromUrl();
    }

    window.addEventListener('popstate', applyFromUrl);
    return () => window.removeEventListener('popstate', applyFromUrl);
  }, [setViewMode, setSearchQuery, setFilter, setSortCriteria]);

  // Write store changes to URL without polluting browser history or relying on react-router
  useEffect(() => {
    if (!initializedRef.current) return;

    const newParams = new URLSearchParams();
    if (viewMode !== 'all') newParams.set('nav', viewMode);
    if (searchQuery) newParams.set('q', searchQuery);

    const categories = serializeCsvParam(filters.category);
    if (categories) newParams.set('categories', categories);

    const sort = serializeSortParam(sortCriteria);
    if (sort) newParams.set('sort', sort);

    const nextQuery = newParams.toString();
    const currentQuery = window.location.search.replace(/^\?/, '');
    if (nextQuery !== currentQuery) {
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [viewMode, searchQuery, filters.category, sortCriteria]);
}
