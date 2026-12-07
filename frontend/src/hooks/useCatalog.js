/**
 * React hook managing catalog filter state, reference options, and debounced race queries.
 */
import { useEffect, useMemo, useState } from 'react';
import { fetchOptions, fetchRaces } from '../api/client.js';
import { initialPeriod, periodRange } from '../utils/dates.js';

/**
 * Return the clean default filter state for RaceAtlas V2.
 */
export function initialFilters() {
  return {
    disciplines: [],
    types: [],
    categories: [],
    category_operator: 'or',
    query: '',
    geography: { mode: 'all' },
  };
}

/**
 * Manage filter state, period range, reference options, and debounced race fetching.
 */
export function useCatalog() {
  const [period, setPeriod] = useState(initialPeriod);
  const [filters, setFilters] = useState(initialFilters);
  const [attempt, setAttempt] = useState(0);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState(false);
  const [loadedState, setLoadedState] = useState({ status: 'loading' });

  const filter = useMemo(() => ({ ...filters, ...periodRange(period) }), [filters, period]);

  const state =
    loadedState.filter === filter && loadedState.attempt === attempt
      ? loadedState
      : { status: 'loading' };

  useEffect(() => {
    const controller = new AbortController();
    fetchOptions(controller.signal)
      .then(value => {
        if (!controller.signal.aborted) {
          setOptions(value);
          setOptionsError(false);
        }
      })
      .catch(error => {
        if (error.name !== 'AbortError') setOptionsError(true);
      });
    return () => controller.abort();
  }, [optionsAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoadedState({ status: 'loading', filter, attempt });
      fetchRaces(filter, controller.signal)
        .then(data => {
          if (!controller.signal.aborted) {
            setLoadedState({ status: 'ready', data, filter, attempt });
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setLoadedState({ status: 'error', filter, attempt });
          }
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filter, attempt]);

  const hasCustomFilters =
    filters.query.trim().length > 0 ||
    filters.disciplines.length > 0 ||
    filters.types.length > 0 ||
    filters.categories.length > 0 ||
    filters.geography.mode !== 'all';

  const resetFilters = () => setFilters(initialFilters());

  return {
    period,
    setPeriod,
    filters,
    setFilters,
    options,
    optionsError,
    retryOptions: () => setOptionsAttempt(value => value + 1),
    state,
    refresh: () => setAttempt(value => value + 1),
    hasCustomFilters,
    resetFilters,
  };
}
