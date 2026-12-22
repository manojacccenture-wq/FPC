import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type {
  CreateInventoryItemRequest,
  CreateInventoryMovementRequest,
  InventoryItemDto,
  InventoryItemFilterParams,
  InventoryMovementDto,
  InventoryMovementFilterParams,
  InventoryOverviewDto,
  UpdateInventoryItemRequest,
} from '../types/inventory.types';

const STOCK_TAG = TAG_TYPES.Stock;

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

    getInventoryItems: builder.query<PagedResult<InventoryItemDto>, InventoryItemFilterParams>({
      query: (params) => ({
        url: INVENTORY_ENDPOINTS.ITEMS,
        params: {
          itemType: params.itemType || undefined,
          search: params.search || undefined,
          storeId: params.storeId || undefined,
          isActive: params.isActive,
          fpcId: params.fpcId || undefined,
          pageNumber: params.pageNumber ?? 1,
          pageSize: params.pageSize ?? 10,
          ...toSortQueryParams(params),
        },
      }),
      transformResponse: (res: ApiResponse<PagedResult<InventoryItemDto>>) => res.data,
      providesTags: (result, _err, params) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: STOCK_TAG, id })),
              { type: STOCK_TAG, id: `INVENTORY_LIST_${params.itemType ?? 'ALL'}` },
            ]
          : [{ type: STOCK_TAG, id: `INVENTORY_LIST_${params.itemType ?? 'ALL'}` }],
    }),

    createInventoryItem: builder.mutation<InventoryItemDto, CreateInventoryItemRequest>({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.ITEMS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InventoryItemDto>) => res.data,
      invalidatesTags: [
        { type: STOCK_TAG, id: 'INVENTORY_OVERVIEW' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_Commodity' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_FarmerProduct' },
        { type: STOCK_TAG, id: 'INVENTORY_MOVEMENTS' },
      ],
    }),

    updateInventoryItem: builder.mutation<
      InventoryItemDto,
      { id: string; data: UpdateInventoryItemRequest }
    >({
      query: ({ id, data }) => ({
        url: INVENTORY_ENDPOINTS.ITEM_BY_ID(id),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<InventoryItemDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: STOCK_TAG, id },
        { type: STOCK_TAG, id: 'INVENTORY_OVERVIEW' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_Commodity' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_FarmerProduct' },
      ],
    }),

    deleteInventoryItem: builder.mutation<void, string>({
      query: (id) => ({
        url: INVENTORY_ENDPOINTS.ITEM_BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: STOCK_TAG, id },
        { type: STOCK_TAG, id: 'INVENTORY_OVERVIEW' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_Commodity' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_FarmerProduct' },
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
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<InventoryMovementDto>>) => res.data,
      providesTags: [{ type: STOCK_TAG, id: 'INVENTORY_MOVEMENTS' }],
    }),

    createInventoryMovement: builder.mutation<
      InventoryMovementDto,
      CreateInventoryMovementRequest
    >({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.MOVEMENTS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InventoryMovementDto>) => res.data,
      invalidatesTags: [
        { type: STOCK_TAG, id: 'INVENTORY_OVERVIEW' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_Commodity' },
        { type: STOCK_TAG, id: 'INVENTORY_LIST_FarmerProduct' },
        { type: STOCK_TAG, id: 'INVENTORY_MOVEMENTS' },
      ],
    }),
  }),
});

export const {
  useGetInventoryOverviewQuery,
  useGetInventoryItemsQuery,
  useCreateInventoryItemMutation,
  useUpdateInventoryItemMutation,
  useDeleteInventoryItemMutation,
  useGetInventoryMovementsQuery,
  useCreateInventoryMovementMutation,
} = inventoryApi;
