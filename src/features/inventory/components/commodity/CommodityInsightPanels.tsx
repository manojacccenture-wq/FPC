import React from 'react';
import { Card, CardDescription, CardTitle } from '../../../../shared/components';
import type { InventoryOverviewDto } from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface CommodityInsightPanelsProps {
  overview?: InventoryOverviewDto;
}

const BAR_TONES = ['is-green', 'is-amber', 'is-blue', 'is-teal', 'is-slate', 'is-red'];

export const CommodityInsightPanels: React.FC<CommodityInsightPanelsProps> = ({ overview }) => {
  const commodityDistribution = overview?.commodityDistribution ?? [];
  const distributionTotal = commodityDistribution.reduce((sum, item) => sum + item.quantity, 0);
  const topCommodity = commodityDistribution[0];
  const trend = overview?.movementTrend ?? [];
  const maxTrendQty = Math.max(
    1,
    ...trend.flatMap((point) => [point.inQuantity, point.outQuantity])
  );
  const godowns = overview?.godownDistribution ?? [];
  const maxGodownQty = Math.max(1, ...godowns.map((godown) => godown.commodityQuantity));

  return (
    <div className="inventory-insight-grid">
      <Card className="min-w-0">
        <CardTitle as="h2" className="inventory-panel__title">
          Stock by commodity
        </CardTitle>
        <CardDescription className="inventory-panel__subtitle mt-1">
          On-hand distribution insight · kg
        </CardDescription>
        {commodityDistribution.length === 0 ? (
          <p className="inventory-empty-state">No commodity stock has been recorded yet.</p>
        ) : (
          <>
            {topCommodity && (
              <div className="inventory-insight-highlight">
                <span className="inventory-insight-highlight__label">Top commodity</span>
                <span className="inventory-insight-highlight__name">{topCommodity.name}</span>
                <span className="inventory-insight-highlight__meta">
                  {formatInventoryQuantity(topCommodity.quantity)} {topCommodity.unit}
                  {distributionTotal > 0
                    ? ` · ${Math.round((topCommodity.quantity / distributionTotal) * 100)}% of on hand`
                    : ''}
                </span>
              </div>
            )}
            <div className="inventory-insight-list">
              {commodityDistribution.slice(0, 5).map((item, index) => {
                const share = distributionTotal > 0 ? (item.quantity / distributionTotal) * 100 : 0;
                return (
                  <div key={item.commodityId ?? item.name} className="inventory-insight-row">
                    <div className="inventory-insight-row__head">
                      <span>{item.name}</span>
                      <span>
                        {formatInventoryQuantity(item.quantity)} {item.unit}
                      </span>
                    </div>
                    <div className="inventory-insight-row__track">
                      <div
                        className={`inventory-insight-row__fill ${BAR_TONES[index % BAR_TONES.length]}`}
                        style={{ width: `${Math.max(2, share)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      <Card className="min-w-0">
        <CardTitle as="h2" className="inventory-panel__title">
          IN vs OUT
        </CardTitle>
        <CardDescription className="inventory-panel__subtitle mt-1">
          Last 7 days · transfers excluded
        </CardDescription>
        {trend.length === 0 ? (
          <p className="inventory-empty-state">No stock movements in this period.</p>
        ) : (
          <>
            <div
              className="inventory-trend-chart"
              role="img"
              aria-label="Stock IN versus OUT trend chart"
            >
              {trend.map((point) => (
                <div key={point.date} className="inventory-trend-day">
                  <div className="inventory-trend-day__bars">
                    <div
                      className="inventory-trend-day__bar"
                      style={{
                        height: `${Math.max(3, Math.round((point.inQuantity / maxTrendQty) * 96))}px`,
                      }}
                      title={`IN: ${formatInventoryQuantity(point.inQuantity)} kg`}
                    />
                    <div
                      className="inventory-trend-day__bar is-out"
                      style={{
                        height: `${Math.max(3, Math.round((point.outQuantity / maxTrendQty) * 96))}px`,
                      }}
                      title={`OUT: ${formatInventoryQuantity(point.outQuantity)} kg`}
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
      </Card>

      <Card className="min-w-0">
        <CardTitle as="h2" className="inventory-panel__title">
          Godown distribution
        </CardTitle>
        <CardDescription className="inventory-panel__subtitle mt-1">
          Commodity stock by godown · kg
        </CardDescription>
        {godowns.length === 0 ? (
          <p className="inventory-empty-state">No godown stock recorded yet.</p>
        ) : (
          <div className="inventory-insight-list">
            {godowns.map((godown) => {
              const share =
                maxGodownQty > 0 ? (godown.commodityQuantity / maxGodownQty) * 100 : 0;
              return (
                <div key={godown.storeId} className="inventory-insight-row">
                  <div className="inventory-insight-row__head">
                    <span>{godown.storeName}</span>
                    <span>
                      {formatInventoryQuantity(godown.commodityQuantity)} {godown.commodityUnit}
                    </span>
                  </div>
                  <div className="inventory-insight-row__track">
                    <div
                      className="inventory-insight-row__fill is-green"
                      style={{ width: `${Math.max(2, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
