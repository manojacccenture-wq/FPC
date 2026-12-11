import { useCallback, useReducer } from 'react';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import type { BusinessPartnerStatus } from '../types/businessPartner.types';

export interface PartnerFilterState {
  search: string;
  status: BusinessPartnerStatus | '';
  categoryOrType: string;
  pageNumber: number;
  pageSize: number;
}

type PartnerFilterAction =
  | { type: 'SET_SEARCH'; payload: string }
  | { type: 'SET_STATUS'; payload: BusinessPartnerStatus | '' }
  | { type: 'SET_CATEGORY_OR_TYPE'; payload: string }
  | { type: 'SET_PAGE'; payload: number }
  | { type: 'SET_PAGE_SIZE'; payload: number }
  | { type: 'RESET_FILTERS' };

const initialState: PartnerFilterState = {
  search: '',
  status: '',
  categoryOrType: '',
  pageNumber: 1,
  pageSize: 10,
};

function partnerFilterReducer(
  state: PartnerFilterState,
  action: PartnerFilterAction
): PartnerFilterState {
  switch (action.type) {
    case 'SET_SEARCH':
      return { ...state, search: action.payload, pageNumber: 1 };
    case 'SET_STATUS':
      return { ...state, status: action.payload, pageNumber: 1 };
    case 'SET_CATEGORY_OR_TYPE':
      return { ...state, categoryOrType: action.payload, pageNumber: 1 };
    case 'SET_PAGE':
      return { ...state, pageNumber: Math.max(1, action.payload) };
    case 'SET_PAGE_SIZE':
      return { ...state, pageSize: action.payload, pageNumber: 1 };
    case 'RESET_FILTERS':
      return { ...initialState, pageSize: state.pageSize };
    default:
      return state;
  }
}

export function usePartnerFilters() {
  const [filters, dispatch] = useReducer(partnerFilterReducer, initialState);
  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const setSearch = useCallback(
    (search: string) => dispatch({ type: 'SET_SEARCH', payload: search }),
    []
  );
  const setStatus = useCallback(
    (status: BusinessPartnerStatus | '') => dispatch({ type: 'SET_STATUS', payload: status }),
    []
  );
  const setCategoryOrType = useCallback(
    (value: string) => dispatch({ type: 'SET_CATEGORY_OR_TYPE', payload: value }),
    []
  );
  const setPage = useCallback(
    (page: number) => dispatch({ type: 'SET_PAGE', payload: page }),
    []
  );
  const setPageSize = useCallback(
    (size: number) => dispatch({ type: 'SET_PAGE_SIZE', payload: size }),
    []
  );
  const resetFilters = useCallback(() => dispatch({ type: 'RESET_FILTERS' }), []);

  return {
    filters,
    debouncedSearch,
    setSearch,
    setStatus,
    setCategoryOrType,
    setPage,
    setPageSize,
    resetFilters,
  };
}
