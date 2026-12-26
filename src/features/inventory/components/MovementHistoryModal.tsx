import React from 'react';
import { Button, Modal, Pagination } from '../../../shared/components';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import { useGetInventoryMovementsQuery } from '../api/inventoryApi';
import type { InventoryItemType, InventoryMovementKind } from '../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
} from '../utils/inventoryFormat';

interface MovementHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemType?: InventoryItemType;
  itemId?: string;
  storeId?: string;
  movementType?: '' | InventoryMovementKind;
  referenceId?: string;
  title?: string;
  description?: string;
}

export const MovementHistoryModal: React.FC<MovementHistoryModalProps> = ({
  isOpen,
  onClose,
  itemType,
  itemId,
  storeId,
  movementType,
  referenceId,
  title = 'Stock Movement History',
  description = 'All posted stock in, stock out, and transfer records.',
}) => {
  const { pageNumber, pageSize, setPage, changePageSize } = usePaginationState({
    initialPageSize: 20,
  });

  const { data, isLoading, isError, refetch } = useGetInventoryMovementsQuery(
    {
      itemType,
      itemId: itemId || undefined,
      storeId: storeId || undefined,
      movementType,
      referenceId: referenceId || undefined,
      pageNumber,
      pageSize,
    },
    { skip: !isOpen }
  );
  const movements = data?.items ?? [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={description}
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
          Could not load stock movement history.{' '}
          <button type="button" className="inventory-link-button" onClick={() => refetch()}>
            Retry
          </button>
        </p>
      )}
      {!isLoading && !isError && movements.length === 0 && (
        <p className="inventory-empty-state">No stock movements have been posted yet.</p>
      )}
      {!isLoading && !isError && movements.length > 0 && (
        <div className="inventory-table-card">
          <div className="inventory-table-scroll">
            <table className="inventory-table" aria-label={title}>
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Item</th>
                  <th>Movement</th>
                  <th>Quantity</th>
                  <th>Godown</th>
                  <th>Source</th>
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
                    <td className="is-muted">{movement.sourceType || movement.status}</td>
                    <td className="is-muted">{formatInventoryDateTime(movement.createdAtUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-3 pb-3">
            <Pagination
              pageNumber={pageNumber}
              pageSize={pageSize}
              totalCount={data?.totalCount ?? 0}
              totalPages={data?.totalPages ?? 1}
              onPageChange={setPage}
              onPageSizeChange={changePageSize}
              isLoading={isLoading}
            />
          </div>
        </div>
      )}
    </Modal>
  );
};
