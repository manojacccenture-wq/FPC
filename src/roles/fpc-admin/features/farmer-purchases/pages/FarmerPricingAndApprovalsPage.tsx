import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  FilterPills,
  Input,
  PageHeader,
  Pagination,
  Select,
  StatusBadge,
  TabNav,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import { useGetStoresQuery } from '../../../../../features/stores/api/storesApi';
import {
  useCreateStoreBatchEntryMutation,
  useGetFarmerPricingConfigsQuery,
  useGetProductApprovalListQuery,
  useGetStoreBatchesQuery,
  useUpdateInputProductApprovalMutation,
  useUpsertFarmerSellingPriceMutation,
} from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { FarmerPricingModal } from '../../../../../features/farmer-purchases/components/manage/FarmerPricingModal';
import { ProductApprovalModal } from '../../../../../features/farmer-purchases/components/manage/ProductApprovalModal';
import { ApprovalHistoryModal } from '../../../../../features/farmer-purchases/components/manage/ApprovalHistoryModal';
import { StoreBatchIntakeModal } from '../../../../../features/farmer-purchases/components/manage/StoreBatchIntakeModal';
import {
  displayIsoDate,
  extractApiErrorMessage,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type {
  CreateStoreInputBatchRequest,
  FarmerSellingPriceConfigDto,
  InputProductApprovalItemDto,
  StoreInputBatchDto,
  UpdateInputProductApprovalRequest,
  UpsertFarmerSellingPriceRequest,
} from '../../../../../features/farmer-purchases/types/farmerPurchase.types';

type ManageTab = 'pricing' | 'approvals' | 'batches';

const APPROVAL_STATUS_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Approved', label: 'Approved' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'Revoked', label: 'Revoked' },
];

