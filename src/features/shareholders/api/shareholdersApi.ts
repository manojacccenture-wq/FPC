import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import { SHAREHOLDER_ENDPOINTS } from '../../../shared/api/endpoints/shareholders.endpoints';
import { buildUrl } from '../../../shared/api/utils/urlBuilder';
import type { MemberDocumentDto } from '../../identity/api/identityApi';

export interface ShareholderSummaryDto {
  id: string;
  fpcId: string;
  personId: string;
  farmerId?: string | null;
  shareholderCode?: string | null;
  fullName: string;
  maskedMobileNumber: string;
  maskedAadhaar: string;
  village?: string | null;
  totalShares: number;
  totalShareCapital: number;
  status: string;
  isActive: boolean;
  latestPaymentMode: string;
  latestPaymentVerificationStatus: string;
  latestSubscriptionId?: string | null;
  createdAtUtc: string;
}

export interface ShareholderPaymentDto {
  id: string;
  fpcId: string;
  shareholderId: string;
  subscriptionId: string;
  paymentSequence: number;
  paymentMode: 'UPI' | 'CASH' | string;
  amount: number;
  upiTransactionRef?: string | null;
  cashReceiptNo?: string | null;
  cashCollectedAtUtc?: string | null;
  collectedByUserId?: string | null;
  verificationStatus: 'PendingVerification' | 'Verified' | 'Rejected' | string;
  verifiedByUserId?: string | null;
  verifiedAtUtc?: string | null;
  verificationRemarks?: string | null;
  subscriptionPaidAmount: number;
  subscriptionTotalAmount: number;
  subscriptionStatus: string;
  shareholderIsActive: boolean;
}

export interface ShareholderNomineeDto {
  id: string;
  fullName: string;
  relationship: string;
  maskedMobileNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  occupation?: string | null;
  maskedAadhaar: string;
  aadhaarLastFour?: string | null;
  isPrimary: boolean;
}

export interface ShareCapitalSubscriptionDto {
  id: string;
  subscriptionSequence: number;
  subscriptionType: string;
  sharesCount: number;
  appliedMaxShareLimit: number;
  appliedFaceValuePerShare: number;
  totalSubscriptionAmount: number;
  paidAmount: number;
  status: string;
  isLocked: boolean;
  allottedAtUtc?: string | null;
  payments: ShareholderPaymentDto[];
}

export interface ShareholderDetailDto {
  id: string;
  fpcId: string;
  personId: string;
  farmerId?: string | null;
  farmerCode?: string | null;
  shareholderCode?: string | null;
  fullName: string;
  fatherOrSpouseName?: string | null;
  mobileNumber: string;
  maskedMobileNumber: string;
  maskedAadhaar: string;
  aadhaarLastFour?: string | null;
  socialCategory?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  occupation?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  villageCode?: number | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  pinCode?: string | null;
  postalAddress?: string | null;
  selectedBankAccountId?: string | null;
  maskedBankAccountNumber?: string | null;
  bankName?: string | null;
  bankIfsc?: string | null;
  totalShares: number;
  totalShareCapital: number;
  configuredFaceValuePerShare: number;
  configuredMaxSharesPerShareholder: number;
  consentAccepted: boolean;
  consentCapturedAtUtc?: string | null;
  status: string;
  isActive: boolean;
  submittedAtUtc?: string | null;
  approvedAtUtc?: string | null;
  approvedByUserId?: string | null;
  rejectionRemarks?: string | null;
  nominees: ShareholderNomineeDto[];
  subscriptions: ShareCapitalSubscriptionDto[];
}

export interface ShareholderNomineeInput {
  id?: string | null;
  fullName: string;
  relationship: string;
  mobileNumber?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  occupation?: string | null;
  aadhaarNumber?: string | null;
  aadhaarLastFour?: string | null;
  isPrimary: boolean;
}

export interface SaveShareholderDraftRequest {
  personId?: string | null;
  farmerId?: string | null;
  shareholderCode?: string | null;
  fullName?: string;
  fatherOrSpouseName?: string | null;
  mobileNumber?: string;
  aadhaarNumber?: string | null;
  aadhaarLastFour?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  socialCategory?: string | null;
  occupation?: string | null;
  state?: string | null;
  district?: string | null;
  stateCode?: number | null;
  districtCode?: number | null;
  villageCode?: number | null;
  blockName?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  pinCode?: string | null;
  postalAddress?: string | null;
  selectedBankAccountId?: string | null;
  sharesCount?: number | null;
  paymentMode?: string | null;
  upiTransactionRef?: string | null;
  cashCollectionDate?: string | null;
  consentAccepted: boolean;
  nominees?: ShareholderNomineeInput[];
  confirmation?: {
    selectedCandidatePersonId?: string | null;
    decision: string;
    confirmationRemarks: string;
  } | null;
}

export interface ShareholderCertificateDto {
  shareholderId: string;
  fpcId: string;
  shareholderCode?: string | null;
  fullName: string;
  memberCount: number;
  village?: string | null;
  gramPanchayat?: string | null;
  blockName?: string | null;
  district?: string | null;
  state?: string | null;
  totalShares: number;
  totalShareCapital: number;
  faceValuePerShare: number;
  issuedDateUtc?: string | null;
  fpcName: string;
  fpcCin?: string | null;
  fpcPan?: string | null;
  fpcTan?: string | null;
  fpcRegistrationDate?: string | null;
  companyLogoDocumentId?: string | null;
}

export interface GetShareholdersPagedArgs extends Partial<PaginationParams> {
  fpcId?: string;
  search?: string;
  status?: string;
  paymentVerificationStatus?: string;
  village?: string;
}

