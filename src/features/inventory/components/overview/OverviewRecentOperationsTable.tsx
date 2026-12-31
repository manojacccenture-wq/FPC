import React from 'react';
import { Button, Table, type TableColumn } from '../../../../shared/components';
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
  const columns: TableColumn<InventoryMovementDto>[] = [
    { id: 'reference', header: 'Reference', tone: 'strong', cell: (m) => m.referenceNumber },
    { id: 'type', header: 'Type', tone: 'secondary', cell: (m) => inventoryItemTypeLabel(m.itemType) },
    { id: 'item', header: 'Item', cell: (m) => m.itemName },
    {
      id: 'movement',
      header: 'Movement',
      cell: (m) => <span className={inventoryMovementTone(m.movementType)}>{m.movementLabel}</span>,
    },
    {
      id: 'quantity',
      header: 'Quantity',
      cell: (m) => `${formatInventoryQuantity(m.quantity ?? 0)} ${m.unit}`,
    },
    { id: 'godown', header: 'Godown', tone: 'secondary', cell: (m) => m.godownLabel },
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
          onClick={() => onView(m)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="inventory-section-heading">
        <h2 className="inventory-section-heading__title">Recent operations</h2>
        <p className="inventory-section-heading__subtitle">
          View a movement record for audit details
        </p>
      </div>

      <Table
        ariaLabel="Recent inventory operations"
        data={recentOperations}
        columns={columns}
        getRowKey={(m) => m.id}
        isLoading={isLoading}
        loadingState={<span className="text-secondary">Loading recent operations…</span>}
        emptyState={<span className="text-secondary">No stock operations recorded yet.</span>}
        containerClassName="inventory-table-card mt-3"
        className="inventory-table"
      />
    </div>
  );
};
