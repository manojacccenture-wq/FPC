import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type {
  InventoryCommodityFilterParams,
  InventoryCommodityRegisterDto,
  InventoryCommoditySettingDto,
  InventoryMovementDto,
  InventoryMovementFilterParams,
  InventoryOverviewDto,
  InventoryReconciliationReportDto,
  LotLineageReportDto,
  ManualStockInRequest,
  ManualStockOutRequest,
  UpdateInventoryCommoditySettingsRequest,
} from '../types/inventory.types';
import {
  STOCK_TAG,
  inventoryCommoditiesTag,
  inventoryGodownsTag,
  inventoryOverviewTag,
  inventoryStockMutationInvalidates,
} from './inventoryApiTags';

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

export const inventoryStockApi = baseApi.injectEndpoints({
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
      invalidatesTags: [inventoryOverviewTag, inventoryCommoditiesTag, inventoryGodownsTag],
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
      invalidatesTags: inventoryStockMutationInvalidates,
    }),

    postStockOut: builder.mutation<InventoryMovementDto, ManualStockOutRequest>({
      query: (body) => ({
        url: INVENTORY_ENDPOINTS.STOCK_OUT,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InventoryMovementDto>) => res.data,
      invalidatesTags: inventoryStockMutationInvalidates,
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
  useGetInventoryMovementsQuery,
  usePostStockInMutation,
  usePostStockOutMutation,
  useGetInventoryReconciliationQuery,
  useGetInventoryLotLineageQuery,
} = inventoryStockApi;
