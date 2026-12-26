import React from 'react';
import { Button } from '../../../../shared/components';
import type { StockTransferRegisterDto } from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';
import {
  transferDomainLabel,
  transferStatusLabel,
  transferStatusPillClass,
} from '../../utils/stockTransferFormat';

interface GodownPendingTransfersSectionProps {
  pendingTransfers?: StockTransferRegisterDto;
  isLoading: boolean;
  isError: boolean;
  onOpenTransfers: () => void;
}

export const GodownPendingTransfersSection: React.FC<GodownPendingTransfersSectionProps> = ({
  pendingTransfers,
  isLoading,
  isError,
  onOpenTransfers,
}) => (
  <section className="inventory-godown-transfers" aria-label="Pending godown transfers">
    <div className="inventory-godown-transfers__header">
      <div>
        <h2 className="inventory-section-heading__title">Pending godown transfers</h2>
        <p className="inventory-section-heading__subtitle">Stock changes only after approval</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onOpenTransfers}>
        Open Stock Transfers
      </Button>
    </div>
    <div className="inventory-table-card">
      <div className="inventory-table-scroll">
        <table className="inventory-table" aria-label="Pending godown transfers">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Item</th>
              <th>Type</th>
              <th>Source</th>
              <th>Destination</th>
              <th>Quantity</th>
              <th>Requested by</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={9} className="inventory-table__empty">
                  Loading pending transfers...
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={9} className="inventory-table__empty">
                  Unable to load pending transfers right now.
                </td>
              </tr>
            ) : (pendingTransfers?.items ?? []).length === 0 ? (
              <tr>
                <td colSpan={9} className="inventory-table__empty">
                  No pending godown transfers awaiting approval.
                </td>
              </tr>
            ) : (
              (pendingTransfers?.items ?? []).map((t) => (
                <tr key={t.id}>
                  <td className="is-strong">{t.referenceNumber}</td>
                  <td>{t.itemName}</td>
                  <td>{transferDomainLabel(t.stockDomain)}</td>
                  <td>{t.fromStoreName}</td>
                  <td>{t.toStoreName}</td>
                  <td>
                    {formatInventoryQuantity(t.quantity)} {t.unit}
                  </td>
                  <td className="is-muted">{t.createdByName || '—'}</td>
                  <td>
                    <span className={`inventory-status ${transferStatusPillClass(t.status)}`}>
                      {transferStatusLabel(t.status)}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="inventory-link-button"
                      onClick={onOpenTransfers}
                    >
                      Review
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
