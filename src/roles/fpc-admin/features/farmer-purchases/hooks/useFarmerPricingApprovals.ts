import { useMemo, useState } from 'react';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { useGetStoresQuery } from '../../../../../features/stores/api/storesApi';
import {
  useCreateStoreBatchEntryMutation,
  useGetFarmerPricingConfigsQuery,
  useGetProductApprovalListQuery,
  useGetStoreBatchesQuery,
  useUpdateInputProductApprovalMutation,
  useUpsertFarmerSellingPriceMutation,
} from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { extractApiErrorMessage } from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type {
  CreateStoreInputBatchRequest,
  FarmerSellingPriceConfigDto,
  InputProductApprovalItemDto,
  UpdateInputProductApprovalRequest,
  UpsertFarmerSellingPriceRequest,
} from '../../../../../features/farmer-purchases/types/farmerPurchase.types';

export type ManageTab = 'pricing' | 'approvals' | 'batches';

export function useFarmerPricingApprovals() {
  const canManagePricing = useHasPermission('farmer_sale:manage_pricing');
  const canApproveProduct = useHasPermission('farmer_sale:approve_product');
  const canCreate = useHasPermission('farmer_sale:create');

  const [activeTab, setActiveTab] = useState<ManageTab>('pricing');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [pricingFilters, setPricingFilters] = useState({ search: '', storeId: '' });
  const [approvalFilters, setApprovalFilters] = useState({ search: '', approvalStatus: 'All' });
  const [batchFilters, setBatchFilters] = useState({ storeId: '', includeExpired: false });

  const pricingPagination = usePaginationState({ initialPageSize: 10 });
  const approvalPagination = usePaginationState({ initialPageSize: 10 });
  const batchPagination = usePaginationState({ initialPageSize: 10 });

  const { data: storesPage } = useGetStoresQuery({
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'storeName',
    sortDirection: 'asc',
  });
  const stores = useMemo(() => storesPage?.items ?? [], [storesPage?.items]);
  const storeOptions = stores.map((store) => ({
    id: store.id,
    label: `${store.storeCode} — ${store.storeName}`,
  }));

  const { data: productOptionsPage } = useGetProductApprovalListQuery({
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'name',
    sortDirection: 'asc',
  });
  const productOptions = useMemo(
    () =>
      (productOptionsPage?.items ?? []).map((product) => ({
        id: product.productId,
        label: `${product.name} (${product.sku})`,
      })),
    [productOptionsPage?.items]
  );

  const pricingQuery = useGetFarmerPricingConfigsQuery({
    search: pricingFilters.search || undefined,
    storeId: pricingFilters.storeId || undefined,
    pageNumber: pricingPagination.pageNumber,
    pageSize: pricingPagination.pageSize,
  });
  const approvalQuery = useGetProductApprovalListQuery({
    search: approvalFilters.search || undefined,
    approvalStatus: approvalFilters.approvalStatus,
    pageNumber: approvalPagination.pageNumber,
    pageSize: approvalPagination.pageSize,
  });
  const batchQuery = useGetStoreBatchesQuery({
    storeId: batchFilters.storeId || undefined,
    includeExpired: batchFilters.includeExpired || undefined,
    pageNumber: batchPagination.pageNumber,
    pageSize: batchPagination.pageSize,
  });

  const [upsertPrice, { isLoading: isSavingPrice }] = useUpsertFarmerSellingPriceMutation();
  const [updateApproval, { isLoading: isUpdatingApproval }] = useUpdateInputProductApprovalMutation();
  const [createBatch, { isLoading: isCreatingBatch }] = useCreateStoreBatchEntryMutation();

  const [pricingModal, setPricingModal] = useState<{
    open: boolean;
    initial: FarmerSellingPriceConfigDto | null;
  }>({ open: false, initial: null });
  const [approvalTarget, setApprovalTarget] = useState<InputProductApprovalItemDto | null>(null);
  const [historyTarget, setHistoryTarget] = useState<InputProductApprovalItemDto | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const resetMessages = () => {
    setActionError(null);
    setActionSuccess(null);
  };

  const handleTabChange = (key: string) => {
    setActiveTab(key as ManageTab);
    resetMessages();
  };

  const updatePricingFilters = (patch: Partial<typeof pricingFilters>) => {
    setPricingFilters((prev) => ({ ...prev, ...patch }));
    pricingPagination.resetPagination();
  };

  const updateApprovalFilters = (patch: Partial<typeof approvalFilters>) => {
    setApprovalFilters((prev) => ({ ...prev, ...patch }));
    approvalPagination.resetPagination();
  };

  const updateBatchFilters = (patch: Partial<typeof batchFilters>) => {
    setBatchFilters((prev) => ({ ...prev, ...patch }));
    batchPagination.resetPagination();
  };

  const closePricingModal = () => setPricingModal({ open: false, initial: null });

  const handlePriceSubmit = async (productId: string, payload: UpsertFarmerSellingPriceRequest) => {
    resetMessages();
    try {
      await upsertPrice({ productId, body: payload }).unwrap();
      setPricingModal({ open: false, initial: null });
      setActionSuccess('Farmer selling price saved.');
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Farmer selling price could not be saved.'));
    }
  };

  const handleApprovalSubmit = async (payload: UpdateInputProductApprovalRequest) => {
    if (!approvalTarget) return;
    resetMessages();
    try {
      await updateApproval({ productId: approvalTarget.productId, body: payload }).unwrap();
      setApprovalTarget(null);
      setActionSuccess(`${approvalTarget.name} approval updated to ${payload.toStatus}.`);
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Product approval could not be updated.'));
    }
  };

  const handleBatchSubmit = async (payload: CreateStoreInputBatchRequest) => {
    resetMessages();
    try {
      await createBatch(payload).unwrap();
      setBatchModalOpen(false);
      setActionSuccess('Store batch intake recorded.');
    } catch (error) {
      setActionError(extractApiErrorMessage(error, 'Store batch intake could not be recorded.'));
    }
  };

  return {
    permissions: { canManagePricing, canApproveProduct, canCreate },
    activeTab,
    handleTabChange,
    actionError,
    actionSuccess,
    storeOptions,
    productOptions,
    pricing: {
      filters: pricingFilters,
      updateFilters: updatePricingFilters,
      query: pricingQuery,
      pagination: pricingPagination,
    },
    approvals: {
      filters: approvalFilters,
      updateFilters: updateApprovalFilters,
      query: approvalQuery,
      pagination: approvalPagination,
    },
    batches: {
      filters: batchFilters,
      updateFilters: updateBatchFilters,
      query: batchQuery,
      pagination: batchPagination,
    },
    modals: {
      pricingModal,
      openPricingModal: (initial: FarmerSellingPriceConfigDto | null) =>
        setPricingModal({ open: true, initial }),
      closePricingModal,
      approvalTarget,
      setApprovalTarget,
      historyTarget,
      setHistoryTarget,
      batchModalOpen,
      setBatchModalOpen,
    },
    mutations: { isSavingPrice, isUpdatingApproval, isCreatingBatch },
    handlers: { handlePriceSubmit, handleApprovalSubmit, handleBatchSubmit },
  };
}

export type FarmerPricingApprovalsState = ReturnType<typeof useFarmerPricingApprovals>;
