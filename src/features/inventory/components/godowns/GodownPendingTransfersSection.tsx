import React from 'react';
import { Button, Table, type TableColumn } from '../../../../shared/components';
import type { StockTransferListItemDto, StockTransferRegisterDto } from '../../types/inventory.types';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';
import {
  transferDomainLabel,
  transferStatusLabel,
  transferStatusPillClass,
} from '../../utils/stockTransferFormat';

interface GodownPendingTransfersSectionProps {
  pendingTransfers?: StockTransferRegisterDto;
  isLoading: boolean;
  isError: boolean;
  onOpenTransfers: () => void;
}

export const GodownPendingTransfersSection: React.FC<GodownPendingTransfersSectionProps> = ({
  pendingTransfers,
  isLoading,
  isError,
  onOpenTransfers,
}) => (
  <section className="inventory-godown-transfers" aria-label="Pending godown transfers">
    <div className="inventory-godown-transfers__header">
      <div>
        <h2 className="inventory-section-heading__title">Pending godown transfers</h2>
        <p className="inventory-section-heading__subtitle">Stock changes only after approval</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onOpenTransfers}>
        Open Stock Transfers
      </Button>
    </div>
    <Table
      ariaLabel="Pending godown transfers"
      data={pendingTransfers?.items ?? []}
      getRowKey={(t) => t.id}
      isLoading={isLoading}
      loadingState={<span>Loading pending transfers...</span>}
      error={isError ? <span>Unable to load pending transfers right now.</span> : undefined}
      emptyState={<span>No pending godown transfers awaiting approval.</span>}
      containerClassName="inventory-table-card"
      className="inventory-table"
      columns={[
        { id: 'reference', header: 'Reference', tone: 'strong', cell: (t) => t.referenceNumber },
        { id: 'item', header: 'Item', cell: (t) => t.itemName },
        { id: 'type', header: 'Type', cell: (t) => transferDomainLabel(t.stockDomain) },
        { id: 'source', header: 'Source', cell: (t) => t.fromStoreName },
        { id: 'destination', header: 'Destination', cell: (t) => t.toStoreName },
        { id: 'quantity', header: 'Quantity', cell: (t) => `${formatInventoryQuantity(t.quantity)} ${t.unit}` },
        { id: 'requestedBy', header: 'Requested by', tone: 'secondary', cell: (t) => t.createdByName || '—' },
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
              Review
            </Button>
          ),
        },
      ] satisfies TableColumn<StockTransferListItemDto>[]}
    />
  </section>
);
