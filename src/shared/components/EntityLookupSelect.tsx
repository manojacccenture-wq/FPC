import { useMemo } from 'react';
import { Select, type SelectOption, type SelectProps } from './Select';
import { useEntityLookup } from '../hooks/useEntityLookup';
import type { EntityLookupConfig, EntityLookupOption } from '../types/entityLookup.types';

export interface EntityLookupSelectProps<TItem>
  extends Omit<
      SelectProps,
      | 'options'
      | 'value'
      | 'onChange'
      | 'searchable'
      | 'searchValue'
      | 'onSearchChange'
      | 'onLoadMore'
      | 'hasMore'
      | 'isLoading'
      | 'isLoadingMore'
      | 'loadError'
      | 'onRetry'
      | 'onOpenChange'
      | 'selectedOptionFallback'
    >,
    EntityLookupConfig<TItem> {
  value: string;
  onChange: (value: string, selectedItem: TItem | null) => void;
  /** Optional key representing scope/filter changes (e.g., sorted productIds). */
  scopeKey?: string;
  /** Optional fallback option to preserve label for preselected/draft IDs. */
  selectedOptionFallback?: EntityLookupOption<TItem> | null;
  /** Message shown when search text is non-empty but below minSearchLength. */
  shortQueryMessage?: string;
  /** Message shown before any search is entered when loadTrigger === 'onSearch'. */
  idleMessage?: string;
  /** Message shown when server returns zero matches for an active search. */
  noMatchesMessage?: string;
  /** Message shown when server returns zero total records. */
  emptyRecordsMessage?: string;
}

/**
 * Shared server-side searchable, lazily paginated lookup dropdown built on top
 * of the design-system Select component and event-driven useEntityLookup hook.
 *
 * Preserves existing Select appearance and React Hook Form compatibility while
 * keeping entity-specific business rules outside this shared component.
 */
export function EntityLookupSelect<TItem>({
  value,
  onChange,
  minSearchLength = 0,
  pageSize = 20,
  debounceMs = 300,
  loadTrigger = 'onOpen',
  scopeKey = '',
  selectedOptionFallback = null,
  mapOption,
  fetchPage,
  searchPlaceholder = 'Search by name or code...',
  searchHint = 'Search by name or code',
  shortQueryMessage,
  idleMessage = 'Type to search records',
  noMatchesMessage = 'No matching records found',
  emptyRecordsMessage = 'No records available',
  loadMoreLabel = 'Load more results',
  allowClear = false,
  clearLabel = 'Clear selection',
  ...selectProps
}: EntityLookupSelectProps<TItem>) {
  const {
    state,
    handleOpenChange,
    handleSearchChange,
    handleLoadMore,
    handleRetry,
    handleSelectValue,
    handleClear,
  } = useEntityLookup<TItem>({
    minSearchLength,
    pageSize,
    debounceMs,
    loadTrigger,
    scopeKey,
    selectedOptionFallback,
    mapOption,
    fetchPage,
  });

  const effectiveFallback: SelectOption | null = useMemo(() => {
    if (
      state.selectedOption &&
      value &&
      String(state.selectedOption.value) === String(value)
    ) {
      return state.selectedOption;
    }
    if (
      selectedOptionFallback &&
      value &&
      String(selectedOptionFallback.value) === String(value)
    ) {
      return selectedOptionFallback;
    }
    return null;
  }, [selectedOptionFallback, state.selectedOption, value]);

  const trimmedSearch = state.searchText.trim();
  const isQueryTooShort = trimmedSearch.length > 0 && trimmedSearch.length < minSearchLength;

  const emptyMessage = useMemo(() => {
    if (isQueryTooShort) {
      return shortQueryMessage ?? `Enter at least ${minSearchLength} characters to search`;
    }
    if (loadTrigger === 'onSearch' && trimmedSearch.length === 0) {
      return idleMessage;
    }
    return trimmedSearch.length > 0 ? noMatchesMessage : emptyRecordsMessage;
  }, [
    emptyRecordsMessage,
    idleMessage,
    isQueryTooShort,
    loadTrigger,
    minSearchLength,
    noMatchesMessage,
    shortQueryMessage,
    trimmedSearch,
  ]);

  const displayOptions: SelectOption[] = useMemo(
    () => state.options.map((opt) => ({
      value: opt.value,
      label: opt.label,
      disabled: opt.disabled,
      description: opt.description,
      badge: opt.badge,
    })),
    [state.options]
  );

  return (
    <Select
      {...selectProps}
      value={value}
      onChange={(event) => {
        const nextValue = String(event.target.value);
        if (!nextValue) {
          handleClear();
          onChange('', null);
          return;
        }
        const selected = handleSelectValue(nextValue);
        onChange(nextValue, selected?.raw ?? null);
      }}
      options={displayOptions}
      selectedOptionFallback={effectiveFallback}
      searchable
      searchValue={state.searchText}
      onSearchChange={handleSearchChange}
      searchPlaceholder={searchPlaceholder}
      searchHint={searchHint}
      onOpenChange={handleOpenChange}
      onLoadMore={handleLoadMore}
      hasMore={state.hasNextPage}
      isLoading={state.status === 'loading'}
      isLoadingMore={state.status === 'loadingMore'}
      loadError={state.error}
      onRetry={handleRetry}
      emptyMessage={emptyMessage}
      showLoadMoreButton
      loadMoreLabel={loadMoreLabel}
      allowSearchArrowNav
      allowClear={allowClear}
      clearLabel={clearLabel}
    />
  );
}
