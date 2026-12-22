import React from 'react';
import { Button, Modal } from '../../../shared/components';
import { useGetInventoryMovementsQuery } from '../api/inventoryApi';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
} from '../utils/inventoryFormat';

interface MovementHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MovementHistoryModal: React.FC<MovementHistoryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { data, isLoading, isError } = useGetInventoryMovementsQuery(
    { pageNumber: 1, pageSize: 50 },
    { skip: !isOpen }
  );
  const movements = data?.items ?? [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Stock Movement History"
      description="All posted stock in, stock out, and transfer records."
      size="2xl"
      showCloseButton
      footer={
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {isLoading && <p className="inventory-empty-state">Loading stock movements…</p>}
      {isError && (
        <p className="inventory-form-error" role="alert">
          Could not load stock movement history.
        </p>
      )}
      {!isLoading && !isError && movements.length === 0 && (
        <p className="inventory-empty-state">No stock movements have been posted yet.</p>
      )}
      {!isLoading && !isError && movements.length > 0 && (
        <div className="inventory-table-card">
          <div className="inventory-table-scroll">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Item</th>
                  <th>Movement</th>
                  <th>Quantity</th>
                  <th>Godown</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="is-strong">{movement.referenceNumber}</td>
                    <td>{movement.itemName}</td>
                    <td>{movement.movementLabel}</td>
                    <td>
                      {formatInventoryQuantity(movement.quantity)} {movement.unit}
                    </td>
                    <td className="is-muted">{movement.godownLabel}</td>
                    <td>{movement.status}</td>
                    <td className="is-muted">{formatInventoryDateTime(movement.createdAtUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
};
