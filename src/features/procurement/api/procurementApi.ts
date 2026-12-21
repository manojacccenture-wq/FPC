import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import {
  FARMER_FINANCE_ENDPOINTS,
  PROCUREMENT_ENDPOINTS,
} from '../../../shared/api/endpoints/procurement.endpoints';
import type {
  CommodityTaxOptionDto,
  CreateWithdrawalRequest,
  EligibleFarmerOptionDto,
  EligibleWarehouseOptionDto,
  FarmerBankAccountSummaryDto,
  FarmerLedgerEntryDto,
  FarmerWalletBalanceDto,
  PreviewPurchaseVoucherTaxRequest,
  PurchaseVoucherDetailDto,
  PurchaseVoucherFilterParams,
  PurchaseVoucherListItemDto,
  PurchaseVoucherTaxPreviewDto,
  RejectPurchaseVoucherRequest,
  SavePurchaseVoucherDraftRequest,
  SettlePurchaseVoucherRequest,
  SettlementProofUploadResultDto,
  WithdrawalRequestDto,
} from '../types/procurement.types';

export const procurementApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPurchaseVouchers: builder.query<
      PagedResult<PurchaseVoucherListItemDto>,
      PurchaseVoucherFilterParams | void
    >({
      query: (params) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHERS,
        params: params
          ? {
              status: params.status || undefined,
              search: params.search || undefined,
              farmerId: params.farmerId || undefined,
              settlementStatus: params.settlementStatus || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 20,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<PurchaseVoucherListItemDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: TAG_TYPES.Voucher, id })),
              { type: TAG_TYPES.Voucher, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.Voucher, id: 'LIST' }],
    }),

    getPurchaseVoucherById: builder.query<PurchaseVoucherDetailDto, string>({
      query: (id) => PROCUREMENT_ENDPOINTS.VOUCHER_BY_ID(id),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.Voucher, id }],
    }),

    getEligibleFarmers: builder.query<EligibleFarmerOptionDto[], string | void>({
      query: (search) => ({
        url: PROCUREMENT_ENDPOINTS.ELIGIBLE_FARMERS,
        params: search ? { search } : undefined,
      }),
      transformResponse: (res: ApiResponse<EligibleFarmerOptionDto[]>) => res.data,
      providesTags: [{ type: TAG_TYPES.Farmer, id: 'ELIGIBLE_LIST' }],
    }),

    getEligibleFarmersLookup: builder.query<
      PagedResult<EligibleFarmerOptionDto>,
      { search?: string; pageNumber?: number; pageSize?: number }
    >({
      query: (params) => ({
        url: PROCUREMENT_ENDPOINTS.ELIGIBLE_FARMERS_LOOKUP,
        params: {
          search: params.search || undefined,
          pageNumber: params.pageNumber ?? 1,
          pageSize: params.pageSize ?? 20,
        },
      }),
      transformResponse: (res: ApiResponse<PagedResult<EligibleFarmerOptionDto>>) => res.data,
      providesTags: [{ type: TAG_TYPES.Farmer, id: 'ELIGIBLE_LOOKUP' }],
    }),

    getEligibleWarehouses: builder.query<EligibleWarehouseOptionDto[], void>({
      query: () => PROCUREMENT_ENDPOINTS.ELIGIBLE_WAREHOUSES,
      transformResponse: (res: ApiResponse<EligibleWarehouseOptionDto[]>) => res.data,
      providesTags: [{ type: TAG_TYPES.Store, id: 'WAREHOUSE_LIST' }],
    }),

    getCommodityTaxConfigs: builder.query<CommodityTaxOptionDto[], void>({
      query: () => PROCUREMENT_ENDPOINTS.TAX_CONFIGS,
      transformResponse: (res: ApiResponse<CommodityTaxOptionDto[]>) => res.data,
      providesTags: [{ type: TAG_TYPES.Catalog, id: 'TAX_CONFIGS' }],
    }),

    previewPurchaseVoucherTax: builder.query<
      PurchaseVoucherTaxPreviewDto,
      PreviewPurchaseVoucherTaxRequest
    >({
      query: (body) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_TAX_PREVIEW,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherTaxPreviewDto>) => res.data,
      keepUnusedDataFor: 0,
    }),

    savePurchaseVoucherDraft: builder.mutation<
      PurchaseVoucherDetailDto,
      SavePurchaseVoucherDraftRequest
    >({
      query: (body) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_DRAFT,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      invalidatesTags: (result) => [
        { type: TAG_TYPES.Voucher, id: 'LIST' },
        ...(result ? [{ type: TAG_TYPES.Voucher, id: result.id }] : []),
      ],
    }),

    submitPurchaseVoucher: builder.mutation<PurchaseVoucherDetailDto, string>({
      query: (id) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_SUBMIT(id),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      invalidatesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Voucher, id: 'LIST' },
        { type: TAG_TYPES.Voucher, id },
      ],
    }),

    approvePurchaseVoucher: builder.mutation<PurchaseVoucherDetailDto, string>({
      query: (id) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_APPROVE(id),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      invalidatesTags: (_res, _err, id) => [
        { type: TAG_TYPES.Voucher, id: 'LIST' },
        { type: TAG_TYPES.Voucher, id },
        { type: TAG_TYPES.Stock, id: 'LIST' },
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
      ],
    }),

    rejectPurchaseVoucher: builder.mutation<
      PurchaseVoucherDetailDto,
      { id: string; body: RejectPurchaseVoucherRequest }
    >({
      query: ({ id, body }) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_REJECT(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Voucher, id: 'LIST' },
        { type: TAG_TYPES.Voucher, id },
      ],
    }),

    uploadSettlementProof: builder.mutation<
      SettlementProofUploadResultDto,
      { id: string; file: File }
    >({
      query: ({ id, file }) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: PROCUREMENT_ENDPOINTS.VOUCHER_SETTLEMENT_PROOF(id),
          method: 'POST',
          body: formData,
        };
      },
      transformResponse: (res: ApiResponse<SettlementProofUploadResultDto>) => res.data,
    }),

    settlePurchaseVoucher: builder.mutation<
      PurchaseVoucherDetailDto,
      { id: string; body: SettlePurchaseVoucherRequest }
    >({
      query: ({ id, body }) => ({
        url: PROCUREMENT_ENDPOINTS.VOUCHER_SETTLE(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseVoucherDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.Voucher, id: 'LIST' },
        { type: TAG_TYPES.Voucher, id },
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
      ],
    }),

    getFarmerBalanceSummary: builder.query<FarmerWalletBalanceDto, string>({
      query: (farmerId) => FARMER_FINANCE_ENDPOINTS.BALANCE(farmerId),
      transformResponse: (res: ApiResponse<FarmerWalletBalanceDto>) => res.data,
      providesTags: (_res, _err, farmerId) => [
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Farmer, id: `BAL_${farmerId}` },
      ],
    }),

    getFarmerLedger: builder.query<
      FarmerLedgerEntryDto[],
      { farmerId: string; from?: string; to?: string }
    >({
      query: ({ farmerId, from, to }) => ({
        url: FARMER_FINANCE_ENDPOINTS.LEDGER(farmerId),
        params: {
          from: from || undefined,
          to: to || undefined,
        },
      }),
      transformResponse: (res: ApiResponse<FarmerLedgerEntryDto[]>) => res.data,
      providesTags: (_res, _err, { farmerId }) => [
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Farmer, id: `LEDGER_${farmerId}` },
      ],
    }),

    getFarmerWithdrawals: builder.query<WithdrawalRequestDto[], string>({
      query: (farmerId) => FARMER_FINANCE_ENDPOINTS.WITHDRAWALS(farmerId),
      transformResponse: (res: ApiResponse<WithdrawalRequestDto[]>) => res.data,
      providesTags: (_res, _err, farmerId) => [
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Farmer, id: `WD_${farmerId}` },
      ],
    }),

    getFarmerBankAccounts: builder.query<FarmerBankAccountSummaryDto[], string>({
      query: (farmerId) => FARMER_FINANCE_ENDPOINTS.BANK_ACCOUNTS(farmerId),
      transformResponse: (res: ApiResponse<FarmerBankAccountSummaryDto[]>) => res.data,
      providesTags: (_res, _err, farmerId) => [
        { type: TAG_TYPES.BankAccount, id: `FARMER_${farmerId}` },
      ],
    }),

    createWithdrawalRequest: builder.mutation<WithdrawalRequestDto, CreateWithdrawalRequest>({
      query: (body) => ({
        url: FARMER_FINANCE_ENDPOINTS.CREATE_WITHDRAWAL,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<WithdrawalRequestDto>) => res.data,
      invalidatesTags: (_res, _err, body) => [
        { type: TAG_TYPES.Farmer, id: 'FINANCE' },
        { type: TAG_TYPES.Farmer, id: `BAL_${body.farmerId}` },
        { type: TAG_TYPES.Farmer, id: `WD_${body.farmerId}` },
      ],
    }),

    approveWithdrawalRequest: builder.mutation<WithdrawalRequestDto, string>({
      query: (id) => ({
        url: FARMER_FINANCE_ENDPOINTS.APPROVE_WITHDRAWAL(id),
        method: 'POST',
      }),
      transformResponse: (res: ApiResponse<WithdrawalRequestDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.Farmer, id: 'FINANCE' }],
    }),

    rejectWithdrawalRequest: builder.mutation<
      WithdrawalRequestDto,
      { id: string; reason: string }
    >({
      query: ({ id, reason }) => ({
        url: FARMER_FINANCE_ENDPOINTS.REJECT_WITHDRAWAL(id),
        method: 'POST',
        body: { reason },
      }),
      transformResponse: (res: ApiResponse<WithdrawalRequestDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.Farmer, id: 'FINANCE' }],
    }),

    markWithdrawalPaid: builder.mutation<
      WithdrawalRequestDto,
      { id: string; utrReferenceNumber: string }
    >({
      query: ({ id, utrReferenceNumber }) => ({
        url: FARMER_FINANCE_ENDPOINTS.MARK_WITHDRAWAL_PAID(id),
        method: 'POST',
        body: { utrReferenceNumber },
      }),
      transformResponse: (res: ApiResponse<WithdrawalRequestDto>) => res.data,
      invalidatesTags: [{ type: TAG_TYPES.Farmer, id: 'FINANCE' }],
    }),
  }),
});

export const {
  useGetPurchaseVouchersQuery,
  useGetPurchaseVoucherByIdQuery,
  useGetEligibleFarmersQuery,
  useLazyGetEligibleFarmersLookupQuery,
  useGetEligibleWarehousesQuery,
  useGetCommodityTaxConfigsQuery,
  usePreviewPurchaseVoucherTaxQuery,
  useSavePurchaseVoucherDraftMutation,
  useSubmitPurchaseVoucherMutation,
  useApprovePurchaseVoucherMutation,
  useRejectPurchaseVoucherMutation,
  useUploadSettlementProofMutation,
  useSettlePurchaseVoucherMutation,
  useGetFarmerBalanceSummaryQuery,
  useGetFarmerLedgerQuery,
  useGetFarmerWithdrawalsQuery,
  useGetFarmerBankAccountsQuery,
  useCreateWithdrawalRequestMutation,
  useApproveWithdrawalRequestMutation,
  useRejectWithdrawalRequestMutation,
  useMarkWithdrawalPaidMutation,
} = procurementApi;
