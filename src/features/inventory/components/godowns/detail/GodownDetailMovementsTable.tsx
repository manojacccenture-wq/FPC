import React from 'react';
import type { InventoryMovementDto } from '../../../types/inventory.types';
import {
  formatInventoryQuantity,
  formatInventoryShortDate,
  inventoryMovementTone,
} from '../../../utils/inventoryFormat';

interface GodownDetailMovementsTableProps {
  movements: InventoryMovementDto[];
  onViewMovement: (movement: InventoryMovementDto) => void;
}

function resolveCounterparty(movement: InventoryMovementDto): string {
  if (movement.movementType === 'Transfer') {
    return movement.godownLabel || movement.toStoreName || movement.fromStoreName || '—';
  }
  return movement.sourceType || movement.godownLabel || '—';
}

export const GodownDetailMovementsTable: React.FC<GodownDetailMovementsTableProps> = ({
  movements,
  onViewMovement,
}) => (
  <section className="inventory-godown-detail-section" aria-label="Recent stock movements">
    <div className="inventory-section-heading">
      <h2 className="inventory-section-heading__title">Recent stock movements</h2>
      <p className="inventory-section-heading__subtitle">
        Godown-specific transfer and transaction history
      </p>
    </div>

    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Recent stock movements">
          <thead>
            <tr>
              <th>Date</th>
              <th>Reference</th>
              <th>Item</th>
              <th>Type</th>
              <th>Quantity</th>
              <th>To / From</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {movements.length === 0 ? (
              <tr>
                <td colSpan={8} className="inventory-table__empty">
                  No movements recorded for this godown.
                </td>
              </tr>
            ) : (
              movements.map((movement) => (
                <tr key={movement.id}>
                  <td className="is-muted">
                    {formatInventoryShortDate(movement.createdAtUtc)}
                  </td>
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
                  <td className="is-muted">{resolveCounterparty(movement)}</td>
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
    </div>
  </section>
);
