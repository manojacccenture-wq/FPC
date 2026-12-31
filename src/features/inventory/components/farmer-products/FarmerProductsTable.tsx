import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button, Pagination, Table, type TableColumn } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { InventoryFarmerProductRowDto } from '../../types/inventory.types';
import {
  costBasisLabel,
  farmerProductCategoryLabel,
  farmerProductStatusClass,
  farmerProductStatusLabel,
  formatSupplierDisplay,
} from '../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface FarmerProductsTableProps {
  items: ReadonlyArray<InventoryFarmerProductRowDto>;
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  sortBy?: string;
  sortDescending: boolean;
  canViewSupplierReceipts: boolean;
  onSort: (field: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onRetry: () => void;
  onView: (item: InventoryFarmerProductRowDto) => void;
  onOpenMovementHistory: () => void;
  onOpenSupplierReceipts: () => void;
}

export const FarmerProductsTable: React.FC<FarmerProductsTableProps> = ({
  items,
  totalCount,
  pageNumber,
  pageSize,
  totalPages,
  isLoading,
  isError,
  sortBy,
  sortDescending,
  canViewSupplierReceipts,
  onSort,
  onPageChange,
  onPageSizeChange,
  onRetry,
  onView,
  onOpenMovementHistory,
  onOpenSupplierReceipts,
}) => {
  const renderSortIcon = (key: string) => {
    if (sortBy !== key) return null;
    return sortDescending ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />;
  };

  const sortHeader = (key: string, label: string) => (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="h-auto p-0 min-w-0 font-semibold text-inherit hover:bg-transparent gap-1"
      onClick={() => onSort(key)}
    >
      <span>{label}</span>
      {renderSortIcon(key)}
    </Button>
  );

  const columns: TableColumn<InventoryFarmerProductRowDto>[] = [
    {
      id: 'sku',
      header: sortHeader('sku', 'SKU'),
      cell: (item) => <span className="text-secondary inventory-fp-sku">{item.sku}</span>,
    },
    {
      id: 'name',
      header: sortHeader('name', 'Product'),
      cell: (item) => (
        <span className="font-semibold text-primary" title={item.packDescription || undefined}>
          {item.name}
        </span>
      ),
    },
    {
      id: 'category',
      header: sortHeader('category', 'Category'),
      tone: 'secondary',
      cell: (item) => farmerProductCategoryLabel(item.category),
    },
    {
      id: 'available',
      header: sortHeader('available', 'Available'),
      cell: (item) => formatInventoryQuantity(item.availableQuantity),
    },
    {
      id: 'reserved',
      header: sortHeader('reserved', 'Reserved'),
      cell: (item) => formatInventoryQuantity(item.reservedQuantity),
    },
    {
      id: 'unit',
      header: sortHeader('unit', 'Unit'),
      tone: 'secondary',
      cell: (item) => item.unit,
    },
    {
      id: 'purchaseValue',
      header: sortHeader('purchaseValue', 'Purchase value'),
      cell: (item) => (
        <span title={costBasisLabel(item.costBasis)}>
          {item.purchaseValue !== null ? (
            <>
              {formatIndianCurrency(item.purchaseValue, { stripZeroDecimals: true })}
              {item.isPartialCost && <span className="inventory-fp-partial-mark"> *</span>}
            </>
          ) : (
            <span className="text-secondary">Not configured</span>
          )}
        </span>
      ),
    },
    {
      id: 'reorderLevel',
      header: sortHeader('reorderLevel', 'Reorder'),
      cell: (item) =>
        item.reorderLevel !== null ? (
          formatInventoryQuantity(item.reorderLevel)
        ) : (
          <span className="text-secondary">Not configured</span>
        ),
    },
    {
      id: 'supplier',
      header: sortHeader('supplier', 'Supplier'),
      tone: 'secondary',
      cell: (item) => formatSupplierDisplay(item.supplierName, item.supplierCount),
    },
    {
      id: 'status',
      header: sortHeader('status', 'Status'),
      cell: (item) => (
        <span className={`inventory-status ${farmerProductStatusClass(item.stockStatus)}`}>
          {farmerProductStatusLabel(item.stockStatus)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (item) => (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
          onClick={() => onView(item)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="inventory-fp-table-section">
        <div className="inventory-fp-table-heading">
          <h2 className="inventory-section-heading__title">Farmer products register</h2>
          <p className="inventory-section-heading__subtitle">
            {totalCount} {totalCount === 1 ? 'product' : 'products'} · each unit remains separate
          </p>
        </div>

        <Table
          ariaLabel="Farmer products register table"
          data={items}
          columns={columns}
          getRowKey={(item) => `${item.fpcId}-${item.inputProductId}`}
          isLoading={isLoading}
          loadingState={<span>Loading farmer products…</span>}
          error={
            isError ? (
              <span>
                Could not load farmer products.{' '}
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
                  onClick={onRetry}
                >
                  Retry
                </Button>
              </span>
            ) : undefined
          }
          emptyState={<span>No farmer products match the selected filters.</span>}
          containerClassName="inventory-table-card"
          className="inventory-table"
          footer={
            <div className="px-3 pb-3 pt-2">
              <Pagination
                pageNumber={pageNumber}
                pageSize={pageSize}
                totalCount={totalCount}
                totalPages={totalPages}
                onPageChange={onPageChange}
                onPageSizeChange={onPageSizeChange}
                isLoading={isLoading}
              />
            </div>
          }
        />
      </div>

      <div className="inventory-fp-footer">
        <p className="inventory-fp-footer__caption">
          Filtered results: {totalCount} {totalCount === 1 ? 'product' : 'products'}. If no products match, clear filters; each ledger keeps its own unit.
        </p>
        <div className="inventory-fp-footer__actions">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={onOpenMovementHistory}
          >
            Stock movement
          </Button>
          {canViewSupplierReceipts && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="rounded-full"
              onClick={onOpenSupplierReceipts}
            >
              Supplier receipts
            </Button>
          )}
        </div>
      </div>
    </>
  );
};
