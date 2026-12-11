import React from 'react';
import { Card } from '../../../shared/components';
import { formatInrLakhs, formatYearMonthLabel } from '../constants/storeOptions';
import type { StoreDashboardDto } from '../types/store.types';

interface StoreStatsCardsProps {
  dashboard?: StoreDashboardDto;
  isLoading?: boolean;
}

const padTwo = (value: number) => String(value).padStart(2, '0');

export const StoreStatsCards: React.FC<StoreStatsCardsProps> = ({ dashboard, isLoading }) => {
  const totalStores = dashboard?.totalStores ?? 0;
  const activeStores = dashboard?.activeStores ?? 0;
  const inactiveStores = dashboard?.inactiveStores ?? 0;
  const districtsCount = dashboard?.distinctDistrictsCount ?? 0;
  const activePct = dashboard?.activePercentage ?? 0;
  const totalSales = dashboard?.totalMonthlySales ?? 0;
  const monthLabel = dashboard?.yearMonth ? formatYearMonthLabel(dashboard.yearMonth) : 'Current Month';

  const cards = [
    {
      label: 'Total Stores',
      value: isLoading ? '--' : padTwo(totalStores),
      subtitle: `Across ${districtsCount} ${districtsCount === 1 ? 'district' : 'districts'}`,
    },
    {
      label: 'Active Stores',
      value: isLoading ? '--' : padTwo(activeStores),
      subtitle: `${activePct}% of all stores`,
    },
    {
      label: 'Inactive Stores',
      value: isLoading ? '--' : padTwo(inactiveStores),
      subtitle: 'Operations paused',
    },
    {
      label: 'Total Monthly Sales',
      value: isLoading ? '--' : formatInrLakhs(totalSales),
      subtitle: monthLabel,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => (
        <Card key={card.label} className="p-5 bg-white border border-slate-200/80 shadow-xs">
          <p className="text-xs font-medium text-slate-500">{card.label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{card.value}</p>
          <p className="mt-1.5 text-xs text-slate-500">{card.subtitle}</p>
        </Card>
      ))}
    </div>
  );
};
