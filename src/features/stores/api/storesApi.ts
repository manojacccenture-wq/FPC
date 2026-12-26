import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { STORE_ENDPOINTS } from '../../../shared/api/endpoints/stores.endpoints';
import type {
  CreateStoreRequest,
  StoreDashboardDto,
  StoreDetailsDto,
  StoreFilterParams,
  StoreListItemDto,
  StoreStatus,
  UpdateStoreRequest,
} from '../types/store.types';

export const storesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStores: builder.query<PagedResult<StoreListItemDto>, StoreFilterParams | void>({
      query: (params) => ({
        url: STORE_ENDPOINTS.LIST,
        params: params
          ? {
              search: params.search || undefined,
              status: params.status || undefined,
              districtCode: params.districtCode || undefined,
              district: params.district || undefined,
              storeType: params.storeType || undefined,
              yearMonth: params.yearMonth || undefined,
              fpcId: params.fpcId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<StoreListItemDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: TAG_TYPES.Store, id })),
              { type: TAG_TYPES.Store, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Store, id: 'LIST' }],
    }),

    getStoreDashboard: builder.query<
      StoreDashboardDto,
      { yearMonth?: string; fpcId?: string } | void
    >({
      query: (params) => ({
        url: STORE_ENDPOINTS.DASHBOARD,
        params: params
          ? {
              yearMonth: params.yearMonth || undefined,
              fpcId: params.fpcId || undefined,
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<StoreDashboardDto>) => res.data,
      providesTags: [{ type: TAG_TYPES.Store, id: 'DASHBOARD' }],
    }),

    getStoreById: builder.query<StoreDetailsDto, string>({
      query: (id) => STORE_ENDPOINTS.BY_ID(id),
      transformResponse: (res: ApiResponse<StoreDetailsDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Store, id }],
    }),

    createStore: builder.mutation<StoreDetailsDto, CreateStoreRequest>({
      query: (body) => ({
        url: STORE_ENDPOINTS.LIST,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<StoreDetailsDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Store, id: 'LIST' },
        { type: TAG_TYPES.Store, id: 'DASHBOARD' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_GODOWNS' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_OVERVIEW' },
      ],
    }),

    updateStore: builder.mutation<StoreDetailsDto, { id: string; data: UpdateStoreRequest }>({
      query: ({ id, data }) => ({
        url: STORE_ENDPOINTS.BY_ID(id),
        method: 'PUT',
        body: data,
      }),
      transformResponse: (res: ApiResponse<StoreDetailsDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Store, id },
        { type: TAG_TYPES.Store, id: 'LIST' },
        { type: TAG_TYPES.Store, id: 'DASHBOARD' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_GODOWNS' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_OVERVIEW' },
      ],
    }),

    updateStoreStatus: builder.mutation<StoreDetailsDto, { id: string; status: StoreStatus }>({
      query: ({ id, status }) => ({
        url: STORE_ENDPOINTS.UPDATE_STATUS(id),
        method: 'PATCH',
        body: { status },
      }),
      transformResponse: (res: ApiResponse<StoreDetailsDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Store, id },
        { type: TAG_TYPES.Store, id: 'LIST' },
        { type: TAG_TYPES.Store, id: 'DASHBOARD' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_GODOWNS' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_OVERVIEW' },
      ],
    }),

    updateStoreQuarantine: builder.mutation<
      StoreDetailsDto,
      { id: string; isQuarantineLocation: boolean; reason?: string }
    >({
      query: ({ id, isQuarantineLocation, reason }) => ({
        url: STORE_ENDPOINTS.UPDATE_QUARANTINE(id),
        method: 'PATCH',
        body: { isQuarantineLocation, reason },
      }),
      transformResponse: (res: ApiResponse<StoreDetailsDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Store, id },
        { type: TAG_TYPES.Store, id: 'LIST' },
        { type: TAG_TYPES.Store, id: 'DASHBOARD' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_GODOWNS' },
      ],
    }),

    deleteStore: builder.mutation<void, string>({
      query: (id) => ({
        url: STORE_ENDPOINTS.BY_ID(id),
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Store, id },
        { type: TAG_TYPES.Store, id: 'LIST' },
        { type: TAG_TYPES.Store, id: 'DASHBOARD' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_GODOWNS' },
        { type: TAG_TYPES.Stock, id: 'INVENTORY_OVERVIEW' },
      ],
    }),
  }),
});

export const {
  useGetStoresQuery,
  useGetStoreDashboardQuery,
  useGetStoreByIdQuery,
  useCreateStoreMutation,
  useUpdateStoreMutation,
  useUpdateStoreStatusMutation,
  useUpdateStoreQuarantineMutation,
  useDeleteStoreMutation,
} = storesApi;
