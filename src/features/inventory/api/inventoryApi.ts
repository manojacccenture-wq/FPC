import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type {
  CreateStockTransferDraftRequest,
  InventoryCommodityFilterParams,
  InventoryCommodityRegisterDto,
  InventoryCommoditySettingDto,
  InventoryFarmerProductDetailDto,
  InventoryFarmerProductFilterParams,
  InventoryFarmerProductRegisterDto,
  InventoryFarmerProductSettingDto,
  InventoryGodownDetailDto,
  InventoryGodownsDto,
  InventoryMovementDto,
  InventoryMovementFilterParams,
  InventoryOverviewDto,
  InventoryReconciliationReportDto,
  LotLineageReportDto,
  ManualStockInRequest,
  ManualStockOutRequest,
  StockTransferDetailDto,
  StockTransferFilterParams,
  StockTransferPolicyDto,
  StockTransferPreviewDto,
  StockTransferPreviewRequest,
  StockTransferRegisterDto,
  StockTransferSummaryDto,
  UpdateInventoryCommoditySettingsRequest,
  UpdateInventoryFarmerProductSettingsRequest,
  UpdateStockTransferDraftRequest,
  UpdateStockTransferPolicyRequest,
} from '../types/inventory.types';

const STOCK_TAG = TAG_TYPES.Stock;

const commodityQueryParams = (
  params: InventoryCommodityFilterParams
): Record<string, unknown> => ({
  search: params.search || undefined,
  storeId: params.storeId || undefined,
  stockStatus: params.stockStatus || undefined,
  fpcId: params.fpcId || undefined,
  pageNumber: params.pageNumber ?? 1,
  pageSize: params.pageSize ?? 10,
  ...toSortQueryParams(params),
});

const stockTag = (id: string) => ({ type: STOCK_TAG, id });
const overviewTag = stockTag('INVENTORY_OVERVIEW');
const commoditiesTag = stockTag('INVENTORY_COMMODITIES');
const farmerProductsTag = stockTag('INVENTORY_FARMER_PRODUCTS');
const godownsTag = stockTag('INVENTORY_GODOWNS');
const movementsTag = stockTag('INVENTORY_MOVEMENTS');
const transfersTag = stockTag('INVENTORY_TRANSFERS');
const transferSummaryTag = stockTag('INVENTORY_TRANSFER_SUMMARY');

const stockMutationInvalidates = [
  overviewTag,
  commoditiesTag,
  farmerProductsTag,
  godownsTag,
  movementsTag,
];

const transferPostingInvalidates = [
  ...stockMutationInvalidates,
  transfersTag,
  transferSummaryTag,
];

