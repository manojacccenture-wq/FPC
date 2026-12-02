import React, { useMemo } from 'react';
import { Card } from '../../../shared/components/Card';
import { Button } from '../../../shared/components/Button';
import { Badge } from '../../../shared/components/Badge';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { useGetBusinessCatalogQuery } from '../api/businessCatalogApi';
import type {
  FpcBasicDetailsFormData,
  FpcLegalRegistrationFormData,
  FpcFinancialInformationFormData,
  FpcBoardOfDirectorsFormData,
  FpcLogoDocumentsFormData,
  FpcAddressLocationFormData,
  FpcBusinessActivitiesFormData,
  StepCompletionStatus,
  StepValidationError,
} from '../types';

export interface FpcFinalReviewFormProps {
  step1Data?: Partial<FpcBasicDetailsFormData> | null;
  step2Data?: Partial<FpcLegalRegistrationFormData> | null;
  step3Data?: Partial<FpcFinancialInformationFormData> | null;
  step4Data?: Partial<FpcBoardOfDirectorsFormData> | null;
  step5Data?: Partial<FpcLogoDocumentsFormData> | null;
  step6Data?: Partial<FpcAddressLocationFormData> | null;
  step7Data?: Partial<FpcBusinessActivitiesFormData> | null;
  stepStatuses?: Record<number, StepCompletionStatus>;
  errorsByStep?: Record<number, StepValidationError[]>;
  onEditStep: (stepNumber: number) => void;
  onPreviousStep: () => void;
  onSubmit: () => Promise<void> | void;
  isSubmitting?: boolean;
  isReadOnly?: boolean;
}

interface ReviewSectionItem {
  step: number;
  badge: string;
  title: string;
  summary: string;
}

