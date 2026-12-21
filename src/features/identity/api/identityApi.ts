import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import {
  IDENTITY_ENDPOINTS,
  BANK_ACCOUNT_ENDPOINTS,
  MEMBER_DOCUMENT_ENDPOINTS,
} from '../../../shared/api/endpoints/identity.endpoints';

export interface IdentityCandidateDto {
  personId: string;
  fullName: string;
  maskedMobileNumber: string;
  maskedAadhaar: string;
  village?: string | null;
  hasFarmerProfile: boolean;
  farmerCode?: string | null;
  hasShareholderProfile: boolean;
  shareholderCode?: string | null;
  confidenceScore: number;
  confidenceLevel: string;
  matchedSignals: string[];
}

export interface IdentityResolutionResponseDto {
  status: number | 'NoMatch' | 'ExactAadhaarMatch' | 'AmbiguousCandidatesRequired';
  exactMatch?: IdentityCandidateDto | null;
  candidates: IdentityCandidateDto[];
}

export interface PersonPrefillDto {
  personId: string;
  fullName: string;
  fatherOrSpouseName?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  socialCategory?: string | null;
  occupation?: string | null;
  mobileNumber: string;
  maskedMobileNumber: string;
  alternateMobileNumber?: string | null;
  maskedAadhaar: string;
  aadhaarLastFour?: string | null;
  state?: string | null;
  district?: string | null;
  block?: string | null;
  gramPanchayat?: string | null;
  village?: string | null;
  pinCode?: string | null;
  postalAddress?: string | null;
  farmerId?: string | null;
  farmerCode?: string | null;
  shareholderId?: string | null;
  shareholderCode?: string | null;
}

export interface RevealPiiResponseDto {
  targetType: string;
  recordId: string;
  unmaskedValue: string;
  maskedValue: string;
  expiresAfterSeconds: number;
  revealedAtUtc: string;
}

export interface MemberBankAccountDto {
  id: string;
  personId: string;
  accountHolderName: string;
  maskedAccountNumber: string;
  accountNumberLastFour: string;
  ifscCode: string;
  bankName: string;
  branchName?: string | null;
  accountType?: string | null;
  isPrimary: boolean;
  isUpiLinked: boolean;
  createdAtUtc: string;
}

export interface CreateMemberBankAccountRequest {
  personId: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  branchName?: string | null;
  accountType?: string | null;
  isPrimary?: boolean;
  isUpiLinked?: boolean;
}

export interface MemberDocumentDto {
  id: string;
  ownerScope: string;
  personId: string;
  farmerId?: string | null;
  farmerSurveyId?: string | null;
  shareholderId?: string | null;
  documentType: string;
  documentSlotKey?: string | null;
  versionNumber?: number | null;
  isLatest?: boolean | null;
  fileName: string;
  contentType?: string | null;
  fileSizeBytes?: number | null;
  uploadStatus?: string | null;
  amendmentNotes?: string | null;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  uploadedAtUtc: string;
}

