import React, { useState } from 'react';
import { Button, Table, type TableColumn } from '../../../../../shared/components';
import { useGetInventoryTransferRequestsQuery } from '../../../api/inventoryApi';
import type { StockTransferListItemDto } from '../../../types/inventory.types';
import {
  transferDomainLabel,
  transferStatusLabel,
  transferStatusPillClass,
} from '../../../utils/stockTransferFormat';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import { GodownTabPagination } from './GodownTabPagination';

interface StoreTabPanelProps {
  storeId: string;
}

export const GodownTransfersTabPanel: React.FC<
  StoreTabPanelProps & { onOpenTransfers: () => void }
> = ({ storeId, onOpenTransfers }) => {
  const [pageNumber, setPageNumber] = useState(1);
  const { data, isLoading, isError, refetch } = useGetInventoryTransferRequestsQuery({
    storeId,
    pageNumber,
    pageSize: 10,
  });
  const rows = data?.items ?? [];

  if (isLoading) {
    return <p className="inventory-empty-state">Loading godown transfers...</p>;
  }
  if (isError) {
    return (
      <div className="inventory-table-card inventory-godown-empty">
        <p className="inventory-empty-state">Unable to load transfers for this godown.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <Table
      ariaLabel="Transfers for this godown"
      data={rows}
      getRowKey={(t) => t.id}
      emptyState={<span className="text-secondary">No stock transfers recorded for this godown.</span>}
      containerClassName="inventory-table-card"
      className="inventory-table"
      columns={[
        { id: 'reference', header: 'Reference', tone: 'strong', cell: (t) => t.referenceNumber },
        { id: 'type', header: 'Type', cell: (t) => transferDomainLabel(t.stockDomain) },
        { id: 'item', header: 'Item', cell: (t) => t.itemName },
        { id: 'source', header: 'Source', cell: (t) => t.fromStoreName },
        { id: 'destination', header: 'Destination', cell: (t) => t.toStoreName },
        { id: 'quantity', header: 'Quantity', cell: (t) => `${formatInventoryQuantity(t.quantity)} ${t.unit}` },
        {
          id: 'status',
          header: 'Status',
          cell: (t) => (
            <span className={`inventory-status ${transferStatusPillClass(t.status)}`}>
              {transferStatusLabel(t.status)}
            </span>
          ),
        },
        {
          id: 'action',
          header: 'Action',
          cell: () => (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-auto p-0 min-w-0 text-xs font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
              onClick={onOpenTransfers}
            >
              Open
            </Button>
          ),
        },
      ] satisfies TableColumn<StockTransferListItemDto>[]}
      footer={
        <GodownTabPagination
          pageNumber={data?.pageNumber}
          totalPages={data?.totalPages}
          hasPreviousPage={data?.hasPreviousPage}
          hasNextPage={data?.hasNextPage}
          onPrevious={() => setPageNumber((p) => Math.max(1, p - 1))}
          onNext={() => setPageNumber((p) => p + 1)}
        />
      }
    />
  );
};
