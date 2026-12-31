import '../inventory.css';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Select } from '../../../shared/components';
import {
  useGetInventoryGodownsQuery,
  useGetInventoryTransferRequestsQuery,
  useGetInventoryTransferSummaryQuery,
} from '../api/inventoryApi';
import { INVENTORY_ROUTES } from '../constants/inventoryRoutes';
import { GodownCardGrid } from '../components/godowns/GodownCardGrid';
import { GodownKpiGrid } from '../components/godowns/GodownKpiGrid';
import { GodownPendingTransfersSection } from '../components/godowns/GodownPendingTransfersSection';
import { GodownStockModal } from '../components/godowns/GodownStockModal';
import { useInventoryPermissions } from '../hooks/useInventoryPermissions';
import type { InventoryGodownCardDto } from '../types/inventory.types';

type StatusFilter = '' | 'Active' | 'Inactive';

export const GodownManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const { canView } = useInventoryPermissions();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [selectedGodown, setSelectedGodown] = useState<InventoryGodownCardDto | null>(null);

  const { data, isLoading, isError, refetch } = useGetInventoryGodownsQuery(
    statusFilter ? { status: statusFilter } : undefined,
    { skip: !canView }
  );
  const {
    data: pendingTransfers,
    isLoading: isTransfersLoading,
    isError: isTransfersError,
  } = useGetInventoryTransferRequestsQuery(
    { status: 'Pending', pageNumber: 1, pageSize: 10 },
    { skip: !canView }
  );
  const {
    data: transferSummary,
    isLoading: isTransferSummaryLoading,
    isError: isTransferSummaryError,
  } = useGetInventoryTransferSummaryQuery(undefined, { skip: !canView });

  return (
    <div className="inventory-page">
      <div className="inventory-godown-header">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">Godown Management</h1>
          <p className="inventory-page-subtitle">View stock by storage location.</p>
        </div>

        {canView && (
          <div className="inventory-godown-filter">
            <label htmlFor="godown-status-filter" className="inventory-godown-filter__label">
              Status
            </label>
            <div className="w-40">
              <Select
                id="godown-status-filter"
                size="sm"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                options={[
                  { value: '', label: 'All statuses' },
                  { value: 'Active', label: 'Active' },
                  { value: 'Inactive', label: 'Inactive' },
                ]}
              />
            </div>
          </div>
        )}
      </div>

      {!canView ? (
        <p className="inventory-empty-state">You do not have permission to view inventory.</p>
      ) : (
        <>
          <GodownKpiGrid
            summary={data?.summary}
            isLoading={isLoading}
            pendingTransfersCount={transferSummary?.pendingCount ?? 0}
            isTransfersLoading={isTransferSummaryLoading || isTransfersLoading}
            isTransfersError={isTransferSummaryError || isTransfersError}
          />

          <GodownCardGrid
            godowns={data?.godowns ?? []}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => refetch()}
            onViewDetails={(storeId) => navigate(INVENTORY_ROUTES.godownDetail(storeId))}
            onViewStock={(godown) => setSelectedGodown(godown)}
          />

          <GodownPendingTransfersSection
            pendingTransfers={pendingTransfers}
            isLoading={isTransfersLoading}
            isError={isTransfersError}
            onOpenTransfers={() => navigate(INVENTORY_ROUTES.transfers)}
          />

          <p className="inventory-fp-footer__caption">
            Commodity kg totals and farmer product quantities are shown separately on every godown.
          </p>
        </>
      )}

      <GodownStockModal godown={selectedGodown} onClose={() => setSelectedGodown(null)} />
    </div>
  );
};

export default GodownManagementPage;
