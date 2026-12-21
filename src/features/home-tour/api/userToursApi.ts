import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import { USER_TOURS_ENDPOINTS } from '../../../shared/api/endpoints/userTours.endpoints';
import type { ApiResponse } from '../../auth/api/authApi';
import type {
  GetUserTourStatusParams,
  UpdateUserTourStateRequest,
  UserTourStateDto,
} from '../types/tour.types';

export const userToursApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyTourStates: builder.query<UserTourStateDto[], void>({
      query: () => ({
        url: USER_TOURS_ENDPOINTS.ROOT,
        method: 'GET',
      }),
      transformResponse: (response: ApiResponse<UserTourStateDto[]>) => response.data ?? [],
      providesTags: [TAG_TYPES.UserTour],
    }),
    getUserTourStatus: builder.query<UserTourStateDto, GetUserTourStatusParams>({
      query: ({ tourId, version, fpcId }) => ({
        url: USER_TOURS_ENDPOINTS.BY_ID(tourId),
        method: 'GET',
        params: {
          version,
          ...(fpcId ? { fpcId } : {}),
        },
      }),
      transformResponse: (response: ApiResponse<UserTourStateDto>) => response.data,
      providesTags: (_result, _error, arg) => [
        TAG_TYPES.UserTour,
        { type: TAG_TYPES.UserTour, id: `${arg.tourId}:${arg.fpcId ?? 'platform'}` },
      ],
    }),
    completeUserTour: builder.mutation<
      UserTourStateDto,
      { tourId: string; body: UpdateUserTourStateRequest }
    >({
      query: ({ tourId, body }) => ({
        url: USER_TOURS_ENDPOINTS.COMPLETE(tourId),
        method: 'POST',
        body,
      }),
      transformResponse: (response: ApiResponse<UserTourStateDto>) => response.data,
      invalidatesTags: (_result, _error, arg) => [
        TAG_TYPES.UserTour,
        { type: TAG_TYPES.UserTour, id: `${arg.tourId}:${arg.body.fpcId ?? 'platform'}` },
      ],
    }),
    skipUserTour: builder.mutation<
      UserTourStateDto,
      { tourId: string; body: UpdateUserTourStateRequest }
    >({
      query: ({ tourId, body }) => ({
        url: USER_TOURS_ENDPOINTS.SKIP(tourId),
        method: 'POST',
        body,
      }),
      transformResponse: (response: ApiResponse<UserTourStateDto>) => response.data,
      invalidatesTags: (_result, _error, arg) => [
        TAG_TYPES.UserTour,
        { type: TAG_TYPES.UserTour, id: `${arg.tourId}:${arg.body.fpcId ?? 'platform'}` },
      ],
    }),
    replayUserTour: builder.mutation<
      UserTourStateDto,
      { tourId: string; body: UpdateUserTourStateRequest }
    >({
      query: ({ tourId, body }) => ({
        url: USER_TOURS_ENDPOINTS.REPLAY(tourId),
        method: 'POST',
        body,
      }),
      transformResponse: (response: ApiResponse<UserTourStateDto>) => response.data,
      invalidatesTags: (_result, _error, arg) => [
        TAG_TYPES.UserTour,
        { type: TAG_TYPES.UserTour, id: `${arg.tourId}:${arg.body.fpcId ?? 'platform'}` },
      ],
    }),
  }),
});

export const {
  useGetMyTourStatesQuery,
  useGetUserTourStatusQuery,
  useCompleteUserTourMutation,
  useSkipUserTourMutation,
  useReplayUserTourMutation,
} = userToursApi;
