import { baseApi } from '../../../app/api/baseApi';
import { TAG_TYPES } from '../../../app/api/tagTypes';
import type { ApiResponse } from '../../fpc/api/fpcApi';
import type { PagedResult, PaginationParams } from '../../../shared/types/pagination.types';
import { toSortQueryParams } from '../../../shared/api/utils/urlBuilder';
import { SUPPLIER_PROCUREMENT_ENDPOINTS } from '../../../shared/api/endpoints/supplierProcurement.endpoints';
import type {
  AddInputProductBatchRequest,
  CancelPurchaseOrderRequest,
  CartValidationResultDto,
  CatalogueFilterParams,
  CatalogueItemDto,
  CatalogueProductDetailDto,
  CreateGoodsReceiptRequest,
  CreateInputProductRequest,
  CreatePurchaseOrderRequest,
  EligibleSupplierListDto,
  EligibleSuppliersRequest,
  GoodsReceiptDto,
  GoodsReceiptResultDto,
  InputProductBatchDto,
  InputProductDto,
  InputProductSupplierDto,
  LinkInputProductSupplierRequest,
  NextPoNumberDto,
  PreviewPurchaseOrderTaxRequest,
  PurchaseOrderDetailDto,
  PurchaseOrderDocumentDto,
  PurchaseOrderFilterParams,
  PurchaseOrderListItemDto,
  PurchaseOrderReceivableDto,
  PurchaseOrderSummaryDto,
  PurchaseOrderTaxPreviewDto,
  UpdateInputProductRequest,
  ValidateCartRequest,
} from '../types/supplierProcurement.types';

