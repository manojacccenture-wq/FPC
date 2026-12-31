import React from 'react';
import { Search } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Pagination,
  Table,
} from '../../../../../shared/components';
import { InviteFpcModal } from '../components/InviteFpcModal';
import { InvitationSuccessBanner } from '../components/InvitationSuccessBanner';
import { buildOnboardFpcColumns } from '../components/OnboardRecordsColumns';
import { DeleteFpcConfirmModal } from '../components/DeleteFpcConfirmModal';
import { useOnboardFpcManagement } from '../hooks/useOnboardFpcManagement';
import { ONBOARD_STATUS_FILTERS } from '../utils/onboardFpcRecords';

/**
 * TSF Administrator FPC onboarding directory page for tracking registrations, dispatching
 * invitations, revoking/soft-deleting records, and exporting CSV reports.
 */
export const OnboardNewFpcPage: React.FC = () => {
  const {
    orgName,
    filters,
    pageNumber,
    pageSize,
    totalCount,
    totalPages,
    tableRecords,
    isLoadingRecords,
    isFetchingRecords,
    isExporting,
    isDeletingFpc,
    isInviteModalOpen,
    setIsInviteModalOpen,
    banner,
    fpcToDelete,
    setFpcToDelete,
    setPage,
    changePageSize,
    handleSearchChange,
    handleFilterChange,
    handleResetFilters,
    handleRowClick,
    handleDelete,
    handleConfirmDelete,
    handleInviteSubmit,
    handleCopyInvitationLink,
    dismissBanner,
    handleDownloadCsv,
  } = useOnboardFpcManagement();

  const fpcColumns = buildOnboardFpcColumns({
    onViewDetails: handleRowClick,
    onRevokeOrDelete: handleDelete,
    onRequestDeleteFpc: setFpcToDelete,
  });

  const emptyState = (
    <>
      <p className="font-medium">No FPC records found</p>
      <small className="text-secondary mt-1 block">
        {filters.search
          ? `No results matching "${filters.search}"`
          : 'No records match the current filter.'}
      </small>
      {(filters.search || filters.status !== 'All') && (
        <Button variant="outline" size="xs" onClick={handleResetFilters} className="mt-3 text-xs">
          Reset Filters
        </Button>
      )}
    </>
  );

  const paginationFooter = (
    <Pagination
      pageNumber={pageNumber}
      pageSize={pageSize}
      totalCount={totalCount}
      totalPages={totalPages}
      onPageChange={setPage}
      onPageSizeChange={changePageSize}
      isLoading={isFetchingRecords}
    />
  );

  return (
    <div className="section-flow text-left">
      {banner.message && (
        <InvitationSuccessBanner
          message={banner.message}
          link={banner.link}
          copied={banner.copied}
          onCopyLink={handleCopyInvitationLink}
          onClose={dismissBanner}
        />
      )}

      <Card className="card-padding space-y-6">
        <div>
          <h3 className="text-primary tracking-tight">FPC onboarding</h3>
          <p className="text-secondary mt-1">
            {totalCount} records · {orgName}
          </p>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="w-full md:max-w-xs lg:max-w-sm">
            <Input
              size="sm"
              placeholder="Search records"
              value={filters.search}
              onChange={(e) => handleSearchChange(e.target.value)}
              leadingIcon={<Search className="w-4 h-4 text-secondary" />}
              className="h-10"
            />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {ONBOARD_STATUS_FILTERS.map((status) => (
              <Button
                key={status}
                variant={filters.status === status ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => handleFilterChange(status)}
                className={`h-10 px-5 font-semibold rounded-control transition-colors ${
                  filters.status === status ? 'border-forest-200' : 'text-secondary'
                }`}
              >
                {status}
              </Button>
            ))}

            <Button variant="primary" size="sm" onClick={() => setIsInviteModalOpen(true)}>
              Invite fpc
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadCsv}
              disabled={isExporting}
              className="h-10 px-5 border-forest-200"
            >
              {isExporting ? 'Exporting...' : 'Download'}
            </Button>
          </div>
        </div>

        <Table
          data={tableRecords}
          columns={fpcColumns}
          getRowKey={(item) => `${item.recordType}:${item.invitationId ?? item.fpcId ?? item.id}`}
          ariaLabel="FPC onboarding records"
          isLoading={isLoadingRecords}
          emptyState={emptyState}
          footer={paginationFooter}
          onRowClick={handleRowClick}
        />
      </Card>

      <InviteFpcModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        onSubmitInvite={handleInviteSubmit}
      />

      <DeleteFpcConfirmModal
        fpcToDelete={fpcToDelete}
        isDeleting={isDeletingFpc}
        onCancel={() => setFpcToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
