import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Sprout } from 'lucide-react';
import { Alert, Button } from '../../../../../shared/components';
import { useDebouncedValue } from '../../../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { useGetFarmersPagedQuery } from '../../../../../features/farmers/api/farmersApi';
import { FarmersTableCard } from '../../../../../features/farmers/components/directory/FarmersTableCard';
import { FarmerDeletionModals } from '../../../../../features/farmers/components/directory/FarmerDeletionModals';
import { useFarmerDeletionActions } from '../../../../../features/farmers/hooks/useFarmerDeletionActions';
import type { FarmerFilters } from '../../../../../features/farmers/types/farmerDirectory.types';

export const FarmersPage: React.FC = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<FarmerFilters>({
    search: '',
    statusFilter: 'All',
    villageFilter: '',
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    pageNumber,
    pageSize,
    setPage,
    changePageSize,
    resetPagination,
    restorePageAfterRemoval,
    paginationParams,
  } = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const { data: pagedFarmers, isLoading, isFetching } = useGetFarmersPagedQuery({
    ...paginationParams,
    search: debouncedSearch.trim() || undefined,
    status: filters.statusFilter === 'All' ? undefined : filters.statusFilter,
    village: filters.villageFilter.trim() || undefined,
  });

  const {
    targets,
    isDeletingA,
    isDeletingB,
    setOptionATarget,
    setOptionBTarget,
    handleConfirmOptionA,
    handleConfirmOptionB,
  } = useFarmerDeletionActions({
    totalCount: pagedFarmers?.totalCount ?? 0,
    restorePageAfterRemoval,
    setActionError,
  });

  const items = pagedFarmers?.items ?? [];

  return (
    <div className="section-flow space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading farmers directory…" />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title text-primary flex items-center gap-2">
            <Sprout className="w-6 h-6 text-[#0F4C36]" />
            Farmers Directory
          </h1>
          <p className="page-subtitle mt-1">
            Register tenant-isolated farmers, link verified identities, manage drafts &amp; approved amendments.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          data-tour="farmers-add-btn"
          leadingIcon={<Plus className="w-4 h-4" />}
          onClick={() => navigate('/fpc/farmers/new')}
        >
          Register Farmer
        </Button>
      </div>

      {actionError && (
        <Alert tone="danger" variant="soft" size="sm" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      <div data-tour="farmers-table">
        <FarmersTableCard
          filters={filters}
        onSearchChange={(search) => {
          setFilters((prev) => ({ ...prev, search }));
          resetPagination();
        }}
        onStatusFilterChange={(statusFilter) => {
          setFilters((prev) => ({ ...prev, statusFilter }));
          resetPagination();
        }}
        onVillageFilterChange={(villageFilter) => {
          setFilters((prev) => ({ ...prev, villageFilter }));
          resetPagination();
        }}
        items={items}
        isLoading={isLoading}
        isFetching={isFetching}
        pageNumber={pageNumber}
        pageSize={pageSize}
        totalCount={pagedFarmers?.totalCount ?? 0}
        totalPages={pagedFarmers?.totalPages ?? 1}
        onPageChange={setPage}
        onPageSizeChange={changePageSize}
        onEditOrView={(id) => navigate(`/fpc/farmers/${id}`)}
        onRowClick={(id) => navigate(`/fpc/farmers/${id}/finance`)}
        onOpenSurveys={(farmerId) => navigate(`/fpc/surveys?farmerId=${farmerId}`)}
        onDeleteDraft={setOptionBTarget}
        onDeleteApproved={setOptionATarget}
      />
      </div>

      <FarmerDeletionModals
        targets={targets}
        isDeletingA={isDeletingA}
        isDeletingB={isDeletingB}
        onCloseOptionA={() => setOptionATarget(null)}
        onConfirmOptionA={handleConfirmOptionA}
        onCloseOptionB={() => setOptionBTarget(null)}
        onConfirmOptionB={handleConfirmOptionB}
      />
    </div>
  );
};

export default FarmersPage;
