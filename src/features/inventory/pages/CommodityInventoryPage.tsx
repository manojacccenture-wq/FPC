import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button } from '../../../shared/components';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import {
  useGetInventoryCommoditiesQuery,
  useGetInventoryMovementsQuery,
  useGetInventoryOverviewQuery,
  useLazyExportInventoryCommoditiesCsvQuery,
} from '../api/inventoryApi';
import { CommodityInsightPanels } from '../components/commodity/CommodityInsightPanels';
import { CommodityKpiGrid } from '../components/commodity/CommodityKpiGrid';
import { CommodityMovementTab } from '../components/commodity/CommodityMovementTab';
import {
  type CommodityMovementFilters,
  type CommodityRegisterFilters,
  type CommodityTabKey,
} from '../components/commodity/CommodityPageTypes';
import { CommodityRegisterTab } from '../components/commodity/CommodityRegisterTab';
import { CommoditySettingsTab } from '../components/commodity/CommoditySettingsTab';
import { CommoditySettingsModal } from '../components/CommoditySettingsModal';
import {
  InventoryPageTabs,
  type InventoryTabKey,
} from '../components/InventoryPageTabs';
import { MovementDetailsModal } from '../components/MovementDetailsModal';
import { StockMovementModal } from '../components/StockMovementModal';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { useInventoryGodownOptions } from '../hooks/useInventoryGodownOptions';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import type {
  InventoryCommodityRowDto,
  InventoryMovementDto,
} from '../types/inventory.types';
import { downloadCsvFile } from '../utils/inventoryCsv';
import { extractApiErrorMessage } from '../utils/inventoryFormat';
import { getInventoryTabRoute } from '../utils/inventoryNavigation';

const TABS: ReadonlyArray<{ key: CommodityTabKey; label: string }> = [
  { key: 'register', label: 'Register' },
  { key: 'stock-in', label: 'Stock IN' },
  { key: 'stock-out', label: 'Stock OUT' },
  { key: 'transfers', label: 'Transfer Movements' },
  { key: 'movements', label: 'Movements' },
  { key: 'valuation', label: 'Valuation' },
  { key: 'reorder', label: 'Reorder' },
];

const MOVEMENT_TABS: ReadonlyArray<CommodityTabKey> = [
  'stock-in',
  'stock-out',
  'transfers',
  'movements',
];

interface PageUiState {
  stockModal: { mode: 'adjust' | 'stock-in' | 'stock-out'; commodityId?: string } | null;
  settingsCommodity: InventoryCommodityRowDto | null;
  detailMovement: InventoryMovementDto | null;
  selectedMovementCommodity: { id: string; name: string } | null;
  error: string | null;
}

const INITIAL_REGISTER_FILTERS: CommodityRegisterFilters = {
  search: '',
  storeId: '',
  stockStatus: '',
};

const INITIAL_MOVEMENT_FILTERS: CommodityMovementFilters = { search: '', movementType: '' };

const INITIAL_UI: PageUiState = {
  stockModal: null,
  settingsCommodity: null,
  detailMovement: null,
  selectedMovementCommodity: null,
  error: null,
};

function buildCsvFileName(): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  return `commodity-inventory-${stamp}.csv`;
}

