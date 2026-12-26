import React from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import type {
  StockTransferDetailDto,
  StockTransferLineageEdgeDto,
} from '../../../types/inventory.types';
import { formatInventoryDateTime, formatInventoryQuantity } from '../../../utils/inventoryFormat';

interface StockTransferAuditSectionsProps {
  detail: StockTransferDetailDto;
}

const LINEAGE_COLUMNS: TableColumn<StockTransferLineageEdgeDto>[] = [
  {
    id: 'kind',
    header: 'Kind',
    cell: (edge) => edge.edgeKind,
  },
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
      edge.allocatedValue === null
        ? 'Unvalued (legacy)'
        : formatIndianCurrency(edge.allocatedValue),
  },
];

export const StockTransferAuditSections: React.FC<StockTransferAuditSectionsProps> = ({
  detail,
}) => {
  return (
    <>
      {detail.statusHistory.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Audit</p>
              <CardTitle as="h2" className="mt-0.5 text-base font-bold">
                Status history
              </CardTitle>
            </div>
          </CardHeader>
          <ul className="space-y-2">
            {detail.statusHistory.map((entry) => (
              <li
                key={entry.id}
                className="rounded-xl border border-border-subtle bg-surface-muted/60 p-3 text-xs leading-relaxed text-secondary"
              >
                <strong className="font-semibold text-primary">{entry.action}</strong> by{' '}
                {entry.actorName} · {formatInventoryDateTime(entry.createdAtUtc)}
                {entry.reason ? ` — ${entry.reason}` : ''}
                {entry.isSelfApproved ? ' (self-approved exception)' : ''}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {detail.lineageEdges.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Traceability
              </p>
              <CardTitle as="h2" className="mt-0.5 text-base font-bold">
                Batch lineage and exact value
              </CardTitle>
            </div>
          </CardHeader>
          <Table<StockTransferLineageEdgeDto>
            data={detail.lineageEdges}
            columns={LINEAGE_COLUMNS}
            getRowKey={(edge) => edge.id}
            ariaLabel="Batch lineage table"
          />
        </Card>
      )}
    </>
  );
};
