import React from 'react';
import { Search, GitCompare, FileEdit, CopyPlus, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Pagination,
  RowActionsMenu,
  Select,
  Table,
  type RowActionItem,
  type TableColumn,
} from '../../../../shared/components';
import type { FarmerSurveySummaryDto } from '../../api/farmerSurveysApi';
import {
  SURVEY_KIND_FILTER_OPTIONS,
  SURVEY_STATUS_FILTER_OPTIONS,
} from '../../constants/surveySections';
import type {
  SurveyCompareSelection,
  SurveyFilters,
} from '../../types/surveyDirectory.types';

export interface SurveysTableCardProps {
  filters: SurveyFilters;
  onSearchChange: (value: string) => void;
  onKindFilterChange: (value: string) => void;
  onStatusFilterChange: (value: string) => void;
  onYearFilterChange: (value: string) => void;
  compareSelection: SurveyCompareSelection;
  isComparing: boolean;
  onRunCompare: () => void;
  onToggleCompareSurvey: (surveyId: string) => void;
  items: readonly FarmerSurveySummaryDto[];
  isLoading: boolean;
  isFetching: boolean;
  isAmending: boolean;
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onOpenSurvey: (surveyId: string) => void;
  onCreateAmendment: (surveyId: string) => void;
  onDeleteDraft: (survey: FarmerSurveySummaryDto) => void;
}

export const SurveysTableCard: React.FC<SurveysTableCardProps> = ({
  filters,
  onSearchChange,
  onKindFilterChange,
  onStatusFilterChange,
  onYearFilterChange,
  compareSelection,
  isComparing,
  onRunCompare,
  onToggleCompareSurvey,
  items,
  isLoading,
  isFetching,
  isAmending,
  pageNumber,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onOpenSurvey,
  onCreateAmendment,
  onDeleteDraft,
}) => {
  const columns: TableColumn<FarmerSurveySummaryDto>[] = [
    {
      id: 'farmer',
      header: 'Farmer',
      cell: (survey) => (
        <>
          <p className="font-medium text-primary">{survey.farmerFullName ?? 'Farmer'}</p>
          <p className="font-mono text-xs text-secondary">
            {survey.farmerMemberCode ?? survey.farmerId.slice(0, 8)}
          </p>
        </>
      ),
    },
    {
      id: 'kind',
      header: 'Kind',
      cellClassName: 'text-xs font-semibold',
      cell: (survey) =>
        survey.surveyKind === 'INITIAL_BASELINE' ? 'Initial Baseline' : 'Annual Survey',
    },
    {
      id: 'yearVersion',
      header: 'Year / Ver',
      cellClassName: 'text-xs',
      cell: (survey) => (
        <>
          <span className="font-semibold">{survey.surveyYear}</span> · v{survey.versionNumber}{' '}
          {survey.isLatestApproved && (
            <Badge variant="success" size="sm">
              Latest
            </Badge>
          )}
        </>
      ),
    },
    {
      id: 'acres',
      header: 'Acres',
      align: 'right',
      cell: (survey) => survey.totalLandAcres.toFixed(2),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (survey) => (
        <Badge
          variant={survey.isLocked ? 'success' : survey.status === 'Draft' ? 'warning' : 'info'}
          size="sm"
        >
          {survey.isLocked ? 'Approved (Locked)' : survey.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'center',
      cell: (survey) => {
        const rowActions: RowActionItem[] = [
          {
            id: 'open',
            label: survey.isLocked ? 'Inspect' : 'Open',
            icon: <FileEdit className="w-3.5 h-3.5" />,
            onClick: () => onOpenSurvey(survey.id),
          },
          ...(survey.status === 'Approved'
            ? [
                {
                  id: 'amend',
                  label: 'Create Amendment (v+1)',
                  icon: <CopyPlus className="w-3.5 h-3.5 text-[#0F4C36]" />,
                  disabled: isAmending,
                  onClick: () => onCreateAmendment(survey.id),
                },
              ]
            : []),
          {
            id: 'compare',
            label:
              compareSelection.compareLeftId === survey.id
                ? 'Selected as Left (L)'
                : compareSelection.compareRightId === survey.id
                  ? 'Selected as Right (R)'
                  : !compareSelection.compareLeftId
                    ? 'Compare (Set Left)'
                    : 'Compare (Set Right)',
            icon: <GitCompare className="w-3.5 h-3.5" />,
            onClick: () => onToggleCompareSurvey(survey.id),
          },
          ...(survey.status === 'Draft'
            ? [
                {
                  id: 'delete',
                  label: 'Delete Draft',
                  icon: <Trash2 className="w-3.5 h-3.5" />,
                  tone: 'danger' as const,
                  onClick: () => onDeleteDraft(survey),
                },
              ]
            : []),
        ];

        return (
          <RowActionsMenu
            items={rowActions}
            ariaLabel={`Actions for ${survey.farmerFullName ?? 'survey'}`}
          />
        );
      },
    },
  ];

  return (
    <Card className="p-5 space-y-4 border border-neutral-200/80">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Input
          size="sm"
          leadingIcon={<Search className="w-4 h-4" />}
          placeholder="Search farmer, code, unit, village..."
          value={filters.search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <Select
          size="sm"
          value={filters.kindFilter}
          onChange={(e) => onKindFilterChange(e.target.value)}
          options={SURVEY_KIND_FILTER_OPTIONS}
        />
        <Select
          size="sm"
          value={filters.statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          options={SURVEY_STATUS_FILTER_OPTIONS}
        />
        <Input
          size="sm"
          type="number"
          min="2000"
          max="2100"
          placeholder="Year (unrestricted e.g. 2026)"
          value={filters.yearFilter}
          onChange={(e) => onYearFilterChange(e.target.value)}
        />
      </div>

      {/* Version Comparison Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 text-xs">
        <GitCompare className="w-4 h-4 text-[#0F4C36]" />
        <span className="font-semibold text-primary">Compare Versions:</span>
        <span className="text-secondary">
          Left: {compareSelection.compareLeftId ? compareSelection.compareLeftId.slice(0, 8) : 'Pick Left'} · Right:{' '}
          {compareSelection.compareRightId ? compareSelection.compareRightId.slice(0, 8) : 'Pick Right'}
        </span>
        {compareSelection.compareLeftId && compareSelection.compareRightId && (
          <Button
            type="button"
            variant="primary"
            size="xs"
            isLoading={isComparing}
            onClick={onRunCompare}
          >
            Run /compare
          </Button>
        )}
      </div>

      <Table<FarmerSurveySummaryDto>
        data={items}
        columns={columns}
        getRowKey={(survey) => survey.id}
        isLoading={isLoading}
        loadingState="Loading surveys..."
        emptyState="No surveys found."
        footer={
          totalCount > 0 ? (
            <Pagination
              pageNumber={pageNumber}
              pageSize={pageSize}
              totalCount={totalCount}
              totalPages={totalPages}
              onPageChange={onPageChange}
              onPageSizeChange={onPageSizeChange}
              isLoading={isFetching}
            />
          ) : undefined
        }
      />
    </Card>
  );
};

export default SurveysTableCard;
