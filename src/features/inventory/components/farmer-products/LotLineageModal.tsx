import React from 'react';
import {
  Button,
  Modal,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { useGetInventoryLotLineageQuery } from '../../api/inventoryApi';
import type { StockTransferLineageEdgeDto } from '../../types/inventory.types';
import { formatInventoryDateTime, formatInventoryQuantity } from '../../utils/inventoryFormat';

interface LotLineageModalProps {
  rootLotId: string | null;
  batchNumber?: string;
  onClose: () => void;
}

const LINEAGE_COLUMNS: TableColumn<StockTransferLineageEdgeDto>[] = [
  { id: 'kind', header: 'Kind', cell: (edge) => edge.edgeKind },
  {
    id: 'batch',
    header: 'Batch',
    tone: 'secondary',
    cell: (edge) => `${edge.parentBatchNumber || '—'} → ${edge.childBatchNumber || '—'}`,
  },
  {
    id: 'quantity',
    header: 'Quantity',
    cell: (edge) => `${formatInventoryQuantity(edge.quantity)} ${edge.unit}`,
  },
  {
    id: 'value',
    header: 'Allocated value',
    cell: (edge) =>
      edge.allocatedValue === null ? 'Unvalued (legacy)' : formatIndianCurrency(edge.allocatedValue),
  },
  {
    id: 'date',
    header: 'Date',
    tone: 'secondary',
    cell: (edge) => formatInventoryDateTime(edge.createdAtUtc),
  },
];

/**
 * Read-only lot-lineage lookup for one root lot using the existing line-check endpoint.
 */
export const LotLineageModal: React.FC<LotLineageModalProps> = ({
  rootLotId,
  batchNumber,
  onClose,
}) => {
  const { data, isLoading, isError, refetch } = useGetInventoryLotLineageQuery(
    { rootLotId: rootLotId ?? '' },
    { skip: !rootLotId }
  );

  return (
    <Modal
      isOpen={Boolean(rootLotId)}
      onClose={onClose}
      title={batchNumber ? `Lot lineage · ${batchNumber}` : 'Lot lineage'}
      description="Read-only trace of batch quantity and exact value across receipts, transfers and reversals."
      size="2xl"
      showCloseButton
      footer={
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {isLoading && <p className="inventory-empty-state">Loading lot lineage…</p>}
      {isError && (
        <div className="inventory-form-error" role="alert">
          Could not load lot lineage.{' '}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      )}
      {!isLoading && !isError && data && (
        <div className="space-y-4">
          <dl className="inventory-detail-list">
            <dt>Batch number</dt>
            <dd>{data.batchNumber || '—'}</dd>
            <dt>Origin quantity</dt>
            <dd>
              {formatInventoryQuantity(data.originQuantity)} {data.unit}
            </dd>
            <dt>Origin value</dt>
            <dd>
              {data.originValue !== null
                ? formatIndianCurrency(data.originValue, { stripZeroDecimals: true })
                : 'Not configured'}
            </dd>
            <dt>Active remaining</dt>
            <dd>
              {formatInventoryQuantity(data.activeRemainingQuantity)} {data.unit}
            </dd>
            <dt>Active remaining value</dt>
            <dd>
              {data.activeRemainingValue !== null
                ? formatIndianCurrency(data.activeRemainingValue, { stripZeroDecimals: true })
                : 'Not configured'}
            </dd>
          </dl>

          {data.edges.length === 0 ? (
            <p className="inventory-modal-note">No lineage edges recorded for this lot yet.</p>
          ) : (
            <Table<StockTransferLineageEdgeDto>
              data={data.edges}
              columns={LINEAGE_COLUMNS}
              getRowKey={(edge) => edge.id}
              ariaLabel="Lot lineage edges"
            />
          )}
        </div>
      )}
    </Modal>
  );
};
