import { useCallback, useMemo } from 'react';
import { EntityLookupSelect } from '../../../../shared/components/EntityLookupSelect';
import type { SelectProps } from '../../../../shared/components/Select';
import type {
  EntityLookupFetchArgs,
  EntityLookupOption,
} from '../../../../shared/types/entityLookup.types';
import { useLazyLookupBuyersQuery } from '../../api/businessPartnersApi';
import { useLazyGetSalesBuyerLookupQuery } from '../../../sales/api/salesApi';
import type {
  BusinessPartnerStatus,
  BuyerLookupItemDto,
  BuyerType,
} from '../../types/businessPartner.types';
import type { SalesBuyerOptionDto } from '../../../sales/types/sales.types';

export type BuyerLookupVariant = 'directory' | 'sales';

export type BuyerLookupResultItem = BuyerLookupItemDto | SalesBuyerOptionDto;

export interface BuyerLookupSelectProps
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
  /** 'sales' uses /sales/buyers/lookup (preserves creditLimit & paymentTermsDays); 'directory' uses /buyers/lookup. */
  variant: BuyerLookupVariant;
  value: string;
  onChange: (value: string, buyer: BuyerLookupResultItem | null) => void;
  status?: BusinessPartnerStatus | '';
  buyerType?: BuyerType | '';
  pageSize?: number;
  selectedOptionFallback?: EntityLookupOption<BuyerLookupResultItem> | null;
  noMatchesMessage?: string;
  emptyRecordsMessage?: string;
  allowClear?: boolean;
  clearLabel?: string;
}

/**
 * Modular server-side searchable buyer lookup selector.
 * Keeps sales vs directory endpoint wiring outside generic EntityLookupSelect.
 */
export function BuyerLookupSelect({
  variant,
  value,
  onChange,
  status,
  buyerType,
  pageSize = 20,
  selectedOptionFallback = null,
  placeholder = 'Select registered buyer...',
  searchPlaceholder = 'Search by name, code or contact...',
  searchHint = 'Search by business name or buyer code',
  noMatchesMessage = 'No matching buyers found',
  emptyRecordsMessage = 'No buyers available',
  allowClear = false,
  clearLabel = 'All buyers',
  ...selectProps
}: BuyerLookupSelectProps) {
  const [triggerDirectoryLookup] = useLazyLookupBuyersQuery();
  const [triggerSalesLookup] = useLazyGetSalesBuyerLookupQuery();

  const scopeKey = useMemo(
    () => `${variant}:${status ?? ''}:${buyerType ?? ''}`,
    [buyerType, status, variant]
  );

  const fetchPage = useCallback(
    (args: EntityLookupFetchArgs) => {
      if (variant === 'sales') {
        const handle = triggerSalesLookup(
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
          buyerType,
          pageNumber: args.pageNumber,
          pageSize: args.pageSize,
        },
        true
      );
      return { unwrap: () => handle.unwrap(), abort: () => handle.abort() };
    },
    [buyerType, status, triggerDirectoryLookup, triggerSalesLookup, variant]
  );

  const mapOption = useCallback(
    (buyer: BuyerLookupResultItem): EntityLookupOption<BuyerLookupResultItem> => {
      if ('buyerId' in buyer) {
        return {
          value: buyer.buyerId,
          label: buyer.label,
          description: `Terms: ${buyer.paymentTermsDays} days`,
          badge: buyer.status,
          raw: buyer,
        };
      }
      const location = [buyer.district, buyer.state].filter(Boolean).join(', ');
      return {
        value: buyer.id,
        label: `${buyer.businessName} (${buyer.buyerCode})`,
        description: [buyer.buyerType, location].filter(Boolean).join(' · ') || undefined,
        badge: buyer.status,
        raw: buyer,
      };
    },
    []
  );

  return (
    <EntityLookupSelect<BuyerLookupResultItem>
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
