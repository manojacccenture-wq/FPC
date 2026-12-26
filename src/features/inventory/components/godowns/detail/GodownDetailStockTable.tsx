import React from 'react';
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
}) => (
  <section className="inventory-godown-detail-section" aria-label={`Stock stored at ${storeName}`}>
    <div className="inventory-section-heading">
      <h2 className="inventory-section-heading__title">Stock stored at {storeName}</h2>
      <p className="inventory-section-heading__subtitle">
        Current balances by inventory type
      </p>
    </div>

    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label={`Stock stored at ${storeName}`}>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Item</th>
              <th>Inventory type</th>
              <th>Available stock</th>
              <th>Unit</th>
              <th>Value</th>
              <th>Status</th>
              <th>Last movement</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={9} className="inventory-table__empty">
                  No stock stored in this godown.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={`${row.itemType}-${row.itemId}-${row.unit}`}>
                  <td className="is-muted">{row.sku}</td>
                  <td className="is-strong">{row.name}</td>
                  <td>{row.itemType === 'Commodity' ? 'Commodity' : 'Farmer product'}</td>
                  <td>{formatInventoryQuantity(row.availableQuantity)}</td>
                  <td>{row.unit}</td>
                  <td className={row.value === null ? 'is-muted' : undefined}>
                    {row.value === null
                      ? 'Not configured'
                      : `${formatIndianCurrency(row.value)}${row.isPartialValue ? ' (partial)' : ''}`}
                  </td>
                  <td>
                    <span className={`inventory-status ${inventoryStatusClass(row.status)}`}>
                      {inventoryStatusLabel(row.status)}
                    </span>
                  </td>
                  <td className="is-muted">{formatLastMovementCell(row)}</td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={() => onViewItem(row)}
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