export const FpcFinalReviewForm: React.FC<FpcFinalReviewFormProps> = ({
  step1Data,
  step3Data,
  step4Data,
  step6Data,
  step7Data,
  stepStatuses,
  errorsByStep,
  onEditStep,
  onPreviousStep,
  onSubmit,
  isSubmitting = false,
  isReadOnly = false,
}) => {
  const { data: catalog } = useGetBusinessCatalogQuery();

  const step7Summary = useMemo(() => {
    const activityMap = new Map((catalog?.activities ?? []).map((a) => [a.id, a.name]));
    const commodityMap = new Map((catalog?.commodities ?? []).map((c) => [c.id, c.displayName]));

    const primaryLabels =
      step7Data?.primaryActivityIds && step7Data.primaryActivityIds.length > 0
        ? step7Data.primaryActivityIds.map((id) => activityMap.get(id) ?? id)
        : Array.isArray(step7Data?.primaryActivity)
          ? step7Data.primaryActivity
          : step7Data?.primaryActivity
            ? [step7Data.primaryActivity]
            : [];

    const otherLabels =
      step7Data?.otherActivityIds && step7Data.otherActivityIds.length > 0
        ? step7Data.otherActivityIds.map((id) => activityMap.get(id) ?? id)
        : step7Data?.otherActivities ?? [];

    const commodityLabels =
      step7Data?.commodityIds && step7Data.commodityIds.length > 0
        ? step7Data.commodityIds.map((id) => commodityMap.get(id) ?? id)
        : Array.isArray(step7Data?.commoditiesHandled)
          ? step7Data.commoditiesHandled
          : step7Data?.commoditiesHandled
            ? [step7Data.commoditiesHandled]
            : [];

    const focusedLabels =
      step7Data?.focusedCommodityIds && step7Data.focusedCommodityIds.length > 0
        ? step7Data.focusedCommodityIds.map((id) => commodityMap.get(id) ?? id)
        : step7Data?.focusedCommodities ?? [];

    const parts: string[] = [];
    parts.push(primaryLabels.length > 0 ? primaryLabels.join(', ') : 'Primary activity pending');
    if (otherLabels.length > 0) parts.push(`Other: ${otherLabels.join(', ')}`);
    if (commodityLabels.length > 0) parts.push(`Commodities: ${commodityLabels.join(', ')}`);
    if (focusedLabels.length > 0) parts.push(`Focused: ${focusedLabels.join(', ')}`);
    return parts.join(' • ');
  }, [catalog, step7Data]);

  const verifiedCount = stepStatuses
    ? [1, 2, 3, 4, 5, 6, 7].filter((s) => stepStatuses[s] === 'completed').length
    : 0;
  const readinessPercent = Math.round((verifiedCount / 7) * 100);
  const sections: ReviewSectionItem[] = [
    {
      step: 1,
      badge: '01',
      title: 'Basic company details',
      summary: `${step1Data?.legalName || 'Company name pending'}${step1Data?.rocOffice ? ` • ${step1Data.rocOffice}` : ''}`,
    },
    {
      step: 2,
      badge: '02',
      title: 'Legal & registration',
      summary: 'Company identifiers and operating licenses',
    },
    {
      step: 3,
      badge: '03',
      title: 'Financial information',
      summary: `${step3Data?.authorizedCapital ? `${step3Data.authorizedCapital} authorized` : 'Financial details pending'}${step3Data?.paidUpCapital ? ` • ${step3Data.paidUpCapital} paid up` : ''}`,
    },
    {
      step: 4,
      badge: '04',
      title: 'Board of directors',
      summary: `Total entered: ${step4Data?.directors?.length || 0}${step4Data?.directors?.[0]?.fullName ? ` • ${step4Data.directors[0].fullName}` : ''}`,
    },
    {
      step: 5,
      badge: '05',
      title: 'Logo & documents',
      summary: 'Company logo and 8 statutory attachments',
    },
    {
      step: 6,
      badge: '06',
      title: 'Address & location',
      summary: [step6Data?.block, step6Data?.district, step6Data?.state].filter(Boolean).join(', ') || 'Address details pending',
    },
    {
      step: 7,
      badge: '07',
      title: 'Business activities',
      summary: step7Summary,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Main Card */}
      <Card
        variant="default"
        padding="none"
        className="p-6 sm:p-8 rounded-2xl border-neutral-200/80 shadow-2xs space-y-6"
      >
        {/* Header with Step 08 Badge */}
        <div className="flex items-center gap-3.5 mb-2">
          <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-sm shrink-0">
            08
          </div>
          <div>
            <h3 className="text-primary">
              Final review & submission
            </h3>
            <p className="text-secondary mt-0.5">
              Use the details on your official company documents.
            </p>
          </div>
        </div>

        {/* 7 Review Summary Cards Stack */}
        <div className="space-y-3.5">
          {sections.map((section) => {
            const isComplete = stepStatuses ? stepStatuses[section.step] === 'completed' : undefined;
            const stepErrorCount = errorsByStep?.[section.step]?.length ?? 0;

            return (
              <div
                key={section.step}
                className="rounded-2xl border border-neutral-200/80 p-4 sm:p-5 flex items-center justify-between gap-4 bg-white shadow-2xs hover:border-neutral-300 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-bold text-xs shrink-0">
                    {section.badge}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-primary truncate">
                        {section.title}
                      </h4>
                      {isComplete !== undefined && (
                        <Badge variant={isComplete ? 'brand' : 'warning'} size="sm">
                          {isComplete
                            ? 'Completed'
                            : stepErrorCount > 0
                              ? `Incomplete • ${stepErrorCount} ${stepErrorCount === 1 ? 'issue' : 'issues'}`
                              : 'Incomplete'}
                        </Badge>
                      )}
                    </div>
                    <small className="text-secondary mt-0.5 truncate block">
                      {section.summary}
                    </small>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => onEditStep(section.step)}
                  className="rounded-full px-4 py-1.5 font-semibold shrink-0 text-xs shadow-2xs"
                >
                  <span>{isReadOnly ? 'View' : 'Edit'}</span>
                  <span>→</span>
                </Button>
              </div>
            );
          })}
        </div>

        {/* Onboarding Readiness Warm Banner Reusing Shared Card and ProgressBar */}
        <Card
          padding="none"
          className="bg-[#FEF9EE] border border-[#FDE68A]/70 rounded-2xl p-5 sm:p-6 space-y-3 shadow-2xs"
        >
          <h4 className="font-bold text-primary">
            Onboarding Readiness • {readinessPercent}%
          </h4>
          <ProgressBar percent={readinessPercent} size="sm" />
          <small className="text-secondary font-medium block">
            {verifiedCount} of 7 registration sections verified
          </small>
        </Card>
      </Card>

      {/* Bottom Action Bar */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          onClick={onPreviousStep}
          className="rounded-full px-6 py-2.5 text-xs font-semibold"
        >
          ← Previous Step
        </Button>
        {!isReadOnly && (
          <Button
            type="button"
            variant="primary"
            onClick={onSubmit}
            isLoading={isSubmitting}
            loadingText="Submitting..."
            className="rounded-full px-7 py-2.5 text-xs font-semibold shadow-2xs"
          >
            Submit Onboarding
          </Button>
        )}
      </div>
    </div>
  );
};

