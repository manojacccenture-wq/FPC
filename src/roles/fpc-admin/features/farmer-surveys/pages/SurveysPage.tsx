import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Plus } from 'lucide-react';
import { Alert, Button, ConfirmationModal } from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay } from '../../../../../shared/loading';
import { resolveErrorMessage } from '../../../../../shared/forms/apiErrors';
import {
  useGetSurveysPagedQuery,
  useLazyCompareSurveysQuery,
  type FarmerSurveySummaryDto,
} from '../../../../../features/farmer-surveys/api/farmerSurveysApi';
import { SurveysTableCard } from '../../../../../features/farmer-surveys/components/directory/SurveysTableCard';
import { SurveyComparisonCard } from '../../../../../features/farmer-surveys/components/directory/SurveyComparisonCard';
import { CreateSurveyDraftModal } from '../../../../../features/farmer-surveys/components/directory/CreateSurveyDraftModal';
import { useSurveyDirectoryActions } from '../../../../../features/farmer-surveys/hooks/useSurveyDirectoryActions';
import { useCreateSurveyModal } from '../../../../../features/farmer-surveys/hooks/useCreateSurveyModal';
import type {
  SurveyCompareSelection,
  SurveyFilters,
} from '../../../../../features/farmer-surveys/types/surveyDirectory.types';

export const SurveysPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialFarmerId = searchParams.get('farmerId') ?? '';

  const [filters, setFilters] = useState<SurveyFilters>({
    search: '',
    kindFilter: 'All',
    statusFilter: 'All',
    yearFilter: '',
  });
  const [compareSelection, setCompareSelection] = useState<SurveyCompareSelection>({
    compareLeftId: '',
    compareRightId: '',
  });
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [compareVisible, setCompareVisible] = useState(false);

  const {
    pageNumber,
    pageSize,
    setPage,
    changePageSize,
    resetPagination,
    restorePageAfterRemoval,
    paginationParams,
  } = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: pagedSurveys, isLoading, isFetching } = useGetSurveysPagedQuery({
    ...paginationParams,
    farmerId: initialFarmerId || undefined,
    surveyKind: filters.kindFilter === 'All' ? undefined : filters.kindFilter,
    surveyYear: filters.yearFilter ? Number(filters.yearFilter) : undefined,
    status: filters.statusFilter === 'All' ? undefined : filters.statusFilter,
    search: filters.search.trim() || undefined,
  });

  const surveys = pagedSurveys?.items ?? [];

  const [triggerCompare, { data: compareResult, isFetching: isComparing }] =
    useLazyCompareSurveysQuery();

  const {
    deleteTarget,
    setDeleteTarget,
    isAmending,
    isDeleting,
    handleCreateAmendment,
    handleConfirmDelete,
  } = useSurveyDirectoryActions({
    totalCount: pagedSurveys?.totalCount ?? 0,
    restorePageAfterRemoval,
    setBannerError,
  });

  const {
    modalState,
    initialFarmerFallback,
    approvedForSelectedFarmer,
    prefillPreview,
    isCreating,
    openCreateModal,
    closeCreateModal,
    handleSelectFarmer,
    setNewKind,
    setNewYear,
    handleSelectSourceSurvey,
    setPrefillFromSource,
    handleCreateDraft,
  } = useCreateSurveyModal({
    initialFarmerId,
    surveys,
    setBannerError,
  });

  const handleToggleCompare = (surveyId: string) => {
    setCompareSelection((prev) => {
      if (prev.compareLeftId === surveyId) return { ...prev, compareLeftId: '' };
      if (prev.compareRightId === surveyId) return { ...prev, compareRightId: '' };
      if (!prev.compareLeftId) return { ...prev, compareLeftId: surveyId };
      if (!prev.compareRightId) return { ...prev, compareRightId: surveyId };
      return { compareLeftId: prev.compareRightId, compareRightId: surveyId };
    });
  };

  const handleRunCompare = async () => {
    if (!compareSelection.compareLeftId || !compareSelection.compareRightId) return;
    setBannerError(null);
    try {
      await triggerCompare({
        leftSurveyId: compareSelection.compareLeftId,
        rightSurveyId: compareSelection.compareRightId,
      }).unwrap();
      setCompareVisible(true);
    } catch (err: unknown) {
      setBannerError(resolveErrorMessage(err, 'Unable to compare surveys.'));
    }
  };

  return (
    <div className="section-flow space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading farmer surveys…" />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title text-primary flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#0F4C36]" />
            Farmer Baseline &amp; Annual Surveys
          </h1>
          <p className="page-subtitle mt-1">
            Versioned baseline &amp; annual surveys with immutable approved history and delta comparison.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          data-tour="surveys-add-btn"
          leadingIcon={<Plus className="w-4 h-4" />}
          onClick={openCreateModal}
        >
          New Survey Draft
        </Button>
      </div>

      {bannerError && (
        <Alert tone="danger" variant="soft" size="sm" onClose={() => setBannerError(null)}>
          {bannerError}
        </Alert>
      )}

      <div data-tour="surveys-table">
        <SurveysTableCard
        filters={filters}
        onSearchChange={(search) => {
          setFilters((prev) => ({ ...prev, search }));
          resetPagination();
        }}
        onKindFilterChange={(kindFilter) => {
          setFilters((prev) => ({ ...prev, kindFilter }));
          resetPagination();
        }}
        onStatusFilterChange={(statusFilter) => {
          setFilters((prev) => ({ ...prev, statusFilter }));
          resetPagination();
        }}
        onYearFilterChange={(yearFilter) => {
          setFilters((prev) => ({ ...prev, yearFilter }));
          resetPagination();
        }}
        compareSelection={compareSelection}
        isComparing={isComparing}
        onRunCompare={handleRunCompare}
        onToggleCompareSurvey={handleToggleCompare}
        items={surveys}
        isLoading={isLoading}
        isFetching={isFetching}
        isAmending={isAmending}
        pageNumber={pageNumber}
        pageSize={pageSize}
        totalCount={pagedSurveys?.totalCount ?? 0}
        totalPages={pagedSurveys?.totalPages ?? 1}
        onPageChange={setPage}
        onPageSizeChange={changePageSize}
        onOpenSurvey={(surveyId) => navigate(`/fpc/surveys/${surveyId}`)}
        onCreateAmendment={handleCreateAmendment}
        onDeleteDraft={(survey: FarmerSurveySummaryDto) => setDeleteTarget(survey)}
      />
      </div>

      {compareVisible && compareResult && (
        <SurveyComparisonCard
          compareResult={compareResult}
          onClear={() => {
            setCompareVisible(false);
            setCompareSelection({ compareLeftId: '', compareRightId: '' });
          }}
        />
      )}

      <CreateSurveyDraftModal
        modalState={modalState}
        initialFarmerFallback={initialFarmerFallback}
        approvedForSelectedFarmer={approvedForSelectedFarmer}
        hasPrefillPreview={Boolean(prefillPreview)}
        isCreating={isCreating}
        onClose={closeCreateModal}
        onSelectFarmer={handleSelectFarmer}
        onKindChange={setNewKind}
        onYearChange={setNewYear}
        onSelectSourceSurvey={handleSelectSourceSurvey}
        onPrefillFromSourceChange={setPrefillFromSource}
        onCreate={handleCreateDraft}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Draft Survey"
        description={`Delete draft ${deleteTarget?.surveyKind ?? ''} (${deleteTarget?.surveyYear ?? ''})? Approved versions are unaffected.`}
        confirmLabel="Delete Draft"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default SurveysPage;
