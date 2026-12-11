import { useReducer } from 'react';
import type { StoreListItemDto, StoreStatus, StoreType } from '../types/store.types';

export interface StoreFiltersState {
  search: string;
  status: StoreStatus | '';
  district: string;
  storeType: StoreType | '';
  yearMonth: string;
}

export interface StoreManagementState {
  filters: StoreFiltersState;
  /** At most one dialog is open at a time: delete, history-blocked, or neither. */
  storeToDelete: StoreListItemDto | null;
  historyBlockedStore: StoreListItemDto | null;
  feedbackError: string | null;
}

export type StoreManagementAction =
  | { type: 'FILTER_CHANGED'; patch: Partial<StoreFiltersState> }
  | { type: 'DELETE_REQUESTED'; store: StoreListItemDto }
  | { type: 'DELETE_CANCELLED' }
  | { type: 'DELETE_STARTED' }
  | { type: 'DELETE_SUCCEEDED' }
  | {
      type: 'DELETE_FAILED';
      store: StoreListItemDto;
      hasHistory: boolean;
      message: string | null;
    }
  | { type: 'HISTORY_DIALOG_CLOSED' }
  | { type: 'DEACTIVATE_SUCCEEDED' }
  | { type: 'DEACTIVATE_FAILED'; message: string | null };

const getCurrentYearMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const createInitialStoreManagementState = (): StoreManagementState => ({
  filters: {
    search: '',
    status: '',
    district: '',
    storeType: '',
    yearMonth: getCurrentYearMonth(),
  },
  storeToDelete: null,
  historyBlockedStore: null,
  feedbackError: null,
});

export function storeManagementReducer(
  state: StoreManagementState,
  action: StoreManagementAction
): StoreManagementState {
  switch (action.type) {
    case 'FILTER_CHANGED':
      return { ...state, filters: { ...state.filters, ...action.patch } };

    case 'DELETE_REQUESTED':
      return { ...state, storeToDelete: action.store };

    case 'DELETE_CANCELLED':
      return state.storeToDelete === null ? state : { ...state, storeToDelete: null };

    case 'DELETE_STARTED':
      return { ...state, feedbackError: null };

    case 'DELETE_SUCCEEDED':
      return { ...state, storeToDelete: null };

    case 'DELETE_FAILED':
      return {
        ...state,
        storeToDelete: null,
        historyBlockedStore: action.hasHistory ? action.store : state.historyBlockedStore,
        feedbackError: action.hasHistory
          ? null
          : action.message || 'Unable to delete store. Please try again.',
      };

    case 'HISTORY_DIALOG_CLOSED':
      return state.historyBlockedStore === null ? state : { ...state, historyBlockedStore: null };

    case 'DEACTIVATE_SUCCEEDED':
      return { ...state, historyBlockedStore: null };

    case 'DEACTIVATE_FAILED':
      return {
        ...state,
        historyBlockedStore: null,
        feedbackError: action.message || 'Unable to deactivate store.',
      };

    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/**
 * Owns the Store Management page's local UI state: server-side filters plus the
 * delete / history-blocked / feedback workflow. Pagination, debounced search and
 * RTK Query data stay outside this reducer.
 */
export function useStoreManagementState() {
  const [state, dispatch] = useReducer(
    storeManagementReducer,
    undefined,
    createInitialStoreManagementState
  );

  return { state, dispatch };
}
