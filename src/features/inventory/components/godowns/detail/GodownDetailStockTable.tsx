import React from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import type { InventoryGodownStockRowDto } from '../../../types/inventory.types';
import {
  formatInventoryQuantity,
  formatInventoryShortDate,
  inventoryStatusClass,
  inventoryStatusLabel,
} from '../../../utils/inventoryFormat';

interface GodownDetailStockTableProps {
  storeName: string;
  items: InventoryGodownStockRowDto[];
  onViewItem: (row: InventoryGodownStockRowDto) => void;
}

function formatLastMovementCell(row: InventoryGodownStockRowDto): string {
  const dateText = formatInventoryShortDate(row.lastMovementAtUtc, '');
  const ref = row.lastMovementReference?.trim() ?? '';
  if (dateText && ref) return `${dateText} · ${ref}`;
  return dateText || ref || '—';
}

export const GodownDetailStockTable: React.FC<GodownDetailStockTableProps> = ({
  storeName,
  items,
  onViewItem,
}) => {
  const columns: TableColumn<InventoryGodownStockRowDto>[] = [
    { id: 'sku', header: 'SKU', tone: 'secondary', cell: (row) => row.sku },
    { id: 'name', header: 'Item', tone: 'strong', cell: (row) => row.name },
    {
      id: 'itemType',
      header: 'Inventory type',
      cell: (row) => (row.itemType === 'Commodity' ? 'Commodity' : 'Farmer product'),
    },
    {
      id: 'available',
      header: 'Available stock',
      cell: (row) => formatInventoryQuantity(row.availableQuantity),
    },
    { id: 'unit', header: 'Unit', cell: (row) => row.unit },
    {
      id: 'value',
      header: 'Value',
      cell: (row) =>
        row.value === null ? (
          <span className="text-secondary">Not configured</span>
        ) : (
          `${formatIndianCurrency(row.value)}${row.isPartialValue ? ' (partial)' : ''}`
        ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <span className={`inventory-status ${inventoryStatusClass(row.status)}`}>
          {inventoryStatusLabel(row.status)}
        </span>
      ),
    },
    { id: 'lastMovement', header: 'Last movement', tone: 'secondary', cell: formatLastMovementCell },
    {
      id: 'action',
      header: 'Action',
      cell: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
          onClick={() => onViewItem(row)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <section className="inventory-godown-detail-section" aria-label={`Stock stored at ${storeName}`}>
      <div className="inventory-section-heading">
        <h2 className="inventory-section-heading__title">Stock stored at {storeName}</h2>
        <p className="inventory-section-heading__subtitle">
          Current balances by inventory type
        </p>
      </div>

      <Table
        ariaLabel={`Stock stored at ${storeName}`}
        data={items}
        columns={columns}
        getRowKey={(row) => `${row.itemType}-${row.itemId}-${row.unit}`}
        emptyState={<span className="text-secondary">No stock stored in this godown.</span>}
        containerClassName="inventory-table-card"
        className="inventory-table"
      />
    </section>
  );
};
