import React from 'react';
import type { InventoryOverviewDto } from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface OverviewInsightPanelsProps {
  overview?: InventoryOverviewDto;
  days: number;
}

const BAR_TONES = ['is-green', 'is-amber', 'is-blue', 'is-green', 'is-teal', 'is-slate', 'is-red'];

export const OverviewInsightPanels: React.FC<OverviewInsightPanelsProps> = ({ overview, days }) => {
  const qty = (value: number | undefined) => formatInventoryQuantity(value ?? 0);
  const commodityDistribution = overview?.commodityDistribution ?? [];
  const maxCommodityQty = Math.max(1, ...commodityDistribution.map((item) => item.quantity));
  const trend = overview?.movementTrend ?? [];
  const maxTrendQty = Math.max(
    1,
    ...trend.flatMap((point) => [point.inQuantity, point.outQuantity])
  );
  const farmerUnits = overview?.farmerProductsByUnit ?? [];
  const godowns = overview?.godownDistribution ?? [];

  return (
    <>
      <div className="inventory-grid-two">
        <div className="inventory-panel">
          <h2 className="inventory-panel__title">Commodity stock distribution</h2>
          <p className="inventory-panel__subtitle">
            Commodity quantities only · {overview?.commodityUnit ?? 'kg'}
          </p>
          {commodityDistribution.length === 0 ? (
            <p className="inventory-empty-state">No commodity stock has been recorded yet.</p>
          ) : (
            <div className="inventory-chart" role="img" aria-label="Commodity stock distribution bar chart">
              {commodityDistribution.slice(0, 8).map((item, index) => (
                <div key={item.name} className="inventory-chart__item">
                  <div
                    className={`inventory-chart__bar ${BAR_TONES[index % BAR_TONES.length]}`}
                    style={{
                      height: `${Math.max(6, Math.round((item.quantity / maxCommodityQty) * 120))}px`,
                    }}
                    title={`${item.name}: ${qty(item.quantity)} ${item.unit}`}
                  />
                  <span className="inventory-chart__label" title={item.name}>
                    {item.name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="inventory-panel">
          <h2 className="inventory-panel__title">Farmer products by unit</h2>
          <p className="inventory-panel__subtitle">Separate totals by compatible unit</p>
          {farmerUnits.length === 0 ? (
            <p className="inventory-empty-state">No farmer products have been recorded yet.</p>
          ) : (
            <div className="inventory-unit-grid">
              {farmerUnits.slice(0, 4).map((group) => (
                <div key={group.unit} className="inventory-unit-group">
                  <p className="inventory-unit-group__title">
                    {group.unit === 'OTHER UNITS'
                      ? 'OTHER UNITS'
                      : `${group.unit} · ${qty(group.totalQuantity)}`}
                  </p>
                  {group.items.slice(0, 4).map((item) => (
                    <span key={item.name} className="inventory-unit-group__item">
                      {item.name} {qty(item.quantity)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="inventory-grid-two">
        <div className="inventory-panel">
          <h2 className="inventory-panel__title">Stock movement trend</h2>
          <p className="inventory-panel__subtitle">
            {days === 7 ? 'Last 7 days' : `Last ${days} days`} · IN and OUT
          </p>
          {trend.length === 0 ? (
            <p className="inventory-empty-state">No stock movements in this period.</p>
          ) : (
            <>
              <div className="inventory-trend-chart" role="img" aria-label="Stock movement trend chart">
                {trend.map((point) => (
                  <div key={point.date} className="inventory-trend-day">
                    <div className="inventory-trend-day__bars">
                      <div
                        className="inventory-trend-day__bar"
                        style={{
                          height: `${Math.max(3, Math.round((point.inQuantity / maxTrendQty) * 96))}px`,
                        }}
                        title={`IN: ${qty(point.inQuantity)}`}
                      />
                      <div
                        className="inventory-trend-day__bar is-out"
                        style={{
                          height: `${Math.max(3, Math.round((point.outQuantity / maxTrendQty) * 96))}px`,
                        }}
                        title={`OUT: ${qty(point.outQuantity)}`}
                      />
                    </div>
                    <span className="inventory-trend-day__label">{point.label}</span>
                  </div>
                ))}
              </div>
              <div className="inventory-trend-legend">
                <span>
                  <span className="inventory-trend-legend__dot" /> Stock IN
                </span>
                <span>
                  <span className="inventory-trend-legend__dot is-out" /> Stock OUT
                </span>
              </div>
            </>
          )}
        </div>

        <div className="inventory-panel">
          <h2 className="inventory-panel__title">Godown distribution</h2>
          <p className="inventory-panel__subtitle">Separate commodity and input views</p>
          <div className="inventory-distribution">
            <p>
              COMMODITY ·{' '}
              {godowns.length === 0
                ? 'No godowns'
                : godowns
                    .map(
                      (godown) =>
                        `${godown.storeName} ${qty(godown.commodityQuantity)} ${godown.commodityUnit}`
                    )
                    .join(' · ')}
            </p>
            <p>
              INPUTS ·{' '}
              {godowns.length === 0
                ? 'No godowns'
                : godowns
                    .map(
                      (godown) =>
                        `${godown.storeName} ${qty(godown.farmerProductQuantity)} ${godown.farmerProductUnit}`
                    )
                    .join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
