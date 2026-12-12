'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { resourceCache as cache } from './resource-cache';


/**
 * Loads a resource, shows the cached copy immediately when it is fresh enough
 * (default 30 s) and refetches when the tab regains focus. The cache is keyed,
 * so different filters never share an entry.
 */
export function useCachedResource<T>(
  key: string,
  load: () => Promise<T>,
  maxAgeMs = 30_000,
) {
  const [data, setData] = useState<T | null>(() => {
    const hit = cache.get(key);
    return hit ? (hit.value as T) : null;
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(data === null);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const refresh = useCallback(
    async (force = false) => {
      const hit = cache.get(key);
      if (!force && hit && Date.now() - hit.at < maxAgeMs) {
        setData(hit.value as T);
        setIsLoading(false);
        return;
      }
      try {
        const value = await loadRef.current();
        cache.set(key, { value, at: Date.now() });
        setData(value);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load data.');
      } finally {
        setIsLoading(false);
      }
    },
    [key, maxAgeMs],
  );

  useEffect(() => {
    queueMicrotask(() => void refresh());
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  return { data, error, isLoading, refresh: () => refresh(true) };
}
