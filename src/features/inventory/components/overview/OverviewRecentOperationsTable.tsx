import React from 'react';
import type { InventoryMovementDto } from '../../types/inventory.types';
import {
  formatInventoryQuantity,
  inventoryItemTypeLabel,
  inventoryMovementTone,
} from '../../utils/inventoryFormat';

interface OverviewRecentOperationsTableProps {
  recentOperations: InventoryMovementDto[];
  isLoading: boolean;
  onView: (movement: InventoryMovementDto) => void;
}

export const OverviewRecentOperationsTable: React.FC<OverviewRecentOperationsTableProps> = ({
  recentOperations,
  isLoading,
  onView,
}) => {
  const qty = (value: number | undefined) => formatInventoryQuantity(value ?? 0);

  return (
    <div>
      <div className="inventory-section-heading">
        <h2 className="inventory-section-heading__title">Recent operations</h2>
        <p className="inventory-section-heading__subtitle">
          View a movement record for audit details
        </p>
      </div>

      <div className="inventory-table-card mt-3">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label="Recent inventory operations">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Type</th>
                <th>Item</th>
                <th>Movement</th>
                <th>Quantity</th>
                <th>Godown</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentOperations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="inventory-table__empty">
                    {isLoading ? 'Loading recent operations…' : 'No stock operations recorded yet.'}
                  </td>
                </tr>
              ) : (
                recentOperations.map((movement) => (
                  <tr key={movement.id}>
                    <td className="is-strong">{movement.referenceNumber}</td>
                    <td className="is-muted">{inventoryItemTypeLabel(movement.itemType)}</td>
                    <td>{movement.itemName}</td>
                    <td className={inventoryMovementTone(movement.movementType)}>
                      {movement.movementLabel}
                    </td>
                    <td>
                      {qty(movement.quantity)} {movement.unit}
                    </td>
                    <td className="is-muted">{movement.godownLabel}</td>
                    <td>{movement.status}</td>
                    <td>
                      <button
                        type="button"
                        className="inventory-link-button"
                        onClick={() => onView(movement)}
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
      </div>
    </div>
  );
};
