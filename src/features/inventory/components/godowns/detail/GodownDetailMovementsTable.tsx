import React from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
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
}) => {
  const columns: TableColumn<InventoryMovementDto>[] = [
    { id: 'date', header: 'Date', tone: 'secondary', cell: (m) => formatInventoryShortDate(m.createdAtUtc) },
    { id: 'reference', header: 'Reference', tone: 'strong', cell: (m) => m.referenceNumber || '—' },
    { id: 'item', header: 'Item', cell: (m) => m.itemName },
    {
      id: 'type',
      header: 'Type',
      cell: (m) => <span className={inventoryMovementTone(m.movementType)}>{m.movementLabel}</span>,
    },
    { id: 'quantity', header: 'Quantity', cell: (m) => `${formatInventoryQuantity(m.quantity)} ${m.unit}` },
    { id: 'counterparty', header: 'To / From', tone: 'secondary', cell: resolveCounterparty },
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
  ];

  return (
    <section className="inventory-godown-detail-section" aria-label="Recent stock movements">
      <div className="inventory-section-heading">
        <h2 className="inventory-section-heading__title">Recent stock movements</h2>
        <p className="inventory-section-heading__subtitle">
          Godown-specific transfer and transaction history
        </p>
      </div>

      <Table
        ariaLabel="Recent stock movements"
        data={movements}
        columns={columns}
        getRowKey={(m) => m.id}
        emptyState={<span className="text-secondary">No movements recorded for this godown.</span>}
        containerClassName="inventory-table-card"
        className="inventory-table"
      />
    </section>
  );
};
