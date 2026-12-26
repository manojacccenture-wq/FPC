import React from 'react';
import { Button } from '../../../../shared/components';
import type { InventoryGodownCardDto } from '../../types/inventory.types';
import { formatPrimaryMovementKpi } from '../../utils/farmerProductFormat';
import {
  formatInventoryQuantity,
  formatStoreTypeLabel,
} from '../../utils/inventoryFormat';

interface GodownCardGridProps {
  godowns: InventoryGodownCardDto[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onViewDetails: (storeId: string) => void;
  onViewStock: (godown: InventoryGodownCardDto) => void;
}

function formatGodownLastMovement(value: string | null): string {
  if (!value) return 'No movements yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No movements yet';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function formatAlertSummary(godown: InventoryGodownCardDto): string {
  if (godown.lowStockAlertCount > 0) {
    return `${godown.lowStockAlertCount} low-stock ${godown.lowStockAlertCount === 1 ? 'alert' : 'alerts'}`;
  }
  if (godown.reorderConfiguredItemCount > 0) {
    return 'no alerts';
  }
  return 'reorder not configured';
}

export const GodownCardGrid: React.FC<GodownCardGridProps> = ({
  godowns,
  isLoading,
  isError,
  onRetry,
  onViewDetails,
  onViewStock,
}) => {
  if (isLoading) {
    return (
      <div className="inventory-godown-grid" aria-busy="true" aria-label="Loading godowns">
        {[1, 2, 3].map((slot) => (
          <div key={slot} className="inventory-godown-card inventory-godown-card--skeleton" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load godown stock summary.</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (godowns.length === 0) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">No godowns match the selected filter.</p>
      </div>
    );
  }

  return (
    <section className="inventory-godown-grid" aria-label="Godown stock cards">
      {godowns.map((godown) => {
        const isActive = godown.status === 'Active';
        const fpDisplay = formatPrimaryMovementKpi(godown.farmerProductsByUnit);
        const itemLabel = godown.itemCount === 1 ? 'item' : 'items';

        return (
          <article key={godown.storeId} className="inventory-godown-card">
            <div className="inventory-godown-card__header">
              <div className="inventory-godown-card__heading">
                <h2 className="inventory-godown-card__title">{godown.storeName}</h2>
                <p className="inventory-godown-card__subtitle">
                  {formatStoreTypeLabel(godown.storeType)} · Manager {godown.managerName || '—'}
                </p>
              </div>
              {!isActive && (
                <span className="inventory-status is-inactive">{godown.status}</span>
              )}
            </div>

            <div className="inventory-godown-card__metrics">
              <div className="inventory-godown-metric">
                <span className="inventory-godown-metric__label">Commodity stock</span>
                <span className="inventory-godown-metric__value">
                  {formatInventoryQuantity(godown.commodityQuantityKg)} kg
                </span>
              </div>

              <div className="inventory-godown-metric">
                <span className="inventory-godown-metric__label">Farmer products</span>
                <span
                  className="inventory-godown-metric__value"
                  title={
                    godown.farmerProductsByUnit.length > 0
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
                </span>
              </div>
            </div>

            <div className="inventory-godown-card__meta">
              <p>
                {godown.itemCount} {itemLabel} · {formatAlertSummary(godown)}
              </p>
              <p>Last movement · {formatGodownLastMovement(godown.lastMovementAtUtc)}</p>
            </div>

            <div className="inventory-godown-card__actions">
              <button
                type="button"
                className="inventory-godown-btn inventory-godown-btn--soft"
                onClick={() => onViewDetails(godown.storeId)}
              >
                Details
              </button>
              <button
                type="button"
                className="inventory-godown-btn inventory-godown-btn--soft"
                onClick={() => onViewStock(godown)}
              >
                View Stock
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
};
