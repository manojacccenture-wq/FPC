import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  FilterPills,
  Input,
  PageHeader,
  Pagination,
  Select,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { useHasPermission } from '../../../../../shared/guards/permissions';
import { useGetEligibleFarmersQuery } from '../../../../../features/procurement/api/procurementApi';
import { useGetStoresQuery } from '../../../../../features/stores/api/storesApi';
import { useGetFarmerPurchasesQuery } from '../../../../../features/farmer-purchases/api/farmerPurchasesApi';
import { FarmerPurchaseTable } from '../../../../../features/farmer-purchases/components/history/FarmerPurchaseTable';
import { extractApiErrorMessage } from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';

interface HistoryFiltersState {
  search: string;
  status: string;
  paymentMethod: string;
  farmerId: string;
  storeId: string;
  fromDate: string;
  toDate: string;
}

const initialHistoryFilters: HistoryFiltersState = {
  search: '',
  status: 'All',
  paymentMethod: '',
  farmerId: '',
  storeId: '',
  fromDate: '',
  toDate: '',
};

const STATUS_FILTERS = [
  { value: 'All', label: 'All' },
  { value: 'Issued', label: 'Issued' },
  { value: 'PartiallyCancelled', label: 'Partially Cancelled' },
  { value: 'Cancelled', label: 'Cancelled' },
];

export function FarmerPurchaseHistoryPage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('farmer_sale:create');
  const [filters, setFilters] = useState<HistoryFiltersState>(initialHistoryFilters);
  const pagination = usePaginationState({ initialPageSize: 10 });

  const { data: farmers = [] } = useGetEligibleFarmersQuery();
  const { data: storesPage } = useGetStoresQuery({
    pageNumber: 1,
    pageSize: 100,
    sortBy: 'storeName',
    sortDirection: 'asc',
  });
  const stores = useMemo(() => storesPage?.items ?? [], [storesPage?.items]);

  const updateFilters = (patch: Partial<HistoryFiltersState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    pagination.resetPagination();
  };

  const { data, isLoading, isFetching, isError, error, refetch } = useGetFarmerPurchasesQuery({
    search: filters.search || undefined,
    status: filters.status,
    paymentMethod: filters.paymentMethod || undefined,
    farmerId: filters.farmerId || undefined,
    storeId: filters.storeId || undefined,
    fromDate: filters.fromDate || undefined,
    toDate: filters.toDate || undefined,
    pageNumber: pagination.pageNumber,
    pageSize: pagination.pageSize,
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · FARMER ORDERS"
        title="Farmer Purchase History"
        description="View issued farmer receipts, status, cancellation window eligibility, payment status and reversal vouchers."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate('/fpc/procurement/farmer-orders/manage')}
              >
                Pricing &amp; Approvals
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => navigate('/fpc/procurement/farmer-orders')}
            >
              Farmer Products
            </Button>
          </div>
        }
      />

      <div className="rounded-xl border border-default bg-white p-3">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Input
            label="Search"
            type="search"
            size="sm"
            value={filters.search}
            onChange={(event) => updateFilters({ search: event.target.value })}
            placeholder="Receipt, transaction or farmer"
          />
          <Select
            label="Farmer"
            size="sm"
            value={filters.farmerId}
            onChange={(event) => updateFilters({ farmerId: String(event.target.value) })}
            options={[
              { value: '', label: 'All farmers' },
              ...farmers.map((farmer) => ({
                value: farmer.id,
                label: `${farmer.fullName} (${farmer.memberCode})`,
              })),
            ]}
          />
          <Select
            label="Store"
            size="sm"
            value={filters.storeId}
            onChange={(event) => updateFilters({ storeId: String(event.target.value) })}
            options={[
              { value: '', label: 'All stores' },
              ...stores.map((store) => ({
                value: store.id,
                label: `${store.storeCode} — ${store.storeName}`,
              })),
            ]}
          />
          <Select
            label="Payment method"
            size="sm"
            value={filters.paymentMethod}
            onChange={(event) => updateFilters({ paymentMethod: String(event.target.value) })}
            options={[
              { value: '', label: 'All payment methods' },
              { value: 'FarmerWallet', label: 'Farmer Wallet' },
              { value: 'Cash', label: 'Cash' },
              { value: 'Upi', label: 'UPI' },
            ]}
          />
          <Input
            label="From date"
            type="date"
            size="sm"
            value={filters.fromDate}
            onChange={(event) => updateFilters({ fromDate: event.target.value })}
          />
          <Input
            label="To date"
            type="date"
            size="sm"
            value={filters.toDate}
            onChange={(event) => updateFilters({ toDate: event.target.value })}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-secondary">Status:</span>
          <FilterPills
            options={STATUS_FILTERS}
            value={filters.status as (typeof STATUS_FILTERS)[number]['value']}
            onChange={(value) => updateFilters({ status: String(value) })}
            ariaLabel="Farmer purchase status filter"
          />
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => {
              setFilters(initialHistoryFilters);
              pagination.resetPagination();
            }}
          >
            Clear Filters
          </Button>
        </div>
      </div>

      {isError ? (
        <Alert tone="danger" variant="bordered">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{extractApiErrorMessage(error, 'Farmer purchases could not be loaded.')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : (
        <>
          <FarmerPurchaseTable
            rows={data?.items ?? []}
            onOpen={(row) => navigate(`/fpc/procurement/farmer-orders/${row.id}/confirmation`)}
          />
          {isLoading && <p className="text-xs text-secondary">Loading farmer purchases...</p>}
          {data && (
            <Pagination
              pageNumber={data.pageNumber}
              pageSize={data.pageSize}
              totalCount={data.totalCount}
              totalPages={data.totalPages}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.changePageSize}
              isLoading={isFetching}
            />
          )}
        </>
      )}
    </div>
  );
}

export default FarmerPurchaseHistoryPage;
