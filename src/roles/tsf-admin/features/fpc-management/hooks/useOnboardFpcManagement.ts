import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '../../../../../app/store/hooks';
import { useDeleteFpcMutation } from '../../../../../features/fpc/api/fpcApi';
import {
  useCreateFpcInvitationMutation,
  useGetOnboardRecordsQuery,
  useLazyGetOnboardRecordsQuery,
  useRevokeFpcInvitationMutation,
} from '../../../../../features/onboarding/api/fpcInvitationApi';
import { registrationDraftStorage } from '../../../../../features/onboarding/api/registrationDraftStorage';
import { resolveErrorMessage } from '../../../../../shared/forms';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { useNotification } from '../../../../../shared/notifications';
import { downloadCsvFile } from '../../../../../shared/utils/csv';
import type { InviteFpcFormData } from '../components/InviteFpcModal';
import {
  buildOnboardRecordsCsv,
  extractTokenFromRegistrationUrl,
  mapOnboardDtoToFpcRecord,
  resolveRegistrationUrl,
  type FpcRecord,
  type OnboardStatusFilter,
} from '../utils/onboardFpcRecords';

interface OnboardFiltersState {
  search: string;
  status: OnboardStatusFilter;
}

interface InvitationBannerState {
  message: string | null;
  link: string | null;
  copied: boolean;
}

const INITIAL_BANNER_STATE: InvitationBannerState = {
  message: null,
  link: null,
  copied: false,
};

/**
 * Manages TSF Admin FPC onboarding directory state: server-paginated/filtered queries,
 * invitation dispatch & revocation, soft-delete workflow, CSV export, and detail navigation.
 */
export function useOnboardFpcManagement() {
  const [filters, setFilters] = useState<OnboardFiltersState>({ search: '', status: 'All' });
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [banner, setBanner] = useState<InvitationBannerState>(INITIAL_BANNER_STATE);
  const [fpcToDelete, setFpcToDelete] = useState<FpcRecord | null>(null);

  const navigate = useNavigate();
  const { notify } = useNotification();
  const currentUser = useAppSelector((state) => state.auth.currentUser);

  const {
    pageNumber,
    pageSize,
    sortBy,
    sortDescending,
    setPage,
    changePageSize,
    resetPagination,
    restorePageAfterRemoval,
    paginationParams,
  } = usePaginationState({
    initialPage: 1,
    initialPageSize: 10,
    initialSortBy: 'created',
    initialSortDescending: true,
  });

  const {
    data: onboardPaged,
    isLoading: isLoadingRecords,
    isFetching: isFetchingRecords,
  } = useGetOnboardRecordsQuery({
    ...paginationParams,
    search: filters.search,
    status: filters.status,
  });

  const [triggerExport, { isFetching: isExporting }] = useLazyGetOnboardRecordsQuery();
  const [createFpcInvitation] = useCreateFpcInvitationMutation();
  const [revokeFpcInvitation] = useRevokeFpcInvitationMutation();
  const [deleteFpc, { isLoading: isDeletingFpc }] = useDeleteFpcMutation();

  const tableRecords: FpcRecord[] = useMemo(
    () => (onboardPaged?.items ?? []).map(mapOnboardDtoToFpcRecord),
    [onboardPaged?.items]
  );

  const handleSearchChange = (search: string) => {
    setFilters((prev) => ({ ...prev, search }));
    resetPagination();
  };

  const handleFilterChange = (status: OnboardStatusFilter) => {
    setFilters((prev) => ({ ...prev, status }));
    resetPagination();
  };

  const handleResetFilters = () => {
    setFilters({ search: '', status: 'All' });
    resetPagination();
  };

  const handleRowClick = (record: FpcRecord) => {
    const targetId = record.invitationId || record.fpcId || record.id;
    navigate(`/admin/onboard/${encodeURIComponent(targetId)}?type=${record.recordType}`, {
      state: { record, type: record.recordType },
    });
  };

  const handleDelete = async (record: FpcRecord) => {
    if (record.invitationId) {
      try {
        await revokeFpcInvitation(record.invitationId).unwrap();
        setBanner({
          message: 'Invitation successfully revoked.',
          link: null,
          copied: false,
        });
        notify('Invitation successfully revoked.', 'success');
      } catch (err: unknown) {
        notify(
          resolveErrorMessage(err, 'We could not revoke this invitation. Please try again.'),
          'danger',
          'Revoke failed'
        );
      }
    } else if (record.fpcId) {
      setFpcToDelete(record);
    }
  };

  const handleConfirmDelete = async () => {
    if (!fpcToDelete?.fpcId) return;
    try {
      const totalCountBeforeRemoval = onboardPaged?.totalCount ?? 0;
      await deleteFpc(fpcToDelete.fpcId).unwrap();
      restorePageAfterRemoval(1, totalCountBeforeRemoval);
      notify(`FPC "${fpcToDelete.name}" successfully deleted.`, 'success');
      setFpcToDelete(null);
    } catch (err: unknown) {
      notify(
        resolveErrorMessage(err, 'We could not delete this FPC. Please try again.'),
        'danger',
        'Delete failed'
      );
    }
  };

  const handleInviteSubmit = async (data: InviteFpcFormData) => {
    const result = await createFpcInvitation(data).unwrap();
    const rawToken = extractTokenFromRegistrationUrl(result.registrationUrl);
    if (rawToken && result.id) {
      registrationDraftStorage.saveTokenMapping(rawToken, result.id, result.companyName);
    }
    setBanner({
      message: `Invitation dispatched to ${result.nominatedAdmin} (${result.email})`,
      link: result.registrationUrl,
      copied: false,
    });
    notify(`Invitation dispatched to ${result.nominatedAdmin} (${result.email})`, 'success');
  };

  const handleCopyInvitationLink = () => {
    if (!banner.link) return;
    const fullUrl = resolveRegistrationUrl(banner.link);
    navigator.clipboard.writeText(fullUrl);
    setBanner((prev) => ({ ...prev, copied: true }));
    setTimeout(() => {
      setBanner((prev) => ({ ...prev, copied: false }));
    }, 2000);
  };

  const dismissBanner = () => {
    setBanner(INITIAL_BANNER_STATE);
  };

  const handleDownloadCsv = async () => {
    try {
      const exportResult = await triggerExport({
        search: filters.search,
        status: filters.status,
        sortBy,
        sortDescending,
        all: true,
      }).unwrap();

      const items = exportResult.items ?? [];
      if (items.length === 0) {
        notify('No records available to download.', 'warning');
        return;
      }

      const csvContent = buildOnboardRecordsCsv(items);
      const fileName = `fpc_onboarding_records_${new Date().toISOString().slice(0, 10)}.csv`;
      downloadCsvFile(fileName, csvContent);
      notify('Records exported successfully.', 'success');
    } catch (err: unknown) {
      notify(
        resolveErrorMessage(err, 'We could not export records. Please try again.'),
        'danger',
        'Export failed'
      );
    }
  };

  return {
    orgName: currentUser?.activeFpcName || 'Tata Steel Foundation',
    filters,
    pageNumber,
    pageSize,
    totalCount: onboardPaged?.totalCount ?? 0,
    totalPages: onboardPaged?.totalPages ?? 0,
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
  };
}
