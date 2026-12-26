import React from 'react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Pagination,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { usePaginationState } from '../../../../shared/hooks/usePaginationState';
import type {
  InventoryCommodityRegisterDto,
  InventoryCommodityRowDto,
} from '../../types/inventory.types';
import {
  formatInventoryQuantity,
  inventoryStatusBadgeVariant,
  inventoryStatusLabel,
} from '../../utils/inventoryFormat';

const LINK_BUTTON_CLASS =
  'h-auto min-h-0 px-0 text-xs font-semibold text-brand hover:bg-transparent hover:text-brand-hover';

interface CommoditySettingsTabProps {
  kind: 'valuation' | 'reorder';
  data?: InventoryCommodityRegisterDto;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  paging: ReturnType<typeof usePaginationState>;
  canUpdate: boolean;
  onEditSettings: (row: InventoryCommodityRowDto) => void;
}

export const CommoditySettingsTab: React.FC<CommoditySettingsTabProps> = ({
  kind,
  data,
  isLoading,
  isError,
  onRetry,
  paging,
  canUpdate,
  onEditSettings,
}) => {
  const valuationRows = data?.items ?? [];

  const columns: TableColumn<InventoryCommodityRowDto>[] = [
    { id: 'name', header: 'Commodity', tone: 'strong', cell: (row) => row.name },
    { id: 'code', header: 'Code', tone: 'secondary', cell: (row) => row.code },
    {
      id: 'onHand',
      header: 'On Hand (kg)',
      cell: (row) => formatInventoryQuantity(row.onHandQuantity),
    },
    {
      id: 'available',
      header: 'Available (kg)',
      cell: (row) => formatInventoryQuantity(row.availableQuantity),
    },
    {
      id: 'setting',
      header: kind === 'valuation' ? 'Valuation Rate (₹/kg)' : 'Reorder Level (kg)',
      cell: (row) =>
        kind === 'valuation'
          ? row.valuationRatePerKg != null
            ? formatIndianCurrency(row.valuationRatePerKg)
            : 'Not configured'
          : row.reorderLevelKg != null
            ? formatInventoryQuantity(row.reorderLevelKg)
            : 'Not configured',
    },
    {
      id: 'valueOrStatus',
      header: kind === 'valuation' ? 'Stock Value (₹)' : 'Status',
      cell: (row) =>
        kind === 'valuation' ? (
          row.stockValue != null ? (
            formatIndianCurrency(row.stockValue, { stripZeroDecimals: true })
          ) : (
            'Not configured'
          )
        ) : (
          <Badge variant={inventoryStatusBadgeVariant(row.stockStatus)} size="sm">
            {inventoryStatusLabel(row.stockStatus)}
          </Badge>
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) =>
        canUpdate ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className={LINK_BUTTON_CLASS}
            onClick={() => onEditSettings(row)}
          >
            Edit settings
          </Button>
        ) : (
          '—'
        ),
      tone: canUpdate ? 'primary' : 'secondary',
    },
  ];

  return (
    <Card>
      <div className="inventory-section-heading">
        <CardTitle as="h2" className="inventory-section-heading__title">
          {kind === 'valuation' ? 'Valuation settings' : 'Reorder level settings'}
        </CardTitle>
        <CardDescription className="inventory-section-heading__subtitle mt-1">
          {kind === 'valuation'
            ? 'Fixed valuation rate per kg in INR. Missing rates are shown as Not configured and are never treated as zero.'
            : 'Low stock is flagged when available quantity is at or below the configured reorder level.'}
        </CardDescription>
      </div>
      <Table<InventoryCommodityRowDto>
        data={valuationRows}
        columns={columns}
        getRowKey={(row) => row.commodityId}
        isLoading={isLoading}
        loadingState="Loading commodities…"
        error={
          isError ? (
            <>
              Could not load commodities.{' '}
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className={LINK_BUTTON_CLASS}
                onClick={onRetry}
              >
                Retry
              </Button>
            </>
          ) : undefined
        }
        emptyState="No commodities found."
        ariaLabel="Commodity settings table"
        containerClassName="mt-3"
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
      {!canUpdate && (
        <p className="inventory-modal-note mt-3">
          Read-only view. Settings changes require inventory update permission.
        </p>
      )}
    </Card>
  );
};
