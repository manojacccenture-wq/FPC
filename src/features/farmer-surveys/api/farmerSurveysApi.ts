import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import { FARMER_SURVEY_ENDPOINTS } from '../../../shared/api/endpoints/farmerSurveys.endpoints';
import { buildUrl } from '../../../shared/api/utils/urlBuilder';
import type { MemberDocumentDto } from '../../identity/api/identityApi';

export interface FarmerSurveySummaryDto {
  id: string;
  fpcId: string;
  farmerId: string;
  surveyKind: 'INITIAL_BASELINE' | 'ANNUAL_SURVEY' | string;
  surveyYear: number;
  versionNumber: number;
  isLatestApproved: boolean;
  sourceSurveyId?: string | null;
  status: string;
  isLocked: boolean;
  totalLandAcres: number;
  surveyDate?: string | null;
  approvedAtUtc?: string | null;
  approvedByUserId?: string | null;
  farmerMemberCode?: string | null;
  farmerFullName?: string | null;
  village?: string | null;
  createdAtUtc?: string | null;
}

export interface LandIrrigationSectionDto {
  ownLandAcres: number;
  leasedInAcres: number;
  leasedOutAcres: number;
  irrigatedAcres: number;
  rainfedAcres: number;
  primaryIrrigationSource?: string | null;
  secondaryIrrigationSource?: string | null;
  soilType?: string | null;
  remarks?: string | null;
}

export interface CropEntryDto {
  season: string;
  cropName: string;
  variety?: string | null;
  areaAcres: number;
  estimatedYieldQuintals: number;
  marketableSurplusQuintals: number;
  remarks?: string | null;
}

export interface LivestockEntryDto {
  animalType: string;
  breed?: string | null;
  count: number;
  shedType?: string | null;
  isVaccinated: boolean;
  annualIncomeInr: number;
  /** Producer intent for the animal (Dairy, Meat, Eggs, ...). Dedicated column added in survey v1. */
  purpose?: string | null;
}

export interface PlantationSectionDto {
  plantationAcres: number;
  primarySpecies?: string | null;
  treesCount: number;
  isDripIrrigated: boolean;
  remarks?: string | null;
}

export interface AquaculturePondSectionDto {
  pondCount: number;
  waterSurfaceAcres: number;
  fishSpecies?: string | null;
  ownershipType?: string | null;
  annualYieldKg: number;
  remarks?: string | null;
}

export interface AlliedActivityEntryDto {
  activityName: string;
  involvementLevel?: string | null;
  annualIncomeInr: number;
  remarks?: string | null;
}

export interface LicenseEntryDto {
  licenseType: string;
  licenseNumber: string;
  issuingAuthority?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  remarks?: string | null;
}

export interface FarmEquipmentEntryDto {
  equipmentName: string;
  ownershipType?: string | null;
  quantity: number;
  purchaseYear?: number | null;
  remarks?: string | null;
}

export interface SurveyExtensionSectionDto {
  extensionType: string;
  payloadJson: string;
  notes?: string | null;
}

export interface ProduceDetailDto {
  produceCriteria: string;
  produceName: string;
  estimatedQuantity: number;
  quantityUnit: string;
  saleRate: number;
  marketBuyerName?: string | null;
  treesPlantsCount?: number | null;
}

export interface FarmerSurveyDetailDto {
  id: string;
  fpcId: string;
  farmerId: string;
  farmerMemberCode: string;
  farmerFullName: string;
  maskedAadhaar: string;
  surveyKind: string;
  surveyYear: number;
  versionNumber: number;
  isLatestApproved: boolean;
  sourceSurveyId?: string | null;
  serialNo?: string | null;
  state: string;
  district: string;
  stateCode?: number | null;
  districtCode?: number | null;
  unitName?: string | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  pinCode?: string | null;
  farmerType?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalLandAcres: number;
  surveyDate?: string | null;
  consentAccepted: boolean;
  consentCapturedAtUtc?: string | null;
  status: string;
  isLocked: boolean;
  submittedAtUtc?: string | null;
  approvedAtUtc?: string | null;
  approvedByUserId?: string | null;
  rejectionRemarks?: string | null;
  landIrrigation?: LandIrrigationSectionDto | null;
  crops: CropEntryDto[];
  livestocks: LivestockEntryDto[];
  plantation?: PlantationSectionDto | null;
  aquaculturePond?: AquaculturePondSectionDto | null;
  alliedActivities: AlliedActivityEntryDto[];
  licenses: LicenseEntryDto[];
  farmEquipments: FarmEquipmentEntryDto[];
  produceDetails?: ProduceDetailDto[];
  extensions: SurveyExtensionSectionDto[];
}

