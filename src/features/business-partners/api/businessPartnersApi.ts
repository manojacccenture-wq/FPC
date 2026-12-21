import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import {
  BUSINESS_PARTNER_ENDPOINTS,
  BUYER_ENDPOINTS,
  SUPPLIER_ENDPOINTS,
} from '../../../shared/api/endpoints/businessPartners.endpoints';
import type {
  BusinessPartnerStatus,
  BusinessPartnerSummaryDto,
  BuyerListItemDto,
  BuyerLookupItemDto,
  BuyerProfileDto,
  BuyerType,
  CreateBuyerRequest,
  CreateSupplierRequest,
  PartnerBankAccountDto,
  PartnerBankAccountInput,
  PartnerLookupDto,
  RevealBankResponseDto,
  RevealMobileResponseDto,
  SupplierCategory,
  SupplierListItemDto,
  SupplierLookupItemDto,
  SupplierOverviewDto,
  SupplierProfileDto,
  UpdateBuyerRequest,
  UpdateSupplierRequest,
} from '../types/businessPartner.types';

export const businessPartnersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    lookupBusinessPartners: builder.query<
      PartnerLookupDto[],
      { search?: string; gstin?: string; fpcId?: string } | void
    >({
      query: (params) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.LOOKUP,
        params: params
          ? {
              search: params.search || undefined,
              gstin: params.gstin || undefined,
              fpcId: params.fpcId || undefined,
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PartnerLookupDto[]>) => res.data,
      providesTags: [{ type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' }],
    }),

    getBusinessPartnerById: builder.query<BusinessPartnerSummaryDto, string>({
      query: (id) => BUSINESS_PARTNER_ENDPOINTS.PARTNER_BY_ID(id),
      transformResponse: (res: ApiResponse<BusinessPartnerSummaryDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.BusinessPartner, id }],
    }),

    addPartnerBankAccount: builder.mutation<
      PartnerBankAccountDto,
      { partnerId: string; data: PartnerBankAccountInput }
    >({
      query: ({ partnerId, data }) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.BANK_ACCOUNTS(partnerId),
        method: 'POST',
        body: data,
      }),
      transformResponse: (res: ApiResponse<PartnerBankAccountDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
      ],
    }),

    setPrimaryPartnerBankAccount: builder.mutation<
      PartnerBankAccountDto,
      { partnerId: string; bankId: string }
    >({
      query: ({ partnerId, bankId }) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.BANK_PRIMARY(partnerId, bankId),
        method: 'PATCH',
      }),
      transformResponse: (res: ApiResponse<PartnerBankAccountDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
      ],
    }),

    deletePartnerBankAccount: builder.mutation<void, { partnerId: string; bankId: string }>({
      query: ({ partnerId, bankId }) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.BANK_BY_ID(partnerId, bankId),
        method: 'DELETE',
      }),
      invalidatesTags: [
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
      ],
    }),

    revealPartnerBankAccount: builder.mutation<
      RevealBankResponseDto,
      { partnerId: string; bankId: string; reason: string }
    >({
      query: ({ partnerId, bankId, reason }) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.REVEAL_BANK(partnerId, bankId),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<RevealBankResponseDto>) => res.data,
    }),

    revealPartnerMobile: builder.mutation<
      RevealMobileResponseDto,
      { partnerId: string; reason: string }
    >({
      query: ({ partnerId, reason }) => ({
        url: BUSINESS_PARTNER_ENDPOINTS.REVEAL_MOBILE(partnerId),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<RevealMobileResponseDto>) => res.data,
    }),

    // Buyers
    getBuyers: builder.query<
      PagedResult<BuyerListItemDto>,
      ({
        search?: string;
        status?: BusinessPartnerStatus | '';
        buyerType?: BuyerType | '';
        fpcId?: string;
      } & Partial<PaginationParams>) | void
    >({
      query: (params) => ({
        url: BUYER_ENDPOINTS.LIST,
        params: params
          ? {
              search: params.search || undefined,
              status: params.status || undefined,
              buyerType: params.buyerType || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<BuyerListItemDto>>) => res.data,
      providesTags: (res) =>
        res
          ? [
              ...res.items.map(({ id }) => ({ type: TAG_TYPES.Buyer, id })),
              { type: TAG_TYPES.Buyer, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Buyer, id: 'LIST' }],
    }),

    lookupBuyers: builder.query<
      PagedResult<BuyerLookupItemDto>,
      { search?: string; status?: BusinessPartnerStatus | ''; buyerType?: BuyerType | ''; fpcId?: string; pageNumber?: number; pageSize?: number }
    >({
      query: (params) => ({
        url: BUYER_ENDPOINTS.LOOKUP,
        params: {
          search: params.search || undefined,
          status: params.status || undefined,
          buyerType: params.buyerType || undefined,
          fpcId: params.fpcId || undefined,
          pageNumber: params.pageNumber ?? 1,
          pageSize: params.pageSize ?? 20,
        },
      }),
      transformResponse: (res: ApiResponse<PagedResult<BuyerLookupItemDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.Buyer, id: 'LOOKUP' }],
    }),

    getBuyerById: builder.query<BuyerProfileDto, string>({
      query: (id) => BUYER_ENDPOINTS.BY_ID(id),
      transformResponse: (res: ApiResponse<BuyerProfileDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Buyer, id }],
    }),

    createBuyer: builder.mutation<BuyerProfileDto, CreateBuyerRequest>({
      query: (body) => ({
        url: BUYER_ENDPOINTS.LIST,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<BuyerProfileDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' },
      ],
    }),

    updateBuyer: builder.mutation<BuyerProfileDto, { id: string; data: UpdateBuyerRequest }>({
      query: ({ id, data }) => ({
        url: BUYER_ENDPOINTS.BY_ID(id),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<BuyerProfileDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Buyer, id },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
      ],
    }),

    updateBuyerStatus: builder.mutation<
      BuyerProfileDto,
      { id: string; status: BusinessPartnerStatus }
    >({
      query: ({ id, status }) => ({
        url: BUYER_ENDPOINTS.STATUS(id),
        method: 'PATCH',
        body: { status },
      }),
      transformResponse: (res: ApiResponse<BuyerProfileDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Buyer, id },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
      ],
    }),

    deleteBuyer: builder.mutation<void, string>({
      query: (id) => ({
        url: BUYER_ENDPOINTS.BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Buyer, id },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
        { type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' },
      ],
    }),

    // Suppliers
    getSuppliers: builder.query<
      PagedResult<SupplierListItemDto>,
      ({
        search?: string;
        status?: BusinessPartnerStatus | '';
        supplierCategory?: SupplierCategory | '';
        fpcId?: string;
      } & Partial<PaginationParams>) | void
    >({
      query: (params) => ({
        url: SUPPLIER_ENDPOINTS.LIST,
        params: params
          ? {
              search: params.search || undefined,
              status: params.status || undefined,
              supplierCategory: params.supplierCategory || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<SupplierListItemDto>>) => res.data,
      providesTags: (res) =>
        res
          ? [
              ...res.items.map(({ id }) => ({ type: TAG_TYPES.Supplier, id })),
              { type: TAG_TYPES.Supplier, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Supplier, id: 'LIST' }],
    }),

    lookupSuppliers: builder.query<
      PagedResult<SupplierLookupItemDto>,
      { search?: string; status?: BusinessPartnerStatus | ''; supplierCategory?: SupplierCategory | ''; fpcId?: string; pageNumber?: number; pageSize?: number }
    >({
      query: (params) => ({
        url: SUPPLIER_ENDPOINTS.LOOKUP,
        params: {
          search: params.search || undefined,
          status: params.status || undefined,
          supplierCategory: params.supplierCategory || undefined,
          fpcId: params.fpcId || undefined,
          pageNumber: params.pageNumber ?? 1,
          pageSize: params.pageSize ?? 20,
        },
      }),
      transformResponse: (res: ApiResponse<PagedResult<SupplierLookupItemDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.Supplier, id: 'LOOKUP' }],
    }),

    getSupplierById: builder.query<SupplierProfileDto, string>({
      query: (id) => SUPPLIER_ENDPOINTS.BY_ID(id),
      transformResponse: (res: ApiResponse<SupplierProfileDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Supplier, id }],
    }),

    getSupplierOverview: builder.query<SupplierOverviewDto, string>({
      query: (id) => SUPPLIER_ENDPOINTS.OVERVIEW(id),
      transformResponse: (res: ApiResponse<SupplierOverviewDto>) => res.data,
      providesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Supplier, id },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    createSupplier: builder.mutation<SupplierProfileDto, CreateSupplierRequest>({
      query: (body) => ({
        url: SUPPLIER_ENDPOINTS.LIST,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<SupplierProfileDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Supplier, id: 'LIST' },
        { type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' },
      ],
    }),

    updateSupplier: builder.mutation<
      SupplierProfileDto,
      { id: string; data: UpdateSupplierRequest }
    >({
      query: ({ id, data }) => ({
        url: SUPPLIER_ENDPOINTS.BY_ID(id),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<SupplierProfileDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Supplier, id },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
      ],
    }),

    updateSupplierStatus: builder.mutation<
      SupplierProfileDto,
      { id: string; status: BusinessPartnerStatus }
    >({
      query: ({ id, status }) => ({
        url: SUPPLIER_ENDPOINTS.STATUS(id),
        method: 'PATCH',
        body: { status },
      }),
      transformResponse: (res: ApiResponse<SupplierProfileDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Supplier, id },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
      ],
    }),

    deleteSupplier: builder.mutation<void, string>({
      query: (id) => ({
        url: SUPPLIER_ENDPOINTS.BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Supplier, id },
        { type: TAG_TYPES.Supplier, id: 'LIST' },
        { type: TAG_TYPES.BusinessPartner, id: 'LOOKUP' },
      ],
    }),
  }),
});

export const {
  useLookupBusinessPartnersQuery,
  useLazyLookupBusinessPartnersQuery,
  useGetBusinessPartnerByIdQuery,
  useAddPartnerBankAccountMutation,
  useSetPrimaryPartnerBankAccountMutation,
  useDeletePartnerBankAccountMutation,
  useRevealPartnerBankAccountMutation,
  useRevealPartnerMobileMutation,
  useGetBuyersQuery,
  useLazyLookupBuyersQuery,
  useGetBuyerByIdQuery,
  useCreateBuyerMutation,
  useUpdateBuyerMutation,
  useUpdateBuyerStatusMutation,
  useDeleteBuyerMutation,
  useGetSuppliersQuery,
  useLazyLookupSuppliersQuery,
  useGetSupplierByIdQuery,
  useGetSupplierOverviewQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useUpdateSupplierStatusMutation,
  useDeleteSupplierMutation,
} = businessPartnersApi;
