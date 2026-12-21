import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import {
  FARMER_ENDPOINTS,
  type FarmerDto,
  type FarmerLookupItemDto,
  type FarmerDetailDto,
  type SaveFarmerDraftRequestDto,
  type AmendApprovedFarmerRequestDto,
  type RevealAadhaarResponseDto,
} from '../../../shared/api/endpoints/farmers.endpoints';
import { buildUrl } from '../../../shared/api/utils/urlBuilder';

export interface GetFarmersPagedArgs extends Partial<PaginationParams> {
  search?: string;
  status?: string;
  village?: string;
}

export const farmersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFarmersPaged: builder.query<PagedResult<FarmerDto>, GetFarmersPagedArgs | void>({
      query: (args) => buildUrl(FARMER_ENDPOINTS.ROOT, (args ?? {}) as Record<string, unknown>),
      transformResponse: (res: ApiResponse<PagedResult<FarmerDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((f) => ({ type: TAG_TYPES.Farmer, id: f.id })),
              { type: TAG_TYPES.Farmer, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Farmer, id: 'LIST' }],
    }),

    lookupFarmers: builder.query<
      PagedResult<FarmerLookupItemDto>,
      { search?: string; status?: string; isActive?: boolean; pageNumber?: number; pageSize?: number }
    >({
      query: (args) =>
        buildUrl(FARMER_ENDPOINTS.LOOKUP, {
          search: args.search || undefined,
          status: args.status || undefined,
          isActive: args.isActive,
          pageNumber: args.pageNumber ?? 1,
          pageSize: args.pageSize ?? 20,
        }),
      transformResponse: (res: ApiResponse<PagedResult<FarmerLookupItemDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.Farmer, id: 'LOOKUP' }],
    }),

    getFarmerDetailById: builder.query<FarmerDetailDto, string>({
      query: (id) => FARMER_ENDPOINTS.DETAILS(id),
      transformResponse: (res: ApiResponse<FarmerDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Farmer, id }],
    }),

    createFarmerDraft: builder.mutation<FarmerDetailDto, SaveFarmerDraftRequestDto>({
      query: (body) => ({
        url: FARMER_ENDPOINTS.DRAFTS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerDetailDto>) => res.data,
      invalidatesTags: (result, error, arg) =>
        error || !result
          ? []
          : [
              { type: TAG_TYPES.Farmer, id: 'LIST' },
              { type: TAG_TYPES.Farmer, id: result.id },
              TAG_TYPES.Fpc,
              ...(arg.primaryBankAccountId && result.personId
                ? [{ type: TAG_TYPES.BankAccount, id: result.personId }]
                : []),
            ],
    }),

    updateFarmerDraft: builder.mutation<FarmerDetailDto, { id: string; body: SaveFarmerDraftRequestDto }>({
      query: ({ id, body }) => ({
        url: FARMER_ENDPOINTS.DRAFT_BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerDetailDto>) => res.data,
      invalidatesTags: (result, error, arg) =>
        error
          ? []
          : [
              { type: TAG_TYPES.Farmer, id: arg.id },
              { type: TAG_TYPES.Farmer, id: 'LIST' },
              ...(arg.body.primaryBankAccountId && result?.personId
                ? [{ type: TAG_TYPES.BankAccount, id: result.personId }]
                : []),
            ],
    }),

    submitFarmer: builder.mutation<FarmerDetailDto, { id: string; remarks?: string; directApprove?: boolean }>({
      query: ({ id, remarks, directApprove = true }) => ({
        url: FARMER_ENDPOINTS.SUBMIT(id),
        method: 'POST',
        body: { remarks, directApprove },
      }),
      transformResponse: (res: ApiResponse<FarmerDetailDto>) => res.data,
      invalidatesTags: (_res, error, arg) =>
        error
          ? []
          : [{ type: TAG_TYPES.Farmer, id: arg.id }, { type: TAG_TYPES.Farmer, id: 'LIST' }, TAG_TYPES.Fpc],
    }),

    amendApprovedFarmer: builder.mutation<FarmerDetailDto, { id: string; body: AmendApprovedFarmerRequestDto }>({
      query: ({ id, body }) => ({
        url: FARMER_ENDPOINTS.BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerDetailDto>) => res.data,
      invalidatesTags: (result, error, arg) =>
        error
          ? []
          : [
              { type: TAG_TYPES.Farmer, id: arg.id },
              { type: TAG_TYPES.Farmer, id: 'LIST' },
              ...(arg.body.primaryBankAccountId && result?.personId
                ? [{ type: TAG_TYPES.BankAccount, id: result.personId }]
                : []),
            ],
    }),

    deleteApprovedFarmer: builder.mutation<void, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: FARMER_ENDPOINTS.BY_ID(id),
        method: 'DELETE',
        body: { reason },
      }),
      invalidatesTags: (_res, error) => (error ? [] : [{ type: TAG_TYPES.Farmer, id: 'LIST' }, TAG_TYPES.Fpc]),
    }),

    deleteDraftFarmer: builder.mutation<void, string>({
      query: (id) => ({
        url: FARMER_ENDPOINTS.DRAFT_BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: (_res, error) => (error ? [] : [{ type: TAG_TYPES.Farmer, id: 'LIST' }, TAG_TYPES.Fpc]),
    }),

    revealFarmerAadhaar: builder.mutation<RevealAadhaarResponseDto, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: FARMER_ENDPOINTS.REVEAL_AADHAAR(id),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<RevealAadhaarResponseDto>) => res.data,
    }),
  }),
});

export const {
  useGetFarmersPagedQuery,
  useLazyGetFarmersPagedQuery,
  useLookupFarmersQuery,
  useLazyLookupFarmersQuery,
  useGetFarmerDetailByIdQuery,
  useCreateFarmerDraftMutation,
  useUpdateFarmerDraftMutation,
  useSubmitFarmerMutation,
  useAmendApprovedFarmerMutation,
  useDeleteApprovedFarmerMutation,
  useDeleteDraftFarmerMutation,
  useRevealFarmerAadhaarMutation,
} = farmersApi;
