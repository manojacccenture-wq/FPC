import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../../shared/components';
import {
  useGetInventoryGodownDetailQuery,
  useGetInventoryTransferRequestsQuery,
} from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { MovementDetailsModal } from '../components/MovementDetailsModal';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { FarmerProductDetailModal } from '../components/farmer-products/FarmerProductDetailModal';
import { GodownDetailInfoRow } from '../components/godowns/detail/GodownDetailInfoRow';
import { GodownDetailKpiGrid } from '../components/godowns/detail/GodownDetailKpiGrid';
import { GodownDetailMovementsTable } from '../components/godowns/detail/GodownDetailMovementsTable';
import { GodownDetailStockTable } from '../components/godowns/detail/GodownDetailStockTable';
import { GodownCommodityTabPanel } from '../components/godowns/detail/GodownCommodityTabPanel';
import { GodownFarmerProductsTabPanel } from '../components/godowns/detail/GodownFarmerProductsTabPanel';
import { GodownMovementHistoryTabPanel } from '../components/godowns/detail/GodownMovementHistoryTabPanel';
import { GodownTransfersTabPanel } from '../components/godowns/detail/GodownTransfersTabPanel';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import type {
  InventoryGodownStockRowDto,
  InventoryMovementDto,
} from '../types/inventory.types';
import { formatStoreTypeLabel } from '../utils/inventoryFormat';

type DetailTabKey =
  | 'overview'
  | 'commodity'
  | 'farmer-products'
  | 'transfers'
  | 'movements';

const DETAIL_TABS: ReadonlyArray<{ key: DetailTabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'commodity', label: 'Commodity Stock' },
  { key: 'farmer-products', label: 'Farmer Products Stock' },
  { key: 'transfers', label: 'Transfers' },
  { key: 'movements', label: 'Movement History' },
];

interface GodownDetailUiState {
  activeTab: DetailTabKey;
  selectedFarmerProductId: string | null;
  commodityHistory: { id: string; name: string } | null;
  selectedMovement: InventoryMovementDto | null;
}

const INITIAL_UI_STATE: GodownDetailUiState = {
  activeTab: 'overview',
  selectedFarmerProductId: null,
  commodityHistory: null,
  selectedMovement: null,
};

export const GodownDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { storeId } = useParams<{ storeId: string }>();
  const { canView } = useInventoryPermissions();

  const [ui, setUi] = useState<GodownDetailUiState>(INITIAL_UI_STATE);

  const {
    data: detail,
    isLoading,
    isError,
    refetch,
  } = useGetInventoryGodownDetailQuery(
    { storeId: storeId ?? '' },
    { skip: !canView || !storeId }
  );
  const {
    data: godownPendingTransfers,
    isLoading: isTransfersLoading,
    isError: isTransfersError,
  } = useGetInventoryTransferRequestsQuery(
    { storeId: storeId ?? '', status: 'Pending', pageNumber: 1, pageSize: 1 },
    { skip: !canView || !storeId }
  );

  const patchUi = (patch: Partial<GodownDetailUiState>) =>
    setUi((prev) => ({ ...prev, ...patch }));

  const handleViewStockItem = (row: InventoryGodownStockRowDto) => {
    if (row.itemType === 'FarmerProduct') {
      patchUi({ selectedFarmerProductId: row.itemId });
      return;
    }
    patchUi({ commodityHistory: { id: row.itemId, name: row.name } });
  };

  if (!canView) {
    return (
      <div className="inventory-page">
        <p className="inventory-empty-state">You do not have permission to view inventory.</p>
      </div>
    );
  }

  if (!storeId || isError || (!isLoading && !detail)) {
    return (
      <div className="inventory-page">
        <div className="inventory-table-card inventory-godown-empty">
          <p className="inventory-empty-state">
            The requested godown could not be loaded or you do not have access to it.
          </p>
          <div className="inventory-godown-card__actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate(INVENTORY_ROUTES.godowns)}
            >
              Back to Godowns
            </Button>
            {storeId && (
              <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="inventory-page">
      <div className="inventory-godown-header">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">
            {isLoading ? 'Loading godown...' : detail?.storeName}
          </h1>
          <p className="inventory-page-subtitle">
            {isLoading || !detail
              ? 'Loading operational details...'
              : `${formatStoreTypeLabel(detail.storeType)} · Manager ${detail.managerName || '—'} · ${detail.status}`}
          </p>
        </div>
      </div>

      <GodownDetailKpiGrid
        detail={detail}
        isLoading={isLoading}
        pendingTransfersCount={godownPendingTransfers?.totalCount ?? 0}
        isTransfersLoading={isTransfersLoading}
        isTransfersError={isTransfersError}
      />

      <div
        className="inventory-godown-detail-tabs"
        role="tablist"
        aria-label="Godown detail sections"
      >
        {DETAIL_TABS.map((tab) => {
          const isActive = ui.activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`inventory-godown-detail-tab${isActive ? ' is-active' : ''}`}
              onClick={() => patchUi({ activeTab: tab.key })}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading || !detail ? (
        <div className="inventory-godown-card inventory-godown-card--skeleton" aria-busy="true" />
      ) : (
        <>
          {ui.activeTab === 'overview' && (
            <>
              <GodownDetailInfoRow detail={detail} />
              <GodownDetailStockTable
                storeName={detail.storeName}
                items={detail.stockItems}
                onViewItem={handleViewStockItem}
              />
              <GodownDetailMovementsTable
                movements={detail.recentMovements}
                onViewMovement={(movement) => patchUi({ selectedMovement: movement })}
              />
            </>
          )}

          {ui.activeTab === 'commodity' && (
            <GodownCommodityTabPanel
              storeId={detail.storeId}
              onViewCommodity={(id, name) => patchUi({ commodityHistory: { id, name } })}
            />
          )}

          {ui.activeTab === 'farmer-products' && (
            <GodownFarmerProductsTabPanel
              storeId={detail.storeId}
              onViewProduct={(id) => patchUi({ selectedFarmerProductId: id })}
            />
          )}

          {ui.activeTab === 'transfers' && (
            <GodownTransfersTabPanel
              storeId={detail.storeId}
              onOpenTransfers={() => navigate(INVENTORY_ROUTES.transfers)}
            />
          )}

          {ui.activeTab === 'movements' && (
            <GodownMovementHistoryTabPanel
              storeId={detail.storeId}
              onViewMovement={(movement) => patchUi({ selectedMovement: movement })}
            />
          )}
        </>
      )}

      <FarmerProductDetailModal
        inputProductId={ui.selectedFarmerProductId}
        storeId={storeId}
        canUpdate={false}
        onClose={() => patchUi({ selectedFarmerProductId: null })}
        onEditSettings={() => undefined}
        onOpenFullMovements={() =>
          patchUi({ selectedFarmerProductId: null, activeTab: 'movements' })
        }
      />

      {ui.commodityHistory && (
        <MovementHistoryModal
          isOpen
          itemType="Commodity"
          itemId={ui.commodityHistory.id}
          storeId={storeId}
          title={`${ui.commodityHistory.name} — Movement History`}
          description="Ledger movements for this commodity in this godown."
          onClose={() => patchUi({ commodityHistory: null })}
        />
      )}

      <MovementDetailsModal
        variant="godown"
        movement={ui.selectedMovement}
        onClose={() => patchUi({ selectedMovement: null })}
      />
    </div>
  );
};

export default GodownDetailPage;
