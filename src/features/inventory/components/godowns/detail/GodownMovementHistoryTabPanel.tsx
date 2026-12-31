import React, { useState } from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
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
    <Table
      ariaLabel="Movement history for this godown"
      data={rows}
      getRowKey={(movement) => movement.id}
      emptyState={<span className="text-secondary">No movements recorded for this godown.</span>}
      containerClassName="inventory-table-card"
      className="inventory-table"
      columns={[
        { id: 'date', header: 'Date & Time', tone: 'secondary', cell: (m) => formatInventoryDateTime(m.createdAtUtc) },
        { id: 'reference', header: 'Reference', tone: 'strong', cell: (m) => m.referenceNumber || '—' },
        { id: 'item', header: 'Item', cell: (m) => m.itemName },
        {
          id: 'type',
          header: 'Type',
          cell: (m) => <span className={inventoryMovementTone(m.movementType)}>{m.movementLabel}</span>,
        },
        { id: 'quantity', header: 'Quantity', cell: (m) => `${formatInventoryQuantity(m.quantity)} ${m.unit}` },
        { id: 'source', header: 'Source / Route', tone: 'secondary', cell: (m) => m.sourceType || m.godownLabel || '—' },
        { id: 'status', header: 'Status', cell: (m) => m.status },
        {
          id: 'action',
          header: 'Action',
          cell: (m) => (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
              onClick={() => onViewMovement(m)}
            >
              View
            </Button>
          ),
        },
      ] satisfies TableColumn<InventoryMovementDto>[]}
      footer={
        <GodownTabPagination
          pageNumber={data?.pageNumber}
          totalPages={data?.totalPages}
          hasPreviousPage={data?.hasPreviousPage}
          hasNextPage={data?.hasNextPage}
          onPrevious={() => setPageNumber((p) => Math.max(1, p - 1))}
          onNext={() => setPageNumber((p) => p + 1)}
        />
      }
    />
  );
};
