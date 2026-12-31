import {
  Alert,
  Badge,
  Button,
  Input,
  Pagination,
  Select,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import {
  displayIsoDate,
  extractApiErrorMessage,
} from '../../../../../features/farmer-purchases/utils/farmerPurchase.utils';
import type { FarmerSellingPriceConfigDto } from '../../../../../features/farmer-purchases/types/farmerPurchase.types';
import type { FarmerPricingApprovalsState } from '../hooks/useFarmerPricingApprovals';

export interface PricingTabProps {
  state: FarmerPricingApprovalsState;
}

export function PricingTab({ state }: PricingTabProps) {
  const { permissions, storeOptions, pricing, modals } = state;
  const { canManagePricing } = permissions;
  const { filters, updateFilters, query, pagination } = pricing;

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
          onClick={() => modals.openPricingModal(row)}
        >
          Update Price
        </Button>
      ),
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-default bg-white p-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div data-tour="fo-search-products">
            <Input
              label="Search products"
              type="search"
              size="sm"
              value={filters.search}
              onChange={(event) => updateFilters({ search: event.target.value })}
              placeholder="Product name or SKU"
            />
          </div>
          <div data-tour="fo-price-scope">
            <Select
              label="Price scope"
              size="sm"
              value={filters.storeId}
              onChange={(event) => updateFilters({ storeId: String(event.target.value) })}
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
            onClick={() => modals.openPricingModal(null)}
          >
            + Configure Selling Price
          </Button>
        )}
      </div>

      {query.isError ? (
        <Alert tone="danger" variant="bordered">
          {extractApiErrorMessage(query.error, 'Farmer selling prices could not be loaded.')}
        </Alert>
      ) : (
        <>
          <Table
            ariaLabel="Farmer selling prices"
            data={query.data?.items ?? []}
            columns={pricingColumns}
            getRowKey={(row) => row.id}
            isLoading={query.isLoading}
            emptyState={<p className="text-xs text-secondary">No selling price configurations found.</p>}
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
