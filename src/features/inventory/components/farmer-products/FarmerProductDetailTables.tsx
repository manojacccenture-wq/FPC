import React from 'react';
import { Button, Table, type TableColumn } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type {
  InventoryFarmerProductBatchDto,
  InventoryFarmerProductSupplierDto,
  InventoryItemStockDto,
  InventoryMovementDto,
} from '../../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
} from '../../utils/inventoryFormat';

export const FarmerProductGodownStockSection: React.FC<{
  stocks: InventoryItemStockDto[];
  unit: string;
}> = ({ stocks, unit }) => (
  <section>
    <h3 className="inventory-fp-detail__heading">Godown stock</h3>
    {stocks.length === 0 ? (
      <p className="inventory-modal-note">No stock balances recorded yet.</p>
    ) : (
      <Table
        ariaLabel="Godown stock"
        data={stocks}
        getRowKey={(st) => st.storeId}
        containerClassName="inventory-table-card"
        className="inventory-table"
        columns={[
          {
            id: 'godown',
            header: 'Godown',
            tone: 'strong',
            cell: (st) => (
              <>
                {st.storeName} <span className="text-secondary font-normal">({st.storeCode})</span>
              </>
            ),
          },
          { id: 'onHand', header: 'On hand', cell: (st) => `${formatInventoryQuantity(st.quantityOnHand)} ${unit}` },
          { id: 'reserved', header: 'Reserved', cell: (st) => `${formatInventoryQuantity(st.reservedQuantity)} ${unit}` },
          { id: 'available', header: 'Available', cell: (st) => `${formatInventoryQuantity(st.availableQuantity)} ${unit}` },
        ] satisfies TableColumn<InventoryItemStockDto>[]}
      />
    )}
  </section>
);

export const FarmerProductBatchesSection: React.FC<{
  batches: InventoryFarmerProductBatchDto[];
  onViewLineage: (batch: { rootLotId: string; batchNumber: string }) => void;
}> = ({ batches, onViewLineage }) => (
  <section>
    <h3 className="inventory-fp-detail__heading">Active batches &amp; purchase cost</h3>
    {batches.length === 0 ? (
      <p className="inventory-modal-note">No active batches with remaining stock.</p>
    ) : (
      <Table
        ariaLabel="Active batches and purchase cost"
        data={batches}
        getRowKey={(batch) => batch.batchId}
        containerClassName="inventory-table-card"
        className="inventory-table"
        columns={[
          { id: 'batch', header: 'Batch', tone: 'strong', cell: (batch) => batch.batchNumber || '—' },
          { id: 'godown', header: 'Godown', tone: 'secondary', cell: (batch) => batch.storeName },
          { id: 'supplier', header: 'Supplier', tone: 'secondary', cell: (batch) => batch.supplierName || '—' },
          { id: 'expiry', header: 'Expiry', tone: 'secondary', cell: (batch) => batch.expiryDate || '—' },
          { id: 'remaining', header: 'Remaining', cell: (batch) => `${formatInventoryQuantity(batch.remainingQuantity)} ${batch.unit}` },
          {
            id: 'unitCost',
            header: 'Unit cost (excl. GST)',
            cell: (batch) => (batch.originalUnitCost !== null ? formatIndianCurrency(batch.originalUnitCost) : 'Not configured'),
          },
          {
            id: 'value',
            header: 'Value',
            cell: (batch) =>
              batch.lineValue !== null
                ? formatIndianCurrency(batch.lineValue, { stripZeroDecimals: true })
                : 'Not configured',
          },
          {
            id: 'lineage',
            header: 'Lineage',
            cell: (batch) => (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
                onClick={() =>
                  onViewLineage({
                    rootLotId: batch.rootLotId || batch.batchId,
                    batchNumber: batch.batchNumber,
                  })
                }
              >
                View lineage
              </Button>
            ),
          },
        ] satisfies TableColumn<InventoryFarmerProductBatchDto>[]}
      />
    )}
  </section>
);

export const FarmerProductSuppliersSection: React.FC<{
  suppliers: InventoryFarmerProductSupplierDto[];
}> = ({ suppliers }) => (
  <section>
    <h3 className="inventory-fp-detail__heading">Linked suppliers</h3>
    {suppliers.length === 0 ? (
      <p className="inventory-modal-note">No supplier offers linked.</p>
    ) : (
      <Table
        ariaLabel="Linked suppliers"
        data={suppliers}
        getRowKey={(sup) => `${sup.supplierId}-${sup.supplierSku}`}
        containerClassName="inventory-table-card"
        className="inventory-table"
        columns={[
          { id: 'supplier', header: 'Supplier', tone: 'strong', cell: (sup) => sup.supplierName },
          { id: 'sku', header: 'Supplier SKU', tone: 'secondary', cell: (sup) => sup.supplierSku || '—' },
          { id: 'unitPrice', header: 'Offer unit price', cell: (sup) => formatIndianCurrency(sup.unitPrice) },
          { id: 'preferred', header: 'Preferred', cell: (sup) => (sup.isPreferred ? 'Yes' : 'No') },
        ] satisfies TableColumn<InventoryFarmerProductSupplierDto>[]}
      />
    )}
  </section>
);

export const FarmerProductMovementsSection: React.FC<{
  movements: InventoryMovementDto[];
  onViewAll: () => void;
}> = ({ movements, onViewAll }) => (
  <section>
    <div className="inventory-fp-detail__heading-row">
      <h3 className="inventory-fp-detail__heading">Recent movements (read-only)</h3>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
        onClick={onViewAll}
      >
        View all movements
      </Button>
    </div>
    {movements.length === 0 ? (
      <p className="inventory-modal-note">No movements recorded yet.</p>
    ) : (
      <Table
        ariaLabel="Recent movements"
        data={movements}
        getRowKey={(m) => m.id}
        containerClassName="inventory-table-card"
        className="inventory-table"
        columns={[
          { id: 'reference', header: 'Reference', tone: 'strong', cell: (m) => m.referenceNumber },
          { id: 'movement', header: 'Movement', cell: (m) => m.movementLabel },
          { id: 'quantity', header: 'Quantity', cell: (m) => `${formatInventoryQuantity(m.quantity)} ${m.unit}` },
          { id: 'godown', header: 'Godown', tone: 'secondary', cell: (m) => m.godownLabel },
          { id: 'source', header: 'Source', tone: 'secondary', cell: (m) => m.sourceType },
          { id: 'date', header: 'Date', tone: 'secondary', cell: (m) => formatInventoryDateTime(m.createdAtUtc) },
        ] satisfies TableColumn<InventoryMovementDto>[]}
      />
    )}
  </section>
);
