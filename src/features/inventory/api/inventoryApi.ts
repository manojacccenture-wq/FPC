import { inventoryStockApi } from './inventoryStockApi';
import { inventoryFarmerProductApi } from './inventoryFarmerProductApi';
import { inventoryGodownApi } from './inventoryGodownApi';
import { inventoryTransferApi } from './inventoryTransferApi';

/**
 * Inventory API facade. All inventory endpoints are injected into the root
 * `baseApi` from the domain modules imported above.
 */
export const inventoryApi = {
  endpoints: {
    ...inventoryStockApi.endpoints,
    ...inventoryFarmerProductApi.endpoints,
    ...inventoryGodownApi.endpoints,
    ...inventoryTransferApi.endpoints,
  },
};

export {
  useGetInventoryOverviewQuery,
  useGetInventoryCommoditiesQuery,
  useLazyExportInventoryCommoditiesCsvQuery,
  useUpdateInventoryCommoditySettingsMutation,
  useGetInventoryMovementsQuery,
  usePostStockInMutation,
  usePostStockOutMutation,
  useGetInventoryReconciliationQuery,
  useGetInventoryLotLineageQuery,
} from './inventoryStockApi';

export {
  useGetInventoryFarmerProductsQuery,
  useGetInventoryFarmerProductDetailQuery,
  useUpdateInventoryFarmerProductSettingsMutation,
} from './inventoryFarmerProductApi';

export { useGetInventoryGodownsQuery, useGetInventoryGodownDetailQuery } from './inventoryGodownApi';

export {
  useGetInventoryTransferRequestsQuery,
  useGetInventoryTransferSummaryQuery,
  useGetInventoryTransferByIdQuery,
  usePreviewStockTransferMutation,
  useCreateTransferDraftMutation,
  useUpdateTransferDraftMutation,
  useSubmitTransferRequestMutation,
  useApproveTransferRequestMutation,
  useRejectTransferRequestMutation,
  useCancelTransferRequestMutation,
  useReverseTransferRequestMutation,
  useGetStockTransferPolicyQuery,
  useUpdateStockTransferPolicyMutation,
} from './inventoryTransferApi';
