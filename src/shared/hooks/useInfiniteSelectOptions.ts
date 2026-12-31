import { useCallback, useEffect, useRef, useState } from 'react';
import type { SelectOption } from '../components/Select';
import type { PagedResult } from '../types/pagination.types';

export interface UseInfiniteSelectOptionsParams<TScope extends string | number, TItem> {
  scopeKey: TScope | null | undefined;
  search?: string;
  pageSize?: number;
  enabled?: boolean;
  fetchPage: (args: {
    scopeKey: TScope;
    page: number;
    pageSize: number;
    search?: string;
  }) => Promise<PagedResult<TItem>>;
  mapOption: (item: TItem) => SelectOption;
}

export interface UseInfiniteSelectOptionsResult {
  options: SelectOption[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  totalCount: number;
  currentPage: number;
  loadMore: () => void;
  retry: () => void;
  reset: () => void;
}

export function useInfiniteSelectOptions<TScope extends string | number, TItem>({
  scopeKey,
  search = '',
  pageSize = 50,
  enabled = true,
  fetchPage,
  mapOption,
}: UseInfiniteSelectOptionsParams<TScope, TItem>): UseInfiniteSelectOptionsResult {
  const [options, setOptions] = useState<SelectOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);

  const generationRef = useRef(0);
  const inFlightPageRef = useRef<number | null>(null);
  const loadedPagesRef = useRef<Set<number>>(new Set());
  const seenValuesRef = useRef<Set<string>>(new Set());
  const fetchPageRef = useRef(fetchPage);
  const mapOptionRef = useRef(mapOption);

  useEffect(() => {
    fetchPageRef.current = fetchPage;
    mapOptionRef.current = mapOption;
  }, [fetchPage, mapOption]);

  const normalizedSearch = search.trim();
  const isScopeActive =
    enabled &&
    scopeKey !== null &&
    scopeKey !== undefined &&
    scopeKey !== '';

  const executePageFetch = useCallback(
    async (targetScope: TScope, targetPage: number, targetSearch: string, generation: number) => {
      if (inFlightPageRef.current === targetPage || loadedPagesRef.current.has(targetPage)) {
        return;
      }

      inFlightPageRef.current = targetPage;
      setError(null);
      if (targetPage === 1) {
        setIsLoading(true);
      } else {
        setIsLoadingMore(true);
      }

      try {
        const result = await fetchPageRef.current({
          scopeKey: targetScope,
          page: targetPage,
          pageSize,
          search: targetSearch || undefined,
        });

        // Ignore stale responses from previous scope or search
        if (generationRef.current !== generation) {
          return;
        }

        loadedPagesRef.current.add(targetPage);

        const mapped = result.items.map((item) => mapOptionRef.current(item));
        if (targetPage === 1) {
          const seen = new Set<string>();
          const deduped: SelectOption[] = [];
          for (const opt of mapped) {
            const key = String(opt.value);
            if (!seen.has(key)) {
              seen.add(key);
              deduped.push(opt);
            }
          }
          seenValuesRef.current = seen;
          setOptions(deduped);
        } else {
          setOptions((prev) => {
            const next = [...prev];
            for (const opt of mapped) {
              const key = String(opt.value);
              if (!seenValuesRef.current.has(key)) {
                seenValuesRef.current.add(key);
                next.push(opt);
              }
            }
            return next;
          });
        }

        setTotalCount(result.totalCount);
        setCurrentPage(result.pageNumber);
        setHasMore(Boolean(result.hasNextPage));
      } catch (err) {
        if (generationRef.current !== generation) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load options. Please try again.';
        setError(message);
      } finally {
        if (generationRef.current === generation) {
          inFlightPageRef.current = null;
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [pageSize]
  );

  const reset = useCallback(() => {
    generationRef.current += 1;
    inFlightPageRef.current = null;
    loadedPagesRef.current = new Set();
    seenValuesRef.current = new Set();
    setOptions([]);
    setIsLoading(false);
    setIsLoadingMore(false);
    setError(null);
    setHasMore(false);
    setTotalCount(0);
    setCurrentPage(0);
  }, []);

  useEffect(() => {
    generationRef.current += 1;
    inFlightPageRef.current = null;
    loadedPagesRef.current = new Set();
    seenValuesRef.current = new Set();
    const activeGeneration = generationRef.current;
    let cancelled = false;

    void Promise.resolve().then(() => {
      if (cancelled || generationRef.current !== activeGeneration) {
        return;
      }
      setOptions([]);
      setIsLoading(false);
      setIsLoadingMore(false);
      setError(null);
      setHasMore(false);
      setTotalCount(0);
      setCurrentPage(0);

      if (isScopeActive) {
        void executePageFetch(scopeKey as TScope, 1, normalizedSearch, activeGeneration);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isScopeActive, scopeKey, normalizedSearch, pageSize, executePageFetch]);

  const loadMore = useCallback(() => {
    if (!isScopeActive || !hasMore || isLoading || isLoadingMore || error) {
      return;
    }
    const nextPage = currentPage + 1;
    void executePageFetch(scopeKey as TScope, nextPage, normalizedSearch, generationRef.current);
  }, [isScopeActive, hasMore, isLoading, isLoadingMore, error, currentPage, scopeKey, normalizedSearch, executePageFetch]);

  const retry = useCallback(() => {
    if (!isScopeActive) {
      return;
    }
    const targetPage = currentPage === 0 ? 1 : currentPage + 1;
    void executePageFetch(scopeKey as TScope, targetPage, normalizedSearch, generationRef.current);
  }, [isScopeActive, currentPage, scopeKey, normalizedSearch, executePageFetch]);

  return {
    options,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    totalCount,
    currentPage,
    loadMore,
    retry,
    reset,
  };
}
