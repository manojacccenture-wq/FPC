import React from 'react';
import { StatCard } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type {
  InventoryCommoditySummaryDto,
  InventoryOverviewDto,
} from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface CommodityKpiGridProps {
  summary?: InventoryCommoditySummaryDto;
  overview?: InventoryOverviewDto;
  isLoading: boolean;
}

export const CommodityKpiGrid: React.FC<CommodityKpiGridProps> = ({
  summary,
  overview,
  isLoading,
}) => {
  const kpiValue = (value: string) => (isLoading ? '--' : value);
  const stockValueLabel =
    summary == null
      ? '--'
      : summary.valuationConfiguredCount === 0
        ? 'Not configured'
        : formatIndianCurrency(summary.totalStockValue, { stripZeroDecimals: true });
  const stockValueHint =
    summary == null
      ? 'No commodities'
      : summary.valuationConfiguredCount === 0
        ? 'No valuation rate configured'
        : `${summary.valuationPartial || summary.valuationNotConfiguredCount > 0 ? 'Partial · ' : ''}${summary.valuationNotConfiguredCount} without rate`;

  return (
    <div
      className="inventory-stat-grid inventory-stat-grid--six"
      aria-label="Commodity inventory KPIs"
    >
      <StatCard
        className="inventory-stat-card"
        label="Total commodities"
        value={kpiValue(String(summary?.totalCommodities ?? 0))}
        hint={
          summary
            ? `${summary.inStockCount} in stock · ${summary.outOfStockCount} out of stock`
            : 'No data'
        }
      />
      <StatCard
        className="inventory-stat-card"
        label="On hand"
        value={kpiValue(`${formatInventoryQuantity(summary?.totalOnHandKg ?? 0)} kg`)}
        hint="Physical stock across godowns"
      />
      <StatCard
        className="inventory-stat-card"
        label="Reserved"
        value={kpiValue(`${formatInventoryQuantity(summary?.totalReservedKg ?? 0)} kg`)}
        hint={`${overview?.activeReservationCount ?? 0} active reservations`}
      />
      <StatCard
        className="inventory-stat-card"
        label="Available"
        value={kpiValue(`${formatInventoryQuantity(summary?.totalAvailableKg ?? 0)} kg`)}
        hint="On hand minus reserved"
      />
      <StatCard
        className="inventory-stat-card"
        label="Low stock"
        value={kpiValue(String(summary?.lowStockCount ?? 0))}
        hint={
          summary && summary.reorderConfiguredCount === 0
            ? 'Reorder level not configured'
            : `${summary?.outOfStockCount ?? 0} out of stock`
        }
      />
      <StatCard
        className="inventory-stat-card"
        label="Stock value"
        value={kpiValue(stockValueLabel)}
        hint={stockValueHint}
      />
    </div>
  );
};
