import React, { useState } from 'react';
import { Button } from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import { useGetInventoryCommoditiesQuery } from '../../../api/inventoryApi';
import {
  formatInventoryQuantity,
  inventoryStatusClass,
  inventoryStatusLabel,
} from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownCommodityTabPanel: React.FC<
  StoreTabPanelProps & { onViewCommodity: (commodityId: string, name: string) => void }
> = ({ storeId, onViewCommodity }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryCommoditiesQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });

  const rows = (data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );

  if (isLoading) {
    return <p className="inventory-empty-state">Loading commodity stock...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load commodity stock.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Commodity stock in this godown">
          <thead>
            <tr>
              <th>Code</th>
              <th>Commodity</th>
              <th>On hand</th>
              <th>Reserved</th>
              <th>Available</th>
              <th>Stock value</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="inventory-table__empty">
                  No commodity stock stored in this godown.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.commodityId}>
                  <td className="is-muted">{row.code}</td>
                  <td className="is-strong">{row.name}</td>
                  <td>{formatInventoryQuantity(row.onHandQuantity)} kg</td>
                  <td>{formatInventoryQuantity(row.reservedQuantity)} kg</td>
                  <td className="is-strong">{formatInventoryQuantity(row.availableQuantity)} kg</td>
                  <td className={row.stockValue === null ? 'is-muted' : undefined}>
                    {row.stockValue === null ? 'Not configured' : formatIndianCurrency(row.stockValue)}
                  </td>
                  <td>
                    <span className={`inventory-status ${inventoryStatusClass(row.stockStatus)}`}>
                      {inventoryStatusLabel(row.stockStatus)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={() => onViewCommodity(row.commodityId, row.name)}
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
