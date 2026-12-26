import React, { useState } from 'react';
import { Button } from '../../../../../shared/components';
import { useGetInventoryMovementsQuery } from '../../../api/inventoryApi';
import type { InventoryMovementDto } from '../../../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
  inventoryMovementTone,
} from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownMovementHistoryTabPanel: React.FC<
  StoreTabPanelProps & { onViewMovement: (movement: InventoryMovementDto) => void }
> = ({ storeId, onViewMovement }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryMovementsQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });

  const rows = data?.items ?? [];

  if (isLoading) {
    return <p className="inventory-empty-state">Loading movement history...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load movement history.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Movement history for this godown">
          <thead>
            <tr>
              <th>Date &amp; Time</th>
              <th>Reference</th>
              <th>Item</th>
              <th>Type</th>
              <th>Quantity</th>
              <th>Source / Route</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="inventory-table__empty">
                  No movements recorded for this godown.
                </td>
              </tr>
            ) : (
              rows.map((movement) => (
                <tr key={movement.id}>
                  <td className="is-muted">{formatInventoryDateTime(movement.createdAtUtc)}</td>
                  <td className="is-strong">{movement.referenceNumber || '—'}</td>
                  <td>{movement.itemName}</td>
                  <td>
                    <span className={inventoryMovementTone(movement.movementType)}>
                      {movement.movementLabel}
                    </span>
                  </td>
                  <td>
                    {formatInventoryQuantity(movement.quantity)} {movement.unit}
                  </td>
                  <td className="is-muted">{movement.sourceType || movement.godownLabel || '—'}</td>
                  <td>{movement.status}</td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={() => onViewMovement(movement)}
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
