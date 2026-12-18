import { useState, useCallback, useMemo } from 'react';
import type { PaginationParams, SortDirection } from '../types/pagination.types';

export interface UsePaginationStateOptions {
  initialPage?: number;
  initialPageSize?: number;
  initialSortBy?: string;
  initialSortDescending?: boolean;
  initialThenBy?: string;
  initialThenDirection?: SortDirection;
}

/**
 * Reusable zero-useEffect pagination state hook.
 * Synchronously resets page to 1 on page size, search, filter, or sort transitions.
 * When sortBy is omitted, sorting parameters are omitted so the backend applies its configured default profile.
 * When sortBy is supplied or toggled onto a new column, descending order is selected by default.
 */
export function usePaginationState(options: UsePaginationStateOptions = {}) {
  const defaultDescending = options.initialSortDescending ?? true;
  const [pageNumber, setPageNumber] = useState(options.initialPage || 1);
  const [pageSize, setPageSize] = useState(options.initialPageSize || 10);
  const [sortBy, setSortBy] = useState<string | undefined>(options.initialSortBy);
  const [sortDescending, setSortDescending] = useState(defaultDescending);
  const [thenBy, setThenBy] = useState<string | undefined>(options.initialThenBy);
  const [thenDirection, setThenDirection] = useState<SortDirection | undefined>(options.initialThenDirection);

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
        setSortDescending(true);
      }
      return field;
    });
    setPageNumber(1);
  }, []);

  /**
   * Keeps the current page inside the bounds of the list after records are
   * removed (single delete or bulk delete).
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

  const sortDirection: SortDirection | undefined = sortBy
    ? (sortDescending ? 'desc' : 'asc')
    : undefined;

  const paginationParams = useMemo<PaginationParams>(() => {
    const base: PaginationParams = {
      pageNumber,
      pageSize,
    };

    if (sortBy) {
      base.sortBy = sortBy;
      base.sortDirection = sortDescending ? 'desc' : 'asc';
      base.sortDescending = sortDescending;
      if (thenBy) {
        base.thenBy = thenBy;
        if (thenDirection) {
          base.thenDirection = thenDirection;
        }
      }
    }

    return base;
  }, [pageNumber, pageSize, sortBy, sortDescending, thenBy, thenDirection]);

  return {
    pageNumber,
    pageSize,
    sortBy,
    sortDirection,
    sortDescending,
    thenBy,
    thenDirection,
    setPage,
    changePageSize,
    resetPagination,
    toggleSort,
    setThenBy,
    setThenDirection,
    restorePageAfterRemoval,
    paginationParams,
  };
}
