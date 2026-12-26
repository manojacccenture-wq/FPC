import React, { useState } from 'react';
import { Button } from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import { useGetInventoryFarmerProductsQuery } from '../../../api/inventoryApi';
import {
  farmerProductCategoryLabel,
  farmerProductStatusClass,
  farmerProductStatusLabel,
  formatUnitDisplay,
} from '../../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownFarmerProductsTabPanel: React.FC<
  StoreTabPanelProps & { onViewProduct: (inputProductId: string) => void }
> = ({ storeId, onViewProduct }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryFarmerProductsQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });

  const rows = (data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );

  if (isLoading) {
    return <p className="inventory-empty-state">Loading farmer products stock...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load farmer products stock.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Farmer product stock in this godown">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product</th>
              <th>Category</th>
              <th>Available</th>
              <th>Reserved</th>
              <th>Purchase value</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="inventory-table__empty">
                  No farmer product stock stored in this godown.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.inputProductId}>
                  <td className="is-muted">{row.sku}</td>
                  <td className="is-strong">{row.name}</td>
                  <td>{farmerProductCategoryLabel(row.category)}</td>
                  <td className="is-strong">
                    {formatInventoryQuantity(row.availableQuantity)}{' '}
                    {formatUnitDisplay(row.unit, row.availableQuantity)}
                  </td>
                  <td>
                    {formatInventoryQuantity(row.reservedQuantity)}{' '}
                    {formatUnitDisplay(row.unit, row.reservedQuantity)}
                  </td>
                  <td className={row.purchaseValue === null ? 'is-muted' : undefined}>
                    {row.purchaseValue === null
                      ? 'Not configured'
                      : `${formatIndianCurrency(row.purchaseValue)}${row.isPartialCost ? ' (partial)' : ''}`}
                  </td>
                  <td>
                    <span className={`inventory-status ${farmerProductStatusClass(row.stockStatus)}`}>
                      {farmerProductStatusLabel(row.stockStatus)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={() => onViewProduct(row.inputProductId)}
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
      <GodownTabPagination
        pageNumber={data?.pageNumber}
        totalPages={data?.totalPages}
        hasPreviousPage={data?.hasPreviousPage}
        hasNextPage={data?.hasNextPage}
        onPrevious={() => setPageNumber((p) => Math.max(1, p - 1))}
        onNext={() => setPageNumber((p) => p + 1)}
      />
    </div>
  );
};
