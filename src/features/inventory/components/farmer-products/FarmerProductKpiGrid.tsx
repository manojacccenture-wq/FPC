import React from 'react';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { InventoryFarmerProductSummaryDto } from '../../types/inventory.types';
import { formatPrimaryMovementKpi } from '../../utils/farmerProductFormat';

interface FarmerProductKpiGridProps {
  summary?: InventoryFarmerProductSummaryDto;
  isLoading: boolean;
}

export const FarmerProductKpiGrid: React.FC<FarmerProductKpiGridProps> = ({
  summary,
  isLoading,
}) => {
  const inKpi = formatPrimaryMovementKpi(summary?.stockInByUnit ?? []);
  const outKpi = formatPrimaryMovementKpi(summary?.stockOutByUnit ?? []);

  const periodSuffix = summary?.isCustomDateRange
    ? ` (${summary.periodLabel})`
    : ' today';

  const lowStockValue = (() => {
    if (isLoading || !summary) return '--';
    if (summary.reorderConfiguredCount === 0 && summary.totalProducts > 0) {
      return 'Not configured';
    }
    return `${summary.lowStockCount} ${summary.lowStockCount === 1 ? 'product' : 'products'}`;
  })();

  const lowStockHint = (() => {
    if (!summary) return 'Unit-aware';
    if (summary.reorderConfiguredCount === 0 && summary.totalProducts > 0) {
      return 'Set reorder levels';
    }
    if (summary.reorderNotConfiguredCount > 0) {
      return `${summary.reorderNotConfiguredCount} unconfigured`;
    }
    return 'Unit-aware';
  })();

  const inventoryValueDisplay = (() => {
    if (isLoading || !summary) return '--';
    if (summary.totalInventoryValue === null) return 'Not configured';
    return formatIndianCurrency(summary.totalInventoryValue, { stripZeroDecimals: true });
  })();

  const inventoryValueHint = (() => {
    if (!summary) return 'Unit-aware';
    if (summary.totalInventoryValue === null) return 'No batch cost set';
    if (summary.valuationPartial) {
      return `Partial · ${summary.unconfiguredValuationCount} unvalued`;
    }
    return 'Unit-aware';
  })();

  return (
    <section
      className="inventory-stat-grid inventory-stat-grid--six"
      aria-label="Farmer products inventory KPIs"
    >
      <div className="inventory-stat-card">
        <p className="inventory-stat-card__label">Total products</p>
        <p className="inventory-stat-card__value">{isLoading ? '--' : summary?.totalProducts ?? 0}</p>
        <p className="inventory-stat-card__hint">Unit-aware</p>
      </div>

      <div className="inventory-stat-card">
        <p className="inventory-stat-card__label">Low stock</p>
        <p className={`inventory-stat-card__value${lowStockValue === 'Not configured' ? ' inventory-stat-card__value--muted' : ''}`}>
          {lowStockValue}
        </p>
        <p className="inventory-stat-card__hint">{lowStockHint}</p>
      </div>

      <div className="inventory-stat-card">
        <p className="inventory-stat-card__label">Pending receipts</p>
        <p className="inventory-stat-card__value">
          {isLoading ? '--' : summary?.pendingReceiptsCount ?? 0}
        </p>
        <p className="inventory-stat-card__hint">Unit-aware</p>
      </div>

      <div className="inventory-stat-card" title={inKpi.tooltip}>
        <p className="inventory-stat-card__label">Stock IN{periodSuffix}</p>
        <p className="inventory-stat-card__value">{isLoading ? '--' : inKpi.primaryText}</p>
        <p className="inventory-stat-card__hint">
          {inKpi.extraCount > 0
            ? `+${inKpi.extraCount} more ${inKpi.extraCount === 1 ? 'unit' : 'units'}`
            : 'Unit-aware'}
        </p>
      </div>

      <div className="inventory-stat-card" title={outKpi.tooltip}>
        <p className="inventory-stat-card__label">Stock OUT{periodSuffix}</p>
        <p className="inventory-stat-card__value">{isLoading ? '--' : outKpi.primaryText}</p>
        <p className="inventory-stat-card__hint">
          {outKpi.extraCount > 0
            ? `+${outKpi.extraCount} more ${outKpi.extraCount === 1 ? 'unit' : 'units'}`
            : 'Unit-aware'}
        </p>
      </div>

      <div className="inventory-stat-card">
        <p className="inventory-stat-card__label">Inventory value</p>
        <p
          className={`inventory-stat-card__value${inventoryValueDisplay === 'Not configured' ? ' inventory-stat-card__value--muted' : ''}`}
        >
          {inventoryValueDisplay}
        </p>
        <p className="inventory-stat-card__hint">{inventoryValueHint}</p>
      </div>
    </section>
  );
};