export interface SurveyCompareResultDto {
  leftSurvey: FarmerSurveySummaryDto;
  rightSurvey: FarmerSurveySummaryDto;
  differences: Array<{
    section: string;
    field: string;
    leftValue?: string | null;
    rightValue?: string | null;
  }>;
}

export interface UpdateFarmerSurveyDraftRequest {
  serialNo?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  unitName?: string | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  pinCode?: string | null;
  farmerType?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  totalLandAcres: number;
  surveyDate?: string | null;
  consentAccepted: boolean;
  landIrrigation?: LandIrrigationSectionDto | null;
  crops?: CropEntryDto[];
  livestocks?: LivestockEntryDto[];
  plantation?: PlantationSectionDto | null;
  aquaculturePond?: AquaculturePondSectionDto | null;
  alliedActivities?: AlliedActivityEntryDto[];
  licenses?: LicenseEntryDto[];
  farmEquipments?: FarmEquipmentEntryDto[];
  produceDetails?: ProduceDetailDto[];
  extensions?: SurveyExtensionSectionDto[];
}

export interface GetSurveysPagedArgs extends Partial<PaginationParams> {
  farmerId?: string;
  surveyKind?: string;
  surveyYear?: number;
  status?: string;
  search?: string;
}

export const farmerSurveysApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSurveysPaged: builder.query<PagedResult<FarmerSurveySummaryDto>, GetSurveysPagedArgs | void>({
      query: (args) => buildUrl(FARMER_SURVEY_ENDPOINTS.ROOT, (args ?? {}) as Record<string, unknown>),
      transformResponse: (res: ApiResponse<PagedResult<FarmerSurveySummaryDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((s) => ({ type: TAG_TYPES.FarmerSurvey, id: s.id })),
              { type: TAG_TYPES.FarmerSurvey, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.FarmerSurvey, id: 'LIST' }],
    }),

    getSurveyById: builder.query<FarmerSurveyDetailDto, string>({
      query: (surveyId) => FARMER_SURVEY_ENDPOINTS.BY_ID(surveyId),
      transformResponse: (res: ApiResponse<FarmerSurveyDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.FarmerSurvey, id }],
    }),

    getPrefillPreview: builder.query<
      Record<string, unknown>,
      { farmerId: string; sourceSurveyId?: string }
    >({
      query: ({ farmerId, sourceSurveyId }) => FARMER_SURVEY_ENDPOINTS.PREFILL_PREVIEW(farmerId, sourceSurveyId),
      transformResponse: (res: ApiResponse<Record<string, unknown>>) => res.data,
    }),

    compareSurveys: builder.query<SurveyCompareResultDto, { leftSurveyId: string; rightSurveyId: string }>({
      query: ({ leftSurveyId, rightSurveyId }) => FARMER_SURVEY_ENDPOINTS.COMPARE(leftSurveyId, rightSurveyId),
      transformResponse: (res: ApiResponse<SurveyCompareResultDto>) => res.data,
    }),

    createSurveyDraft: builder.mutation<
      FarmerSurveySummaryDto,
      {
        farmerId: string;
        surveyKind: 'INITIAL_BASELINE' | 'ANNUAL_SURVEY';
        surveyYear: number;
        totalLandAcres: number;
        surveyDate?: string | null;
        sourceSurveyId?: string | null;
        prefillFromSource?: boolean;
        /** Replayed by the API so a retried create can never produce a second active draft. */
        idempotencyKey?: string;
      }
    >({
      query: ({ farmerId, idempotencyKey, ...body }) => ({
        url: FARMER_SURVEY_ENDPOINTS.CREATE_DRAFT(farmerId),
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      transformResponse: (res: ApiResponse<FarmerSurveySummaryDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.FarmerSurvey, id: 'LIST' }],
    }),

    updateSurveyDraft: builder.mutation<FarmerSurveyDetailDto, { surveyId: string; body: UpdateFarmerSurveyDraftRequest }>({
      query: ({ surveyId, body }) => ({
        url: FARMER_SURVEY_ENDPOINTS.BY_ID(surveyId),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerSurveyDetailDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.FarmerSurvey, id: arg.surveyId }, { type: TAG_TYPES.FarmerSurvey, id: 'LIST' }],
    }),

    createSurveyAmendmentDraft: builder.mutation<FarmerSurveySummaryDto, string>({
      query: (sourceSurveyId) => ({
        url: FARMER_SURVEY_ENDPOINTS.CREATE_AMENDMENT(sourceSurveyId),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<FarmerSurveySummaryDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.FarmerSurvey, id: 'LIST' }],
    }),

    submitSurvey: builder.mutation<FarmerSurveySummaryDto, { surveyId: string; approveImmediately?: boolean; remarks?: string }>({
      query: ({ surveyId, approveImmediately = false, remarks }) => ({
        url: FARMER_SURVEY_ENDPOINTS.SUBMIT(surveyId),
        method: 'POST',
        body: { approveImmediately, remarks },
      }),
      transformResponse: (res: ApiResponse<FarmerSurveySummaryDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.FarmerSurvey, id: arg.surveyId }, { type: TAG_TYPES.FarmerSurvey, id: 'LIST' }, TAG_TYPES.Farmer],
    }),

    approveSurvey: builder.mutation<FarmerSurveySummaryDto, string>({
      query: (surveyId) => ({
        url: FARMER_SURVEY_ENDPOINTS.APPROVE(surveyId),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<FarmerSurveySummaryDto>) => res.data,
      invalidatesTags: (_res, _err, id) => [{ type: TAG_TYPES.FarmerSurvey, id }, { type: TAG_TYPES.FarmerSurvey, id: 'LIST' }, TAG_TYPES.Farmer],
    }),

    deleteDraftSurvey: builder.mutation<void, string>({
      query: (surveyId) => ({
        url: FARMER_SURVEY_ENDPOINTS.DELETE_DRAFT(surveyId),
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: TAG_TYPES.FarmerSurvey, id: 'LIST' }],
    }),

    listSurveyDocuments: builder.query<MemberDocumentDto[], string>({
      query: (surveyId) => FARMER_SURVEY_ENDPOINTS.DOCUMENTS(surveyId),
      transformResponse: (res: ApiResponse<MemberDocumentDto[]>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.MemberDocument, id: `FARMER_SURVEY:${id}` }],
    }),

    uploadSurveyDocument: builder.mutation<MemberDocumentDto, { surveyId: string; formData: FormData; idempotencyKey?: string }>({
      query: ({ surveyId, formData, idempotencyKey }) => ({
        url: FARMER_SURVEY_ENDPOINTS.DOCUMENTS(surveyId),
        method: 'POST',
        body: formData,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      transformResponse: (res: ApiResponse<MemberDocumentDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.MemberDocument, id: `FARMER_SURVEY:${arg.surveyId}` }],
    }),
  }),
});

export const {
  useGetSurveysPagedQuery,
  useLazyGetSurveysPagedQuery,
  useGetSurveyByIdQuery,
  useLazyGetPrefillPreviewQuery,
  useLazyCompareSurveysQuery,
  useCreateSurveyDraftMutation,
  useUpdateSurveyDraftMutation,
  useCreateSurveyAmendmentDraftMutation,
  useSubmitSurveyMutation,
  useApproveSurveyMutation,
  useDeleteDraftSurveyMutation,
  useListSurveyDocumentsQuery,
  useUploadSurveyDocumentMutation,
} = farmerSurveysApi;