export function FarmerPricingAndApprovalsPage() {
  const navigate = useNavigate();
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

  const pricingColumns: TableColumn<FarmerSellingPriceConfigDto>[] = [
    {
      id: 'product',
      header: 'PRODUCT',
      cell: (row) => (
        <div>
          <p className="font-semibold text-primary">{row.productName}</p>
          <p className="text-[11px] text-secondary">{row.sku} · {row.unit}</p>
        </div>
      ),
    },
    {
      id: 'scope',
      header: 'PRICE SCOPE',
      cell: (row) => (row.storeId ? row.storeName || 'Store override' : 'FPC default'),
    },
    {
      id: 'method',
      header: 'METHOD',
      cell: (row) => (row.pricingMethod === 'MarginPercentage' ? 'Margin %' : 'Manual Fixed'),
    },
    {
      id: 'components',
      header: 'COST / MARGIN',
      cell: (row) =>
        row.pricingMethod === 'MarginPercentage'
          ? `${row.benchmarkCostPrice != null ? formatIndianCurrency(row.benchmarkCostPrice, { stripZeroDecimals: true }) : '—'} · ${
              row.marginPercent != null ? `${row.marginPercent}%` : '—'
            }`
          : 'Fixed inclusive price',
    },
    {
      id: 'price',
      header: 'EFFECTIVE INCLUSIVE PRICE',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-primary">
          {formatIndianCurrency(row.effectiveInclusivePrice, { stripZeroDecimals: true })}
        </span>
      ),
    },
    {
      id: 'effective',
      header: 'EFFECTIVE FROM',
      cell: (row) => (
        <div>
          <p>{displayIsoDate(row.effectiveFromDate)}</p>
          {row.effectiveToDate && (
            <p className="text-[11px] text-secondary">To {displayIsoDate(row.effectiveToDate)}</p>
          )}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'STATUS',
      cell: (row) => (
        <Badge variant={row.isActive ? 'success' : 'neutral'} size="sm">
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];
  if (canManagePricing) {
    pricingColumns.push({
      id: 'actions',
      header: 'ACTIONS',
      cell: (row) => (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => setPricingModal({ open: true, initial: row })}
        >
          Update Price
        </Button>
      ),
    });
  }

  const approvalColumns: TableColumn<InputProductApprovalItemDto>[] = [
    {
      id: 'product',
      header: 'PRODUCT',
      cell: (row) => (
        <div>
          <p className="font-semibold text-primary">{row.name}</p>
          <p className="text-[11px] text-secondary">{row.sku} · {row.packDescription}</p>
        </div>
      ),
    },
    {
      id: 'supplier',
      header: 'SUPPLIER LINK',
      cell: (row) => (row.hasActiveSupplierLink ? 'Linked' : 'Unlinked'),
    },
    {
      id: 'stock',
      header: 'STORE STOCK',
      align: 'right',
      cell: (row) => `${row.eligibleStoreStockQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${row.unit}`,
    },
    {
      id: 'status',
      header: 'APPROVAL STATUS',
      cell: (row) => (
        <div className="space-y-1">
          <StatusBadge
            status={row.farmerApprovalStatus}
            label={String(row.farmerApprovalStatus)}
          />
          {row.farmerApprovalReason && (
            <p className="max-w-[220px] whitespace-normal text-[11px] text-secondary">
              {row.farmerApprovalReason}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'updated',
      header: 'UPDATED',
      cell: (row) => (row.farmerApprovalUpdatedAtUtc ? displayIsoDate(row.farmerApprovalUpdatedAtUtc) : '—'),
    },
    {
      id: 'actions',
      header: 'ACTIONS',
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {canApproveProduct && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setApprovalTarget(row)}
            >
              Approval
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setHistoryTarget(row)}
          >
            History
          </Button>
        </div>
      ),
    },
  ];

  const batchColumns: TableColumn<StoreInputBatchDto>[] = [
    {
      id: 'store',
      header: 'STORE',
      cell: (row) => row.storeName,
    },
    {
      id: 'product',
      header: 'PRODUCT / BATCH',
      cell: (row) => (
        <div>
          <p className="font-semibold text-primary">{row.productName}</p>
          <p className="text-[11px] text-secondary">
            {row.sku} · Batch {row.batchNumber}
          </p>
        </div>
      ),
    },
    {
      id: 'expiry',
      header: 'EXPIRY',
      cell: (row) => (row.expiryDate ? displayIsoDate(row.expiryDate) : '—'),
    },
    {
      id: 'received',
      header: 'RECEIVED',
      align: 'right',
      cell: (row) => (
        <span>
          {row.receivedQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'issued',
      header: 'ISSUED',
      align: 'right',
      cell: (row) => (
        <span>
          {row.issuedQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'returned',
      header: 'SALEABLE RETURNED',
      align: 'right',
      cell: (row) => (
        <span>
          {row.returnedSaleableQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'remaining',
      header: 'REMAINING',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-primary">
          {row.remainingQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'STATUS',
      cell: (row) => (
        <Badge
          variant={row.isExpired ? 'danger' : row.isActive ? 'success' : 'neutral'}
          size="sm"
        >
          {row.isExpired ? 'Expired' : row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Pricing & Product Approvals"
        description="Manage store-wise GST-inclusive farmer selling prices, control farmer product visibility, and inspect store batch stock."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-tour="fo-purchase-history"
              onClick={() => navigate('/fpc/procurement/farmer-orders/history')}
            >
              Purchase History
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              data-tour="fo-farmer-products"
              onClick={() => navigate('/fpc/procurement/farmer-orders')}
            >
              Farmer Products
            </Button>
          </div>
        }
      />

      {actionError && (
        <Alert tone="danger" variant="bordered">
          {actionError}
        </Alert>
      )}
      {actionSuccess && (
        <Alert tone="success" variant="bordered">
          {actionSuccess}
        </Alert>
      )}

      <TabNav
        items={[
          { key: 'pricing', label: 'Store-wise Selling Prices' },
          { key: 'approvals', label: 'Product Approvals' },
          { key: 'batches', label: 'Store Input Batches' },
        ]}
        activeKey={activeTab}
        onChange={(key) => {
          setActiveTab(key);
          resetMessages();
        }}
        ariaLabel="Farmer pricing and approval workspaces"
      />

      {activeTab === 'pricing' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-default bg-white p-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
              <div data-tour="fo-search-products">
                <Input
                  label="Search products"
                  type="search"
                  size="sm"
                  value={pricingFilters.search}
                  onChange={(event) => {
                    setPricingFilters((prev) => ({ ...prev, search: event.target.value }));
                    pricingPagination.resetPagination();
                  }}
                  placeholder="Product name or SKU"
                />
              </div>
              <div data-tour="fo-price-scope">
                <Select
                  label="Price scope"
                  size="sm"
                  value={pricingFilters.storeId}
                  onChange={(event) => {
                    setPricingFilters((prev) => ({ ...prev, storeId: String(event.target.value) }));
                    pricingPagination.resetPagination();
                  }}
                  options={[{ value: '', label: 'All scopes' }, ...storeOptions.map((store) => ({ value: store.id, label: store.label }))]}
                />
              </div>
            </div>
            {canManagePricing && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                data-tour="fo-configure-price"
                onClick={() => setPricingModal({ open: true, initial: null })}
              >
                + Configure Selling Price
              </Button>
            )}
          </div>

          {pricingQuery.isError ? (
            <Alert tone="danger" variant="bordered">
              {extractApiErrorMessage(pricingQuery.error, 'Farmer selling prices could not be loaded.')}
            </Alert>
          ) : (
            <>
              <Table
                ariaLabel="Farmer selling prices"
                data={pricingQuery.data?.items ?? []}
                columns={pricingColumns}
                getRowKey={(row) => row.id}
                isLoading={pricingQuery.isLoading}
                emptyState={<p className="text-xs text-secondary">No selling price configurations found.</p>}
              />
              {pricingQuery.data && (
                <Pagination
                  pageNumber={pricingQuery.data.pageNumber}
                  pageSize={pricingQuery.data.pageSize}
                  totalCount={pricingQuery.data.totalCount}
                  totalPages={pricingQuery.data.totalPages}
                  onPageChange={pricingPagination.setPage}
                  onPageSizeChange={pricingPagination.changePageSize}
                  isLoading={pricingQuery.isFetching}
                />
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-default bg-white p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Search products"
                type="search"
                size="sm"
                value={approvalFilters.search}
                onChange={(event) => {
                  setApprovalFilters((prev) => ({ ...prev, search: event.target.value }));
                  approvalPagination.resetPagination();
                }}
                placeholder="Product name, SKU or commodity"
              />
              <div className="flex flex-col gap-1.5" data-tour="fo-approval-status">
                <span className="text-xs font-medium text-primary">Approval status</span>
                <FilterPills
                  options={APPROVAL_STATUS_OPTIONS}
                  value={approvalFilters.approvalStatus as (typeof APPROVAL_STATUS_OPTIONS)[number]['value']}
                  onChange={(value) => {
                    setApprovalFilters((prev) => ({ ...prev, approvalStatus: String(value) }));
                    approvalPagination.resetPagination();
                  }}
                  ariaLabel="Product approval status filter"
                />
              </div>
            </div>
            <p className="mt-2 text-[11px] text-secondary">
              Supplier-linked products are visible to farmers unless Rejected or Revoked. Unlinked products
              also need eligible store stock above zero.
            </p>
          </div>

          {approvalQuery.isError ? (
            <Alert tone="danger" variant="bordered">
              {extractApiErrorMessage(approvalQuery.error, 'Farmer product approvals could not be loaded.')}
            </Alert>
          ) : (
            <>
              <Table
                ariaLabel="Farmer product approvals"
                data={approvalQuery.data?.items ?? []}
                columns={approvalColumns}
                getRowKey={(row) => row.productId}
                isLoading={approvalQuery.isLoading}
                emptyState={<p className="text-xs text-secondary">No input products match these filters.</p>}
              />
              {approvalQuery.data && (
                <Pagination
                  pageNumber={approvalQuery.data.pageNumber}
                  pageSize={approvalQuery.data.pageSize}
                  totalCount={approvalQuery.data.totalCount}
                  totalPages={approvalQuery.data.totalPages}
                  onPageChange={approvalPagination.setPage}
                  onPageSizeChange={approvalPagination.changePageSize}
                  isLoading={approvalQuery.isFetching}
                />
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'batches' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-default bg-white p-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-64">
                <Select
                  label="Store"
                  size="sm"
                  value={batchFilters.storeId}
                  onChange={(event) => {
                    setBatchFilters((prev) => ({ ...prev, storeId: String(event.target.value) }));
                    batchPagination.resetPagination();
                  }}
                  options={[{ value: '', label: 'All stores' }, ...storeOptions.map((store) => ({ value: store.id, label: store.label }))]}
                />
              </div>
              <label className="flex items-center gap-2 pb-2 text-xs font-medium text-primary">
                <input
                  type="checkbox"
                  checked={batchFilters.includeExpired}
                  onChange={(event) => {
                    setBatchFilters((prev) => ({ ...prev, includeExpired: event.target.checked }));
                    batchPagination.resetPagination();
                  }}
                />
                Include expired batches
              </label>
            </div>
            {canCreate && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                data-tour="fo-add-batch"
                onClick={() => setBatchModalOpen(true)}
              >
                + Add Store Batch Intake
              </Button>
            )}
          </div>
          <Alert tone="info" variant="bordered">
            Non-batch legacy store stock backfill remains pending owner approval. New stock enters store
            batches through goods receipt or manual batch intake.
          </Alert>
          {batchQuery.isError ? (
            <Alert tone="danger" variant="bordered">
              {extractApiErrorMessage(batchQuery.error, 'Store input batches could not be loaded.')}
            </Alert>
          ) : (
            <>
              <Table
                ariaLabel="Store input batches"
                data={batchQuery.data?.items ?? []}
                columns={batchColumns}
                getRowKey={(row) => row.id}
                isLoading={batchQuery.isLoading}
                emptyState={<p className="text-xs text-secondary">No store input batches found.</p>}
              />
              {batchQuery.data && (
                <Pagination
                  pageNumber={batchQuery.data.pageNumber}
                  pageSize={batchQuery.data.pageSize}
                  totalCount={batchQuery.data.totalCount}
                  totalPages={batchQuery.data.totalPages}
                  onPageChange={batchPagination.setPage}
                  onPageSizeChange={batchPagination.changePageSize}
                  isLoading={batchQuery.isFetching}
                />
              )}
            </>
          )}
        </div>
      )}

      {pricingModal.open && (
        <FarmerPricingModal
          isOpen
          initial={pricingModal.initial}
          products={productOptions}
          stores={storeOptions}
          isLoading={isSavingPrice}
          onClose={() => setPricingModal({ open: false, initial: null })}
          onSubmit={handlePriceSubmit}
        />
      )}
      {approvalTarget && (
        <ProductApprovalModal
          isOpen
          item={approvalTarget}
          isLoading={isUpdatingApproval}
          onClose={() => setApprovalTarget(null)}
          onSubmit={handleApprovalSubmit}
        />
      )}
      {historyTarget && (
        <ApprovalHistoryModal
          productId={historyTarget.productId}
          productName={historyTarget.name}
          onClose={() => setHistoryTarget(null)}
        />
      )}
      {batchModalOpen && (
        <StoreBatchIntakeModal
          isOpen
          stores={storeOptions}
          products={productOptions}
          isLoading={isCreatingBatch}
          onClose={() => setBatchModalOpen(false)}
          onSubmit={handleBatchSubmit}
        />
      )}
    </div>
  );
}

export default FarmerPricingAndApprovalsPage;