export const purchaseOrdersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCatalogue: builder.query<PagedResult<CatalogueItemDto>, CatalogueFilterParams | void>({
      query: (params) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.CATALOGUE,
        params: params
          ? {
              search: params.search || undefined,
              category:
                params.category && params.category !== 'All' ? params.category : undefined,
              supplierId: params.supplierId || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 24,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<CatalogueItemDto>>) => res.data,
      keepUnusedDataFor: 0,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ productId }) => ({
                type: TAG_TYPES.Catalog,
                id: `INPUT-${productId}`,
              })),
              { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
            ]
          : [{ type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' }],
    }),

    getCatalogueProduct: builder.query<CatalogueProductDetailDto, string>({
      query: (productId) => SUPPLIER_PROCUREMENT_ENDPOINTS.CATALOGUE_PRODUCT(productId),
      transformResponse: (res: ApiResponse<CatalogueProductDetailDto>) => res.data,
      keepUnusedDataFor: 0,
      providesTags: (_res, _err, productId) => [
        { type: TAG_TYPES.Catalog, id: `INPUT-${productId}` },
      ],
    }),

    validateCart: builder.query<CartValidationResultDto, ValidateCartRequest>({
      query: (body) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.VALIDATE_CART,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<CartValidationResultDto>) => res.data,
      keepUnusedDataFor: 0,
    }),

    getNextPoNumber: builder.query<NextPoNumberDto, { orderDate?: string } | void>({
      query: (params) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.NEXT_PO_NUMBER,
        params: params?.orderDate ? { orderDate: params.orderDate } : undefined,
      }),
      transformResponse: (res: ApiResponse<NextPoNumberDto>) => res.data,
    }),

    getEligibleSuppliers: builder.query<EligibleSupplierListDto, EligibleSuppliersRequest>({
      query: (body) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.ELIGIBLE_SUPPLIERS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<EligibleSupplierListDto>) => res.data,
      keepUnusedDataFor: 0,
    }),

    previewPurchaseOrderTax: builder.query<
      PurchaseOrderTaxPreviewDto,
      PreviewPurchaseOrderTaxRequest
    >({
      query: (body) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDER_PREVIEW_TAX,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseOrderTaxPreviewDto>) => res.data,
      keepUnusedDataFor: 0,
    }),

    createPurchaseOrder: builder.mutation<PurchaseOrderDetailDto, CreatePurchaseOrderRequest>({
      query: (body) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDERS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseOrderDetailDto>) => res.data,
      invalidatesTags: (res, _err, arg) => [
        ...(res ? [{ type: TAG_TYPES.PurchaseOrder, id: res.id }] : []),
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
        { type: TAG_TYPES.PurchaseOrder, id: 'SUMMARY' },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        ...(arg?.lines ?? []).map((line) => ({
          type: TAG_TYPES.Catalog,
          id: `INPUT-${line.inputProductId}`,
        })),
      ],
    }),

    cancelPurchaseOrder: builder.mutation<
      PurchaseOrderDetailDto,
      { id: string; body: CancelPurchaseOrderRequest }
    >({
      query: ({ id, body }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDER_CANCEL(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<PurchaseOrderDetailDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.PurchaseOrder, id },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
        { type: TAG_TYPES.PurchaseOrder, id: 'SUMMARY' },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),

    getPurchaseOrders: builder.query<
      PagedResult<PurchaseOrderListItemDto>,
      PurchaseOrderFilterParams | void
    >({
      query: (params) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDERS,
        params: params
          ? {
              status: params.status && params.status !== 'All' ? params.status : undefined,
              search: params.search || undefined,
              supplierId: params.supplierId || undefined,
              storeId: params.storeId || undefined,
              fromDate: params.fromDate || undefined,
              toDate: params.toDate || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 10,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<PurchaseOrderListItemDto>>) => res.data,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map(({ id }) => ({ type: TAG_TYPES.PurchaseOrder, id })),
              { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
            ]
          : [{ type: TAG_TYPES.PurchaseOrder, id: 'LIST' }],
    }),

    getPurchaseOrderSummary: builder.query<PurchaseOrderSummaryDto, PurchaseOrderFilterParams | void>({
      query: (params) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDER_SUMMARY,
        params: params
          ? {
              status: params.status && params.status !== 'All' ? params.status : undefined,
              search: params.search || undefined,
              supplierId: params.supplierId || undefined,
              storeId: params.storeId || undefined,
              fromDate: params.fromDate || undefined,
              toDate: params.toDate || undefined,
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PurchaseOrderSummaryDto>) => res.data,
      providesTags: [{ type: TAG_TYPES.PurchaseOrder, id: 'SUMMARY' }],
    }),

    getPurchaseOrderById: builder.query<PurchaseOrderDetailDto, string>({
      query: (id) => SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDER_BY_ID(id),
      transformResponse: (res: ApiResponse<PurchaseOrderDetailDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.PurchaseOrder, id }],
    }),

    getPurchaseOrderDocument: builder.query<PurchaseOrderDocumentDto, string>({
      query: (id) => SUPPLIER_PROCUREMENT_ENDPOINTS.PURCHASE_ORDER_DOCUMENT(id),
      transformResponse: (res: ApiResponse<PurchaseOrderDocumentDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.PurchaseOrder, id }],
    }),

    getReceivableLines: builder.query<PurchaseOrderReceivableDto, string>({
      query: (id) => SUPPLIER_PROCUREMENT_ENDPOINTS.RECEIVABLE_LINES(id),
      transformResponse: (res: ApiResponse<PurchaseOrderReceivableDto>) => res.data,
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.PurchaseOrder, id }],
    }),

    createGoodsReceipt: builder.mutation<
      GoodsReceiptResultDto,
      { id: string; body: CreateGoodsReceiptRequest }
    >({
      query: ({ id, body }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.GOODS_RECEIPTS(id),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<GoodsReceiptResultDto>) => res.data,
      invalidatesTags: (_res, _err, { id }) => [
        { type: TAG_TYPES.PurchaseOrder, id },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
        { type: TAG_TYPES.PurchaseOrder, id: 'SUMMARY' },
        { type: TAG_TYPES.PurchaseReceipt, id },
        TAG_TYPES.Stock,
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
      ],
    }),

    getPurchaseOrderReceipts: builder.query<GoodsReceiptDto[], string>({
      query: (id) => SUPPLIER_PROCUREMENT_ENDPOINTS.GOODS_RECEIPTS(id),
      transformResponse: (res: ApiResponse<GoodsReceiptDto[]>) => res.data ?? [],
      providesTags: (_res, _err, id) => [{ type: TAG_TYPES.PurchaseReceipt, id }],
    }),

    getInputProducts: builder.query<
      PagedResult<InputProductDto>,
      ({ search?: string; category?: string } & Partial<PaginationParams>) | void
    >({
      query: (params) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCTS,
        params: params
          ? {
              search: params.search || undefined,
              category: params.category || undefined,
              pageNumber: params.pageNumber ?? 1,
              pageSize: params.pageSize ?? 20,
              ...toSortQueryParams(params),
            }
          : undefined,
      }),
      transformResponse: (res: ApiResponse<PagedResult<InputProductDto>>) => res.data,
      keepUnusedDataFor: 0,
      providesTags: [{ type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' }],
    }),

    createInputProduct: builder.mutation<InputProductDto, CreateInputProductRequest>({
      query: (body) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCTS,
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InputProductDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    updateInputProduct: builder.mutation<
      InputProductDto,
      { id: string; body: UpdateInputProductRequest }
    >({
      query: ({ id, body }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCT_BY_ID(id),
        method: 'PUT',
        body,
      }),
      transformResponse: (res: ApiResponse<InputProductDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    linkInputProductSupplier: builder.mutation<
      InputProductSupplierDto,
      { productId: string; body: LinkInputProductSupplierRequest }
    >({
      query: ({ productId, body }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCT_SUPPLIERS(productId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InputProductSupplierDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    addInputProductBatch: builder.mutation<
      InputProductBatchDto,
      { productId: string; body: AddInputProductBatchRequest }
    >({
      query: ({ productId, body }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCT_BATCHES(productId),
        method: 'POST',
        body,
      }),
      transformResponse: (res: ApiResponse<InputProductBatchDto>) => res.data,
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    removeInputProductSupplier: builder.mutation<void, { productId: string; linkId: string }>({
      query: ({ productId, linkId }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCT_SUPPLIER_BY_ID(productId, linkId),
        method: 'DELETE',
      }),
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),

    removeInputProductBatch: builder.mutation<void, { productId: string; batchId: string }>({
      query: ({ productId, batchId }) => ({
        url: SUPPLIER_PROCUREMENT_ENDPOINTS.INPUT_PRODUCT_BATCH_BY_ID(productId, batchId),
        method: 'DELETE',
      }),
      invalidatesTags: [
        { type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' },
        { type: TAG_TYPES.PurchaseOrder, id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useGetCatalogueQuery,
  useGetCatalogueProductQuery,
  useValidateCartQuery,
  useGetNextPoNumberQuery,
  useGetEligibleSuppliersQuery,
  usePreviewPurchaseOrderTaxQuery,
  useCreatePurchaseOrderMutation,
  useCancelPurchaseOrderMutation,
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderSummaryQuery,
  useGetPurchaseOrderByIdQuery,
  useGetPurchaseOrderDocumentQuery,
  useGetReceivableLinesQuery,
  useCreateGoodsReceiptMutation,
  useGetPurchaseOrderReceiptsQuery,
  useGetInputProductsQuery,
  useCreateInputProductMutation,
  useUpdateInputProductMutation,
  useLinkInputProductSupplierMutation,
  useAddInputProductBatchMutation,
  useRemoveInputProductSupplierMutation,
  useRemoveInputProductBatchMutation,
} = purchaseOrdersApi;
