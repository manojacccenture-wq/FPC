import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { FARMER_PURCHASES_ENDPOINTS } from '../../../shared/api/endpoints/farmerPurchases.endpoints';
import type {
  CancelFarmerPurchaseRequest,
  ConfirmFarmerRefundRequest,
  CreateFarmerPurchaseRequest,
  CreateStoreInputBatchRequest,
  FarmerCatalogueFilterParams,
  FarmerCatalogueItemDto,
  FarmerPurchaseDetailDto,
  FarmerPurchaseDocumentDto,
  FarmerPurchaseFilterParams,
  FarmerPurchaseListItemDto,
  FarmerPurchaseQuoteDto,
  FarmerPurchaseQuoteRequest,
  FarmerPurchaseReversalDto,
  FarmerPurchaseReversalVoucherDto,
  FarmerSellingPriceConfigDto,
  FarmerSellingPriceFilterParams,
  InputProductApprovalFilterParams,
  InputProductApprovalHistoryDto,
  InputProductApprovalItemDto,
  StoreInputBatchDto,
  StoreInputBatchFilterParams,
  UpdateInputProductApprovalRequest,
  UpsertFarmerSellingPriceRequest,
} from '../types/farmerPurchase.types';

export const farmerPurchasesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFarmerCatalogue: builder.query<
      PagedResult<FarmerCatalogueItemDto>,
      FarmerCatalogueFilterParams | void
    >({
      query: (params) => ({
        url: FARMER_PURCHASES_ENDPOINTS.CATALOGUE,
            params: params
          ? {
              search: params.search || undefined,
              category: params.category && params.category !== 'All' ? params.category : undefined,
              storeId: params.storeId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 24,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<FarmerCatalogueItemDto>>) => res.data,
      keepUnusedDataFor: 30,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ productId }) => ({
                type: TAG_TYPES.FarmerSale,
                id: `PRODUCT-${productId}`,
              })),
              { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
              { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
            ]
          : [
              { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
              { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
            ],
    }),

    quoteFarmerPurchase: builder.query<FarmerPurchaseQuoteDto, FarmerPurchaseQuoteRequest>({
      query: (body) => ({
        url: FARMER_PURCHASES_ENDPOINTS.QUOTE,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerPurchaseQuoteDto>) => res.data,
      keepUnusedDataFor: 0,
    }),

    createFarmerPurchase: builder.mutation<FarmerPurchaseDetailDto, CreateFarmerPurchaseRequest>({
      query: (body) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PURCHASES,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerPurchaseDetailDto>) => res.data,
      invalidatesTags: (res, _err, arg) => [
        ...(res ? [{ type: TAG_TYPES.FarmerSale, id: res.id } as const] : []),
        { type: TAG_TYPES.FarmerSale, id: 'LIST' },
        { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
        { type: TAG_TYPES.FarmerSale, id: 'STORE_BATCHES' },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        ...(arg?.lines ?? []).map((line) => ({
          type: TAG_TYPES.FarmerSale,
          id: `PRODUCT-${line.inputProductId}`,
        })),
      ],
    }),

    getFarmerPurchases: builder.query<
      PagedResult<FarmerPurchaseListItemDto>,
      FarmerPurchaseFilterParams | void
    >({
      query: (params) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PURCHASES,
        params: params
          ? {
              search: params.search || undefined,
              farmerId: params.farmerId || undefined,
              storeId: params.storeId || undefined,
              paymentMethod: params.paymentMethod || undefined,
              status: params.status && params.status !== 'All' ? params.status : undefined,
              fromDate: params.fromDate || undefined,
              toDate: params.toDate || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<FarmerPurchaseListItemDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: TAG_TYPES.FarmerSale, id })),
              { type: TAG_TYPES.FarmerSale, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.FarmerSale, id: 'LIST' }],
    }),

    getFarmerPurchase: builder.query<FarmerPurchaseDetailDto, string>({
      query: (id) => FARMER_PURCHASES_ENDPOINTS.PURCHASE_BY_ID(id),
      transformResponse: (res: ApiResponse<FarmerPurchaseDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.FarmerSale, id }],
    }),

    getFarmerPurchaseDocument: builder.query<FarmerPurchaseDocumentDto, string>({
      query: (id) => FARMER_PURCHASES_ENDPOINTS.PURCHASE_DOCUMENT(id),
      transformResponse: (res: ApiResponse<FarmerPurchaseDocumentDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.FarmerSale, id }],
    }),

    cancelFarmerPurchase: builder.mutation<
      FarmerPurchaseReversalDto,
      { id: string; body: CancelFarmerPurchaseRequest }
    >({
      query: ({ id, body }) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PURCHASE_CANCEL(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerPurchaseReversalDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.FarmerSale, id },
        { type: TAG_TYPES.FarmerSale, id: 'LIST' },
        { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
        { type: TAG_TYPES.FarmerSale, id: 'STORE_BATCHES' },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),

    getFarmerReversalVoucher: builder.query<FarmerPurchaseReversalVoucherDto, string>({
      query: (reversalId) => FARMER_PURCHASES_ENDPOINTS.REVERSAL_VOUCHER(reversalId),
      transformResponse: (res: ApiResponse<FarmerPurchaseReversalVoucherDto>) => res.data,
      providesTags: (_res, _err, reversalId) => [
        { type: TAG_TYPES.FarmerSale, id: `REVERSAL-${reversalId}` },
      ],
    }),

    confirmFarmerRefund: builder.mutation<
      FarmerPurchaseReversalDto,
      { reversalId: string; purchaseId: string; body: ConfirmFarmerRefundRequest }
    >({
      query: ({ reversalId, body }) => ({
        url: FARMER_PURCHASES_ENDPOINTS.CONFIRM_REFUND(reversalId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerPurchaseReversalDto>) => res.data,
      invalidatesTags: (_res, _err, { reversalId, purchaseId }) => [
        { type: TAG_TYPES.FarmerSale, id: `REVERSAL-${reversalId}` },
        { type: TAG_TYPES.FarmerSale, id: purchaseId },
        { type: TAG_TYPES.FarmerSale, id: 'LIST' },
      ],
    }),

    getFarmerPricingConfigs: builder.query<
      PagedResult<FarmerSellingPriceConfigDto>,
      FarmerSellingPriceFilterParams | void
    >({
      query: (params) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PRICING,
        params: params
          ? {
              search: params.search || undefined,
              storeId: params.storeId || undefined,
              productId: params.productId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<FarmerSellingPriceConfigDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.FarmerSale, id: 'PRICING' }],
    }),

    upsertFarmerSellingPrice: builder.mutation<
      FarmerSellingPriceConfigDto,
      { productId: string; body: UpsertFarmerSellingPriceRequest }
    >({
      query: ({ productId, body }) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PRODUCT_PRICE(productId),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<FarmerSellingPriceConfigDto>) => res.data,
      invalidatesTags: (_res, _err, { productId }) => [
        { type: TAG_TYPES.FarmerSale, id: 'PRICING' },
        { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
        { type: TAG_TYPES.FarmerSale, id: `PRODUCT-${productId}` },
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),

    getProductApprovalList: builder.query<
      PagedResult<InputProductApprovalItemDto>,
      InputProductApprovalFilterParams | void
    >({
      query: (params) => ({
        url: FARMER_PURCHASES_ENDPOINTS.APPROVALS,
        params: params
          ? {
              approvalStatus:
                params.approvalStatus && params.approvalStatus !== 'All'
                  ? params.approvalStatus
                  : undefined,
              hasSupplierLink: params.hasSupplierLink,
              search: params.search || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<InputProductApprovalItemDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.FarmerSale, id: 'APPROVALS' }],
    }),

    updateInputProductApproval: builder.mutation<
      InputProductApprovalItemDto,
      { productId: string; body: UpdateInputProductApprovalRequest }
    >({
      query: ({ productId, body }) => ({
        url: FARMER_PURCHASES_ENDPOINTS.PRODUCT_APPROVAL(productId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InputProductApprovalItemDto>) => res.data,
      invalidatesTags: (_res, _err, { productId }) => [
        { type: TAG_TYPES.FarmerSale, id: 'APPROVALS' },
        { type: TAG_TYPES.FarmerSale, id: `HISTORY-${productId}` },
        { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
        { type: TAG_TYPES.FarmerSale, id: `PRODUCT-${productId}` },
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),

    getProductApprovalHistory: builder.query<
      PagedResult<InputProductApprovalHistoryDto>,
      { productId: string } & Partial<PaginationParams>
    >({
      query: ({ productId, pageNumber = 1, pageSize = 10, ...sortArgs }) => ({
        url: FARMER_PURCHASES_ENDPOINTS.APPROVAL_HISTORY(productId),
        params: { pageNumber, pageSize, ...toSortQueryParams(sortArgs) },
      }),
      transformResponse: (res: ApiResponse<PagedResult<InputProductApprovalHistoryDto>>) =>
        res.data,
      providesTags: (_res, _err, { productId }) => [
        { type: TAG_TYPES.FarmerSale, id: `HISTORY-${productId}` },
      ],
    }),

    getStoreBatches: builder.query<
      PagedResult<StoreInputBatchDto>,
      StoreInputBatchFilterParams | void
    >({
      query: (params) => ({
        url: FARMER_PURCHASES_ENDPOINTS.STORE_BATCHES,
        params: params
          ? {
              storeId: params.storeId || undefined,
              inputProductId: params.inputProductId || undefined,
              includeExpired: params.includeExpired || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<StoreInputBatchDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.FarmerSale, id: 'STORE_BATCHES' }],
    }),

    createStoreBatchEntry: builder.mutation<StoreInputBatchDto, CreateStoreInputBatchRequest>({
      query: (body) => ({
        url: FARMER_PURCHASES_ENDPOINTS.STORE_BATCHES,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<StoreInputBatchDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.FarmerSale, id: 'STORE_BATCHES' },
        { type: TAG_TYPES.FarmerSale, id: 'APPROVALS' },
        { type: TAG_TYPES.FarmerSale, id: 'CATALOGUE' },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),
  }),
});

export const {
  useGetFarmerCatalogueQuery,
  useQuoteFarmerPurchaseQuery,
  useCreateFarmerPurchaseMutation,
  useGetFarmerPurchasesQuery,
  useGetFarmerPurchaseQuery,
  useGetFarmerPurchaseDocumentQuery,
  useCancelFarmerPurchaseMutation,
  useGetFarmerReversalVoucherQuery,
  useConfirmFarmerRefundMutation,
  useGetFarmerPricingConfigsQuery,
  useUpsertFarmerSellingPriceMutation,
  useGetProductApprovalListQuery,
  useUpdateInputProductApprovalMutation,
  useGetProductApprovalHistoryQuery,
  useGetStoreBatchesQuery,
  useCreateStoreBatchEntryMutation,
} = farmerPurchasesApi;