export const shareholdersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getShareholdersPaged: builder.query<PagedResult<ShareholderSummaryDto>, GetShareholdersPagedArgs | void>({
      query: (args) => buildUrl(SHAREHOLDER_ENDPOINTS.ROOT, (args ?? {}) as Record<string, unknown>),
      transformResponse: (res: ApiResponse<PagedResult<ShareholderSummaryDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((s) => ({ type: TAG_TYPES.Shareholder, id: s.id })),
              { type: TAG_TYPES.Shareholder, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Shareholder, id: 'LIST' }],
    }),

    getShareholderById: builder.query<ShareholderDetailDto, string>({
      query: (id) => SHAREHOLDER_ENDPOINTS.BY_ID(id),
      transformResponse: (res: ApiResponse<ShareholderDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Shareholder, id }],
    }),

    createShareholderDraft: builder.mutation<ShareholderDetailDto, SaveShareholderDraftRequest>({
      query: (body) => ({
        url: SHAREHOLDER_ENDPOINTS.DRAFTS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<ShareholderDetailDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.Shareholder, id: 'LIST' }],
    }),

    updateShareholderDraft: builder.mutation<ShareholderDetailDto, { id: string; body: SaveShareholderDraftRequest }>({
      query: ({ id, body }) => ({
        url: SHAREHOLDER_ENDPOINTS.DRAFT_BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<ShareholderDetailDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.Shareholder, id: arg.id }, { type: TAG_TYPES.Shareholder, id: 'LIST' }],
    }),

    submitShareholder: builder.mutation<
      ShareholderDetailDto,
      {
        id: string;
        sharesCount: number;
        paymentMode: 'UPI' | 'CASH';
        upiTransactionRef?: string | null;
        cashCollectionDate?: string | null;
        verifyPaymentConfirmed: boolean;
        cashPhysicalReceiptConfirmed: boolean;
        verificationRemarks?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: SHAREHOLDER_ENDPOINTS.SUBMIT(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<ShareholderDetailDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.Shareholder, id: arg.id }, { type: TAG_TYPES.Shareholder, id: 'LIST' }, TAG_TYPES.Fpc, TAG_TYPES.Farmer],
    }),

    verifySubscriptionPayment: builder.mutation<
      ShareholderDetailDto,
      { shareholderId: string; subscriptionId: string; approve: boolean; confirmPhysicalCashReceived: boolean; remarks?: string }
    >({
      query: ({ shareholderId, subscriptionId, ...body }) => ({
        url: SHAREHOLDER_ENDPOINTS.VERIFY_SUBSCRIPTION_PAYMENT(shareholderId, subscriptionId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<ShareholderDetailDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.Shareholder, id: arg.shareholderId }, { type: TAG_TYPES.Shareholder, id: 'LIST' }, TAG_TYPES.Fpc, TAG_TYPES.Farmer],
    }),

    addAdditionalSubscription: builder.mutation<
      ShareCapitalSubscriptionDto,
      {
        shareholderId: string;
        sharesCount: number;
        paymentMode: 'UPI' | 'CASH';
        upiTransactionRef?: string | null;
        verifyPaymentConfirmed: boolean;
        cashPhysicalReceiptConfirmed: boolean;
        verificationRemarks?: string | null;
      }
    >({
      query: ({ shareholderId, ...body }) => ({
        url: SHAREHOLDER_ENDPOINTS.SUBSCRIPTIONS(shareholderId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<ShareCapitalSubscriptionDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.Shareholder, id: arg.shareholderId }, { type: TAG_TYPES.Shareholder, id: 'LIST' }],
    }),

    deleteApprovedShareholder: builder.mutation<void, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: SHAREHOLDER_ENDPOINTS.BY_ID(id),
        method: 'DELETE',
        body: { reason },
      }),
      invalidatesTags: [{ type: TAG_TYPES.Shareholder, id: 'LIST' }, TAG_TYPES.Fpc],
    }),

    deleteDraftShareholder: builder.mutation<void, string>({
      query: (id) => ({
        url: SHAREHOLDER_ENDPOINTS.DRAFT_BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: TAG_TYPES.Shareholder, id: 'LIST' }],
    }),

    listShareholderDocuments: builder.query<MemberDocumentDto[], string>({
      query: (id) => SHAREHOLDER_ENDPOINTS.DOCUMENTS(id),
      transformResponse: (res: ApiResponse<MemberDocumentDto[]>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.MemberDocument, id: `SHAREHOLDER:${id}` }],
    }),

    uploadShareholderDocument: builder.mutation<MemberDocumentDto, { id: string; formData: FormData; idempotencyKey?: string }>({
      query: ({ id, formData, idempotencyKey }) => ({
        url: SHAREHOLDER_ENDPOINTS.DOCUMENTS(id),
        method: 'POST',
        body: formData,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      transformResponse: (res: ApiResponse<MemberDocumentDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.MemberDocument, id: `SHAREHOLDER:${arg.id}` }],
    }),

    getShareholderCertificate: builder.query<ShareholderCertificateDto, string>({
      query: (id) => SHAREHOLDER_ENDPOINTS.CERTIFICATE(id),
      transformResponse: (res: ApiResponse<ShareholderCertificateDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Shareholder, id: `CERT:${id}` }],
    }),
  }),
});

export const {
  useGetShareholdersPagedQuery,
  useGetShareholderByIdQuery,
  useGetShareholderCertificateQuery,
  useCreateShareholderDraftMutation,
  useUpdateShareholderDraftMutation,
  useSubmitShareholderMutation,
  useVerifySubscriptionPaymentMutation,
  useAddAdditionalSubscriptionMutation,
  useDeleteApprovedShareholderMutation,
  useDeleteDraftShareholderMutation,
  useListShareholderDocumentsQuery,
  useUploadShareholderDocumentMutation,
} = shareholdersApi;
