import { useCallback, useMemo } from 'react';
import type { SelectOption } from '../../../shared/components';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import {
  useGetInventoryCommoditiesQuery,
  useGetInventoryFarmerProductsQuery,
} from '../api/inventoryApi';
import { useInventoryGodownOptions } from './useInventoryGodownOptions';
import { STOCK_TRANSFER_RULES } from '../constants/stockTransferRules';
import type { StockDomain, TransferPurpose } from '../types/inventory.types';
import { formatInventoryQuantity } from '../utils/inventoryFormat';

interface UseStockTransferOptionsArgs {
  stockDomain: StockDomain;
  transferPurpose: TransferPurpose;
  itemSearch: string;
}

export function useStockTransferOptions({
  stockDomain,
  transferPurpose,
  itemSearch,
}: UseStockTransferOptionsArgs) {
  const debouncedItemSearch = useDebouncedValue(itemSearch, 300);

  const godownsQuery = useInventoryGodownOptions({ activeOnly: true });
  const commoditiesQuery = useGetInventoryCommoditiesQuery(
    {
      search: debouncedItemSearch || undefined,
      pageNumber: 1,
      pageSize: STOCK_TRANSFER_RULES.itemPageSize,
    },
    { skip: stockDomain !== 'Produce' }
  );
  const productsQuery = useGetInventoryFarmerProductsQuery(
    {
      search: debouncedItemSearch || undefined,
      pageNumber: 1,
      pageSize: STOCK_TRANSFER_RULES.itemPageSize,
    },
    { skip: stockDomain !== 'Input' }
  );

  const activeGodowns = godownsQuery.godowns;

  const godownOptions = useMemo<SelectOption[]>(
    () =>
      activeGodowns.map((godown) => ({
        value: godown.storeId,
        label: `${godown.storeName}${godown.isQuarantineLocation ? ' (Quarantine)' : ''}`,
      })),
    [activeGodowns]
  );

  const destinationOptions = useMemo<SelectOption[]>(
    () =>
      (transferPurpose === 'QuarantineDisposal'
        ? activeGodowns.filter((godown) => godown.isQuarantineLocation)
        : activeGodowns
      ).map((godown) => ({
        value: godown.storeId,
        label: `${godown.storeName}${godown.isQuarantineLocation ? ' (Quarantine)' : ''}`,
      })),
    [activeGodowns, transferPurpose]
  );

  const itemOptions = useMemo<SelectOption[]>(() => {
    if (stockDomain === 'Produce') {
      return (commoditiesQuery.data?.items ?? []).map((commodity) => ({
        value: commodity.commodityId,
        label: `${commodity.name} · ${commodity.code}`,
        description: `${formatInventoryQuantity(commodity.availableQuantity)} ${commodity.unit} available`,
      }));
    }
    return (productsQuery.data?.items ?? []).map((product) => ({
      value: product.inputProductId,
      label: `${product.name} · ${product.sku}`,
      description: `${formatInventoryQuantity(product.availableQuantity)} ${product.unit} available`,
    }));
  }, [commoditiesQuery.data?.items, productsQuery.data?.items, stockDomain]);

  const resolveItemSelection = useCallback(
    (itemId: string): { label: string; unit: string } | null => {
      if (stockDomain === 'Produce') {
        const commodity = (commoditiesQuery.data?.items ?? []).find(
          (item) => item.commodityId === itemId
        );
        return commodity
          ? { label: `${commodity.name} · ${commodity.code}`, unit: commodity.unit || 'kg' }
          : null;
      }
      const product = (productsQuery.data?.items ?? []).find(
        (item) => item.inputProductId === itemId
      );
      return product
        ? { label: `${product.name} · ${product.sku}`, unit: product.unit || 'unit' }
        : null;
    },
    [commoditiesQuery.data?.items, productsQuery.data?.items, stockDomain]
  );

  const activeItemsQuery = stockDomain === 'Produce' ? commoditiesQuery : productsQuery;

  return {
    godownOptions,
    destinationOptions,
    itemOptions,
    resolveItemSelection,
    godownsLoading: godownsQuery.isLoading,
    godownsError: godownsQuery.isError,
    refetchGodowns: godownsQuery.refetch,
    itemsLoading: activeItemsQuery.isFetching,
    itemsError: activeItemsQuery.isError,
    refetchItems: activeItemsQuery.refetch,
  };
}
