import { useCallback, useMemo, useState } from 'react';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import { STOCK_TRANSFER_RULES } from '../constants/stockTransferRules';
import type {
  StockTransferFilterParams,
  StockTransferFiltersState,
} from '../types/inventory.types';

const INITIAL_FILTERS: StockTransferFiltersState = {
  search: '',
  stockDomain: '',
  fromStoreId: '',
  toStoreId: '',
  status: '',
  dateFrom: '',
  dateTo: '',
};

export function useStockTransferFilters() {
  const [filters, setFilters] = useState<StockTransferFiltersState>(INITIAL_FILTERS);
  const paging = usePaginationState({
    initialPageSize: STOCK_TRANSFER_RULES.defaultPageSize,
  });
  const { resetPagination, paginationParams } = paging;
  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const patchFilters = useCallback(
    (patch: Partial<StockTransferFiltersState>) => {
      setFilters((previous) => ({ ...previous, ...patch }));
      resetPagination();
    },
    [resetPagination]
  );

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
    resetPagination();
  }, [resetPagination]);

  const queryParams = useMemo<StockTransferFilterParams>(
    () => ({
      ...paginationParams,
      search: debouncedSearch.trim() || undefined,
      stockDomain: filters.stockDomain || undefined,
      fromStoreId: filters.fromStoreId || undefined,
      toStoreId: filters.toStoreId || undefined,
      status: filters.status || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
    }),
    [
      paginationParams,
      debouncedSearch,
      filters.stockDomain,
      filters.fromStoreId,
      filters.toStoreId,
      filters.status,
      filters.dateFrom,
      filters.dateTo,
    ]
  );

  return {
    filters,
    debouncedSearch,
    patchFilters,
    resetFilters,
    paging,
    queryParams,
  };
}
