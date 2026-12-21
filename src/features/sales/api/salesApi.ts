import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import { SALES_ENDPOINTS } from '../../../shared/api/endpoints/sales.endpoints';
import type { PagedResult } from '../../../shared/types/pagination.types';
import type {
  SalesBuyerOptionDto,
  SalesDocumentDto,
  SalesOrderDetailDto,
  SalesProductOptionDto,
  SaveSalesOrderDraftRequest,
  StockAvailabilityDto,
  SubmitSalesOrderRequest,
  SubmitSalesOrderResponse,
} from '../types/sales.types';

export const salesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSalesBuyerOptions: builder.query<SalesBuyerOptionDto[], { search?: string } | void>({
      query: (params) => ({
        url: SALES_ENDPOINTS.BUYER_OPTIONS,
        params: params?.search ? { search: params.search } : undefined,
      }),
      transformResponse: (res: ApiResponse<SalesBuyerOptionDto[]>) => res.data ?? [],
      providesTags: [TAG_TYPES.Buyer],
    }),

    getSalesBuyerLookup: builder.query<
      PagedResult<SalesBuyerOptionDto>,
      { search?: string; pageNumber?: number; pageSize?: number }
    >({
      query: (params) => ({
        url: SALES_ENDPOINTS.BUYER_LOOKUP,
        params: {
          search: params.search || undefined,
          pageNumber: params.pageNumber ?? 1,
          pageSize: params.pageSize ?? 20,
        },
      }),
      transformResponse: (res: ApiResponse<PagedResult<SalesBuyerOptionDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.Buyer, id: 'SALES_LOOKUP' }],
    }),

    getSalesProductOptions: builder.query<
      SalesProductOptionDto[],
      { storeId: string; search?: string }
    >({
      query: ({ storeId, search }) => ({
        url: SALES_ENDPOINTS.PRODUCT_OPTIONS,
        params: { storeId, ...(search ? { search } : {}) },
      }),
      transformResponse: (res: ApiResponse<SalesProductOptionDto[]>) => res.data ?? [],
      providesTags: [TAG_TYPES.Stock, TAG_TYPES.SalesProductSku],
    }),

    getSalesStockAvailability: builder.query<
      StockAvailabilityDto,
      { storeId: string; commodityId: string }
    >({
      query: ({ storeId, commodityId }) => ({
        url: SALES_ENDPOINTS.STOCK_AVAILABILITY,
        params: { storeId, commodityId },
      }),
      transformResponse: (res: ApiResponse<StockAvailabilityDto>) => res.data,
      providesTags: [TAG_TYPES.Stock],
    }),

    getSalesOrderById: builder.query<SalesOrderDetailDto, string>({
      query: (id) => SALES_ENDPOINTS.ORDER_BY_ID(id),
      transformResponse: (res: ApiResponse<SalesOrderDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.SalesOrder, id }],
    }),

    getSalesOrderDocument: builder.query<SalesDocumentDto, string>({
      query: (id) => SALES_ENDPOINTS.ORDER_DOCUMENT(id),
      transformResponse: (res: ApiResponse<SalesDocumentDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.SalesOrder, id }],
    }),

    saveSalesOrderDraft: builder.mutation<SalesOrderDetailDto, SaveSalesOrderDraftRequest>({
      query: (body) => ({
        url: SALES_ENDPOINTS.ORDER_DRAFT,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<SalesOrderDetailDto>) => res.data,
      invalidatesTags: (res) =>
        res ? [{ type: TAG_TYPES.SalesOrder, id: res.id }, TAG_TYPES.SalesOrder] : [TAG_TYPES.SalesOrder],
    }),

    submitSalesOrder: builder.mutation<
      SubmitSalesOrderResponse,
      { id: string; body: SubmitSalesOrderRequest }
    >({
      query: ({ id, body }) => ({
        url: SALES_ENDPOINTS.ORDER_SUBMIT(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<SubmitSalesOrderResponse>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.SalesOrder, id },
        TAG_TYPES.SalesOrder,
        TAG_TYPES.Stock,
      ],
    }),
  }),
});

export const {
  useGetSalesBuyerOptionsQuery,
  useLazyGetSalesBuyerLookupQuery,
  useGetSalesProductOptionsQuery,
  useGetSalesStockAvailabilityQuery,
  useGetSalesOrderByIdQuery,
  useGetSalesOrderDocumentQuery,
  useSaveSalesOrderDraftMutation,
  useSubmitSalesOrderMutation,
} = salesApi;
