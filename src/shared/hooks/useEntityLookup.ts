import { useCallback, useEffect, useReducer, useRef } from 'react';
import { resolveErrorMessage } from '../forms/apiErrors';
import type {
  EntityLookupConfig,
  EntityLookupFetchHandle,
  EntityLookupOption,
  EntityLookupState,
} from '../types/entityLookup.types';

type LookupAction<TItem> =
  | { type: 'OPEN' }
  | { type: 'CLOSE' }
  | { type: 'SET_SEARCH_TEXT'; searchText: string }
  | { type: 'RESET_RESULTS'; committedSearch: string }
  | { type: 'FETCH_START'; pageNumber: number; committedSearch: string }
  | {
      type: 'FETCH_SUCCESS';
      pageNumber: number;
      committedSearch: string;
      items: TItem[];
      options: EntityLookupOption<TItem>[];
      totalCount: number;
      hasNextPage: boolean;
    }
  | { type: 'FETCH_ERROR'; pageNumber: number; message: string }
  | { type: 'SELECT_OPTION'; option: EntityLookupOption<TItem> | null };

function createInitialState<TItem>(
  initialSelectedOption: EntityLookupOption<TItem> | null
): EntityLookupState<TItem> {
  return {
    isOpen: false,
    searchText: '',
    committedSearch: '',
    items: [],
    options: [],
    pageNumber: 0,
    totalCount: 0,
    hasNextPage: false,
    status: 'idle',
    error: null,
    failedPage: null,
    selectedOption: initialSelectedOption,
    hasLoadedOnce: false,
  };
}

function dedupeAppend<TItem>(
  existing: ReadonlyArray<EntityLookupOption<TItem>>,
  incoming: ReadonlyArray<EntityLookupOption<TItem>>,
  existingItems: ReadonlyArray<TItem>,
  incomingItems: ReadonlyArray<TItem>
): { options: EntityLookupOption<TItem>[]; items: TItem[] } {
  const seen = new Set(existing.map((opt) => String(opt.value)));
  const options = [...existing];
  const items = [...existingItems];

  for (let i = 0; i < incoming.length; i += 1) {
    const opt = incoming[i];
    const key = String(opt.value);
    if (!seen.has(key)) {
      seen.add(key);
      options.push(opt);
      items.push(incomingItems[i]);
    }
  }

  return { options, items };
}

function lookupReducer<TItem>(
  state: EntityLookupState<TItem>,
  action: LookupAction<TItem>
): EntityLookupState<TItem> {
  switch (action.type) {
    case 'OPEN':
      return { ...state, isOpen: true };
    case 'CLOSE':
      return { ...state, isOpen: false };
    case 'SET_SEARCH_TEXT':
      return { ...state, searchText: action.searchText };
    case 'RESET_RESULTS':
      return {
        ...state,
        committedSearch: action.committedSearch,
        items: [],
        options: [],
        pageNumber: 0,
        totalCount: 0,
        hasNextPage: false,
        status: 'idle',
        error: null,
        failedPage: null,
      };
    case 'FETCH_START':
      return {
        ...state,
        committedSearch: action.committedSearch,
        status: action.pageNumber === 1 ? 'loading' : 'loadingMore',
        error: null,
        failedPage: null,
      };
    case 'FETCH_SUCCESS': {
      const merged =
        action.pageNumber === 1
          ? dedupeAppend([], action.options, [], action.items)
          : dedupeAppend(state.options, action.options, state.items, action.items);

      return {
        ...state,
        committedSearch: action.committedSearch,
        items: merged.items,
        options: merged.options,
        pageNumber: action.pageNumber,
        totalCount: action.totalCount,
        hasNextPage: action.hasNextPage,
        status: 'success',
        error: null,
        failedPage: null,
        hasLoadedOnce: true,
      };
    }
    case 'FETCH_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.message,
        failedPage: action.pageNumber,
      };
    case 'SELECT_OPTION':
      return {
        ...state,
        selectedOption: action.option,
      };
    default:
      return state;
  }
}

