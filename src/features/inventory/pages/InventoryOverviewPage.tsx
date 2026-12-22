import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Select } from '../../../shared/components';
import { formatIndianCurrency } from '../../../shared/utils/money';
import { useGetStoresQuery } from '../../stores/api/storesApi';
import { useGetInventoryOverviewQuery } from '../api/inventoryApi';
import {
  InventoryPageTabs,
  type InventoryTabKey,
} from '../components/InventoryPageTabs';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { StockMovementModal } from '../components/StockMovementModal';
import type { InventoryMovementDto } from '../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
} from '../utils/inventoryFormat';

interface OverviewFilters {
  days: number;
  storeId: string;
}

interface OverviewUiState {
  adjustmentOpen: boolean;
  transferOpen: boolean;
  historyOpen: boolean;
  detailMovement: InventoryMovementDto | null;
}

const INITIAL_FILTERS: OverviewFilters = { days: 7, storeId: '' };
const INITIAL_UI: OverviewUiState = {
  adjustmentOpen: false,
  transferOpen: false,
  historyOpen: false,
  detailMovement: null,
};

const BAR_TONES = ['is-green', 'is-amber', 'is-blue', 'is-green', 'is-teal', 'is-slate', 'is-red'];

const movementToneClass = (type: string): string => {
  if (type === 'StockIn') return 'inventory-movement-in';
  if (type === 'StockOut') return 'inventory-movement-out';
  return 'inventory-movement-transfer';
};

const itemTypeLabel = (type: string): string =>
  type === 'FarmerProduct' ? 'Farmer product' : 'Commodity';

