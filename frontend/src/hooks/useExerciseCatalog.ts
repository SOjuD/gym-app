import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ExerciseInfo } from '../types';

type CatalogFilters = {
  muscles: string[];
  equipment: { id: string; name: string }[];
  total: number;
};
type CatalogResults = { items: ExerciseInfo[]; total: number };

export const CATALOG_PAGE_SIZE = 40;
const SEARCH_DELAY_MS = 200;

export function useExerciseCatalog(isCreatingCustomExercise: boolean) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [offset, setOffset] = useState(0);
  const [filters, setFilters] = useState<CatalogFilters>({ muscles: [], equipment: [], total: 0 });
  const [results, setResults] = useState<CatalogResults>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<CatalogFilters>('/api/v1/exercises/filters')
      .catch(() => null)
      .then((loadedFilters) => {
        if (!cancelled && loadedFilters) {
          setFilters(loadedFilters);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [retryCount, isCreatingCustomExercise]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const searchParameters = new URLSearchParams({
      q: query,
      muscle,
      equipment,
      offset: String(offset),
    });
    const timer = setTimeout(() => {
      api<CatalogResults>('/api/v1/exercises?' + searchParameters, { signal: controller.signal })
        .then((loadedResults) => {
          if (!controller.signal.aborted) {
            setResults(loadedResults);
          }
        })
        .catch((error: Error) => {
          if (!controller.signal.aborted) {
            setError(error.message);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, SEARCH_DELAY_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, muscle, equipment, offset, retryCount]);

  return {
    query,
    muscle,
    equipment,
    offset,
    filters,
    results,
    loading,
    error,
    setQuery,
    setMuscle,
    setEquipment,
    setOffset,
    retry: () => setRetryCount((current) => current + 1),
  };
}

export type ExerciseCatalog = ReturnType<typeof useExerciseCatalog>;
