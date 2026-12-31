import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type {
  InventoryFarmerProductDetailDto,
  InventoryFarmerProductFilterParams,
  InventoryFarmerProductRegisterDto,
  InventoryFarmerProductSettingDto,
  UpdateInventoryFarmerProductSettingsRequest,
} from '../types/inventory.types';
import {
  STOCK_TAG,
  inventoryFarmerProductsTag,
  inventoryGodownsTag,
  inventoryOverviewTag,
} from './inventoryApiTags';

export const inventoryFarmerProductApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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
        inventoryOverviewTag,
        inventoryFarmerProductsTag,
        inventoryGodownsTag,
        { type: STOCK_TAG, id: `INVENTORY_FP_${inputProductId}` },
      ],
    }),
  }),
});

export const {
  useGetInventoryFarmerProductsQuery,
  useGetInventoryFarmerProductDetailQuery,
  useUpdateInventoryFarmerProductSettingsMutation,
} = inventoryFarmerProductApi;