export const identityApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    resolveIdentity: builder.mutation<
      IdentityResolutionResponseDto,
      { aadhaarNumber?: string | null; mobileNumber?: string | null; fullName?: string | null }
    >({
      query: (body) => ({
        url: IDENTITY_ENDPOINTS.RESOLVE_POST,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<IdentityResolutionResponseDto>) => res.data,
    }),

    getPersonPrefill: builder.query<PersonPrefillDto, string>({
      query: (personId) => IDENTITY_ENDPOINTS.PERSON_PREFILL(personId),
      transformResponse: (res: ApiResponse<PersonPrefillDto>) => res.data,
      providesTags: (_res, _err, personId) => [{ type: TAG_TYPES.PersonIdentity, id: personId }],
    }),

    revealPii: builder.mutation<
      RevealPiiResponseDto,
      { targetType: 'PersonAadhaar' | 'NomineeAadhaar' | 'BankAccount'; recordId: string; purpose: string }
    >({
      query: (body) => ({
        url: IDENTITY_ENDPOINTS.REVEAL_PII,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<RevealPiiResponseDto>) => res.data,
    }),

    getPersonBankAccounts: builder.query<MemberBankAccountDto[], string>({
      query: (personId) => BANK_ACCOUNT_ENDPOINTS.BY_PERSON(personId),
      transformResponse: (res: ApiResponse<MemberBankAccountDto[]>) => res.data,
      providesTags: (_res, _err, personId) => [{ type: TAG_TYPES.BankAccount, id: personId }],
    }),

    createMemberBankAccount: builder.mutation<MemberBankAccountDto, CreateMemberBankAccountRequest>({
      query: (body) => ({
        url: BANK_ACCOUNT_ENDPOINTS.ROOT,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<MemberBankAccountDto>) => res.data,
      invalidatesTags: (_res, error, arg) => (error ? [] : [{ type: TAG_TYPES.BankAccount, id: arg.personId }]),
    }),

    setPrimaryBankAccount: builder.mutation<MemberBankAccountDto, { id: string; personId: string }>({
      query: ({ id }) => ({
        url: BANK_ACCOUNT_ENDPOINTS.SET_PRIMARY(id),
        method: 'PATCH',
      }),
      transformResponse: (res: ApiResponse<MemberBankAccountDto>) => res.data,
      invalidatesTags: (_res, error, arg) => (error ? [] : [{ type: TAG_TYPES.BankAccount, id: arg.personId }]),
    }),

    softDeleteBankAccount: builder.mutation<void, { id: string; personId: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: `${BANK_ACCOUNT_ENDPOINTS.BY_ID(id)}?reason=${encodeURIComponent(reason)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, error, arg) => (error ? [] : [{ type: TAG_TYPES.BankAccount, id: arg.personId }]),
    }),

    revealBankAccount: builder.mutation<
      { bankAccountId: string; personId: string; accountNumber: string; maskedAccountNumber: string; revealedAtUtc: string },
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        url: BANK_ACCOUNT_ENDPOINTS.REVEAL(id),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<{ bankAccountId: string; personId: string; accountNumber: string; maskedAccountNumber: string; revealedAtUtc: string }>) => res.data,
    }),

    listMemberDocuments: builder.query<MemberDocumentDto[], { ownerScope: string; ownerId: string }>({
      query: ({ ownerScope, ownerId }) => MEMBER_DOCUMENT_ENDPOINTS.LIST(ownerScope, ownerId),
      transformResponse: (res: ApiResponse<MemberDocumentDto[]>) => res.data,
      providesTags: (_res, _err, arg) => [{ type: TAG_TYPES.MemberDocument, id: `${arg.ownerScope}:${arg.ownerId}` }],
    }),

    uploadMemberDocument: builder.mutation<
      MemberDocumentDto,
      { ownerScope: string; ownerId: string; formData: FormData; idempotencyKey?: string }
    >({
      query: ({ formData, idempotencyKey }) => ({
        url: MEMBER_DOCUMENT_ENDPOINTS.ROOT,
        method: 'POST',
        body: formData,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      transformResponse: (res: ApiResponse<MemberDocumentDto>) => res.data,
      invalidatesTags: (_res, _err, arg) => [{ type: TAG_TYPES.MemberDocument, id: `${arg.ownerScope}:${arg.ownerId}` }],
    }),
  }),
});

export const {
  useResolveIdentityMutation,
  useLazyGetPersonPrefillQuery,
  useRevealPiiMutation,
  useGetPersonBankAccountsQuery,
  useLazyGetPersonBankAccountsQuery,
  useCreateMemberBankAccountMutation,
  useSetPrimaryBankAccountMutation,
  useSoftDeleteBankAccountMutation,
  useRevealBankAccountMutation,
  useListMemberDocumentsQuery,
  useUploadMemberDocumentMutation,
} = identityApi;
