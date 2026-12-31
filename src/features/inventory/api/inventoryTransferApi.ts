import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type {
  CreateStockTransferDraftRequest,
  StockTransferDetailDto,
  StockTransferFilterParams,
  StockTransferPolicyDto,
  StockTransferPreviewDto,
  StockTransferPreviewRequest,
  StockTransferRegisterDto,
  StockTransferSummaryDto,
  UpdateStockTransferDraftRequest,
  UpdateStockTransferPolicyRequest,
} from '../types/inventory.types';
import {
  STOCK_TAG,
  inventoryTransferPostingInvalidates,
  inventoryTransferSummaryTag,
  inventoryTransfersTag,
} from './inventoryApiTags';

export const inventoryTransferApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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
      invalidatesTags: [inventoryTransfersTag, inventoryTransferSummaryTag],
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
        ...inventoryTransferPostingInvalidates,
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
        ...inventoryTransferPostingInvalidates,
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
  }),
});

export const {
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
} = inventoryTransferApi;
