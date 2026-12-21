import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus } from 'lucide-react';
import { Alert, Button, ConfirmationModal } from '../../../../../shared/components';
import { useDebouncedValue } from '../../../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import {
  useDeleteStoreMutation,
  useGetStoreDashboardQuery,
  useGetStoresQuery,
  useUpdateStoreStatusMutation,
} from '../../../../../features/stores/api/storesApi';
import { StoreAnalyticsRow } from '../../../../../features/stores/components/StoreAnalyticsRow';
import { StoresFilterBar } from '../../../../../features/stores/components/StoresFilterBar';
import { StoreStatsCards } from '../../../../../features/stores/components/StoreStatsCards';
import { StoresTableCard } from '../../../../../features/stores/components/StoresTableCard';
import {
  useStoreManagementState,
  type StoreFiltersState,
} from '../../../../../features/stores/hooks/useStoreManagementState';

interface StoreManagementPageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const StoreManagementPage: React.FC<StoreManagementPageProps> = ({
  readOnly = false,
  basePath = '/fpc/stores',
}) => {
  const navigate = useNavigate();
  const { state, dispatch } = useStoreManagementState();
  const { filters, storeToDelete, historyBlockedStore, feedbackError } = state;

  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const { pageNumber, pageSize, setPage, changePageSize, resetPagination } = usePaginationState({
    initialPageSize: 10,
  });

  const handleFilterChange = (patch: Partial<StoreFiltersState>) => {
    dispatch({ type: 'FILTER_CHANGED', patch });
    resetPagination();
  };

  const { data: dashboard, isLoading: dashboardLoading } = useGetStoreDashboardQuery({
    yearMonth: filters.yearMonth,
  });

  const { data: storesPage, isLoading: storesLoading } = useGetStoresQuery({
    search: debouncedSearch || undefined,
    status: filters.status || undefined,
    district: filters.district || undefined,
    storeType: filters.storeType || undefined,
    yearMonth: filters.yearMonth,
    pageNumber,
    pageSize,
  });

  const [deleteStore, { isLoading: isDeleting }] = useDeleteStoreMutation();
  const [updateStoreStatus, { isLoading: isDeactivating }] = useUpdateStoreStatusMutation();

  const stores = storesPage?.items ?? [];
  const totalCount = storesPage?.totalCount ?? 0;
  const totalPages = storesPage?.totalPages ?? 1;

  const handleExportCsv = () => {
    const headers = [
      'Store ID',
      'Store Name',
      'Store Manager',
      'District',
      'State',
      'Store Type',
      'Total Sales (INR)',
      'Inventory Items',
      'Status',
    ];
    const rows = stores.map((s) => [
      s.storeCode,
      s.storeName,
      s.managerName,
      s.district,
      s.state,
      s.storeType,
      String(s.totalSales),
      String(s.inventoryItems),
      s.status,
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `fpc-stores-${filters.yearMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    const store = storeToDelete;
    if (!store) return;
    dispatch({ type: 'DELETE_STARTED' });
    try {
      await deleteStore(store.id).unwrap();
      dispatch({ type: 'DELETE_SUCCEEDED' });
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: { message?: string; errorCode?: string } };
      dispatch({
        type: 'DELETE_FAILED',
        store,
        hasHistory: apiErr?.status === 409 || apiErr?.data?.errorCode === 'STORE_HAS_HISTORY',
        message: apiErr?.data?.message ?? null,
      });
    }
  };

  const handleDeactivateBlockedStore = async () => {
    const store = historyBlockedStore;
    if (!store) return;
    try {
      await updateStoreStatus({ id: store.id, status: 'Inactive' }).unwrap();
      dispatch({ type: 'DEACTIVATE_SUCCEEDED' });
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      dispatch({ type: 'DEACTIVATE_FAILED', message: apiErr?.data?.message ?? null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
            AGRI BUSINESS
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Store Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, manage and monitor all FPC stores.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            data-tour="stores-export-btn"
            onClick={handleExportCsv}
            disabled={stores.length === 0}
            className="gap-2"
          >
            <Download className="w-4 h-4" />
            Export Report
          </Button>
          {!readOnly && (
            <Button
              variant="primary"
              data-tour="stores-add-btn"
              onClick={() => navigate(`${basePath}/new`)}
              className="gap-2"
            >
              <Plus className="w-4 h-4" />
              Create New Store
            </Button>
          )}
        </div>
      </div>

      {feedbackError && (
        <Alert tone="danger" title="Action failed">
          {feedbackError}
        </Alert>
      )}

      <div data-tour="stores-stats">
        <StoreStatsCards dashboard={dashboard} isLoading={dashboardLoading} />
      </div>

      <div data-tour="stores-filters">
        <StoresFilterBar
          search={filters.search}
          onSearchChange={(val) => handleFilterChange({ search: val })}
          status={filters.status}
          onStatusChange={(val) => handleFilterChange({ status: val })}
          district={filters.district}
          onDistrictChange={(val) => handleFilterChange({ district: val })}
          districtOptions={dashboard?.districtOptions ?? []}
          storeType={filters.storeType}
          onStoreTypeChange={(val) => handleFilterChange({ storeType: val })}
          yearMonth={filters.yearMonth}
          onYearMonthChange={(val) => handleFilterChange({ yearMonth: val })}
        />
      </div>

      <div data-tour="stores-table">
        <StoresTableCard
        stores={stores}
        totalCount={totalCount}
        pageNumber={pageNumber}
        pageSize={pageSize}
        totalPages={totalPages}
        isLoading={storesLoading}
        readOnly={readOnly}
        onPageChange={setPage}
        onPageSizeChange={changePageSize}
        onView={(store) => navigate(`${basePath}/${store.id}`)}
        onEdit={(store) => navigate(`${basePath}/${store.id}/edit`)}
        onDelete={(store) => dispatch({ type: 'DELETE_REQUESTED', store })}
      />

      <StoreAnalyticsRow dashboard={dashboard} />
      </div>

      <ConfirmationModal
        isOpen={Boolean(storeToDelete)}
        onClose={() => dispatch({ type: 'DELETE_CANCELLED' })}
        onConfirm={handleConfirmDelete}
        title="Delete Store"
        description={
          storeToDelete
            ? `Are you sure you want to delete "${storeToDelete.storeName}" (${storeToDelete.storeCode})? Stores with historical sales or inventory records cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Store"
        variant="destructive"
        isLoading={isDeleting}
      />

      <ConfirmationModal
        isOpen={Boolean(historyBlockedStore)}
        onClose={() => dispatch({ type: 'HISTORY_DIALOG_CLOSED' })}
        onConfirm={handleDeactivateBlockedStore}
        title="Store Has Historical Records"
        description={
          historyBlockedStore
            ? `"${historyBlockedStore.storeName}" has historical sales or inventory records and cannot be deleted. Would you like to mark it as Inactive instead to preserve historical data?`
            : ''
        }
        confirmLabel="Mark as Inactive"
        variant="primary"
        isLoading={isDeactivating}
      />
    </div>
  );
};

export default StoreManagementPage;
