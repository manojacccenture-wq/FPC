import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Coins, Plus, Settings2 } from 'lucide-react';
import { Alert, Button } from '../../../../../shared/components';
import { AUTH_ROLES } from '../../../../../shared/config/appConfig';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { useAppSelector } from '../../../../../app/store/hooks';
import { useGetFpcSharePolicyQuery } from '../../../../../features/fpc/api/fpcApi';
import { useGetShareholdersPagedQuery } from '../../../../../features/shareholders/api/shareholdersApi';
import { ShareholdersTableCard } from '../../../../../features/shareholders/components/directory/ShareholdersTableCard';
import { ShareholderActionModals } from '../../../../../features/shareholders/components/directory/ShareholderActionModals';
import { ShareholderPolicyModal } from '../../../../../features/shareholders/components/directory/ShareholderPolicyModal';
import { useShareholderActions } from '../../../../../features/shareholders/hooks/useShareholderActions';
import { useShareholderPolicyModal } from '../../../../../features/shareholders/hooks/useShareholderPolicyModal';
import type {
  ShareholderBanner,
  ShareholderFilters,
} from '../../../../../features/shareholders/types/shareholderDirectory.types';

export const ShareholdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeFpcId, activeRole } = useAppSelector((state) => state.auth);
  const isTsfAdmin = activeRole === AUTH_ROLES.TSF_ADMIN;
  const isFpcAdmin = activeRole === AUTH_ROLES.FPC_ADMIN;

  const [filters, setFilters] = useState<ShareholderFilters>({
    search: '',
    statusFilter: 'All',
    paymentStatusFilter: 'All',
  });
  const [banner, setBanner] = useState<ShareholderBanner>(null);

  const {
    pageNumber,
    pageSize,
    setPage,
    changePageSize,
    resetPagination,
    restorePageAfterRemoval,
    paginationParams,
  } = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: sharePolicy } = useGetFpcSharePolicyQuery(activeFpcId ?? '', {
    skip: !activeFpcId,
  });

  const { data: pagedShareholders, isLoading, isFetching } = useGetShareholdersPagedQuery({
    ...paginationParams,
    fpcId: activeFpcId || undefined,
    search: filters.search.trim() || undefined,
    status: filters.statusFilter === 'All' ? undefined : filters.statusFilter,
    paymentVerificationStatus:
      filters.paymentStatusFilter === 'All' ? undefined : filters.paymentStatusFilter,
  });

  const {
    targets,
    isVerifying,
    isDeletingA,
    isDeletingB,
    setVerifyTarget,
    setOptionATarget,
    setOptionBTarget,
    handleConfirmVerifyPayment,
    handleConfirmDeleteApproved,
    handleConfirmDeleteDraft,
  } = useShareholderActions({
    isTsfAdmin,
    totalCount: pagedShareholders?.totalCount ?? 0,
    restorePageAfterRemoval,
    setBanner,
  });

  const {
    policyState,
    isUpdatingPolicy,
    openPolicyModal,
    closePolicyModal,
    setPolicyFaceValue,
    setPolicyMaxShares,
    handleSavePolicy,
  } = useShareholderPolicyModal({
    activeFpcId,
    sharePolicy,
    setBanner,
  });

  const items = pagedShareholders?.items ?? [];

  return (
    <div className="section-flow space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading shareholders…" />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title text-primary flex items-center gap-2">
            <Coins className="w-6 h-6 text-[#0F4C36]" />
            Shareholders &amp; Equity Capital
          </h1>
          <p className="page-subtitle mt-1">
            {isTsfAdmin
              ? 'Read-only cross-tenant shareholder register & reconciliation audit.'
              : `Direct Share Allotment • Face Value: ₹${sharePolicy?.faceValuePerShare ?? 100}/share • Max Limit: ${sharePolicy?.maxSharesPerShareholder ?? 100} shares`}
          </p>
        </div>
        {isFpcAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="md"
              data-tour="shareholders-policy-btn"
              leadingIcon={<Settings2 className="w-4 h-4" />}
              onClick={openPolicyModal}
            >
              Share Policy
            </Button>
            <Button
              variant="primary"
              size="md"
              data-tour="shareholders-add-btn"
              leadingIcon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('/fpc/shareholders/new')}
            >
              Register Shareholder
            </Button>
          </div>
        )}
      </div>

      {banner && (
        <Alert tone={banner.tone} variant="soft" size="sm" onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {isTsfAdmin && (
        <Alert tone="info" variant="soft" size="sm">
          TSF Central Admin Mode: Read-only audit view. Shareholder mutations, payments verification, and deletions are restricted to FPC Administrators.
        </Alert>
      )}

      <div data-tour="shareholders-table">
        <ShareholdersTableCard
        filters={filters}
        onSearchChange={(search) => {
          setFilters((prev) => ({ ...prev, search }));
          resetPagination();
        }}
        onStatusFilterChange={(statusFilter) => {
          setFilters((prev) => ({ ...prev, statusFilter }));
          resetPagination();
        }}
        onPaymentStatusFilterChange={(paymentStatusFilter) => {
          setFilters((prev) => ({ ...prev, paymentStatusFilter }));
          resetPagination();
        }}
        items={items}
        isLoading={isLoading}
        isFetching={isFetching}
        pageNumber={pageNumber}
        pageSize={pageSize}
        totalCount={pagedShareholders?.totalCount ?? 0}
        totalPages={pagedShareholders?.totalPages ?? 1}
        onPageChange={setPage}
        onPageSizeChange={changePageSize}
        isTsfAdmin={isTsfAdmin}
        isFpcAdmin={isFpcAdmin}
        onViewShareholder={(id) => navigate(`/fpc/shareholders/${id}`)}
        onViewReceipt={(id) => navigate(`/fpc/shareholders/${id}/receipt`)}
        onViewCertificate={(id) => navigate(`/fpc/shareholders/${id}/certificate`)}
        onVerifyShareholder={setVerifyTarget}
        onDeleteApproved={setOptionATarget}
        onDeleteDraft={setOptionBTarget}
      />
      </div>

      <ShareholderActionModals
        targets={targets}
        isVerifying={isVerifying}
        isDeletingA={isDeletingA}
        isDeletingB={isDeletingB}
        onCloseVerify={() => setVerifyTarget(null)}
        onConfirmVerify={handleConfirmVerifyPayment}
        onCloseOptionA={() => setOptionATarget(null)}
        onConfirmOptionA={handleConfirmDeleteApproved}
        onCloseOptionB={() => setOptionBTarget(null)}
        onConfirmOptionB={handleConfirmDeleteDraft}
      />

      <ShareholderPolicyModal
        policyState={policyState}
        isUpdatingPolicy={isUpdatingPolicy}
        onClose={closePolicyModal}
        onFaceValueChange={setPolicyFaceValue}
        onMaxSharesChange={setPolicyMaxShares}
        onSave={handleSavePolicy}
      />
    </div>
  );
};

export default ShareholdersPage;
