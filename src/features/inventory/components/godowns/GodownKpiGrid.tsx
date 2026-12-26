import React from 'react';
import type { InventoryGodownSummaryDto } from '../../types/inventory.types';

interface GodownKpiGridProps {
  summary?: InventoryGodownSummaryDto;
  isLoading: boolean;
  pendingTransfersCount?: number;
  isTransfersLoading?: boolean;
  isTransfersError?: boolean;
}

export const GodownKpiGrid: React.FC<GodownKpiGridProps> = ({
  summary,
  isLoading,
  pendingTransfersCount,
  isTransfersLoading = false,
  isTransfersError = false,
}) => {
  const total = summary?.totalGodowns ?? 0;
  const active = summary?.activeGodowns ?? 0;
  const inactive = summary?.inactiveGodowns ?? 0;

  const totalNote = isLoading
    ? 'Loading...'
    : total === 0
      ? 'No godowns yet'
      : inactive === 0
        ? 'All active'
        : `${active} active · ${inactive} inactive`;

  const activeNote = isLoading
    ? 'Loading...'
    : active === 0
      ? 'None active'
      : 'Operating normally';

  return (
    <section
      className="inventory-stat-grid"
      aria-label="Godown management KPIs"
    >
      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Total godowns</p>
        <p className="inventory-stat-card__value">{isLoading ? '—' : total}</p>
        <p className="inventory-stat-card__hint">{totalNote}</p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Active godowns</p>
        <p className="inventory-stat-card__value">{isLoading ? '—' : active}</p>
        <p className="inventory-stat-card__hint">{activeNote}</p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Pending transfers</p>
        <p
          className={`inventory-stat-card__value${isTransfersError ? ' inventory-godown-kpi-value--muted' : ''}`}
        >
          {isTransfersLoading ? '—' : isTransfersError ? 'Unavailable' : (pendingTransfersCount ?? 0)}
        </p>
        <p className="inventory-stat-card__hint">
          {isTransfersError ? 'Could not load transfers' : 'All godowns · awaiting approval'}
        </p>
      </article>

      <article className="inventory-stat-card">
        <p className="inventory-stat-card__label">Pending verifications</p>
        <p className="inventory-stat-card__value inventory-godown-kpi-value--muted">
          Not configured
        </p>
        <p className="inventory-stat-card__hint">Stock count not enabled</p>
      </article>
    </section>
  );
};
