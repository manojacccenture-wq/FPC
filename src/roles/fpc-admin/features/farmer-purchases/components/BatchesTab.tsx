import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Pagination,
  Select,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { formatIndianNumber } from '../../../../../shared/utils/money';
import {
  displayIsoDate,
  extractApiErrorMessage,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type { StoreInputBatchDto } from '../../../../../features/farmer-purchases/types/farmerPurchase.types';
import type { FarmerPricingApprovalsState } from '../hooks/useFarmerPricingApprovals';

export interface BatchesTabProps {
  state: FarmerPricingApprovalsState;
}

export function BatchesTab({ state }: BatchesTabProps) {
  const { permissions, storeOptions, batches, modals } = state;
  const { canCreate } = permissions;
  const { filters, updateFilters, query, pagination } = batches;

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
          {formatIndianNumber(row.receivedQuantity, 3)} {row.unit}
        </span>
      ),
    },
    {
      id: 'issued',
      header: 'ISSUED',
      align: 'right',
      cell: (row) => (
        <span>
          {formatIndianNumber(row.issuedQuantity, 3)} {row.unit}
        </span>
      ),
    },
    {
      id: 'returned',
      header: 'SALEABLE RETURNED',
      align: 'right',
      cell: (row) => (
        <span>
          {formatIndianNumber(row.returnedSaleableQuantity, 3)} {row.unit}
        </span>
      ),
    },
    {
      id: 'remaining',
      header: 'REMAINING',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-primary">
          {formatIndianNumber(row.remainingQuantity, 3)} {row.unit}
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-default bg-white p-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <Select
              label="Store"
              size="sm"
              value={filters.storeId}
              onChange={(event) => updateFilters({ storeId: String(event.target.value) })}
              options={[{ value: '', label: 'All stores' }, ...storeOptions.map((store) => ({ value: store.id, label: store.label }))]}
            />
          </div>
          <div className="pb-2">
            <Checkbox
              size="sm"
              label="Include expired batches"
              checked={filters.includeExpired}
              onChange={(event) => updateFilters({ includeExpired: event.target.checked })}
              labelClassName="text-xs font-medium text-primary"
            />
          </div>
        </div>
        {canCreate && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            data-tour="fo-add-batch"
            onClick={() => modals.setBatchModalOpen(true)}
          >
            + Add Store Batch Intake
          </Button>
        )}
      </div>
      <Alert tone="info" variant="bordered">
        Non-batch legacy store stock backfill remains pending owner approval. New stock enters store
        batches through goods receipt or manual batch intake.
      </Alert>
      {query.isError ? (
        <Alert tone="danger" variant="bordered">
          {extractApiErrorMessage(query.error, 'Store input batches could not be loaded.')}
        </Alert>
      ) : (
        <>
          <Table
            ariaLabel="Store input batches"
            data={query.data?.items ?? []}
            columns={batchColumns}
            getRowKey={(row) => row.id}
            isLoading={query.isLoading}
            emptyState={<p className="text-xs text-secondary">No store input batches found.</p>}
          />
          {query.data && (
            <Pagination
              pageNumber={query.data.pageNumber}
              pageSize={query.data.pageSize}
              totalCount={query.data.totalCount}
              totalPages={query.data.totalPages}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.changePageSize}
              isLoading={query.isFetching}
            />
          )}
        </>
      )}
    </div>
  );
}
