import React from 'react';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import type { InventoryGodownDetailDto } from '../../../types/inventory.types';
import { formatPrimaryMovementKpi } from '../../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';

interface GodownDetailKpiGridProps {
  detail?: InventoryGodownDetailDto;
  isLoading: boolean;
  pendingTransfersCount?: number;
  isTransfersLoading?: boolean;
  isTransfersError?: boolean;
}

function formatValuationSubtext(
  value: number | null,
  partial: boolean,
  unvaluedCount: number
): string {
  if (value === null) return 'Valuation not configured';
  if (partial) return `Value ${formatIndianCurrency(value)} · ${unvaluedCount} unvalued`;
  return `Value ${formatIndianCurrency(value)}`;
}

export const GodownDetailKpiGrid: React.FC<GodownDetailKpiGridProps> = ({
  detail,
  isLoading,
  pendingTransfersCount,
  isTransfersLoading = false,
  isTransfersError = false,
}) => {
  if (isLoading || !detail) {
    return (
      <section
        className="inventory-stat-grid"
        aria-label="Godown detail KPIs"
        aria-busy="true"
      >
        {[1, 2, 3, 4].map((slot) => (
          <article key={slot} className="inventory-stat-card inventory-godown-detail-skeleton" />
        ))}
      </section>
    );
  }

  const fpDisplay = formatPrimaryMovementKpi(detail.farmerProductsByUnit);
  const commodityLabel = detail.commodityItemCount === 1 ? 'commodity' : 'commodities';
  const productLabel = detail.farmerProductItemCount === 1 ? 'product' : 'products';

  return (
    <section
      className="inventory-stat-grid"
      aria-label="Godown detail KPIs"
    >
      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Commodity stock</p>
        <p className="inventory-stat-card__value">
          {formatInventoryQuantity(detail.commodityQuantityKg)} kg
        </p>
        <p className="inventory-stat-card__hint">
          {formatValuationSubtext(
            detail.commodityValue,
            detail.commodityValuationPartial,
            detail.commodityUnvaluedCount
          )}
        </p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Farmer products</p>
        <p
          className="inventory-stat-card__value"
          title={
            detail.farmerProductsByUnit.length > 0
              ? fpDisplay.tooltip
              : 'No farmer product stock in this godown'
          }
        >
          {fpDisplay.primaryText}
          {fpDisplay.extraCount > 0 && (
            <span className="inventory-godown-metric__extra">
              {' '}
              +{fpDisplay.extraCount} more {fpDisplay.extraCount === 1 ? 'unit' : 'units'}
            </span>
          )}
        </p>
        <p className="inventory-stat-card__hint">
          {formatValuationSubtext(
            detail.farmerProductValue,
            detail.farmerProductValuationPartial,
            detail.farmerProductUnvaluedCount
          )}
        </p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Stored items</p>
        <p className="inventory-stat-card__value">{detail.totalStoredItems}</p>
        <p className="inventory-stat-card__hint">
          {detail.commodityItemCount} {commodityLabel} · {detail.farmerProductItemCount}{' '}
          {productLabel}
        </p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Pending transfers</p>
        <p
          className={`inventory-stat-card__value${isTransfersError ? ' inventory-godown-kpi-value--muted' : ''}`}
        >
          {isTransfersLoading ? '—' : isTransfersError ? 'Unavailable' : (pendingTransfersCount ?? 0)}
        </p>
        <p className="inventory-stat-card__hint">
          {isTransfersError ? 'Could not load transfers' : 'This godown · awaiting approval'}
        </p>
      </article>
    </section>
  );
};
