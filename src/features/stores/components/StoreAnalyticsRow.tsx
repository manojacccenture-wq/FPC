import React from 'react';
import { Card, ProgressBar } from '../../../shared/components';
import { formatInrLakhs, formatYearMonthLabel } from '../constants/storeOptions';
import type { StoreDashboardDto } from '../types/store.types';

interface StoreAnalyticsRowProps {
  dashboard?: StoreDashboardDto;
}

const formatActivityTime = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const StoreAnalyticsRow: React.FC<StoreAnalyticsRowProps> = ({ dashboard }) => {
  const storeWiseSales = dashboard?.storeWiseSales ?? [];
  const maxSales = storeWiseSales.reduce(
    (max, item) => (item.totalSalesAmount > max ? item.totalSalesAmount : max),
    0
  );
  const totalSales = dashboard?.totalMonthlySales ?? 0;
  const monthLabel = dashboard?.yearMonth ? formatYearMonthLabel(dashboard.yearMonth) : 'Current Month';
  const activeStores = dashboard?.activeStores ?? 0;
  const inactiveStores = dashboard?.inactiveStores ?? 0;
  const lowStockCount = dashboard?.lowStockCount ?? 0;
  const lowStockAlerts = dashboard?.lowStockAlerts ?? [];
  const recentActivities = dashboard?.recentActivities ?? [];
  const districtAvailability = dashboard?.districtInventoryAvailability ?? [];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
          <h3 className="text-base font-semibold text-slate-900">Store-wise monthly sales</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {monthLabel} • Total {formatInrLakhs(totalSales)}
          </p>

          <div className="mt-5 space-y-3.5">
            {storeWiseSales.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No stores registered yet. Sales performance per store will appear here.
              </p>
            ) : (
              storeWiseSales.slice(0, 6).map((item) => {
                const percent =
                  maxSales > 0 ? Math.round((item.totalSalesAmount / maxSales) * 100) : 0;
                return (
                  <div
                    key={item.storeId}
                    className="grid grid-cols-[minmax(110px,140px)_1fr_64px] items-center gap-3"
                  >
                    <span className="text-xs font-medium text-slate-700 truncate">
                      {item.storeName}
                    </span>
                    <ProgressBar percent={percent} size="sm" tone="brand" />
                    <span className="text-xs text-slate-500 text-right tabular-nums">
                      {formatInrLakhs(item.totalSalesAmount)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="p-5 bg-white border border-slate-200/80 shadow-xs">
          <h3 className="text-base font-semibold text-slate-900">Inventory &amp; store activity</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {activeStores} active {activeStores === 1 ? 'store' : 'stores'} • {inactiveStores} paused
          </p>

          <div className="mt-4 rounded-xl bg-amber-50/90 border border-amber-200/70 px-4 py-3">
            {lowStockCount > 0 ? (
              <>
                <p className="text-xs font-semibold text-amber-900">
                  Low stock • {lowStockCount} products need attention
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  {lowStockAlerts
                    .map((a) => `${a.storeName}: ${a.summary || `${a.lowStockCount} items`}`)
                    .join(' | ')}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-amber-900">
                  No low-stock alerts • 0 items flagged
                </p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Inventory stock alerts will populate automatically once the Inventory module is active.
                </p>
              </>
            )}
          </div>

          <div className="mt-5">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              RECENT STORE ACTIVITIES
            </p>
            <div className="mt-3 divide-y divide-slate-100">
              {recentActivities.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No recent store activities recorded yet.
                </p>
              ) : (
                recentActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-slate-700 font-medium">{activity.description}</span>
                    <span className="text-slate-400 shrink-0">
                      {formatActivityTime(activity.timestampUtc)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>

      <p className="text-xs text-slate-500 px-1">
        {districtAvailability.length > 0
          ? `Inventory availability: ${districtAvailability
              .map((d) => `${d.district} ${d.availabilityPercent}%`)
              .join(' • ')}`
          : 'Inventory availability: District stock percentages will appear once Inventory tracking begins.'}
      </p>
    </div>
  );
};
