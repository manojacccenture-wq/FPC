import React, { useCallback, useMemo, useState } from 'react';
import { Select, type SelectOption, type SelectProps } from '../../../shared/components/Select';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { useInfiniteSelectOptions } from '../../../shared/hooks/useInfiniteSelectOptions';
import {
  useLazyGetVillagesByDistrictQuery,
  type LgdLocationOptionDto,
} from '../api/locationsApi';

export interface VillageInfiniteSelectProps
  extends Omit<
    SelectProps,
    | 'options'
    | 'searchable'
    | 'searchValue'
    | 'onSearchChange'
    | 'onLoadMore'
    | 'hasMore'
    | 'isLoading'
    | 'isLoadingMore'
    | 'loadError'
    | 'onRetry'
  > {
  districtCode?: number | null;
  pageSize?: number;
  searchDebounceMs?: number;
  selectedOptionFallback?: SelectOption | null;
}

export const VillageInfiniteSelect: React.FC<VillageInfiniteSelectProps> = ({
  districtCode,
  pageSize = 50,
  searchDebounceMs = 300,
  selectedOptionFallback = null,
  disabled,
  placeholder = 'Select village',
  ...selectProps
}) => {
  const [searchText, setSearchText] = useState('');
  const debouncedSearch = useDebouncedValue(searchText, searchDebounceMs);
  const [triggerGetVillages] = useLazyGetVillagesByDistrictQuery();

  const handleDistrictSearchReset = useCallback((nextSearch: string) => {
    setSearchText(nextSearch);
  }, []);

  const fetchPage = useCallback(
    async ({
      scopeKey,
      page,
      pageSize: requestedPageSize,
      search,
    }: {
      scopeKey: number;
      page: number;
      pageSize: number;
      search?: string;
    }) => {
      return await triggerGetVillages(
        {
          districtCode: scopeKey,
          page,
          pageSize: requestedPageSize,
          search,
        },
        true
      ).unwrap();
    },
    [triggerGetVillages]
  );

  const mapOption = useCallback(
    (item: LgdLocationOptionDto) => ({
      value: item.code,
      label: item.name,
    }),
    []
  );

  const {
    options,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    loadMore,
    retry,
  } = useInfiniteSelectOptions<number, LgdLocationOptionDto>({
    scopeKey: districtCode ?? null,
    search: debouncedSearch,
    pageSize,
    enabled: typeof districtCode === 'number' && districtCode > 0,
    fetchPage,
    mapOption,
  });

  const isDistrictSelected = typeof districtCode === 'number' && districtCode > 0;

  const displayOptions = useMemo(() => {
    if (
      !selectedOptionFallback ||
      selectedOptionFallback.value === '' ||
      options.some((opt) => String(opt.value) === String(selectedOptionFallback.value))
    ) {
      return options;
    }
    return [selectedOptionFallback, ...options];
  }, [options, selectedOptionFallback]);

  return (
    <Select
      {...selectProps}
      disabled={disabled || !isDistrictSelected}
      placeholder={isDistrictSelected ? placeholder : 'Select a district first'}
      options={displayOptions}
      searchable
      searchValue={searchText}
      onSearchChange={handleDistrictSearchReset}
      searchPlaceholder="Search village..."
      onLoadMore={loadMore}
      hasMore={hasMore}
      isLoading={isLoading}
      isLoadingMore={isLoadingMore}
      loadError={error}
      onRetry={retry}
      emptyMessage={
        debouncedSearch.trim()
          ? 'No villages match your search'
          : 'No villages found for this district'
      }
    />
  );
};
