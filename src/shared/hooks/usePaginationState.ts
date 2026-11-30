import { useState, useCallback, useMemo } from 'react';
import type { PaginationParams } from '../types/pagination.types';

export interface UsePaginationStateOptions {
  initialPage?: number;
  initialPageSize?: number;
  initialSortBy?: string;
  initialSortDescending?: boolean;
}

/**
 * Reusable zero-useEffect pagination state hook.
 * Synchronously resets page to 1 on page size, search, filter, or sort transitions.
 */
export function usePaginationState(options: UsePaginationStateOptions = {}) {
  const [pageNumber, setPageNumber] = useState(options.initialPage || 1);
  const [pageSize, setPageSize] = useState(options.initialPageSize || 10);
  const [sortBy, setSortBy] = useState<string | undefined>(options.initialSortBy);
  const [sortDescending, setSortDescending] = useState(options.initialSortDescending || false);

  const setPage = useCallback((page: number) => {
    setPageNumber(Math.max(1, page));
  }, []);

  const changePageSize = useCallback((size: number) => {
    setPageSize(size);
    setPageNumber(1);
  }, []);

  const resetPagination = useCallback(() => {
    setPageNumber(1);
  }, []);

  const toggleSort = useCallback((field: string) => {
    setSortBy((prevField) => {
      if (prevField === field) {
        setSortDescending((prev) => !prev);
      } else {
        setSortDescending(false);
      }
      return field;
    });
    setPageNumber(1);
  }, []);

  /**
   * Keeps the current page inside the bounds of the list after records are
   * removed (single delete or bulk delete).
   *
   * Call it from the mutation success handler with the number of removed rows
   * and `totalCount` of the page the rows were removed from. When the current
   * page no longer exists it moves to the highest valid page, otherwise to
   * page 1 when nothing remains — the same bound the server derives from its
   * latest `PagedResult.TotalPages`. The correction happens in the event
   * handler, so it needs no effect and cannot trigger a render loop.
   */
  const restorePageAfterRemoval = useCallback(
    (removedCount: number, totalCountBeforeRemoval: number) => {
      if (!Number.isFinite(removedCount) || removedCount <= 0) return;
      const remaining = Math.max(0, (totalCountBeforeRemoval || 0) - removedCount);
      const highestValidPage = Math.max(1, Math.ceil(remaining / Math.max(1, pageSize)));
      setPageNumber((current) => (current > highestValidPage ? highestValidPage : current));
    },
    [pageSize]
  );

  const paginationParams = useMemo<PaginationParams>(() => ({
    pageNumber,
    pageSize,
    sortBy,
    sortDescending,
  }), [pageNumber, pageSize, sortBy, sortDescending]);

  return {
    pageNumber,
    pageSize,
    sortBy,
    sortDescending,
    setPage,
    changePageSize,
    resetPagination,
    toggleSort,
    restorePageAfterRemoval,
    paginationParams,
  };
}
