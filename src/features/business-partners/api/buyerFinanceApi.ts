import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import { BUYER_ENDPOINTS } from '../../../shared/api/endpoints/businessPartners.endpoints';
import type {
  BuyerFinanceOverviewDto,
  BuyerLedgerDto,
  BuyerOutstandingDuesDto,
  BuyerPaymentReceiptDto,
  RecordBuyerPaymentRequest,
} from '../types/businessPartner.types';

export interface BuyerLedgerQueryArgs {
  buyerId: string;
  from?: string;
  to?: string;
}

export const buyerFinanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBuyerOverview: builder.query<BuyerFinanceOverviewDto, string>({
      query: (buyerId) => BUYER_ENDPOINTS.OVERVIEW(buyerId),
      transformResponse: (res: ApiResponse<BuyerFinanceOverviewDto>) => res.data,
      providesTags: (_res, _err, buyerId) => [{ type: TAG_TYPES.Buyer, id: `FIN_${buyerId}` }],
    }),

    getBuyerLedger: builder.query<BuyerLedgerDto, BuyerLedgerQueryArgs>({
      query: ({ buyerId, from, to }) => ({
        url: BUYER_ENDPOINTS.LEDGER(buyerId),
        params: {
          from: from || undefined,
          to: to || undefined,
        },
      }),
      transformResponse: (res: ApiResponse<BuyerLedgerDto>) => res.data,
      providesTags: (_res, _err, { buyerId }) => [{ type: TAG_TYPES.Buyer, id: `FIN_${buyerId}` }],
    }),

    getBuyerOutstandingDues: builder.query<BuyerOutstandingDuesDto, string>({
      query: (buyerId) => BUYER_ENDPOINTS.OUTSTANDING_DUES(buyerId),
      transformResponse: (res: ApiResponse<BuyerOutstandingDuesDto>) => res.data,
      providesTags: (_res, _err, buyerId) => [{ type: TAG_TYPES.Buyer, id: `FIN_${buyerId}` }],
    }),

    recordBuyerPayment: builder.mutation<
      BuyerPaymentReceiptDto,
      { buyerId: string; data: RecordBuyerPaymentRequest }
    >({
      query: ({ buyerId, data }) => ({
        url: BUYER_ENDPOINTS.PAYMENTS(buyerId),
        method: 'POST',
        body: data,
      }),
      transformResponse: (res: ApiResponse<BuyerPaymentReceiptDto>) => res.data,
      invalidatesTags: (_res, _err, { buyerId }) => [
        { type: TAG_TYPES.Buyer, id: `FIN_${buyerId}` },
        { type: TAG_TYPES.Buyer, id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useGetBuyerOverviewQuery,
  useGetBuyerLedgerQuery,
  useGetBuyerOutstandingDuesQuery,
  useRecordBuyerPaymentMutation,
} = buyerFinanceApi;
