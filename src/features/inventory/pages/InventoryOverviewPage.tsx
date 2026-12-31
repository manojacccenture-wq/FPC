import '../inventory.css';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Select } from '../../../shared/components';
import { useGetInventoryOverviewQuery } from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import {
  InventoryPageTabs,
  type InventoryTabKey,
} from '../components/InventoryPageTabs';
import { MovementDetailsModal } from '../components/MovementDetailsModal';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { StockMovementModal } from '../components/StockMovementModal';
import { InventoryReconciliationPanel } from '../components/overview/InventoryReconciliationPanel';
import { OverviewInsightPanels } from '../components/overview/OverviewInsightPanels';
import { OverviewKpiCards } from '../components/overview/OverviewKpiCards';
import { OverviewRecentOperationsTable } from '../components/overview/OverviewRecentOperationsTable';
import { useInventoryGodownOptions } from '../hooks/useInventoryGodownOptions';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import type { InventoryMovementDto } from '../types/inventory.types';
import { downloadCsvFile, toCsvContent } from '../utils/inventoryCsv';
import { getInventoryTabRoute } from '../utils/inventoryNavigation';

interface OverviewFilters {
  days: number;
  storeId: string;
}

interface OverviewUiState {
  adjustmentOpen: boolean;
  historyOpen: boolean;
  detailMovement: InventoryMovementDto | null;
}

const INITIAL_FILTERS: OverviewFilters = { days: 7, storeId: '' };
const INITIAL_UI: OverviewUiState = {
  adjustmentOpen: false,
  historyOpen: false,
  detailMovement: null,
};
const DAYS_OPTIONS = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
];

export const InventoryOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { canCreate, canUpdate } = useInventoryPermissions();
  const [filters, setFilters] = useState<OverviewFilters>(INITIAL_FILTERS);
  const [ui, setUi] = useState<OverviewUiState>(INITIAL_UI);

  const {
    data: overview,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useGetInventoryOverviewQuery({
    days: filters.days,
    storeId: filters.storeId || undefined,
  });
  const godownOptions = useInventoryGodownOptions({ allLabel: 'All godowns' });

  const patchFilters = (patch: Partial<OverviewFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch }));

  const patchUi = (patch: Partial<OverviewUiState>) =>
    setUi((prev) => ({ ...prev, ...patch }));

  const recentOperations = overview?.recentOperations ?? [];

  const handleTabNavigate = (key: InventoryTabKey) => {
    const route = getInventoryTabRoute(key);
    if (route) {
      navigate(route);
      return;
    }
    if (key === 'movements') {
      patchUi({ historyOpen: true });
      return;
    }
    if (key === 'adjustments' && canUpdate) {
      patchUi({ adjustmentOpen: true });
    }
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
    downloadCsvFile(
      `inventory-overview-last-${filters.days}-days.csv`,
      toCsvContent(headers, rows)
    );
  };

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
              options={DAYS_OPTIONS}
            />
          </div>
          <div className="inventory-filter-control">
            <Select
              size="sm"
              aria-label="Godown filter"
              value={filters.storeId}
              onChange={(e) => patchFilters({ storeId: String(e.target.value) })}
              options={godownOptions.options}
              isLoading={godownOptions.isLoading}
              loadError={godownOptions.isError ? 'Could not load godown options.' : null}
              onRetry={() => {
                void godownOptions.refetch();
              }}
              emptyMessage="No godowns found"
              searchable
            />
          </div>
        </div>

        <div className="inventory-toolbar-actions">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            Refresh
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="rounded-full"
            onClick={handleExportReport}
            disabled={!overview}
          >
            Export report
          </Button>
        </div>
      </div>

      {isError && (
        <Alert tone="warning" variant="soft" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Inventory overview could not load. Summary values may be empty.</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                void refetch();
              }}
            >
              Retry
            </Button>
          </div>
        </Alert>
      )}

      <OverviewKpiCards overview={overview} isLoading={isLoading} />

      <InventoryReconciliationPanel />

      <OverviewInsightPanels overview={overview} days={filters.days} />

      <OverviewRecentOperationsTable
        recentOperations={recentOperations}
        isLoading={isLoading}
        onView={(movement) => patchUi({ detailMovement: movement })}
      />

      <div>
        <div className="inventory-section-heading">
          <h2 className="inventory-section-heading__title">Quick actions</h2>
          <p className="inventory-section-heading__subtitle">Common inventory tasks</p>
        </div>

        <div className="inventory-quick-actions mt-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-center"
            onClick={() => navigate(INVENTORY_ROUTES.commodity)}
          >
            Commodity Inventory
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-center"
            onClick={() => navigate(INVENTORY_ROUTES.farmerProducts)}
          >
            Farmer Products Inventory
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-center"
            onClick={() => navigate(INVENTORY_ROUTES.godowns)}
          >
            Manage Godowns
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="justify-center"
            onClick={() => patchUi({ historyOpen: true })}
          >
            Stock Movement History
          </Button>
          {canUpdate && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="justify-center"
              onClick={() => patchUi({ adjustmentOpen: true })}
            >
              New Stock Adjustment
            </Button>
          )}
          {canCreate && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="justify-center"
              onClick={() => navigate(INVENTORY_ROUTES.newTransfer)}
            >
              Transfer Stock
            </Button>
          )}
        </div>
      </div>

      {ui.adjustmentOpen && (
        <StockMovementModal
          isOpen
          mode="adjust"
          onClose={() => patchUi({ adjustmentOpen: false })}
        />
      )}
      {ui.historyOpen && (
        <MovementHistoryModal isOpen onClose={() => patchUi({ historyOpen: false })} />
      )}

      <MovementDetailsModal
        variant="overview"
        movement={ui.detailMovement}
        onClose={() => patchUi({ detailMovement: null })}
      />
    </div>
  );
};

export default InventoryOverviewPage;
