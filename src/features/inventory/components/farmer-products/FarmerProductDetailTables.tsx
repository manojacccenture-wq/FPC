import React from 'react';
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
      <div className="inventory-table-card">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label="Godown stock">
            <thead>
              <tr>
                <th>Godown</th>
                <th>On hand</th>
                <th>Reserved</th>
                <th>Available</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((st) => (
                <tr key={st.storeId}>
                  <td className="is-strong">
                    {st.storeName} <span className="is-muted">({st.storeCode})</span>
                  </td>
                  <td>
                    {formatInventoryQuantity(st.quantityOnHand)} {unit}
                  </td>
                  <td>
                    {formatInventoryQuantity(st.reservedQuantity)} {unit}
                  </td>
                  <td>
                    {formatInventoryQuantity(st.availableQuantity)} {unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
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
      <div className="inventory-table-card">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label="Active batches and purchase cost">
            <thead>
              <tr>
                <th>Batch</th>
                <th>Godown</th>
                <th>Supplier</th>
                <th>Expiry</th>
                <th>Remaining</th>
                <th>Unit cost (excl. GST)</th>
                <th>Value</th>
                <th>Lineage</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.batchId}>
                  <td className="is-strong">{batch.batchNumber || '—'}</td>
                  <td className="is-muted">{batch.storeName}</td>
                  <td className="is-muted">{batch.supplierName || '—'}</td>
                  <td className="is-muted">{batch.expiryDate || '—'}</td>
                  <td>
                    {formatInventoryQuantity(batch.remainingQuantity)} {batch.unit}
                  </td>
                  <td>
                    {batch.originalUnitCost !== null
                      ? formatIndianCurrency(batch.originalUnitCost)
                      : 'Not configured'}
                  </td>
                  <td>
                    {batch.lineValue !== null
                      ? formatIndianCurrency(batch.lineValue, { stripZeroDecimals: true })
                      : 'Not configured'}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={() =>
                        onViewLineage({
                          rootLotId: batch.rootLotId || batch.batchId,
                          batchNumber: batch.batchNumber,
                        })
                      }
                    >
                      View lineage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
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
      <div className="inventory-table-card">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label="Linked suppliers">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Supplier SKU</th>
                <th>Offer unit price</th>
                <th>Preferred</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((sup) => (
                <tr key={`${sup.supplierId}-${sup.supplierSku}`}>
                  <td className="is-strong">{sup.supplierName}</td>
                  <td className="is-muted">{sup.supplierSku || '—'}</td>
                  <td>{formatIndianCurrency(sup.unitPrice)}</td>
                  <td>{sup.isPreferred ? 'Yes' : 'No'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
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
      <button type="button" className="inventory-link-button" onClick={onViewAll}>
        View all movements
      </button>
    </div>
    {movements.length === 0 ? (
      <p className="inventory-modal-note">No movements recorded yet.</p>
    ) : (
      <div className="inventory-table-card">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label="Recent movements">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Movement</th>
                <th>Quantity</th>
                <th>Godown</th>
                <th>Source</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="is-strong">{m.referenceNumber}</td>
                  <td>{m.movementLabel}</td>
                  <td>
                    {formatInventoryQuantity(m.quantity)} {m.unit}
                  </td>
                  <td className="is-muted">{m.godownLabel}</td>
                  <td className="is-muted">{m.sourceType}</td>
                  <td className="is-muted">{formatInventoryDateTime(m.createdAtUtc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </section>
);