export interface UseEntityLookupParams<TItem> extends EntityLookupConfig<TItem> {
  /** Scope/filter version key (e.g., sorted cart product IDs). Changing it invalidates cached pages on next open. */
  scopeKey?: string;
  /** Initial/external fallback option so preselected IDs keep their label across searches. */
  selectedOptionFallback?: EntityLookupOption<TItem> | null;
}

export interface UseEntityLookupResult<TItem> {
  state: EntityLookupState<TItem>;
  handleOpenChange: (nextOpen: boolean) => void;
  handleSearchChange: (nextSearch: string) => void;
  handleLoadMore: () => void;
  handleRetry: () => void;
  handleSelectValue: (value: string | number) => EntityLookupOption<TItem> | null;
  handleClear: () => void;
  resetResults: () => void;
}

/**
 * Event-driven, server-side searchable and lazily paginated lookup hook.
 *
 * Uses zero useEffect hooks for API fetching, debouncing, search handling,
 * pagination, dropdown open/close, or derived state. The single unmount-only
 * useEffect below cleans up any active debounce timer and aborts in-flight HTTP calls.
 */
export function useEntityLookup<TItem>({
  minSearchLength = 0,
  pageSize = 20,
  debounceMs = 300,
  loadTrigger = 'onOpen',
  scopeKey = '',
  selectedOptionFallback = null,
  mapOption,
  fetchPage,
}: UseEntityLookupParams<TItem>): UseEntityLookupResult<TItem> {
  const [state, dispatch] = useReducer(
    lookupReducer<TItem>,
    selectedOptionFallback,
    createInitialState<TItem>
  );

  const generationRef = useRef(0);
  const inFlightPageRef = useRef<number | null>(null);
  const loadedPagesRef = useRef<Set<number>>(new Set());
  const activeHandleRef = useRef<EntityLookupFetchHandle<TItem> | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const lastScopeKeyRef = useRef(scopeKey);
  const mountedRef = useRef(true);

  const cancelPending = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (activeHandleRef.current?.abort) {
      activeHandleRef.current.abort();
    }
    activeHandleRef.current = null;
    inFlightPageRef.current = null;
  }, []);

  // Cleanup-only effect: release external timer handle and abort in-flight request on unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelPending();
    };
  }, [cancelPending]);

  const executeFetch = useCallback(
    async (pageNumber: number, rawSearch: string) => {
      const trimmed = rawSearch.trim();
      if (trimmed.length > 0 && trimmed.length < minSearchLength) {
        return;
      }

      if (pageNumber === 1) {
        cancelPending();
        generationRef.current += 1;
        loadedPagesRef.current = new Set();
      } else if (
        inFlightPageRef.current === pageNumber ||
        loadedPagesRef.current.has(pageNumber)
      ) {
        return;
      }

      const activeGeneration = generationRef.current;
      inFlightPageRef.current = pageNumber;
      dispatch({ type: 'FETCH_START', pageNumber, committedSearch: trimmed });

      const handle = fetchPage({
        search: trimmed || undefined,
        pageNumber,
        pageSize,
      });
      activeHandleRef.current = handle;

      try {
        const result = await handle.unwrap();
        if (!mountedRef.current || generationRef.current !== activeGeneration) {
          return;
        }
        loadedPagesRef.current.add(pageNumber);
        const mappedOptions = result.items.map((item) => {
          const opt = mapOption(item);
          return opt.raw !== undefined ? opt : { ...opt, raw: item };
        });

        dispatch({
          type: 'FETCH_SUCCESS',
          pageNumber: result.pageNumber,
          committedSearch: trimmed,
          items: result.items,
          options: mappedOptions,
          totalCount: result.totalCount,
          hasNextPage: Boolean(result.hasNextPage),
        });
      } catch (err: unknown) {
        if (!mountedRef.current || generationRef.current !== activeGeneration) {
          return;
        }
        const maybeAbort = err as { name?: string } | null;
        if (maybeAbort?.name === 'AbortError') {
          return;
        }
        dispatch({
          type: 'FETCH_ERROR',
          pageNumber,
          message: resolveErrorMessage(err, 'Unable to load options. Please try again.'),
        });
      } finally {
        if (generationRef.current === activeGeneration) {
          activeHandleRef.current = null;
          inFlightPageRef.current = null;
        }
      }
    },
    [cancelPending, fetchPage, mapOption, minSearchLength, pageSize]
  );

  const resetResults = useCallback(() => {
    cancelPending();
    generationRef.current += 1;
    loadedPagesRef.current = new Set();
    dispatch({ type: 'RESET_RESULTS', committedSearch: '' });
  }, [cancelPending]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        cancelPending();
        dispatch({ type: 'CLOSE' });
        return;
      }

      const scopeChanged = lastScopeKeyRef.current !== scopeKey;
      if (scopeChanged) {
        lastScopeKeyRef.current = scopeKey;
        loadedPagesRef.current = new Set();
        dispatch({ type: 'RESET_RESULTS', committedSearch: '' });
      }

      dispatch({ type: 'OPEN' });

      const trimmed = state.searchText.trim();
      const shouldFetchOnOpen =
        loadTrigger === 'onOpen' &&
        (trimmed.length === 0 || trimmed.length >= minSearchLength) &&
        (scopeChanged || (!state.hasLoadedOnce && state.status !== 'loading'));

      if (shouldFetchOnOpen) {
        void executeFetch(1, state.searchText);
      }
    },
    [
      cancelPending,
      executeFetch,
      loadTrigger,
      minSearchLength,
      scopeKey,
      state.hasLoadedOnce,
      state.searchText,
      state.status,
    ]
  );

  const handleSearchChange = useCallback(
    (nextSearch: string) => {
      dispatch({ type: 'SET_SEARCH_TEXT', searchText: nextSearch });
      cancelPending();

      const trimmed = nextSearch.trim();
      if (trimmed.length > 0 && trimmed.length < minSearchLength) {
        generationRef.current += 1;
        loadedPagesRef.current = new Set();
        dispatch({ type: 'RESET_RESULTS', committedSearch: trimmed });
        return;
      }

      if (trimmed.length === 0 && loadTrigger === 'onSearch') {
        generationRef.current += 1;
        loadedPagesRef.current = new Set();
        dispatch({ type: 'RESET_RESULTS', committedSearch: '' });
        return;
      }

      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void executeFetch(1, nextSearch);
      }, Math.max(0, debounceMs));
    },
    [cancelPending, debounceMs, executeFetch, loadTrigger, minSearchLength]
  );

  const handleLoadMore = useCallback(() => {
    if (
      !state.hasNextPage ||
      state.status === 'loading' ||
      state.status === 'loadingMore' ||
      state.status === 'error' ||
      inFlightPageRef.current !== null
    ) {
      return;
    }
    void executeFetch(state.pageNumber + 1, state.committedSearch);
  }, [executeFetch, state.committedSearch, state.hasNextPage, state.pageNumber, state.status]);

  const handleRetry = useCallback(() => {
    const targetPage = state.failedPage ?? (state.pageNumber > 0 ? state.pageNumber + 1 : 1);
    void executeFetch(targetPage, state.committedSearch || state.searchText);
  }, [executeFetch, state.committedSearch, state.failedPage, state.pageNumber, state.searchText]);

  const handleSelectValue = useCallback(
    (value: string | number): EntityLookupOption<TItem> | null => {
      const match = state.options.find((opt) => String(opt.value) === String(value)) ?? null;
      dispatch({ type: 'SELECT_OPTION', option: match });
      return match;
    },
    [state.options]
  );

  const handleClear = useCallback(() => {
    dispatch({ type: 'SELECT_OPTION', option: null });
  }, []);

  return {
    state,
    handleOpenChange,
    handleSearchChange,
    handleLoadMore,
    handleRetry,
    handleSelectValue,
    handleClear,
    resetResults,
  };
}