export const InventoryOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<OverviewFilters>(INITIAL_FILTERS);
  const [ui, setUi] = useState<OverviewUiState>(INITIAL_UI);

  const { data: overview, isLoading, refetch, isFetching } = useGetInventoryOverviewQuery({
    days: filters.days,
    storeId: filters.storeId || undefined,
  });
  const { data: storesPage } = useGetStoresQuery({ pageNumber: 1, pageSize: 100 });

  const stores = useMemo(() => storesPage?.items ?? [], [storesPage?.items]);

  const storeOptions = useMemo(
    () => [
      { value: '', label: 'All godowns' },
      ...stores.map((store) => ({
        value: store.id,
        label: store.storeName,
      })),
    ],
    [stores]
  );

  const daysOptions = useMemo(
    () => [
      { value: 7, label: 'Last 7 days' },
      { value: 30, label: 'Last 30 days' },
      { value: 90, label: 'Last 90 days' },
    ],
    []
  );

  const patchFilters = (patch: Partial<OverviewFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const patchUi = (patch: Partial<OverviewUiState>) =>
    setUi((prev) => ({ ...prev, ...patch }));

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
  const recentOperations = overview?.recentOperations ?? [];

  const handleTabNavigate = (key: InventoryTabKey) => {
    if (key === 'overview') {
      navigate('/fpc/inventory');
      return;
    }
    if (key === 'godowns') {
      navigate('/fpc/stores');
      return;
    }
    if (key === 'transfers') {
      patchUi({ transferOpen: true });
      return;
    }
    if (key === 'movements') {
      patchUi({ historyOpen: true });
      return;
    }
    patchUi({ adjustmentOpen: true });
  };

  const handleExportReport = () => {
    if (!overview) return;
    const headers = ['Section', 'Name', 'Quantity', 'Unit'];
    const rows: string[][] = [
      ...overview.commodityDistribution.map((item) => [
        'Commodity stock',
        item.name,
        String(item.quantity),
        item.unit,
      ]),
      ...overview.farmerProductsByUnit.flatMap((group) =>
        group.items.map((item) => [
          `Farmer product (${group.unit})`,
          item.name,
          String(item.quantity),
          item.unit,
        ])
      ),
      ...overview.recentOperations.map((movement) => [
        'Recent operation',
        `${movement.referenceNumber} · ${movement.itemName}`,
        String(movement.quantity),
        movement.unit,
      ]),
    ];
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `inventory-overview-last-${filters.days}-days.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const commodityUnit = overview?.commodityUnit ?? 'kg';
  const farmerUnit = overview?.farmerProductUnit ?? 'units';

  return (
    <div className="inventory-page">
      <InventoryPageTabs activeKey="overview" onNavigate={handleTabNavigate} />

      <div>
        <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
        <h1 className="inventory-page-title">Inventory Overview</h1>
        <p className="inventory-page-subtitle">
          Monitor commodity and farmer product stock across all godowns.
        </p>
      </div>

      <div className="inventory-toolbar">
        <div className="inventory-toolbar-filters">
          <div className="inventory-filter-control">
            <Select
              size="sm"
              aria-label="Date range"
              value={filters.days}
              onChange={(e) => patchFilters({ days: Number(e.target.value) })}
              options={daysOptions}
            />
          </div>
          <div className="inventory-filter-control">
            <Select
              size="sm"
              aria-label="Godown filter"
              value={filters.storeId}
              onChange={(e) => patchFilters({ storeId: String(e.target.value) })}
              options={storeOptions}
              searchable
            />
          </div>
        </div>

        <div className="inventory-toolbar-actions">
          <button
            type="button"
            className="inventory-pill-button is-soft"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            Refresh
          </button>
          <button
            type="button"
            className="inventory-pill-button is-solid"
            onClick={handleExportReport}
            disabled={!overview}
          >
            Export report
          </button>
        </div>
      </div>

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
            {overview?.lowStockFarmerProductCount ?? 0} low-stock products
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
          <p className="inventory-stat-card__label">Pending stock operations</p>
          <p className="inventory-stat-card__value">{isLoading ? '--' : overview?.pendingStockOperations ?? 0}</p>
          <p className="inventory-stat-card__hint">
            {overview?.pendingReceipts ?? 0} receipts · {overview?.pendingTransfers ?? 0} transfers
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
              {formatIndianCurrency(overview?.commodityInventoryValue ?? 0, { stripZeroDecimals: true })}
            </span>
          </div>
          <p className="inventory-summary-card__meta">
            {overview?.totalCommodityItems ?? 0} items · Low stock {overview?.lowStockCommodityCount ?? 0} · IN today{' '}
            {qty(overview?.stockInTodayQuantity)} {overview?.todayUnit ?? 'kg'} · OUT today{' '}
            {qty(overview?.stockOutTodayQuantity)} {overview?.todayUnit ?? 'kg'}
          </p>
        </div>

        <div className="inventory-summary-card">
          <h2 className="inventory-summary-card__title">Farmer products inventory</h2>
          <div className="inventory-summary-card__row">
            <span className="inventory-summary-card__main">
              {overview?.totalFarmerProducts ?? 0} products
            </span>
            <span className="inventory-summary-card__side">
              {overview?.pendingFarmerProductReceipts ?? 0} pending receipts
            </span>
          </div>
          <p className="inventory-summary-card__meta">
            Low stock {overview?.lowStockFarmerProductCount ?? 0} · IN today{' '}
            {qty(overview?.farmerProductStockInTodayQuantity)} {farmerUnit} · OUT today{' '}
            {qty(overview?.farmerProductStockOutTodayQuantity)} {farmerUnit}
          </p>
        </div>
      </div>

      <div className="inventory-grid-two">
        <div className="inventory-panel">
          <h2 className="inventory-panel__title">Commodity stock distribution</h2>
          <p className="inventory-panel__subtitle">
            Commodity quantities only · {commodityUnit}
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
            {filters.days === 7 ? 'Last 7 days' : `Last ${filters.days} days`} · IN and OUT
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

      <div>
        <div className="inventory-section-heading">
          <h2 className="inventory-section-heading__title">Recent operations</h2>
          <p className="inventory-section-heading__subtitle">
            View a movement record for audit details
          </p>
        </div>

        <div className="inventory-table-card mt-3">
          <div className="inventory-table-scroll">
            <table className="inventory-table" aria-label="Recent inventory operations">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Type</th>
                  <th>Item</th>
                  <th>Movement</th>
                  <th>Quantity</th>
                  <th>Godown</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentOperations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="inventory-table__empty">
                      {isLoading ? 'Loading recent operations…' : 'No stock operations recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  recentOperations.map((movement) => (
                    <tr key={movement.id}>
                      <td className="is-strong">{movement.referenceNumber}</td>
                      <td className="is-muted">{itemTypeLabel(movement.itemType)}</td>
                      <td>{movement.itemName}</td>
                      <td className={movementToneClass(movement.movementType)}>
                        {movement.movementLabel}
                      </td>
                      <td>
                        {qty(movement.quantity)} {movement.unit}
                      </td>
                      <td className="is-muted">{movement.godownLabel}</td>
                      <td>{movement.status}</td>
                      <td>
                        <button
                          type="button"
                          className="inventory-link-button"
                          onClick={() => patchUi({ detailMovement: movement })}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <div className="inventory-section-heading">
          <h2 className="inventory-section-heading__title">Quick actions</h2>
          <p className="inventory-section-heading__subtitle">Common inventory tasks</p>
        </div>

        <div className="inventory-quick-actions mt-3">
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => navigate('/fpc/inventory/commodity')}
          >
            Commodity Inventory
          </button>
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => navigate('/fpc/inventory/farmer-products')}
          >
            Farmer Products Inventory
          </button>
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => navigate('/fpc/stores')}
          >
            Manage Godowns
          </button>
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => patchUi({ historyOpen: true })}
          >
            Stock Movement History
          </button>
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => patchUi({ adjustmentOpen: true })}
          >
            New Stock Adjustment
          </button>
          <button
            type="button"
            className="inventory-quick-action"
            onClick={() => patchUi({ transferOpen: true })}
          >
            Transfer Stock
          </button>
        </div>
      </div>

      {ui.adjustmentOpen && (
        <StockMovementModal
          isOpen
          mode="adjust"
          onClose={() => patchUi({ adjustmentOpen: false })}
        />
      )}
      {ui.transferOpen && (
        <StockMovementModal
          isOpen
          mode="transfer"
          onClose={() => patchUi({ transferOpen: false })}
        />
      )}
      {ui.historyOpen && (
        <MovementHistoryModal isOpen onClose={() => patchUi({ historyOpen: false })} />
      )}

      <Modal
        isOpen={Boolean(ui.detailMovement)}
        onClose={() => patchUi({ detailMovement: null })}
        title="Inventory Movement Details"
        description={ui.detailMovement?.referenceNumber}
        size="md"
        showCloseButton
      >
        {ui.detailMovement && (
          <dl className="inventory-detail-list">
            <dt>Reference</dt>
            <dd>{ui.detailMovement.referenceNumber}</dd>
            <dt>Item</dt>
            <dd>
              {ui.detailMovement.itemName} ({itemTypeLabel(ui.detailMovement.itemType)})
            </dd>
            <dt>Movement</dt>
            <dd>{ui.detailMovement.movementLabel}</dd>
            <dt>Quantity</dt>
            <dd>
              {qty(ui.detailMovement.quantity)} {ui.detailMovement.unit}
            </dd>
            <dt>Godown</dt>
            <dd>{ui.detailMovement.godownLabel}</dd>
            <dt>Status</dt>
            <dd>{ui.detailMovement.status}</dd>
            <dt>Posted at</dt>
            <dd>{formatInventoryDateTime(ui.detailMovement.createdAtUtc)}</dd>
            <dt>Note</dt>
            <dd>{ui.detailMovement.note || '—'}</dd>
          </dl>
        )}
      </Modal>
    </div>
  );
};

export default InventoryOverviewPage;