export const CommodityInventoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { canUpdate, canCreate } = useInventoryPermissions();

  const [activeTab, setActiveTab] = useState<CommodityTabKey>('register');
  const [filters, setFilters] = useState<CommodityRegisterFilters>(INITIAL_REGISTER_FILTERS);
  const [movementFilters, setMovementFilters] =
    useState<CommodityMovementFilters>(INITIAL_MOVEMENT_FILTERS);
  const [ui, setUi] = useState<PageUiState>(INITIAL_UI);

  const registerPaging = usePaginationState({
    initialPageSize: 10,
    initialSortBy: 'name',
    initialSortDescending: false,
  });
  const movementPaging = usePaginationState({ initialPageSize: 10 });
  const settingsPaging = usePaginationState({
    initialPageSize: 10,
    initialSortBy: 'name',
    initialSortDescending: false,
  });

  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const debouncedMovementSearch = useDebouncedValue(movementFilters.search, 300);

  const patchUi = (patch: Partial<PageUiState>) => setUi((prev) => ({ ...prev, ...patch }));

  const registerQuery = useGetInventoryCommoditiesQuery({
    search: debouncedSearch || undefined,
    storeId: filters.storeId || undefined,
    stockStatus: filters.stockStatus || undefined,
    ...registerPaging.paginationParams,
  });

  const overviewQuery = useGetInventoryOverviewQuery({ days: 7 });

  const settingsListEnabled = activeTab === 'valuation' || activeTab === 'reorder';
  const settingsListQuery = useGetInventoryCommoditiesQuery(
    { ...settingsPaging.paginationParams },
    { skip: !settingsListEnabled }
  );

  const isMovementTab = MOVEMENT_TABS.includes(activeTab);
  const movementTypeParam =
    activeTab === 'stock-in'
      ? 'StockIn'
      : activeTab === 'stock-out'
        ? 'StockOut'
        : activeTab === 'transfers'
          ? 'Transfer'
          : movementFilters.movementType || undefined;

  const selectedMovementCommodity = ui.selectedMovementCommodity;
  const movementsQuery = useGetInventoryMovementsQuery(
    {
      movementType: movementTypeParam,
      itemType: 'Commodity',
      search: debouncedMovementSearch || undefined,
      storeId: filters.storeId || undefined,
      itemId:
        activeTab === 'movements' && selectedMovementCommodity
          ? selectedMovementCommodity.id
          : undefined,
      ...movementPaging.paginationParams,
    },
    { skip: !isMovementTab }
  );

  const [triggerExport, { isFetching: isExporting }] =
    useLazyExportInventoryCommoditiesCsvQuery();
  const godownOptions = useInventoryGodownOptions({
    includeCode: true,
    allLabel: 'All godowns',
  });

  const overview = overviewQuery.data;

  const patchFilters = (patch: Partial<CommodityRegisterFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    registerPaging.resetPagination();
  };

  const patchMovementFilters = (patch: Partial<CommodityMovementFilters>) => {
    setMovementFilters((prev) => ({ ...prev, ...patch }));
    movementPaging.resetPagination();
  };

  const selectTab = (key: CommodityTabKey) => {
    setActiveTab(key);
    movementPaging.resetPagination();
    if (key !== 'movements') {
      patchUi({ selectedMovementCommodity: null });
    }
  };

  const openStockModal = (
    mode: 'adjust' | 'stock-in' | 'stock-out',
    commodityId?: string
  ) => {
    patchUi({ stockModal: { mode, commodityId }, error: null });
  };

  const openCommodityMovements = (row: InventoryCommodityRowDto) => {
    patchUi({ selectedMovementCommodity: { id: row.commodityId, name: row.name } });
    setMovementFilters(INITIAL_MOVEMENT_FILTERS);
    setActiveTab('movements');
    movementPaging.resetPagination();
  };

  const handleExport = async () => {
    patchUi({ error: null });
    try {
      const csv = await triggerExport({
        search: debouncedSearch || undefined,
        storeId: filters.storeId || undefined,
        stockStatus: filters.stockStatus || undefined,
        sortBy: registerPaging.sortBy,
        sortDirection: registerPaging.sortDirection,
      }).unwrap();
      downloadCsvFile(buildCsvFileName(), csv);
    } catch (err: unknown) {
      patchUi({ error: extractApiErrorMessage(err, 'Could not export the commodity register.') });
    }
  };

  const handleGlobalTabNavigate = (key: InventoryTabKey) => {
    if (key === 'commodity') {
      return;
    }
    const route = getInventoryTabRoute(key);
    if (route) {
      navigate(route);
      return;
    }
    if (key === 'movements') {
      setActiveTab('movements');
      return;
    }
    setActiveTab('valuation');
  };

  return (
    <div className="inventory-page">
      <InventoryPageTabs activeKey="commodity" onNavigate={handleGlobalTabNavigate} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">Commodity Inventory</h1>
          <p className="inventory-page-subtitle">
            Commodity-level stock across godowns from the stock ledger, balances, and reservations.
          </p>
        </div>
        <div className="inventory-toolbar-actions">
          <button
            type="button"
            className="inventory-pill-button is-soft"
            onClick={() => {
              registerQuery.refetch();
              overviewQuery.refetch();
              if (isMovementTab) movementsQuery.refetch();
              if (settingsListEnabled) settingsListQuery.refetch();
            }}
            disabled={registerQuery.isFetching}
          >
            Refresh
          </button>
          <button
            type="button"
            className="inventory-pill-button is-outline"
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? 'Exporting…' : 'Export CSV'}
          </button>
          {canUpdate && (
            <>
              <button
                type="button"
                className="inventory-pill-button is-solid"
                onClick={() => openStockModal('stock-in')}
              >
                Stock IN
              </button>
              <button
                type="button"
                className="inventory-pill-button is-solid"
                onClick={() => openStockModal('stock-out')}
              >
                Stock OUT
              </button>
            </>
          )}
          {canCreate && (
            <button
              type="button"
              className="inventory-pill-button is-soft"
              onClick={() => navigate(INVENTORY_ROUTES.newTransfer)}
            >
              Transfer Stock
            </button>
          )}
        </div>
      </div>

      {ui.error && (
        <Alert tone="danger" title="Action failed" onClose={() => patchUi({ error: null })}>
          {ui.error}
        </Alert>
      )}

      <CommodityKpiGrid
        summary={registerQuery.data?.summary}
        overview={overview}
        isLoading={registerQuery.isLoading}
      />

      {overviewQuery.isError && (
        <Alert tone="warning" variant="soft" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Overview insights could not load. Charts may be empty.</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                void overviewQuery.refetch();
              }}
            >
              Retry
            </Button>
          </div>
        </Alert>
      )}

      <CommodityInsightPanels overview={overview} />

      <div className="inventory-tabs" role="tablist" aria-label="Commodity inventory sections">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`inventory-tab${activeTab === tab.key ? ' is-active' : ''}`}
            onClick={() => selectTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'register' && (
        <CommodityRegisterTab
          filters={filters}
          onPatchFilters={patchFilters}
          storeOptions={godownOptions.options}
          godownsLoading={godownOptions.isLoading}
          godownsError={godownOptions.isError}
          onRetryGodowns={() => {
            void godownOptions.refetch();
          }}
          data={registerQuery.data}
          isLoading={registerQuery.isLoading}
          isError={registerQuery.isError}
          paging={registerPaging}
          canUpdate={canUpdate}
          onOpenSettings={(row) => patchUi({ settingsCommodity: row, error: null })}
          onOpenStockModal={openStockModal}
          onOpenMovements={openCommodityMovements}
        />
      )}

      {isMovementTab && (
        <CommodityMovementTab
          activeTab={activeTab}
          data={movementsQuery.data}
          isLoading={movementsQuery.isLoading}
          isError={movementsQuery.isError}
          movementFilters={movementFilters}
          onPatchMovementFilters={patchMovementFilters}
          storeId={filters.storeId}
          onStoreChange={(storeId) => patchFilters({ storeId })}
          storeOptions={godownOptions.options}
          godownsLoading={godownOptions.isLoading}
          godownsError={godownOptions.isError}
          onRetryGodowns={() => {
            void godownOptions.refetch();
          }}
          selectedMovementCommodity={selectedMovementCommodity}
          onClearCommodityFilter={() => {
            patchUi({ selectedMovementCommodity: null });
            movementPaging.resetPagination();
          }}
          paging={movementPaging}
          canUpdate={canUpdate}
          canCreate={canCreate}
          onOpenStockModal={(mode) => openStockModal(mode)}
          onOpenTransferRegister={() => navigate(INVENTORY_ROUTES.transfers)}
          onNewTransfer={() => navigate(INVENTORY_ROUTES.newTransfer)}
          onViewMovement={(movement) => patchUi({ detailMovement: movement })}
        />
      )}

      {(activeTab === 'valuation' || activeTab === 'reorder') && (
        <CommoditySettingsTab
          kind={activeTab}
          data={settingsListQuery.data}
          isLoading={settingsListQuery.isLoading}
          isError={settingsListQuery.isError}
          onRetry={() => {
            void settingsListQuery.refetch();
          }}
          paging={settingsPaging}
          canUpdate={canUpdate}
          onEditSettings={(row) => patchUi({ settingsCommodity: row, error: null })}
        />
      )}

      {ui.stockModal && (
        <StockMovementModal
          key={`${ui.stockModal.mode}-${ui.stockModal.commodityId ?? 'new'}`}
          isOpen
          mode={ui.stockModal.mode}
          initialCommodityId={ui.stockModal.commodityId}
          onClose={() => patchUi({ stockModal: null })}
        />
      )}

      {ui.settingsCommodity && (
        <CommoditySettingsModal
          key={ui.settingsCommodity.commodityId}
          commodity={ui.settingsCommodity}
          onClose={() => patchUi({ settingsCommodity: null })}
        />
      )}

      <MovementDetailsModal
        movement={ui.detailMovement}
        onClose={() => patchUi({ detailMovement: null })}
      />
    </div>
  );
};

export default CommodityInventoryPage;
