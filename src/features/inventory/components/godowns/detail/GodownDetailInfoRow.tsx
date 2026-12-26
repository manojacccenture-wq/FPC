import React from 'react';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import type { InventoryGodownDetailDto } from '../../../types/inventory.types';
import {
  formatInventoryDateTime,
  formatStoreTypeLabel,
} from '../../../utils/inventoryFormat';

interface GodownDetailInfoRowProps {
  detail: InventoryGodownDetailDto;
}

function formatValueText(
  value: number | null,
  partial: boolean,
  unvaluedCount: number
): string {
  if (value === null) return 'Not configured';
  if (partial) {
    return `${formatIndianCurrency(value)} (partial · ${unvaluedCount} unvalued)`;
  }
  return formatIndianCurrency(value);
}

export const GodownDetailInfoRow: React.FC<GodownDetailInfoRowProps> = ({ detail }) => {
  const locationParts = [formatStoreTypeLabel(detail.storeType), detail.district]
    .filter(Boolean)
    .join(', ');
  const auditText = detail.lastAuditAtUtc
    ? `${formatInventoryDateTime(detail.lastAuditAtUtc)}${
        detail.lastAuditStatus ? ` · ${detail.lastAuditStatus}` : ''
      }`
    : detail.lastAuditStatus || 'Not configured';

  return (
    <section className="inventory-grid-two" aria-label="Godown operational overview">
      <article className="inventory-panel">
        <h2 className="inventory-panel__title">Godown information</h2>
        <p className="inventory-panel__subtitle">Operational overview</p>

        <dl className="inventory-godown-info-list">
          <div className="inventory-godown-info-row">
            <dt>Location</dt>
            <dd>{locationParts || '—'}</dd>
          </div>
          <div className="inventory-godown-info-row">
            <dt>Manager</dt>
            <dd>
              {detail.managerName || '—'}
              <span className="inventory-godown-info-sep">Status</span>
              {detail.status}
            </dd>
          </div>
          <div className="inventory-godown-info-row">
            <dt>Last audit</dt>
            <dd className="is-muted">{auditText}</dd>
          </div>
        </dl>
      </article>

      <article className="inventory-panel">
        <h2 className="inventory-panel__title">Inventory value by type</h2>
        <p className="inventory-panel__subtitle">Separate valuation</p>

        <div className="inventory-godown-value-list">
          <p className="inventory-godown-value-row">
            <span className="inventory-godown-value-row__label">Commodity</span>
            <span
              className={`inventory-godown-value-row__amount${detail.commodityValue === null ? ' is-muted' : ''}`}
            >
              {formatValueText(
                detail.commodityValue,
                detail.commodityValuationPartial,
                detail.commodityUnvaluedCount
              )}
            </span>
          </p>
          <p className="inventory-godown-value-row">
            <span className="inventory-godown-value-row__label">Farmer products</span>
            <span
              className={`inventory-godown-value-row__amount${detail.farmerProductValue === null ? ' is-muted' : ''}`}
            >
              {formatValueText(
                detail.farmerProductValue,
                detail.farmerProductValuationPartial,
                detail.farmerProductUnvaluedCount
              )}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
};
