import { useMemo } from 'react';
import { useGetInventoryGodownsQuery } from '../api/inventoryApi';
import type { SelectOption } from '../../../shared/components';

interface UseInventoryGodownOptionsArgs {
  includeCode?: boolean;
  activeOnly?: boolean;
  allLabel?: string;
  skip?: boolean;
}

export function useInventoryGodownOptions({
  includeCode = false,
  activeOnly = false,
  allLabel,
  skip = false,
}: UseInventoryGodownOptionsArgs = {}) {
  const query = useGetInventoryGodownsQuery(undefined, { skip });

  const godowns = useMemo(() => {
    const list = query.data?.godowns ?? [];
    return activeOnly ? list.filter((godown) => godown.status === 'Active') : list;
  }, [query.data?.godowns, activeOnly]);

  const options = useMemo<SelectOption[]>(
    () => [
      ...(allLabel ? [{ value: '', label: allLabel }] : []),
      ...godowns.map((godown) => ({
        value: godown.storeId,
        label: includeCode ? `${godown.storeName} · ${godown.storeCode}` : godown.storeName,
      })),
    ],
    [godowns, includeCode, allLabel]
  );

  return {
    godowns,
    options,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
