import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, ClipboardCheck, GitCompare, FileEdit, CopyPlus, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Select,
  Badge,
  Pagination,
  Modal,
  Alert,
  ConfirmationModal,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { GlobalLoadingOverlay, usePageLoading } from '../../../../../shared/loading';
import { resolveErrorMessage } from '../../../../../shared/forms/apiErrors';
import { useGetFarmersPagedQuery } from '../../../../../features/farmers/api/farmersApi';
import {
  useGetSurveysPagedQuery,
  useCreateSurveyDraftMutation,
  useCreateSurveyAmendmentDraftMutation,
  useDeleteDraftSurveyMutation,
  useLazyGetPrefillPreviewQuery,
  useLazyCompareSurveysQuery,
  type FarmerSurveySummaryDto,
} from '../../../../../features/farmer-surveys/api/farmerSurveysApi';

export const SurveysPage: React.FC = () => {
  const navigate = useNavigate();
  const { withPageLoading } = usePageLoading();
  const [searchParams] = useSearchParams();
  const initialFarmerId = searchParams.get('farmerId') ?? '';

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(Boolean(initialFarmerId));
  const [selectedFarmerId, setSelectedFarmerId] = useState(initialFarmerId);
  const [newKind, setNewKind] = useState<'INITIAL_BASELINE' | 'ANNUAL_SURVEY'>('ANNUAL_SURVEY');
  const [newYear, setNewYear] = useState(String(new Date().getFullYear()));
  const [sourceSurveyId, setSourceSurveyId] = useState('');
  const [prefillFromSource, setPrefillFromSource] = useState(true);
  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<FarmerSurveySummaryDto | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const { pageNumber, pageSize, setPage, changePageSize, resetPagination, restorePageAfterRemoval, paginationParams } =
    usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: pagedSurveys, isLoading, isFetching } = useGetSurveysPagedQuery({
    ...paginationParams,
    farmerId: initialFarmerId || undefined,
    surveyKind: kindFilter === 'All' ? undefined : kindFilter,
    surveyYear: yearFilter ? Number(yearFilter) : undefined,
    status: statusFilter === 'All' ? undefined : statusFilter,
    search: search.trim() || undefined,
  });

  const { data: farmersData } = useGetFarmersPagedQuery({ pageNumber: 1, pageSize: 100 });
  const [fetchPrefillPreview, { data: prefillPreview }] = useLazyGetPrefillPreviewQuery();
  const [createSurveyDraft, { isLoading: isCreating }] = useCreateSurveyDraftMutation();
  const [createAmendmentDraft, { isLoading: isAmending }] = useCreateSurveyAmendmentDraftMutation();
  const [deleteDraftSurvey, { isLoading: isDeleting }] = useDeleteDraftSurveyMutation();
  const [triggerCompare, { data: compareResult, isFetching: isComparing }] = useLazyCompareSurveysQuery();

  const handleLoadPrefillPreview = async (fId: string, srcId?: string) => {
    if (!fId) return;
    await fetchPrefillPreview({ farmerId: fId, sourceSurveyId: srcId || undefined });
  };

  const handleCreateDraft = async () => {
    if (!selectedFarmerId) {
      setBannerError('Please select a registered farmer.');
      return;
    }
    const yearNum = Number(newYear);
    if (!Number.isInteger(yearNum) || yearNum < 1 || yearNum > 32767) {
      setBannerError('Survey year must be a positive calendar year greater than 0.');
      return;
    }
    setBannerError(null);
    try {
      const created = await withPageLoading(
        () =>
          createSurveyDraft({
            farmerId: selectedFarmerId,
            surveyKind: newKind,
            surveyYear: yearNum,
            totalLandAcres: 0,
            sourceSurveyId: sourceSurveyId || null,
            prefillFromSource: Boolean(sourceSurveyId) && prefillFromSource,
          }).unwrap(),
        { message: 'Creating survey draft…' }
      );
      setShowCreateModal(false);
      navigate(`/fpc/surveys/${created.id}`);
    } catch (err: unknown) {
      setBannerError(resolveErrorMessage(err, 'Unable to create survey draft.'));
    }
  };

  const handleCreateAmendment = async (approvedId: string) => {
    setBannerError(null);
    try {
      const created = await withPageLoading(
        () => createAmendmentDraft(approvedId).unwrap(),
        { message: 'Creating survey amendment draft…' }
      );
      navigate(`/fpc/surveys/${created.id}`);
    } catch (err: unknown) {
      setBannerError(resolveErrorMessage(err, 'Unable to create amendment draft.'));
    }
  };

  const approvedForSelectedFarmer = (pagedSurveys?.items ?? []).filter(
    (s) => s.farmerId === selectedFarmerId && s.status === 'Approved'
  );

  return (
    <div className="section-flow text-left space-y-6">
      <GlobalLoadingOverlay isOpen={isLoading} message="Loading surveys…" />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="page-eyebrow mb-1">BASELINE & ANNUAL SURVEYS</div>
          <h1 className="page-title flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-[#0F4C36]" />
            Farmer Surveys
          </h1>
          <p className="page-subtitle mt-1">
            Initial Baselines and unrestricted-year multi-version Annual Surveys with prefill and /compare diffing.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          leadingIcon={<Plus className="w-4 h-4" />}
          onClick={() => setShowCreateModal(true)}
        >
          New Survey Draft
        </Button>
      </div>

      {bannerError && (
        <Alert tone="danger" variant="soft" size="sm">
          {bannerError}
        </Alert>
      )}

      <Card className="p-5 space-y-4 border border-neutral-200/80">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Input
            size="sm"
            leadingIcon={<Search className="w-4 h-4" />}
            placeholder="Search farmer, code, unit, village..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPagination();
            }}
          />
          <Select
            size="sm"
            value={kindFilter}
            onChange={(e) => {
              setKindFilter(e.target.value);
              resetPagination();
            }}
            options={[
              { value: 'All', label: 'All Survey Kinds' },
              { value: 'INITIAL_BASELINE', label: 'Initial Baseline' },
              { value: 'ANNUAL_SURVEY', label: 'Annual Survey' },
            ]}
          />
          <Select
            size="sm"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPagination();
            }}
            options={[
              { value: 'All', label: 'All Statuses' },
              { value: 'Draft', label: 'Draft' },
              { value: 'Submitted', label: 'Submitted' },
              { value: 'Approved', label: 'Approved & Locked' },
            ]}
          />
          <Input
            size="sm"
            type="number"
            min="2000"
            max="2100"
            placeholder="Year (unrestricted e.g. 2026)"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              resetPagination();
            }}
          />
        </div>

        {/* Version Comparison Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 text-xs">
          <GitCompare className="w-4 h-4 text-[#0F4C36]" />
          <span className="font-semibold text-primary">Compare Versions:</span>
          <span className="text-secondary">
            Left: {compareLeftId ? compareLeftId.slice(0, 8) : 'Pick Left'} · Right:{' '}
            {compareRightId ? compareRightId.slice(0, 8) : 'Pick Right'}
          </span>
          {compareLeftId && compareRightId && (
            <Button
              type="button"
              variant="primary"
              size="xs"
              isLoading={isComparing}
              onClick={() => triggerCompare({ leftSurveyId: compareLeftId, rightSurveyId: compareRightId })}
            >
              Run /compare
            </Button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs uppercase text-secondary">
                <th className="py-3 px-3">Farmer</th>
                <th className="py-3 px-3">Kind</th>
                <th className="py-3 px-3">Year / Ver</th>
                <th className="py-3 px-3 text-right">Acres</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-secondary">
                    Loading surveys...
                  </td>
                </tr>
              ) : (pagedSurveys?.items.length ?? 0) === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-secondary">
                    No surveys found.
                  </td>
                </tr>
              ) : (
                pagedSurveys!.items.map((survey) => (
                  <tr key={survey.id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-3">
                      <p className="font-medium text-primary">{survey.farmerFullName ?? 'Farmer'}</p>
                      <p className="font-mono text-xs text-secondary">{survey.farmerMemberCode ?? survey.farmerId.slice(0, 8)}</p>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold">
                      {survey.surveyKind === 'INITIAL_BASELINE' ? 'Initial Baseline' : 'Annual Survey'}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <span className="font-semibold">{survey.surveyYear}</span> · v{survey.versionNumber}{' '}
                      {survey.isLatestApproved && <Badge variant="success" size="sm">Latest</Badge>}
                    </td>
                    <td className="py-3 px-3 text-right">{survey.totalLandAcres.toFixed(2)}</td>
                    <td className="py-3 px-3">
                      <Badge variant={survey.isLocked ? 'success' : survey.status === 'Draft' ? 'warning' : 'info'} size="sm">
                        {survey.isLocked ? 'Approved (Locked)' : survey.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          leadingIcon={<FileEdit className="w-3 h-3" />}
                          onClick={() => navigate(`/fpc/surveys/${survey.id}`)}
                        >
                          {survey.isLocked ? 'Inspect' : 'Open'}
                        </Button>
                        {survey.status === 'Approved' && (
                          <Button
                            variant="ghost"
                            size="xs"
                            title="Create Non-Destructive Amendment v+1"
                            disabled={isAmending}
                            onClick={() => handleCreateAmendment(survey.id)}
                          >
                            <CopyPlus className="w-3.5 h-3.5 text-[#0F4C36]" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => (!compareLeftId ? setCompareLeftId(survey.id) : setCompareRightId(survey.id))}
                        >
                          {compareLeftId === survey.id ? 'L' : compareRightId === survey.id ? 'R' : 'Cmp'}
                        </Button>
                        {survey.status === 'Draft' && (
                          <Button
                            variant="ghost"
                            size="xs"
                            className="text-danger hover:text-danger"
                            onClick={() => setDeleteTarget(survey)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {(pagedSurveys?.totalCount ?? 0) > 0 && (
          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={pagedSurveys!.totalCount}
            totalPages={pagedSurveys!.totalPages}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
            isLoading={isFetching}
          />
        )}
      </Card>

      {compareResult && (
        <Card className="p-5 space-y-3 border border-[#0F4C36]/30">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-primary">
              Survey Comparison: {compareResult.leftSurvey.surveyYear} v{compareResult.leftSurvey.versionNumber} vs{' '}
              {compareResult.rightSurvey.surveyYear} v{compareResult.rightSurvey.versionNumber}
            </h3>
            <Button variant="ghost" size="xs" onClick={() => { setCompareLeftId(''); setCompareRightId(''); }}>
              Clear
            </Button>
          </div>
          {compareResult.differences.length === 0 ? (
            <p className="text-xs text-secondary">No differences detected across header or child subsections.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-secondary">
                    <th className="py-2 px-2">Section</th>
                    <th className="py-2 px-2">Field</th>
                    <th className="py-2 px-2">Left Value</th>
                    <th className="py-2 px-2">Right Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {compareResult.differences.map((d, idx) => (
                    <tr key={`${d.section}-${d.field}-${idx}`}>
                      <td className="py-2 px-2 font-medium">{d.section}</td>
                      <td className="py-2 px-2">{d.field}</td>
                      <td className="py-2 px-2 text-secondary">{d.leftValue ?? '—'}</td>
                      <td className="py-2 px-2 font-semibold text-primary">{d.rightValue ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Start Baseline or Annual Survey Draft"
        description="Annual Surveys can be created for any positive year (> 0) and optionally prefilled from an approved survey."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" isLoading={isCreating} onClick={handleCreateDraft}>
              Create Survey Draft
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Select Farmer"
            required
            value={selectedFarmerId}
            onChange={(e) => {
              setSelectedFarmerId(e.target.value);
              handleLoadPrefillPreview(e.target.value);
            }}
            options={[
              { value: '', label: 'Select a registered farmer' },
              ...(farmersData?.items ?? []).map((f) => ({
                value: f.id,
                label: `${f.fullName} (${f.memberCode}) · ${f.village}`,
              })),
            ]}
          />
          <Select
            label="Survey Kind"
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as 'INITIAL_BASELINE' | 'ANNUAL_SURVEY')}
            options={[
              { value: 'INITIAL_BASELINE', label: 'Initial Baseline Survey (9 Subsections)' },
              { value: 'ANNUAL_SURVEY', label: 'Annual Survey (Unrestricted Year)' },
            ]}
          />
          <Input
            label="Survey Year (Unrestricted)"
            type="number"
            min="1"
            max="32767"
            value={newYear}
            onChange={(e) => setNewYear(e.target.value)}
            helperText="Supports any historical, current, or future planning year (> 0)."
          />
          {approvedForSelectedFarmer.length > 0 && (
            <Select
              label="Prefill From Approved Survey (Optional)"
              value={sourceSurveyId}
              onChange={(e) => {
                setSourceSurveyId(e.target.value);
                handleLoadPrefillPreview(selectedFarmerId, e.target.value);
              }}
              options={[
                { value: '', label: 'Start Blank' },
                ...approvedForSelectedFarmer.map((s) => ({
                  value: s.id,
                  label: `${s.surveyKind} ${s.surveyYear} v${s.versionNumber} (${s.totalLandAcres} ac)`,
                })),
              ]}
            />
          )}
          {prefillPreview && (
            <Alert tone="info" variant="soft" size="sm">
              Prefill Preview Ready (masked PII preserved; original approved survey stays untouched).
            </Alert>
          )}
          {sourceSurveyId && (
            <label className="flex items-center gap-2 text-xs text-primary">
              <input
                type="checkbox"
                checked={prefillFromSource}
                onChange={(e) => setPrefillFromSource(e.target.checked)}
              />
              Copy subsections & child rows into new Draft
            </label>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await withPageLoading(
            async () => {
              const totalCountBeforeRemoval = pagedSurveys?.totalCount ?? 0;
              await deleteDraftSurvey(deleteTarget.id).unwrap();
              restorePageAfterRemoval(1, totalCountBeforeRemoval);
              setDeleteTarget(null);
            },
            { message: 'Deleting draft survey…' }
          );
        }}
        title="Delete Draft Survey"
        description="Delete this unlocked survey draft?"
        confirmLabel="Delete Draft"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default SurveysPage;
