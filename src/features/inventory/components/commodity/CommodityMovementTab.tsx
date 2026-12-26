import React from 'react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  Input,
  Pagination,
  Select,
  Table,
  type SelectOption,
  type TableColumn,
} from '../../../../shared/components';
import type { usePaginationState } from '../../../../shared/hooks/usePaginationState';
import type { InventoryMovementDto } from '../../types/inventory.types';
import type { PagedResult } from '../../../../shared/types/pagination.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
  inventoryMovementTone,
} from '../../utils/inventoryFormat';
import type {
  CommodityMovementFilters,
  CommodityTabKey,
} from './CommodityPageTypes';

const MOVEMENT_TYPE_OPTIONS = [
  { value: '', label: 'All movements' },
  { value: 'StockIn', label: 'Stock IN' },
  { value: 'StockOut', label: 'Stock OUT' },
  { value: 'Transfer', label: 'Transfer' },
];

const LINK_BUTTON_CLASS =
  'h-auto min-h-0 px-0 align-baseline text-xs font-semibold text-brand hover:bg-transparent hover:text-brand-hover';

interface CommodityMovementTabProps {
  activeTab: CommodityTabKey;
  data?: PagedResult<InventoryMovementDto>;
  isLoading: boolean;
  isError: boolean;
  movementFilters: CommodityMovementFilters;
  onPatchMovementFilters: (patch: Partial<CommodityMovementFilters>) => void;
  storeId: string;
  onStoreChange: (storeId: string) => void;
  storeOptions: SelectOption[];
  godownsLoading: boolean;
  godownsError: boolean;
  onRetryGodowns: () => void;
  selectedMovementCommodity: { id: string; name: string } | null;
  onClearCommodityFilter: () => void;
  paging: ReturnType<typeof usePaginationState>;
  canUpdate: boolean;
  canCreate: boolean;
  onOpenStockModal: (mode: 'adjust' | 'stock-in' | 'stock-out') => void;
  onOpenTransferRegister: () => void;
  onNewTransfer: () => void;
  onViewMovement: (movement: InventoryMovementDto) => void;
}

export const CommodityMovementTab: React.FC<CommodityMovementTabProps> = ({
  activeTab,
  data,
  isLoading,
  isError,
  movementFilters,
  onPatchMovementFilters,
  storeId,
  onStoreChange,
  storeOptions,
  godownsLoading,
  godownsError,
  onRetryGodowns,
  selectedMovementCommodity,
  onClearCommodityFilter,
  paging,
  canUpdate,
  canCreate,
  onOpenStockModal,
  onOpenTransferRegister,
  onNewTransfer,
  onViewMovement,
}) => {
  const movements = data?.items ?? [];
  const title =
    activeTab === 'stock-in'
      ? 'Stock IN history'
      : activeTab === 'stock-out'
        ? 'Stock OUT history'
        : activeTab === 'transfers'
          ? 'Transfer movement history'
          : 'Movement history';

  const columns: TableColumn<InventoryMovementDto>[] = [
    {
      id: 'reference',
      header: 'Reference',
      tone: 'strong',
      cell: (movement) => movement.referenceNumber,
    },
    { id: 'commodity', header: 'Commodity', cell: (movement) => movement.itemName },
    {
      id: 'movement',
      header: 'Movement',
      cell: (movement) => (
        <span className={inventoryMovementTone(movement.movementType)}>
          {movement.movementLabel}
        </span>
      ),
    },
    {
      id: 'quantity',
      header: 'Quantity',
      cell: (movement) => `${formatInventoryQuantity(movement.quantity)} ${movement.unit}`,
    },
    {
      id: 'godown',
      header: 'Godown',
      tone: 'secondary',
      cell: (movement) => movement.godownLabel,
    },
    {
      id: 'source',
      header: 'Source',
      tone: 'secondary',
      cell: (movement) => movement.sourceType || '—',
    },
    {
      id: 'status',
      header: 'Status',
      cell: (movement) => (
        <Badge variant="success" size="sm">
          {movement.status}
        </Badge>
      ),
    },
    {
      id: 'date',
      header: 'Date',
      tone: 'secondary',
      cell: (movement) => formatInventoryDateTime(movement.createdAtUtc),
    },
    {
      id: 'action',
      header: 'Action',
      cell: (movement) => (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className={LINK_BUTTON_CLASS}
          onClick={() => onViewMovement(movement)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="inventory-toolbar-actions">
        {canUpdate && activeTab === 'stock-in' && (
          <Button type="button" size="sm" onClick={() => onOpenStockModal('stock-in')}>
            Stock IN
          </Button>
        )}
        {canUpdate && activeTab === 'stock-out' && (
          <Button type="button" size="sm" onClick={() => onOpenStockModal('stock-out')}>
            Stock OUT
          </Button>
        )}
        {activeTab === 'transfers' && (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onOpenTransferRegister}>
              Transfer Register
            </Button>
            {canCreate && (
              <Button type="button" size="sm" onClick={onNewTransfer}>
                New Transfer
              </Button>
            )}
          </>
        )}
      </div>

      <Card>
        <div className="inventory-section-heading">
          <CardTitle as="h2" className="inventory-section-heading__title">
            {title}
          </CardTitle>
          <CardDescription className="inventory-section-heading__subtitle mt-1">
            Posted stock movements from inventory ledger. Transfer movements show only posted transfer legs with their destination godown. Use the Transfer Register for pending and completed approval requests.
          </CardDescription>
        </div>

        {activeTab === 'movements' && selectedMovementCommodity && (
          <p className="inventory-modal-note mt-3">
            Showing movements for {selectedMovementCommodity.name}.{' '}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className={LINK_BUTTON_CLASS}
              onClick={onClearCommodityFilter}
            >
              Clear commodity filter
            </Button>
          </p>
        )}

        <div className="inventory-filter-row mt-3">
          <div className="inventory-search-field">
            <Input
              label="Search movements"
              size="sm"
              value={movementFilters.search}
              onChange={(e) => onPatchMovementFilters({ search: e.target.value })}
              placeholder="Search by reference or commodity"
            />
          </div>
          {activeTab === 'movements' && (
            <div className="w-full sm:w-44">
              <Select
                label="Movement type"
                size="sm"
                value={movementFilters.movementType}
                onChange={(e) =>
                  onPatchMovementFilters({
                    movementType: String(e.target.value) as CommodityMovementFilters['movementType'],
                  })
                }
                options={MOVEMENT_TYPE_OPTIONS}
              />
            </div>
          )}
          <div className="w-full sm:w-56">
            <Select
              label="Godown"
              size="sm"
              value={storeId}
              onChange={(e) => onStoreChange(String(e.target.value))}
              options={storeOptions}
              isLoading={godownsLoading}
              loadError={godownsError ? 'Could not load godown options.' : null}
              onRetry={onRetryGodowns}
              emptyMessage="No godowns found"
              searchable
            />
          </div>
        </div>

        <Table<InventoryMovementDto>
          data={movements}
          columns={columns}
          getRowKey={(movement) => movement.id}
          isLoading={isLoading}
          loadingState="Loading stock movements…"
          error={isError ? 'Could not load stock movements.' : undefined}
          emptyState="No stock movements found."
          ariaLabel="Commodity movements table"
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
      </Card>
    </>
  );
};
