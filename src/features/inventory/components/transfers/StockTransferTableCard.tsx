import React, { useMemo } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Pagination,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type {
  StockTransferListItemDto,
  StockTransferRegisterDto,
} from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';
import {
  formatTransferDate,
  transferActionLabel,
  transferDomainLabel,
  transferStatusBadgeVariant,
  transferStatusLabel,
} from '../../utils/stockTransferFormat';

interface StockTransferTableCardProps {
  data?: StockTransferRegisterDto;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  canApprove: boolean;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onOpenTransfer: (item: StockTransferListItemDto) => void;
}

export const StockTransferTableCard: React.FC<StockTransferTableCardProps> = ({
  data,
  isLoading,
  isFetching,
  isError,
  canApprove,
  onRetry,
  onPageChange,
  onPageSizeChange,
  onOpenTransfer,
}) => {
  const items = data?.items ?? [];

  const columns = useMemo<TableColumn<StockTransferListItemDto>[]>(
    () => [
      {
        id: 'reference',
        header: 'Reference',
        tone: 'strong',
        cell: (item) => (
          <>
            {item.referenceNumber}
            {item.isQuarantineTransfer && (
              <Badge variant="warning" size="sm" className="ml-2 align-middle">
                Quarantine
              </Badge>
            )}
          </>
        ),
      },
      {
        id: 'date',
        header: 'Date',
        tone: 'secondary',
        cell: (item) => formatTransferDate(item.createdAtUtc),
      },
      {
        id: 'domain',
        header: 'Inventory type',
        cell: (item) => transferDomainLabel(item.stockDomain),
      },
      {
        id: 'item',
        header: 'Item',
        cell: (item) => item.itemName,
      },
      {
        id: 'source',
        header: 'Source',
        cell: (item) => item.fromStoreName,
      },
      {
        id: 'destination',
        header: 'Destination',
        cell: (item) => item.toStoreName,
      },
      {
        id: 'quantity',
        header: 'Quantity',
        cell: (item) => `${formatInventoryQuantity(item.quantity)} ${item.unit}`,
      },
      {
        id: 'requestedBy',
        header: 'Requested by',
        tone: 'secondary',
        cell: (item) => item.createdByName || '—',
      },
      {
        id: 'status',
        header: 'Status',
        cell: (item) => (
          <Badge variant={transferStatusBadgeVariant(item.status)} size="sm">
            {transferStatusLabel(item.status)}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        stopRowClickPropagation: true,
        cell: (item) => (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto min-h-0 px-0 text-xs font-semibold text-brand hover:bg-transparent hover:text-brand-hover"
            onClick={() => onOpenTransfer(item)}
          >
            {transferActionLabel(item.status, canApprove)}
          </Button>
        ),
      },
    ],
    [canApprove, onOpenTransfer]
  );

  const errorContent = (
    <div className="space-y-2">
      <p className="text-sm text-secondary">Unable to load stock transfers right now.</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );

  return (
    <section className="space-y-3" aria-label="Transfer register">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-primary">Transfer register</h2>
          <p className="text-xs text-secondary">
            Pending and completed transfers share one audit trail
          </p>
        </div>
        {isFetching && !isLoading && data && (
          <span className="text-xs font-medium text-secondary" role="status">
            Updating…
          </span>
        )}
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="p-4">
          {isError && data && (
            <div className="mb-3">
              <Alert tone="warning" variant="soft" size="sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Could not refresh transfers. Showing the last loaded rows.</span>
                  <Button type="button" variant="ghost" size="xs" onClick={onRetry}>
                    Retry
                  </Button>
                </div>
              </Alert>
            </div>
          )}

          <Table<StockTransferListItemDto>
            data={items}
            columns={columns}
            getRowKey={(item) => item.id}
            isLoading={isLoading}
            loadingState={
              <div className="mx-auto max-w-md space-y-2 py-1" aria-hidden="true">
                <span className="sr-only">Loading stock transfers…</span>
                <div className="mx-auto h-4 w-3/4 animate-pulse rounded bg-surface-active" />
                <div className="mx-auto h-4 w-1/2 animate-pulse rounded bg-surface-active" />
              </div>
            }
            error={isError && !data ? errorContent : undefined}
            emptyState="No stock transfers match the current filters."
            onRowClick={onOpenTransfer}
            ariaLabel="Stock transfer register table"
            footer={
              data && data.totalCount > 0 ? (
                <div className="px-1 pt-3">
                  <Pagination
                    pageNumber={data.pageNumber}
                    pageSize={data.pageSize}
                    totalCount={data.totalCount}
                    totalPages={data.totalPages}
                    onPageChange={onPageChange}
                    onPageSizeChange={onPageSizeChange}
                    isLoading={isFetching}
                    showPageSizeSelector
                    showTotalRecords
                  />
                </div>
              ) : undefined
            }
          />
        </div>
      </Card>
    </section>
  );
};
