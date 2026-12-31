import '../inventory.css';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import { useGetInventoryFarmerProductsQuery } from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import {
  InventoryPageTabs,
  type InventoryTabKey,
} from '../components/InventoryPageTabs';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { FarmerProductDetailModal } from '../components/farmer-products/FarmerProductDetailModal';
import {
  FarmerProductFilterBar,
  type FarmerProductFiltersState,
} from '../components/farmer-products/FarmerProductFilterBar';
import { FarmerProductKpiGrid } from '../components/farmer-products/FarmerProductKpiGrid';
import { FarmerProductSettingsModal } from '../components/farmer-products/FarmerProductSettingsModal';
import { FarmerProductsTable } from '../components/farmer-products/FarmerProductsTable';
import { FarmerProductUnitCards } from '../components/farmer-products/FarmerProductUnitCards';
import { useInventoryGodownOptions } from '../hooks/useInventoryGodownOptions';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import type {
  FarmerProductDatePreset,
  InventoryFarmerProductDetailDto,
} from '../types/inventory.types';
import { resolveDatePresetRange } from '../utils/farmerProductFormat';
import { getInventoryTabRoute } from '../utils/inventoryNavigation';

interface FarmerProductUiState {
  selectedProductId: string | null;
  settingsProduct: InventoryFarmerProductDetailDto | null;
  historyOpen: boolean;
  historyItemId: string | null;
}

const INITIAL_FILTERS: FarmerProductFiltersState = {
  search: '',
  category: '',
  storeId: '',
  stockStatus: '',
  supplierId: '',
  supplierFallback: null,
  unit: '',
  datePreset: 'all',
  dateFrom: '',
  dateTo: '',
};

const INITIAL_UI: FarmerProductUiState = {
  selectedProductId: null,
  settingsProduct: null,
  historyOpen: false,
  historyItemId: null,
};

export const InventoryItemsPage: React.FC = () => {
  const navigate = useNavigate();
  const { canView, canUpdate, canViewSupplierReceipts } = useInventoryPermissions();

  const [filters, setFilters] = useState<FarmerProductFiltersState>(INITIAL_FILTERS);
  const [ui, setUi] = useState<FarmerProductUiState>(INITIAL_UI);

  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const paging = usePaginationState({
    initialPageSize: 10,
    initialSortBy: 'name',
    initialSortDescending: false,
  });

  const {
    data: register,
    isLoading,
    isError,
    refetch,
  } = useGetInventoryFarmerProductsQuery(
    {
      search: debouncedSearch || undefined,
      category: filters.category || undefined,
      storeId: filters.storeId || undefined,
      stockStatus: filters.stockStatus || undefined,
      supplierId: filters.supplierId || undefined,
      unit: filters.unit || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      ...paging.paginationParams,
    },
    { skip: !canView }
  );

  const godownOptions = useInventoryGodownOptions({
    includeCode: true,
    allLabel: 'Godown',
    skip: !canView,
  });

  const items = register?.items ?? [];
  const totalCount = register?.totalCount ?? 0;
  const totalPages = register?.totalPages ?? 1;
  const availableUnits = register?.availableUnits ?? ['kg', 'bag', 'litre', 'unit', 'nos', 'kit', 'pack'];

  const patchFilters = (patch: Partial<FarmerProductFiltersState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    paging.resetPagination();
  };

  const handleDatePresetChange = (preset: FarmerProductDatePreset) => {
    if (preset === 'custom') {
      setFilters((prev) => ({ ...prev, datePreset: 'custom' }));
      return;
    }
    const range = resolveDatePresetRange(preset);
    patchFilters({
      datePreset: preset,
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
    });
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    paging.resetPagination();
  };

  const patchUi = (patch: Partial<FarmerProductUiState>) =>
    setUi((prev) => ({ ...prev, ...patch }));

  // DEC-01 (7 global tabs) & DEC-08 (Farmer Products is strictly read-only for stock movements).
  const handleTabNavigate = (key: InventoryTabKey) => {
    if (key === 'farmer-products') {
      return;
    }
    const route = getInventoryTabRoute(key);
    if (route) {
      navigate(route);
      return;
    }
    if (key === 'movements') {
      patchUi({ historyOpen: true, historyItemId: null });
      return;
    }
    // Adjustments remain Produce-only on Commodity Inventory; Transfers routes directly via getInventoryTabRoute.
    navigate(INVENTORY_ROUTES.commodity);
  };

  return (
    <div className="inventory-page">
      <InventoryPageTabs activeKey="farmer-products" onNavigate={handleTabNavigate} />

      <div>
        <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
        <h1 className="inventory-page-title">Farmer Products Inventory</h1>
        <p className="inventory-page-subtitle">
          Manage seeds, fertilisers, pesticides and agricultural equipment.
        </p>
      </div>

      {!canView ? (
        <p className="inventory-empty-state">You do not have permission to view inventory.</p>
      ) : (
        <>
          <FarmerProductKpiGrid summary={register?.summary} isLoading={isLoading} />

          <FarmerProductUnitCards
            groups={register?.unitGroups ?? []}
            isLoading={isLoading}
          />

          <FarmerProductFilterBar
            filters={filters}
            storeOptions={godownOptions.options}
            godownsLoading={godownOptions.isLoading}
            godownsError={godownOptions.isError}
            onRetryGodowns={() => {
              void godownOptions.refetch();
            }}
            availableUnits={availableUnits}
            onPatchFilters={patchFilters}
            onDatePresetChange={handleDatePresetChange}
            onReset={handleResetFilters}
          />

          <FarmerProductsTable
            items={items}
            totalCount={totalCount}
            pageNumber={paging.pageNumber}
            pageSize={paging.pageSize}
            totalPages={totalPages}
            isLoading={isLoading}
            isError={isError}
            sortBy={paging.sortBy}
            sortDescending={paging.sortDescending}
            canViewSupplierReceipts={canViewSupplierReceipts}
            onSort={paging.toggleSort}
            onPageChange={paging.setPage}
            onPageSizeChange={paging.changePageSize}
            onRetry={() => refetch()}
            onView={(item) => patchUi({ selectedProductId: item.inputProductId })}
            onOpenMovementHistory={() => patchUi({ historyOpen: true, historyItemId: null })}
            onOpenSupplierReceipts={() => navigate('/fpc/procurement/purchase-orders')}
          />
        </>
      )}

      <FarmerProductDetailModal
        inputProductId={ui.selectedProductId}
        storeId={filters.storeId || undefined}
        canUpdate={canUpdate}
        onClose={() => patchUi({ selectedProductId: null })}
        onEditSettings={(detail) => patchUi({ settingsProduct: detail })}
        onOpenFullMovements={(inputProductId) =>
          patchUi({ selectedProductId: null, historyOpen: true, historyItemId: inputProductId })
        }
      />

      {ui.settingsProduct && (
        <FarmerProductSettingsModal
          product={ui.settingsProduct}
          onClose={() => patchUi({ settingsProduct: null })}
        />
      )}

      {ui.historyOpen && (
        <MovementHistoryModal
          isOpen
          itemType="FarmerProduct"
          itemId={ui.historyItemId ?? undefined}
          storeId={filters.storeId || undefined}
          title="Farmer Product Movement History"
          description="Read-only ledger history from goods receipts and farmer purchases."
          onClose={() => patchUi({ historyOpen: false, historyItemId: null })}
        />
      )}
    </div>
  );
};

export default InventoryItemsPage;
