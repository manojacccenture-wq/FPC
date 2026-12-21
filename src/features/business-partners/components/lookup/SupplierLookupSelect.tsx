import { useCallback, useMemo } from 'react';
import { EntityLookupSelect } from '../../../../shared/components/EntityLookupSelect';
import type { SelectProps } from '../../../../shared/components/Select';
import type {
  EntityLookupFetchArgs,
  EntityLookupOption,
} from '../../../../shared/types/entityLookup.types';
import { useLazyLookupSuppliersQuery } from '../../api/businessPartnersApi';
import { useLazyGetEligibleSuppliersLookupQuery } from '../../../supplier-procurement/api/purchaseOrdersApi';
import type {
  BusinessPartnerStatus,
  SupplierCategory,
  SupplierLookupItemDto,
} from '../../types/businessPartner.types';
import type { EligibleSupplierDto } from '../../../supplier-procurement/types/supplierProcurement.types';

export type SupplierLookupVariant = 'directory' | 'eligible';

export type SupplierLookupResultItem = SupplierLookupItemDto | EligibleSupplierDto;

export interface SupplierLookupSelectProps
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
  /** 'eligible' uses POST /eligible-suppliers/lookup for cart productIds; 'directory' uses /suppliers/lookup. */
  variant: SupplierLookupVariant;
  value: string;
  onChange: (value: string, supplier: SupplierLookupResultItem | null) => void;
  status?: BusinessPartnerStatus | '';
  supplierCategory?: SupplierCategory | '';
  productIds?: ReadonlyArray<string>;
  pageSize?: number;
  selectedOptionFallback?: EntityLookupOption<SupplierLookupResultItem> | null;
  noMatchesMessage?: string;
  emptyRecordsMessage?: string;
  allowClear?: boolean;
  clearLabel?: string;
}

/**
 * Modular server-side searchable supplier lookup selector.
 * Keeps directory vs product-eligibility endpoint rules outside generic EntityLookupSelect.
 */
export function SupplierLookupSelect({
  variant,
  value,
  onChange,
  status,
  supplierCategory,
  productIds = [],
  pageSize = 20,
  selectedOptionFallback = null,
  placeholder = 'Select supplier...',
  searchPlaceholder = 'Search by name, code or GSTIN...',
  searchHint = 'Search by business name, supplier code or GSTIN',
  noMatchesMessage = 'No matching suppliers found',
  emptyRecordsMessage = 'No suppliers available',
  allowClear = false,
  clearLabel = 'All suppliers',
  ...selectProps
}: SupplierLookupSelectProps) {
  const [triggerDirectoryLookup] = useLazyLookupSuppliersQuery();
  const [triggerEligibleLookup] = useLazyGetEligibleSuppliersLookupQuery();

  const sortedProductIdsKey = useMemo(
    () => Array.from(new Set(productIds)).sort().join(','),
    [productIds]
  );

  const scopeKey = useMemo(
    () => `${variant}:${status ?? ''}:${supplierCategory ?? ''}:${sortedProductIdsKey}`,
    [sortedProductIdsKey, status, supplierCategory, variant]
  );

  const fetchPage = useCallback(
    (args: EntityLookupFetchArgs) => {
      if (variant === 'eligible') {
        const handle = triggerEligibleLookup(
          {
            productIds: Array.from(new Set(productIds)).sort(),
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
          supplierCategory,
          pageNumber: args.pageNumber,
          pageSize: args.pageSize,
        },
        true
      );
      return { unwrap: () => handle.unwrap(), abort: () => handle.abort() };
    },
    [
      productIds,
      status,
      supplierCategory,
      triggerDirectoryLookup,
      triggerEligibleLookup,
      variant,
    ]
  );

  const mapOption = useCallback(
    (supplier: SupplierLookupResultItem): EntityLookupOption<SupplierLookupResultItem> => {
      if ('supplierId' in supplier) {
        return {
          value: supplier.supplierId,
          label: `${supplier.supplierName} (${supplier.supplierCode})`,
          description: [supplier.gstin, supplier.state].filter(Boolean).join(' · ') || undefined,
          badge: supplier.preferredLineCount > 0 ? 'Preferred' : undefined,
          raw: supplier,
        };
      }
      const location = [supplier.district, supplier.state].filter(Boolean).join(', ');
      return {
        value: supplier.id,
        label: `${supplier.businessName} (${supplier.supplierCode})`,
        description: [supplier.supplierCategory, location].filter(Boolean).join(' · ') || undefined,
        badge: supplier.status,
        raw: supplier,
      };
    },
    []
  );

  return (
    <EntityLookupSelect<SupplierLookupResultItem>
      {...selectProps}
      value={value}
      onChange={onChange}
      scopeKey={scopeKey}
      pageSize={pageSize}
      selectedOptionFallback={selectedOptionFallback}
      fetchPage={fetchPage}
      mapOption={mapOption}
      placeholder={placeholder}
      searchPlaceholder={searchPlaceholder}
      searchHint={searchHint}
      noMatchesMessage={noMatchesMessage}
      emptyRecordsMessage={emptyRecordsMessage}
      allowClear={allowClear}
      clearLabel={clearLabel}
    />
  );
}
