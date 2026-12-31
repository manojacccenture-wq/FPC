import '../inventory.css';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Alert, Button } from '../../../shared/components';
import {
  useGetInventoryTransferRequestsQuery,
  useGetInventoryTransferSummaryQuery,
} from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { StockTransferFiltersBar } from '../components/transfers/StockTransferFiltersBar';
import { StockTransferKpiGrid } from '../components/transfers/StockTransferKpiGrid';
import { StockTransferPolicyModal } from '../components/transfers/StockTransferPolicyModal';
import { StockTransferTableCard } from '../components/transfers/StockTransferTableCard';
import { useInventoryGodownOptions } from '../hooks/useInventoryGodownOptions';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import { useStockTransferFilters } from '../hooks/useStockTransferFilters';

export const StockTransfersPage: React.FC = () => {
  const navigate = useNavigate();
  const { isTsfAdmin, canView, canCreate, canApprove, canEditPolicy } =
    useInventoryPermissions();

  const [policyOpen, setPolicyOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const { filters, patchFilters, resetFilters, paging, queryParams } = useStockTransferFilters();

  const summaryQuery = useGetInventoryTransferSummaryQuery(undefined, { skip: !canView });
  const godownsQuery = useInventoryGodownOptions({ skip: !canView });
  const transfersQuery = useGetInventoryTransferRequestsQuery(queryParams, { skip: !canView });

  if (!canView) {
    return (
      <div className="inventory-page">
        <p className="py-8 text-center text-sm text-secondary">
          You do not have permission to view stock transfers.
        </p>
      </div>
    );
  }

  return (
    <div className="inventory-page">
      <div className="inventory-godown-header">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">Stock Transfers</h1>
          <p className="inventory-page-subtitle">
            Track inter-godown requests, approvals and completed stock moves
          </p>
        </div>

        {canCreate && (
          <div className="inventory-actions">
            <Button
              type="button"
              size="sm"
              leadingIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => navigate(INVENTORY_ROUTES.newTransfer)}
            >
              New Transfer
            </Button>
          </div>
        )}
      </div>

      {bannerMsg && (
        <Alert tone="success" variant="soft" size="sm" onClose={() => setBannerMsg(null)}>
          {bannerMsg}
        </Alert>
      )}

      <StockTransferKpiGrid
        summary={summaryQuery.data}
        isLoading={summaryQuery.isLoading}
        isError={summaryQuery.isError}
        onRetry={() => {
          void summaryQuery.refetch();
        }}
      />

      <StockTransferFiltersBar
        filters={filters}
        godowns={godownsQuery.godowns}
        godownsLoading={godownsQuery.isLoading}
        godownsError={godownsQuery.isError}
        onRetryGodowns={() => {
          void godownsQuery.refetch();
        }}
        onChange={patchFilters}
        onReset={resetFilters}
      />

      <StockTransferTableCard
        data={transfersQuery.data}
        isLoading={transfersQuery.isLoading}
        isFetching={transfersQuery.isFetching}
        isError={transfersQuery.isError}
        canApprove={canApprove}
        onRetry={() => {
          void transfersQuery.refetch();
        }}
        onPageChange={paging.setPage}
        onPageSizeChange={paging.changePageSize}
        onOpenTransfer={(item) => navigate(INVENTORY_ROUTES.transferDetail(item.id))}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-secondary">
          Pending transfers do not change stock. Approved transfers post both godown balances once.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <Button
              type="button"
              size="sm"
              leadingIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => navigate(INVENTORY_ROUTES.newTransfer)}
            >
              New Transfer
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setMovementOpen(true)}
          >
            View Stock Movement
          </Button>
          {!isTsfAdmin && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPolicyOpen(true)}
            >
              Approval Policy
            </Button>
          )}
        </div>
      </div>

      <StockTransferPolicyModal
        isOpen={policyOpen}
        canEditPolicy={canEditPolicy}
        onClose={() => setPolicyOpen(false)}
        onSaved={setBannerMsg}
      />

      <MovementHistoryModal
        isOpen={movementOpen}
        onClose={() => setMovementOpen(false)}
        movementType="Transfer"
        title="Stock Movement History"
        description="Posted stock transfer movements. Pending transfers do not appear here."
      />
    </div>
  );
};

export default StockTransfersPage;
