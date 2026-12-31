import React from 'react';
import { Button, Modal, Pagination, Table, type TableColumn } from '../../../shared/components';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import { useGetInventoryMovementsQuery } from '../api/inventoryApi';
import type {
  InventoryItemType,
  InventoryMovementDto,
  InventoryMovementKind,
} from '../types/inventory.types';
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
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </p>
      )}
      {!isLoading && !isError && movements.length === 0 && (
        <p className="inventory-empty-state">No stock movements have been posted yet.</p>
      )}
      {!isLoading && !isError && movements.length > 0 && (
        <Table
          ariaLabel={title}
          data={movements}
          getRowKey={(movement) => movement.id}
          containerClassName="inventory-table-card"
          className="inventory-table"
          columns={[
            { id: 'reference', header: 'Reference', tone: 'strong', cell: (m) => m.referenceNumber },
            { id: 'item', header: 'Item', cell: (m) => m.itemName },
            { id: 'movement', header: 'Movement', cell: (m) => m.movementLabel },
            { id: 'quantity', header: 'Quantity', cell: (m) => `${formatInventoryQuantity(m.quantity)} ${m.unit}` },
            { id: 'godown', header: 'Godown', tone: 'secondary', cell: (m) => m.godownLabel },
            { id: 'source', header: 'Source', tone: 'secondary', cell: (m) => m.sourceType || m.status },
            { id: 'date', header: 'Date', tone: 'secondary', cell: (m) => formatInventoryDateTime(m.createdAtUtc) },
          ] satisfies TableColumn<InventoryMovementDto>[]}
          footer={
            <div className="px-3 pb-3 pt-2">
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
          }
        />
      )}
    </Modal>
  );
};
