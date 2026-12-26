import React from 'react';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { InventoryOverviewDto } from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface OverviewKpiCardsProps {
  overview?: InventoryOverviewDto;
  isLoading: boolean;
}

export const OverviewKpiCards: React.FC<OverviewKpiCardsProps> = ({ overview, isLoading }) => {
  const qty = (value: number | undefined) => formatInventoryQuantity(value ?? 0);
  const commodityUnit = overview?.commodityUnit ?? 'kg';
  const farmerUnit = overview?.farmerProductUnit ?? 'units';

  return (
    <>
      <div className="inventory-stat-grid">
        <div className="inventory-stat-card">
          <p className="inventory-stat-card__label">Total commodity items</p>
          <p className="inventory-stat-card__value">{isLoading ? '--' : overview?.totalCommodityItems ?? 0}</p>
          <p className="inventory-stat-card__hint">
            {qty(overview?.totalCommodityQuantity)} {commodityUnit} across godowns
          </p>
        </div>
        <div className="inventory-stat-card">
          <p className="inventory-stat-card__label">Farmer product items</p>
          <p className="inventory-stat-card__value">{isLoading ? '--' : overview?.totalFarmerProducts ?? 0}</p>
          <p className="inventory-stat-card__hint">
            {overview && !overview.farmerProductLowStockConfigured
              ? 'Low stock not configured'
              : `${overview?.lowStockFarmerProductCount ?? 0} low-stock products`}
          </p>
        </div>
        <div className="inventory-stat-card">
          <p className="inventory-stat-card__label">Total godowns</p>
          <p className="inventory-stat-card__value">{isLoading ? '--' : overview?.totalGodowns ?? 0}</p>
          <p className="inventory-stat-card__hint">
            {overview && overview.activeGodowns === overview.totalGodowns
              ? 'All active'
              : `${overview?.activeGodowns ?? 0} active`}
          </p>
        </div>
        <div className="inventory-stat-card">
          <p className="inventory-stat-card__label">Active reservations</p>
          <p className="inventory-stat-card__value">{isLoading ? '--' : overview?.activeReservationCount ?? 0}</p>
          <p className="inventory-stat-card__hint">
            {qty(overview?.totalReservedQuantity)} {commodityUnit} reserved
          </p>
        </div>
      </div>

      <div className="inventory-summary-grid">
        <div className="inventory-summary-card">
          <h2 className="inventory-summary-card__title">Commodity inventory</h2>
          <div className="inventory-summary-card__row">
            <span className="inventory-summary-card__main">
              {qty(overview?.totalCommodityQuantity)} {commodityUnit}
            </span>
            <span className="inventory-summary-card__side">
              {overview?.commodityInventoryValue == null
                ? 'Not configured'
                : formatIndianCurrency(overview.commodityInventoryValue, { stripZeroDecimals: true })}
            </span>
          </div>
          <p className="inventory-summary-card__meta">
            {overview?.totalCommodityItems ?? 0} items · Low stock {overview?.lowStockCommodityCount ?? 0} · IN today{' '}
            {qty(overview?.stockInTodayQuantity)} {overview?.todayUnit ?? 'kg'} · OUT today{' '}
            {qty(overview?.stockOutTodayQuantity)} {overview?.todayUnit ?? 'kg'}
            {overview?.commodityValuationPartial && (
              <>
                {' '}· Partial valuation ({overview.unconfiguredCommodityValuationCount} without rate)
              </>
            )}
          </p>
        </div>

        <div className="inventory-summary-card">
          <h2 className="inventory-summary-card__title">Farmer products inventory</h2>
          <div className="inventory-summary-card__row">
            <span className="inventory-summary-card__main">
              {overview?.totalFarmerProducts ?? 0} products
            </span>
            <span className="inventory-summary-card__side">
              {overview?.farmerProductInventoryValue == null
                ? 'Not configured'
                : formatIndianCurrency(overview.farmerProductInventoryValue, { stripZeroDecimals: true })}
            </span>
          </div>
          <p className="inventory-summary-card__meta">
            {overview && !overview.farmerProductLowStockConfigured
              ? 'Low stock not configured'
              : `Low stock ${overview?.lowStockFarmerProductCount ?? 0}`}{' '}
            · IN today{' '}
            {qty(overview?.farmerProductStockInTodayQuantity)} {farmerUnit} · OUT today{' '}
            {qty(overview?.farmerProductStockOutTodayQuantity)} {farmerUnit}
          </p>
        </div>
      </div>
    </>
  );
};
