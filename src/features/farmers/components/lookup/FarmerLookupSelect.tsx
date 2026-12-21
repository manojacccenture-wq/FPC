import { useCallback, useMemo } from 'react';
import { EntityLookupSelect } from '../../../../shared/components/EntityLookupSelect';
import type { SelectProps } from '../../../../shared/components/Select';
import type {
  EntityLookupFetchArgs,
  EntityLookupOption,
} from '../../../../shared/types/entityLookup.types';
import { useLazyLookupFarmersQuery } from '../../api/farmersApi';
import { useLazyGetEligibleFarmersLookupQuery } from '../../../procurement/api/procurementApi';
import type { FarmerLookupItemDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import type { EligibleFarmerOptionDto } from '../../../procurement/types/procurement.types';

export type FarmerLookupVariant = 'directory' | 'eligible';

export type FarmerLookupResultItem = FarmerLookupItemDto | EligibleFarmerOptionDto;

export interface FarmerLookupSelectProps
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
  > {
  /** 'eligible' uses /procurement/eligible-farmers/lookup (Procurement.View); 'directory' uses /farmers/lookup (Farmer.View). */
  variant: FarmerLookupVariant;
  value: string;
  onChange: (value: string, farmer: FarmerLookupResultItem | null) => void;
  status?: string;
  isActive?: boolean;
  pageSize?: number;
  selectedOptionFallback?: EntityLookupOption<FarmerLookupResultItem> | null;
  noMatchesMessage?: string;
  emptyRecordsMessage?: string;
  allowClear?: boolean;
  clearLabel?: string;
}

/**
 * Modular server-side searchable farmer lookup selector.
 * Keeps farmer eligibility/permission endpoint selection out of generic EntityLookupSelect.
 */
export function FarmerLookupSelect({
  variant,
  value,
  onChange,
  status,
  isActive,
  pageSize = 20,
  selectedOptionFallback = null,
  placeholder,
  searchPlaceholder = 'Search by name, code or village...',
  searchHint = 'Search by name, member code or village',
  noMatchesMessage = 'No matching farmers found',
  emptyRecordsMessage = 'No farmers available',
  allowClear = false,
  clearLabel = 'All farmers',
  ...selectProps
}: FarmerLookupSelectProps) {
  const [triggerDirectoryLookup] = useLazyLookupFarmersQuery();
  const [triggerEligibleLookup] = useLazyGetEligibleFarmersLookupQuery();

  const scopeKey = useMemo(
    () => `${variant}:${status ?? ''}:${isActive === undefined ? '' : String(isActive)}`,
    [variant, status, isActive]
  );

  const fetchPage = useCallback(
    (args: EntityLookupFetchArgs) => {
      if (variant === 'eligible') {
        const handle = triggerEligibleLookup(
          {
            search: args.search,
            pageNumber: args.pageNumber,
            pageSize: args.pageSize,
          },
          true
        );
        return { unwrap: () => handle.unwrap(), abort: () => handle.abort() };
      }

      const handle = triggerDirectoryLookup(
        {
          search: args.search,
          status,
          isActive,
          pageNumber: args.pageNumber,
          pageSize: args.pageSize,
        },
        true
      );
      return { unwrap: () => handle.unwrap(), abort: () => handle.abort() };
    },
    [isActive, status, triggerDirectoryLookup, triggerEligibleLookup, variant]
  );

  const mapOption = useCallback(
    (farmer: FarmerLookupResultItem): EntityLookupOption<FarmerLookupResultItem> => ({
      value: farmer.id,
      label: `${farmer.fullName} · ${farmer.memberCode}`,
      description: farmer.village || undefined,
      badge: 'status' in farmer ? farmer.status : undefined,
      raw: farmer,
    }),
    []
  );

  const resolvedPlaceholder =
    placeholder ?? (variant === 'eligible' ? 'Select eligible farmer...' : 'Select farmer...');

  return (
    <EntityLookupSelect<FarmerLookupResultItem>
      {...selectProps}
      value={value}
      onChange={onChange}
      scopeKey={scopeKey}
      pageSize={pageSize}
      selectedOptionFallback={selectedOptionFallback}
      fetchPage={fetchPage}
      mapOption={mapOption}
      placeholder={resolvedPlaceholder}
      searchPlaceholder={searchPlaceholder}
      searchHint={searchHint}
      noMatchesMessage={noMatchesMessage}
      emptyRecordsMessage={emptyRecordsMessage}
      allowClear={allowClear}
      clearLabel={clearLabel}
    />
  );
}
