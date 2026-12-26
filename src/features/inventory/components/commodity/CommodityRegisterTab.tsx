import React from 'react';
import {
  Badge,
  Button,
  Input,
  Pagination,
  Select,
  Table,
  type SelectOption,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { usePaginationState } from '../../../../shared/hooks/usePaginationState';
import type { StockMovementMode } from '../StockMovementModal';
import type {
  InventoryCommodityRegisterDto,
  InventoryCommodityRowDto,
} from '../../types/inventory.types';
import {
  formatInventoryQuantity,
  inventoryStatusBadgeVariant,
  inventoryStatusLabel,
} from '../../utils/inventoryFormat';
import type { CommodityRegisterFilters } from './CommodityPageTypes';

const STOCK_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'InStock', label: 'In stock' },
  { value: 'LowStock', label: 'Low stock' },
  { value: 'OutOfStock', label: 'Out of stock' },
  { value: 'ReorderNotConfigured', label: 'Reorder not configured' },
];

const LINK_BUTTON_CLASS =
  'h-auto min-h-0 px-0 text-xs font-semibold text-brand hover:bg-transparent hover:text-brand-hover';

const SORT_BUTTON_CLASS =
  'h-auto min-h-0 gap-1 px-0 text-xs font-semibold text-inherit hover:bg-transparent hover:text-inherit';

interface CommodityRegisterTabProps {
  filters: CommodityRegisterFilters;
  onPatchFilters: (patch: Partial<CommodityRegisterFilters>) => void;
  storeOptions: SelectOption[];
  godownsLoading: boolean;
  godownsError: boolean;
  onRetryGodowns: () => void;
  data?: InventoryCommodityRegisterDto;
  isLoading: boolean;
  isError: boolean;
  paging: ReturnType<typeof usePaginationState>;
  canUpdate: boolean;
  onOpenSettings: (row: InventoryCommodityRowDto) => void;
  onOpenStockModal: (mode: StockMovementMode, commodityId?: string) => void;
  onOpenMovements: (row: InventoryCommodityRowDto) => void;
}

