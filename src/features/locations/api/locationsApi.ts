import { baseApi } from '../../../app/api/baseApi';
import type { ApiResponse } from '../../auth/api/authApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import {
  LOCATION_ENDPOINTS,
  type GetVillagesByDistrictArgs,
} from '../../../shared/api/endpoints/locations.endpoints';

export interface LgdLocationOptionDto {
  code: number;
  name: string;
}

export const locationsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStates: builder.query<LgdLocationOptionDto[], void>({
      query: () => ({
        url: LOCATION_ENDPOINTS.STATES,
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<LgdLocationOptionDto[]>) => response.data,
    }),

    getDistrictsByState: builder.query<LgdLocationOptionDto[], number>({
      query: (stateCode) => ({
        url: LOCATION_ENDPOINTS.DISTRICTS_BY_STATE(stateCode),
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<LgdLocationOptionDto[]>) => response.data,
    }),

    getVillagesByDistrict: builder.query<PagedResult<LgdLocationOptionDto>, GetVillagesByDistrictArgs>({
      query: (args) => ({
        url: LOCATION_ENDPOINTS.VILLAGES_BY_DISTRICT(args),
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<PagedResult<LgdLocationOptionDto>>) => response.data,
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStatesQuery,
  useGetDistrictsByStateQuery,
  useGetVillagesByDistrictQuery,
  useLazyGetVillagesByDistrictQuery,
} = locationsApi;
