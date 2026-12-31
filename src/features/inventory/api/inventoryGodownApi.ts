import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import { INVENTORY_ENDPOINTS } from '../../../shared/api/endpoints/inventory.endpoints';
import type { InventoryGodownDetailDto, InventoryGodownsDto } from '../types/inventory.types';
import { STOCK_TAG } from './inventoryApiTags';

export const inventoryGodownApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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
  }),
});

export const { useGetInventoryGodownsQuery, useGetInventoryGodownDetailQuery } = inventoryGodownApi;
