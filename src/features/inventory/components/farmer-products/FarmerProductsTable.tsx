import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Pagination } from '../../../../shared/components';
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

const SORTABLE_COLUMNS: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'sku', label: 'SKU' },
  { key: 'name', label: 'Product' },
  { key: 'category', label: 'Category' },
  { key: 'available', label: 'Available' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'unit', label: 'Unit' },
  { key: 'purchaseValue', label: 'Purchase value' },
  { key: 'reorderLevel', label: 'Reorder' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'status', label: 'Status' },
];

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

  return (
    <>
      <div className="inventory-fp-table-section">
        <div className="inventory-fp-table-heading">
          <h2 className="inventory-section-heading__title">Farmer products register</h2>
          <p className="inventory-section-heading__subtitle">
            {totalCount} {totalCount === 1 ? 'product' : 'products'} · each unit remains separate
          </p>
        </div>

        <div className="inventory-table-card">
          <div className="inventory-table-scroll">
            <table className="inventory-table" aria-label="Farmer products register table">
              <thead>
                <tr>
                  {SORTABLE_COLUMNS.map((col) => (
                    <th key={col.key}>
                      <button
                        type="button"
                        className="inventory-sort-button"
                        onClick={() => onSort(col.key)}
                      >
                        <span>{col.label}</span>
                        {renderSortIcon(col.key)}
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={11} className="inventory-table__empty">
                      Loading farmer products…
                    </td>
                  </tr>
                ) : isError ? (
                  <tr>
                    <td colSpan={11} className="inventory-table__empty">
                      Could not load farmer products.{' '}
                      <button type="button" className="inventory-link-button" onClick={onRetry}>
                        Retry
                      </button>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="inventory-table__empty">
                      No farmer products match the selected filters.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={`${item.fpcId}-${item.inputProductId}`}>
                      <td className="is-muted inventory-fp-sku">{item.sku}</td>
                      <td className="is-strong" title={item.packDescription || undefined}>
                        {item.name}
                      </td>
                      <td className="is-muted">{farmerProductCategoryLabel(item.category)}</td>
                      <td>{formatInventoryQuantity(item.availableQuantity)}</td>
                      <td>{formatInventoryQuantity(item.reservedQuantity)}</td>
                      <td className="is-muted">{item.unit}</td>
                      <td title={costBasisLabel(item.costBasis)}>
                        {item.purchaseValue !== null
                          ? (
                              <>
                                {formatIndianCurrency(item.purchaseValue, { stripZeroDecimals: true })}
                                {item.isPartialCost && <span className="inventory-fp-partial-mark"> *</span>}
                              </>
                            )
                          : <span className="is-muted">Not configured</span>}
                      </td>
                      <td>
                        {item.reorderLevel !== null
                          ? formatInventoryQuantity(item.reorderLevel)
                          : <span className="is-muted">Not configured</span>}
                      </td>
                      <td className="is-muted">
                        {formatSupplierDisplay(item.supplierName, item.supplierCount)}
                      </td>
                      <td>
                        <span className={`inventory-status ${farmerProductStatusClass(item.stockStatus)}`}>
                          {farmerProductStatusLabel(item.stockStatus)}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="inventory-link-button"
                          onClick={() => onView(item)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-3 pb-3">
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
        </div>
      </div>

      <div className="inventory-fp-footer">
        <p className="inventory-fp-footer__caption">
          Filtered results: {totalCount} {totalCount === 1 ? 'product' : 'products'}. If no products match, clear filters; each ledger keeps its own unit.
        </p>
        <div className="inventory-fp-footer__actions">
          <button
            type="button"
            className="inventory-pill-button is-soft"
            onClick={onOpenMovementHistory}
          >
            Stock movement
          </button>
          {canViewSupplierReceipts && (
            <button
              type="button"
              className="inventory-pill-button is-solid"
              onClick={onOpenSupplierReceipts}
            >
              Supplier receipts
            </button>
          )}
        </div>
      </div>
    </>
  );
};
