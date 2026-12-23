"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const MAX_QUERY_CACHE_ENTRIES = 200;
const queryCache = new Map<string, CacheEntry<unknown>>();
const inFlightQueries = new Map<string, Promise<unknown>>();

function setQueryCacheEntry(key: string, data: unknown) {
  if (queryCache.size >= MAX_QUERY_CACHE_ENTRIES) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey !== undefined) {
      queryCache.delete(oldestKey);
    }
  }
  queryCache.delete(key);
  queryCache.set(key, { data, updatedAt: Date.now() });
}

export function invalidateQueryCache(prefix?: string) {
  if (!prefix) {
    queryCache.clear();
    return;
  }
  for (const key of queryCache.keys()) {
    if (key.startsWith(prefix) || key.includes(prefix)) {
      queryCache.delete(key);
    }
  }
}

export interface UseCachedQueryOptions {
  /** Whether the query should run automatically. Defaults to true. */
  enabled?: boolean;
  /** Time in ms during which cached data is considered fresh. Defaults to 15s. */
  staleTimeMs?: number;
  /** Revalidate when the browser tab regains focus. Defaults to true. */
  revalidateOnFocus?: boolean;
}

export interface UseCachedQueryResult<T> {
  data: T | undefined;
  error: Error | null;
  isLoading: boolean;
  isValidating: boolean;
  refresh: () => Promise<void>;
}

/**
 * Lightweight zero-dependency stale-while-revalidate hook with
 * in-memory caching, in-flight request deduplication, and focus revalidation.
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: UseCachedQueryOptions = {}
): UseCachedQueryResult<T> {
  const {
    enabled = true,
    staleTimeMs = 15_000,
    revalidateOnFocus = true,
  } = options;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [data, setData] = useState<T | undefined>(() => {
    if (!key) return undefined;
    const cached = queryCache.get(key);
    return cached ? (cached.data as T) : undefined;
  });
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!enabled || !key) return false;
    return !queryCache.has(key);
  });
  const [isValidating, setIsValidating] = useState(false);

  const runFetch = useCallback(
    async (force = false) => {
      if (!enabled || !key) return;

      const cached = queryCache.get(key);
      const isFresh =
        cached != null && Date.now() - cached.updatedAt < staleTimeMs;

      if (cached) {
        setData(cached.data as T);
        setIsLoading(false);
        if (isFresh && !force) {
          return;
        }
      } else {
        setIsLoading(true);
      }

      setIsValidating(true);
      setError(null);

      try {
        let promise = inFlightQueries.get(key) as Promise<T> | undefined;
        if (!promise) {
          promise = fetcherRef.current().finally(() => {
            inFlightQueries.delete(key);
          });
          inFlightQueries.set(key, promise);
        }
        const result = await promise;
        setQueryCacheEntry(key, result);
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setIsLoading(false);
        setIsValidating(false);
      }
    },
    [enabled, key, staleTimeMs]
  );

  useEffect(() => {
    void runFetch(false);
  }, [runFetch]);

  useEffect(() => {
    if (!enabled || !key || !revalidateOnFocus) return;
    const onFocus = () => {
      void runFetch(false);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [enabled, key, revalidateOnFocus, runFetch]);

  const refresh = useCallback(() => runFetch(true), [runFetch]);

  return { data, error, isLoading, isValidating, refresh };
}