export const CommodityRegisterTab: React.FC<CommodityRegisterTabProps> = ({
  filters,
  onPatchFilters,
  storeOptions,
  godownsLoading,
  godownsError,
  onRetryGodowns,
  data,
  isLoading,
  isError,
  paging,
  canUpdate,
  onOpenSettings,
  onOpenStockModal,
  onOpenMovements,
}) => {
  const rows = data?.items ?? [];

  const sortState = (sortKey: string): 'ascending' | 'descending' | 'none' => {
    if (paging.sortBy !== sortKey) return 'none';
    return paging.sortDescending ? 'descending' : 'ascending';
  };

  const renderSortHeader = (label: string, sortKey: string) => (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className={SORT_BUTTON_CLASS}
      onClick={() => paging.toggleSort(sortKey)}
    >
      {label}
      {paging.sortBy === sortKey ? (paging.sortDescending ? ' ↓' : ' ↑') : ''}
    </Button>
  );

  const columns: TableColumn<InventoryCommodityRowDto>[] = [
    {
      id: 'name',
      header: renderSortHeader('Commodity', 'name'),
      ariaSort: sortState('name'),
      tone: 'strong',
      cell: (row) => row.name,
    },
    {
      id: 'code',
      header: renderSortHeader('Code', 'code'),
      ariaSort: sortState('code'),
      tone: 'secondary',
      cell: (row) => row.code,
    },
    {
      id: 'godowns',
      header: renderSortHeader('Godowns', 'godowns'),
      ariaSort: sortState('godowns'),
      cell: (row) => row.godownCount,
    },
    {
      id: 'onHand',
      header: renderSortHeader('On Hand (kg)', 'onHand'),
      ariaSort: sortState('onHand'),
      cell: (row) => formatInventoryQuantity(row.onHandQuantity),
    },
    {
      id: 'reserved',
      header: renderSortHeader('Reserved (kg)', 'reserved'),
      ariaSort: sortState('reserved'),
      cell: (row) => formatInventoryQuantity(row.reservedQuantity),
    },
    {
      id: 'available',
      header: renderSortHeader('Available (kg)', 'available'),
      ariaSort: sortState('available'),
      cell: (row) => formatInventoryQuantity(row.availableQuantity),
    },
    {
      id: 'valuationRate',
      header: renderSortHeader('Valuation Rate (₹/kg)', 'valuationRate'),
      ariaSort: sortState('valuationRate'),
      cell: (row) =>
        row.valuationRatePerKg != null
          ? formatIndianCurrency(row.valuationRatePerKg)
          : 'Not configured',
    },
    {
      id: 'stockValue',
      header: renderSortHeader('Stock Value (₹)', 'stockValue'),
      ariaSort: sortState('stockValue'),
      cell: (row) =>
        row.stockValue != null
          ? formatIndianCurrency(row.stockValue, { stripZeroDecimals: true })
          : 'Not configured',
    },
    {
      id: 'reorderLevel',
      header: renderSortHeader('Reorder Level (kg)', 'reorderLevel'),
      ariaSort: sortState('reorderLevel'),
      cell: (row) =>
        row.reorderLevelKg != null
          ? formatInventoryQuantity(row.reorderLevelKg)
          : 'Not configured',
    },
    {
      id: 'status',
      header: renderSortHeader('Status', 'status'),
      ariaSort: sortState('status'),
      cell: (row) => (
        <Badge variant={inventoryStatusBadgeVariant(row.stockStatus)} size="sm">
          {inventoryStatusLabel(row.stockStatus)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) => (
        <div className="inventory-actions">
          {canUpdate && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className={LINK_BUTTON_CLASS}
                onClick={() => onOpenSettings(row)}
              >
                Settings
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className={LINK_BUTTON_CLASS}
                onClick={() => onOpenStockModal('stock-in', row.commodityId)}
              >
                Stock IN
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className={LINK_BUTTON_CLASS}
                onClick={() => onOpenStockModal('stock-out', row.commodityId)}
              >
                Stock OUT
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className={LINK_BUTTON_CLASS}
            onClick={() => onOpenMovements(row)}
          >
            View movement
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="inventory-filter-row">
        <div className="inventory-search-field">
          <Input
            label="Search"
            size="sm"
            value={filters.search}
            onChange={(e) => onPatchFilters({ search: e.target.value })}
            placeholder="Search commodities by name or code"
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label="Godown"
            size="sm"
            value={filters.storeId}
            onChange={(e) => onPatchFilters({ storeId: String(e.target.value) })}
            options={storeOptions}
            isLoading={godownsLoading}
            loadError={godownsError ? 'Could not load godown options.' : null}
            onRetry={onRetryGodowns}
            emptyMessage="No godowns found"
            searchable
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            label="Stock status"
            size="sm"
            value={filters.stockStatus}
            onChange={(e) =>
              onPatchFilters({
                stockStatus: String(e.target.value) as CommodityRegisterFilters['stockStatus'],
              })
            }
            options={STOCK_STATUS_OPTIONS}
          />
        </div>
      </div>

      <Table<InventoryCommodityRowDto>
        data={rows}
        columns={columns}
        getRowKey={(row) => `${row.fpcId}-${row.commodityId}`}
        isLoading={isLoading}
        loadingState="Loading commodity register…"
        error={isError ? 'Could not load the commodity register.' : undefined}
        emptyState="No commodities found for the selected filters."
        ariaLabel="Commodity inventory register"
        footer={
          <div className="px-1 pt-3">
            <Pagination
              pageNumber={paging.pageNumber}
              pageSize={paging.pageSize}
              totalCount={data?.totalCount ?? 0}
              totalPages={data?.totalPages ?? 1}
              onPageChange={paging.setPage}
              onPageSizeChange={paging.changePageSize}
              isLoading={isLoading}
            />
          </div>
        }
      />
    </>
  );
};
