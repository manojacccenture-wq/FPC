import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../auth/api/authApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import {
  CATALOG_ENDPOINTS,
  type GetActivitiesPagedArgs,
  type GetCommoditiesPagedArgs,
} from '../../../shared/api/endpoints/catalog.endpoints';

export type CommodityItemKind =
  | 'PRODUCE'
  | 'PROCESSED_PRODUCT'
  | 'LIVESTOCK_PRODUCT'
  | 'INPUT_SUPPLY'
  | 'SERVICE_EQUIPMENT';

export interface CatalogSectorDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isCoreSector: boolean;
  displayOrder: number;
  isActive: boolean;
  commodityIds: string[];
}

export interface CatalogBusinessActivityDto {
  id: string;
  code: string;
  name: string;
  categoryGroup: string;
  defaultSectorId?: string | null;
  defaultSectorName?: string | null;
  canBePrimary: boolean;
  canBeOther: boolean;
  isServiceActivity: boolean;
  legacyAliases: string[];
  recommendedCommodityIds: string[];
  otherCommodityIds: string[];
  displayOrder: number;
  isActive: boolean;
}

export interface CatalogCommodityDto {
  id: string;
  code: string;
  exactName: string;
  displayName: string;
  normalizedName: string;
  primarySectorId?: string | null;
  primarySectorName?: string | null;
  sectorIds: string[];
  businessActivityIds: string[];
  itemKind: CommodityItemKind;
  legacyAliases: string[];
  displayOrder: number;
  isActive: boolean;
}

export interface FpcBusinessCatalogDto {
  catalogVersion: string;
  sectors: CatalogSectorDto[];
  activities: CatalogBusinessActivityDto[];
  commodities: CatalogCommodityDto[];
}

export interface UpsertCommodityRequest {
  code: string;
  exactName: string;
  displayName: string;
  primarySectorId?: string | null;
  sectorIds?: string[];
  businessActivityIds?: string[];
  itemKind: CommodityItemKind;
  legacyAliases?: string[];
  displayOrder?: number;
  isActive?: boolean;
}

export interface UpsertBusinessActivityRequest {
  code: string;
  name: string;
  categoryGroup: string;
  defaultSectorId?: string | null;
  canBePrimary: boolean;
  canBeOther: boolean;
  isServiceActivity: boolean;
  legacyAliases?: string[];
  recommendedCommodityIds?: string[];
  displayOrder?: number;
  isActive?: boolean;
}

export const businessCatalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBusinessCatalog: builder.query<FpcBusinessCatalogDto, void>({
      query: () => ({
        url: CATALOG_ENDPOINTS.ACTIVE_CATALOG,
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<FpcBusinessCatalogDto>) => response.data,
      providesTags: ['Catalog'],
      keepUnusedDataFor: 300,
    }),

    getCommoditiesPaged: builder.query<PagedResult<CatalogCommodityDto>, GetCommoditiesPagedArgs | void>({
      query: (args) => ({
        url: CATALOG_ENDPOINTS.COMMODITIES_PAGED(args),
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<PagedResult<CatalogCommodityDto>>) => response.data,
      providesTags: ['Catalog'],
    }),

    getActivitiesPaged: builder.query<PagedResult<CatalogBusinessActivityDto>, GetActivitiesPagedArgs | void>({
      query: (args) => ({
        url: CATALOG_ENDPOINTS.ACTIVITIES_PAGED(args),
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<PagedResult<CatalogBusinessActivityDto>>) => response.data,
      providesTags: ['Catalog'],
    }),

    createCommodity: builder.mutation<CatalogCommodityDto, UpsertCommodityRequest>({
      query: (body) => ({
        url: CATALOG_ENDPOINTS.COMMODITIES,
        method: 'POST',
        body,
      }),
      transformResponse: (response: ApiResponse<CatalogCommodityDto>) => response.data,
      invalidatesTags: ['Catalog'],
    }),

    updateCommodity: builder.mutation<CatalogCommodityDto, { id: string; body: UpsertCommodityRequest }>({
      query: ({ id, body }) => ({
        url: CATALOG_ENDPOINTS.COMMODITY_BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (response: ApiResponse<CatalogCommodityDto>) => response.data,
      invalidatesTags: ['Catalog'],
    }),

    createActivity: builder.mutation<CatalogBusinessActivityDto, UpsertBusinessActivityRequest>({
      query: (body) => ({
        url: CATALOG_ENDPOINTS.ACTIVITIES,
        method: 'POST',
        body,
      }),
      transformResponse: (response: ApiResponse<CatalogBusinessActivityDto>) => response.data,
      invalidatesTags: ['Catalog'],
    }),

    updateActivity: builder.mutation<CatalogBusinessActivityDto, { id: string; body: UpsertBusinessActivityRequest }>({
      query: ({ id, body }) => ({
        url: CATALOG_ENDPOINTS.ACTIVITY_BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (response: ApiResponse<CatalogBusinessActivityDto>) => response.data,
      invalidatesTags: ['Catalog'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetBusinessCatalogQuery,
  useGetCommoditiesPagedQuery,
  useGetActivitiesPagedQuery,
  useCreateCommodityMutation,
  useUpdateCommodityMutation,
  useCreateActivityMutation,
  useUpdateActivityMutation,
} = businessCatalogApi;
