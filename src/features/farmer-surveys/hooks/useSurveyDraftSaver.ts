import { useRef } from 'react';
import {
  useCreateSurveyDraftMutation,
  useGetSurveysPagedQuery,
  useGetSurveyByIdQuery,
  useLazyGetSurveysPagedQuery,
  useUpdateSurveyDraftMutation,
  type FarmerSurveyDetailDto,
  type FarmerSurveySummaryDto,
} from '../api/farmerSurveysApi';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';
import { toSurveyDraftPayload } from '../services/surveyFormMapper';
import { formatDateToISO } from '../../../shared/utils/date';

export const BASELINE_SURVEY_KIND = 'INITIAL_BASELINE' as const;

const ACTIVE_DRAFT_STATUS = 'Draft';

const newIdempotencyKey = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `survey-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/** `SURVEY_DRAFT_ALREADY_EXISTS` arrives as a 409 ProblemDetails from the API. */
export function isSurveyDraftConflict(error: unknown): boolean {
  const candidate = error as { status?: number; data?: { errorCode?: string | null } } | undefined;
  return candidate?.status === 409 || candidate?.data?.errorCode === 'SURVEY_DRAFT_ALREADY_EXISTS';
}

/**
 * Resolves the single active baseline draft for a farmer, creating it when missing.
 *
 * Retry safety:
 * - a stable `Idempotency-Key` is reused for every create attempt in this form session, so a
 *   retried POST replays the original draft instead of producing a second version;
 * - if the server reports `SURVEY_DRAFT_ALREADY_EXISTS` (another tab, an older form session, or a
 *   lost response), the existing draft is attached instead of surfacing an error.
 *
 * The unique filtered index `uq_farmer_surveys_one_active_draft` remains the final backstop.
 */
export function useSurveyDraftSaver() {
  const [createDraft] = useCreateSurveyDraftMutation();
  const [updateDraft] = useUpdateSurveyDraftMutation();
  const [fetchDrafts] = useLazyGetSurveysPagedQuery();
  const createKeyRef = useRef<string | null>(null);

  const findActiveDraft = async (farmerId: string): Promise<FarmerSurveySummaryDto | null> => {
    const page = await fetchDrafts(
      { farmerId, surveyKind: BASELINE_SURVEY_KIND, pageSize: 50 },
      false
    ).unwrap();
    return (
      page.items.find(
        (survey) => survey.surveyKind === BASELINE_SURVEY_KIND && survey.status === ACTIVE_DRAFT_STATUS
      ) ?? null
    );
  };

  const resolveDraftId = async (params: {
    farmerId: string;
    values: SurveyFormValues;
    surveyYear?: number;
  }): Promise<string> => {
    const existing = await findActiveDraft(params.farmerId);
    if (existing) return existing.id;

    if (!createKeyRef.current) createKeyRef.current = newIdempotencyKey();

    try {
      const created = await createDraft({
        farmerId: params.farmerId,
        surveyKind: BASELINE_SURVEY_KIND,
        surveyYear: params.surveyYear ?? new Date().getFullYear(),
        totalLandAcres: Number(params.values.totalLandAcres) || 0,
        surveyDate: formatDateToISO(params.values.surveyDate) ?? null,
        idempotencyKey: createKeyRef.current,
      }).unwrap();
      return created.id;
    } catch (error) {
      if (isSurveyDraftConflict(error)) {
        const attached = await findActiveDraft(params.farmerId);
        if (attached) return attached.id;
      }
      throw error;
    }
  };

  /**
   * Saves the survey draft. The PUT is a full, idempotent replacement of the survey graph, so
   * repeating it after a failed request never duplicates rows or versions.
   */
  const saveDraft = async (params: {
    farmerId: string;
    values: SurveyFormValues;
    surveyId?: string | null;
    surveyYear?: number;
  }): Promise<FarmerSurveyDetailDto> => {
    const targetSurveyId = params.surveyId ?? (await resolveDraftId(params));
    return updateDraft({
      surveyId: targetSurveyId,
      body: toSurveyDraftPayload(params.values),
    }).unwrap();
  };

  return { saveDraft, resolveDraftId, findActiveDraft };
}

/**
 * Reads the farmer's baseline survey (active draft first, otherwise the latest approved version)
 * so a reopened registration can hydrate the shared workspace from the server, not from stale
 * local state.
 */
export function useBaselineSurvey(farmerId: string | null) {
  const { data: page, isFetching, refetch } = useGetSurveysPagedQuery(
    { farmerId: farmerId ?? '', surveyKind: BASELINE_SURVEY_KIND, pageSize: 50 },
    { skip: !farmerId }
  );

  const summaries = page?.items ?? [];
  const activeDraft = summaries.find((survey) => survey.status === ACTIVE_DRAFT_STATUS) ?? null;
  const approved = summaries.find((survey) => survey.isLatestApproved) ?? null;
  const target = activeDraft ?? approved;

  const { data: detail, isFetching: isDetailFetching } = useGetSurveyByIdQuery(target?.id ?? '', {
    skip: !target?.id,
  });

  return {
    summary: target,
    detail: detail ?? null,
    isLoading: Boolean(farmerId) && (isFetching || (Boolean(target?.id) && isDetailFetching)),
    refetch,
  };
}
