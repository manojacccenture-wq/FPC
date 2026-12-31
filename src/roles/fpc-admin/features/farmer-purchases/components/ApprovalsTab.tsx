import {
  Alert,
  Button,
  FilterPills,
  Input,
  Pagination,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { formatIndianNumber } from '../../../../../shared/utils/money';
import {
  displayIsoDate,
  extractApiErrorMessage,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type { InputProductApprovalItemDto } from '../../../../../features/farmer-purchases/types/farmerPurchase.types';
import type { FarmerPricingApprovalsState } from '../hooks/useFarmerPricingApprovals';

const APPROVAL_STATUS_OPTIONS = [
  { value: 'All', label: 'All' },
  { value: 'Approved', label: 'Approved' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Rejected', label: 'Rejected' },
  { value: 'Revoked', label: 'Revoked' },
];

export interface ApprovalsTabProps {
  state: FarmerPricingApprovalsState;
}

export function ApprovalsTab({ state }: ApprovalsTabProps) {
  const { permissions, approvals, modals } = state;
  const { canApproveProduct } = permissions;
  const { filters, updateFilters, query, pagination } = approvals;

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
      cell: (row) => `${formatIndianNumber(row.eligibleStoreStockQuantity, 3)} ${row.unit}`,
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
              onClick={() => modals.setApprovalTarget(row)}
            >
              Approval
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => modals.setHistoryTarget(row)}
          >
            History
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-default bg-white p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Search products"
            type="search"
            size="sm"
            value={filters.search}
            onChange={(event) => updateFilters({ search: event.target.value })}
            placeholder="Product name, SKU or commodity"
          />
          <div className="flex flex-col gap-1.5" data-tour="fo-approval-status">
            <span className="text-xs font-medium text-primary">Approval status</span>
            <FilterPills
              options={APPROVAL_STATUS_OPTIONS}
              value={filters.approvalStatus as (typeof APPROVAL_STATUS_OPTIONS)[number]['value']}
              onChange={(value) => updateFilters({ approvalStatus: String(value) })}
              ariaLabel="Product approval status filter"
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-secondary">
          Supplier-linked products are visible to farmers unless Rejected or Revoked. Unlinked products
          also need eligible store stock above zero.
        </p>
      </div>

      {query.isError ? (
        <Alert tone="danger" variant="bordered">
          {extractApiErrorMessage(query.error, 'Farmer product approvals could not be loaded.')}
        </Alert>
      ) : (
        <>
          <Table
            ariaLabel="Farmer product approvals"
            data={query.data?.items ?? []}
            columns={approvalColumns}
            getRowKey={(row) => row.productId}
            isLoading={query.isLoading}
            emptyState={<p className="text-xs text-secondary">No input products match these filters.</p>}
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