export const inventoryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getInventoryOverview: builder.query<
      InventoryOverviewDto,
      { days?: number; storeId?: string; fpcId?: string } | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.OVERVIEW,
        params: params
          ? {
              days: params.days ?? 7,
              storeId: params.storeId || undefined,
              fpcId: params.fpcId || undefined,
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<InventoryOverviewDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_OVERVIEW' }],
    }),

    getInventoryCommodities: builder.query<
      InventoryCommodityRegisterDto,
      InventoryCommodityFilterParams | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.COMMODITIES,
        params: commodityQueryParams(params ?? {}),
      }),
      transformResponse: (res: ApiResponse<InventoryCommodityRegisterDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_COMMODITIES' }],
    }),

    exportInventoryCommoditiesCsv: builder.query<string, InventoryCommodityFilterParams | void>({
      query: (params) => {
        const queryParams = commodityQueryParams(params ?? {});
        return {
          url: INVENTORY_ENDPOINTS.COMMODITIES_EXPORT,
          params: {
            search: queryParams.search,
            storeId: queryParams.storeId,
            stockStatus: queryParams.stockStatus,
            fpcId: queryParams.fpcId,
            sortBy: queryParams.sortBy,
            sortDirection: queryParams.sortDirection,
          },
          responseHandler: (response) => response.text(),
        };
      },
      transformResponse: (res: string) => res,
    }),

    updateInventoryCommoditySettings: builder.mutation<
      InventoryCommoditySettingDto,
      { commodityId: string; data: UpdateInventoryCommoditySettingsRequest }
    >({
      query: ({ commodityId, data }) => ({
        url: INVENTORY_ENDPOINTS.COMMODITY_SETTINGS(commodityId),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<InventoryCommoditySettingDto>) => res.data,
      invalidatesTags: [overviewTag, commoditiesTag, godownsTag],
    }),

    getInventoryFarmerProducts: builder.query<
      InventoryFarmerProductRegisterDto,
      InventoryFarmerProductFilterParams | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.FARMER_PRODUCTS,
        params: params
          ? {
              search: params.search || undefined,
              category: params.category || undefined,
              storeId: params.storeId || undefined,
              stockStatus: params.stockStatus || undefined,
              supplierId: params.supplierId || undefined,
              unit: params.unit || undefined,
              dateFrom: params.dateFrom || undefined,
              dateTo: params.dateTo || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<InventoryFarmerProductRegisterDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_FARMER_PRODUCTS' }],
    }),

    getInventoryFarmerProductDetail: builder.query<
      InventoryFarmerProductDetailDto,
      { inputProductId: string; storeId?: string; fpcId?: string }
    >({
      query: ({ inputProductId, storeId, fpcId }) => ({
        url: INVENTORY_ENDPOINTS.FARMER_PRODUCT_DETAIL(inputProductId),
        params: {
          storeId: storeId || undefined,
          fpcId: fpcId || undefined,
        },
      }),
      transformResponse: (res: ApiResponse<InventoryFarmerProductDetailDto>) => res.data,
      providesTags: (_res, _err, { inputProductId }) => [
        { type: STOCK_TAG, id: `INVENTORY_FP_${inputProductId}` },
        { type: STOCK_TAG, id: 'INVENTORY_FARMER_PRODUCTS' },
      ],
    }),

    updateInventoryFarmerProductSettings: builder.mutation<
      InventoryFarmerProductSettingDto,
      { inputProductId: string; data: UpdateInventoryFarmerProductSettingsRequest }
    >({
      query: ({ inputProductId, data }) => ({
        url: INVENTORY_ENDPOINTS.FARMER_PRODUCT_SETTINGS(inputProductId),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<InventoryFarmerProductSettingDto>) => res.data,
      invalidatesTags: (_res, _err, { inputProductId }) => [
        overviewTag,
        farmerProductsTag,
        godownsTag,
        { type: STOCK_TAG, id: `INVENTORY_FP_${inputProductId}` },
      ],
    }),

    getInventoryGodowns: builder.query<
      InventoryGodownsDto,
      { fpcId?: string; status?: string } | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.GODOWNS,
        params: params
          ? {
              fpcId: params.fpcId || undefined,
              status: params.status || undefined,
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<InventoryGodownsDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_GODOWNS' }],
    }),

    getInventoryGodownDetail: builder.query<
      InventoryGodownDetailDto,
      { storeId: string; fpcId?: string }
    >({
      query: ({ storeId, fpcId }) => ({
        url: INVENTORY_ENDPOINTS.GODOWN_DETAIL(storeId),
        params: fpcId ? { fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<InventoryGodownDetailDto>) => res.data,
      providesTags: (_res, _err, { storeId }) => [
        { type: STOCK_TAG, id: `INVENTORY_GODOWN_${storeId}` },
        { type: STOCK_TAG, id: 'INVENTORY_GODOWNS' },
      ],
    }),

    getInventoryMovements: builder.query<
      PagedResult<InventoryMovementDto>,
      InventoryMovementFilterParams | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.MOVEMENTS,
        params: params
          ? {
              itemType: params.itemType || undefined,
              search: params.search || undefined,
              itemId: params.itemId || undefined,
              storeId: params.storeId || undefined,
              movementType: params.movementType || undefined,
              referenceId: params.referenceId || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<InventoryMovementDto>>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_MOVEMENTS' }],
    }),

    postStockIn: builder.mutation<InventoryMovementDto, ManualStockInRequest>({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.STOCK_IN,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InventoryMovementDto>) => res.data,
      invalidatesTags: stockMutationInvalidates,
    }),

    postStockOut: builder.mutation<InventoryMovementDto, ManualStockOutRequest>({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.STOCK_OUT,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InventoryMovementDto>) => res.data,
      invalidatesTags: stockMutationInvalidates,
    }),

    getInventoryTransferRequests: builder.query<
      StockTransferRegisterDto,
      StockTransferFilterParams | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.TRANSFERS,
        params: params
          ? {
              search: params.search || undefined,
              stockDomain: params.stockDomain || undefined,
              status: params.status || undefined,
              transferPurpose: params.transferPurpose || undefined,
              fromStoreId: params.fromStoreId || undefined,
              toStoreId: params.toStoreId || undefined,
              storeId: params.storeId || undefined,
              dateFrom: params.dateFrom || undefined,
              dateTo: params.dateTo || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<StockTransferRegisterDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' }],
    }),

    getInventoryTransferSummary: builder.query<
      StockTransferSummaryDto,
      { fpcId?: string } | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_SUMMARY,
        params: params?.fpcId ? { fpcId: params.fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<StockTransferSummaryDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' }],
    }),

    getInventoryTransferById: builder.query<
      StockTransferDetailDto,
      { id: string; fpcId?: string }
    >({
      query: ({ id, fpcId }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_BY_ID(id),
        params: fpcId ? { fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      providesTags: (_res, _err, { id }) => [
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
      ],
    }),

    previewStockTransfer: builder.mutation<
      StockTransferPreviewDto,
      StockTransferPreviewRequest
    >({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_PREVIEW,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<StockTransferPreviewDto>) => res.data,
    }),

    createTransferDraft: builder.mutation<StockTransferDetailDto, CreateStockTransferDraftRequest>({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_REQUESTS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: [
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' },
      ],
    }),

    updateTransferDraft: builder.mutation<
      StockTransferDetailDto,
      { id: string; data: UpdateStockTransferDraftRequest }
    >({
      query: ({ id, data }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_BY_ID(id),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' },
      ],
    }),

    submitTransferRequest: builder.mutation<StockTransferDetailDto, string>({
      query: (id) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_SUBMIT(id),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, id) => [
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' },
      ],
    }),

    approveTransferRequest: builder.mutation<
      StockTransferDetailDto,
      { id: string; selfApprovalJustification?: string; remarks?: string }
    >({
      query: ({ id, selfApprovalJustification, remarks }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_APPROVE(id),
        method: 'POST',
        body: { selfApprovalJustification, remarks },
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        ...transferPostingInvalidates,
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
      ],
    }),

    rejectTransferRequest: builder.mutation<
      StockTransferDetailDto,
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_REJECT(id),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' },
      ],
    }),

    cancelTransferRequest: builder.mutation<
      StockTransferDetailDto,
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_CANCEL(id),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFERS' },
        { type: STOCK_TAG, id: 'INVENTORY_TRANSFER_SUMMARY' },
      ],
    }),

    reverseTransferRequest: builder.mutation<
      StockTransferDetailDto,
      { id: string; quantity: number; reason: string; idempotencyKey?: string }
    >({
      query: ({ id, quantity, reason, idempotencyKey }) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_REVERSE(id),
        method: 'POST',
        body: { quantity, reason, idempotencyKey },
      }),
      transformResponse: (res: ApiResponse<StockTransferDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        ...transferPostingInvalidates,
        { type: STOCK_TAG, id: `INVENTORY_TRANSFER_${id}` },
      ],
    }),

    getStockTransferPolicy: builder.query<StockTransferPolicyDto, { fpcId?: string } | void>({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_POLICY,
        params: params?.fpcId ? { fpcId: params.fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<StockTransferPolicyDto>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_TRANSFER_POLICY' }],
    }),

    updateStockTransferPolicy: builder.mutation<
      StockTransferPolicyDto,
      UpdateStockTransferPolicyRequest
    >({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.TRANSFER_POLICY,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<StockTransferPolicyDto>) => res.data,
      invalidatesTags: [{ type: STOCK_TAG, id: 'INVENTORY_TRANSFER_POLICY' }],
    }),

    getInventoryReconciliation: builder.query<
      InventoryReconciliationReportDto,
      { fpcId?: string } | void
    >({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.RECONCILIATION,
        params: params?.fpcId ? { fpcId: params.fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<InventoryReconciliationReportDto>) => res.data,
    }),

    getInventoryLotLineage: builder.query<
      LotLineageReportDto,
      { rootLotId: string; fpcId?: string }
    >({
      query: ({ rootLotId, fpcId }) => ({
        url: INVENTORY_ENDPOINTS.LOT_LINEAGE(rootLotId),
        params: fpcId ? { fpcId } : undefined,
      }),
      transformResponse: (res: ApiResponse<LotLineageReportDto>) => res.data,
    }),
  }),
});

export const {
  useGetInventoryOverviewQuery,
  useGetInventoryCommoditiesQuery,
  useLazyExportInventoryCommoditiesCsvQuery,
  useUpdateInventoryCommoditySettingsMutation,
  useGetInventoryFarmerProductsQuery,
  useGetInventoryFarmerProductDetailQuery,
  useUpdateInventoryFarmerProductSettingsMutation,
  useGetInventoryGodownsQuery,
  useGetInventoryGodownDetailQuery,
  useGetInventoryMovementsQuery,
  usePostStockInMutation,
  usePostStockOutMutation,
  useGetInventoryTransferRequestsQuery,
  useGetInventoryTransferSummaryQuery,
  useGetInventoryTransferByIdQuery,
  usePreviewStockTransferMutation,
  useCreateTransferDraftMutation,
  useUpdateTransferDraftMutation,
  useSubmitTransferRequestMutation,
  useApproveTransferRequestMutation,
  useRejectTransferRequestMutation,
  useCancelTransferRequestMutation,
  useReverseTransferRequestMutation,
  useGetStockTransferPolicyQuery,
  useUpdateStockTransferPolicyMutation,
  useGetInventoryReconciliationQuery,
  useGetInventoryLotLineageQuery,
} = inventoryApi;
