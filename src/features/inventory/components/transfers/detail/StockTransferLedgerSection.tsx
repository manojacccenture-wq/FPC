import React, { useMemo } from 'react';
import { Eye, MapPin } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import {
  buildTransferLegSnapshots,
  formatQuantityOrDash,
} from '../../../utils/stockTransferFormat';

interface LedgerRow {
  id: string;
  storeName: string;
  direction: 'out' | 'in';
  before: number | null | undefined;
  after: number | null | undefined;
  movementId: string | null | undefined;
}

interface StockTransferLedgerSectionProps {
  detail: StockTransferDetailDto;
  onViewMovements: () => void;
  onOpenGodowns: () => void;
}

export const StockTransferLedgerSection: React.FC<StockTransferLedgerSectionProps> = ({
  detail,
  onViewMovements,
  onOpenGodowns,
}) => {
  const posting = detail.posting;
  const rows = useMemo<LedgerRow[]>(() => buildTransferLegSnapshots(detail), [detail]);

  const columns = useMemo<TableColumn<LedgerRow>[]>(
    () => [
      {
        id: 'godown',
        header: 'Godown',
        tone: 'strong',
        cell: (row) => row.storeName,
      },
      {
        id: 'item',
        header: 'Item',
        cell: () => (
          <>
            {detail.itemName}
            <span className="text-[11px] text-secondary"> · {detail.itemCode}</span>
          </>
        ),
      },
      {
        id: 'before',
        header: 'Before',
        cell: (row) => formatQuantityOrDash(row.before, detail.unit),
      },
      {
        id: 'change',
        header: 'Change',
        cell: (row) => (
          <span
            className={
              row.direction === 'out'
                ? 'font-bold text-danger'
                : 'font-bold text-success'
            }
          >
            {row.direction === 'out' ? '-' : '+'}
            {formatInventoryQuantity(detail.quantity)} {detail.unit}
          </span>
        ),
      },
      {
        id: 'after',
        header: 'After',
        cell: (row) => formatQuantityOrDash(row.after, detail.unit),
      },
      {
        id: 'movementId',
        header: 'Movement ID',
        cell: (row) =>
          row.movementId ? (
            <span className="block max-w-[260px] break-all font-mono text-[11px] leading-snug text-secondary">
              {row.movementId}
            </span>
          ) : (
            <span className="text-xs text-secondary">Not available</span>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: () => (
          <Badge variant="success" size="sm">
            Posted
          </Badge>
        ),
      },
    ],
    [detail]
  );

  return (
    <Card>
      <CardHeader>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Ledger</p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Updated stock balances
          </CardTitle>
          <CardDescription className="text-xs">
            Both godown balances changed once when this transfer was approved.
          </CardDescription>
        </div>
      </CardHeader>

      <Table<LedgerRow>
        data={rows}
        columns={columns}
        getRowKey={(row) => row.id}
        ariaLabel="Updated stock balances table"
      />

      {!posting?.sourceMovementId && (
        <p className="mt-3 text-[11px] text-secondary">
          Movement IDs are unavailable for legacy transfer records.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onViewMovements}
          leadingIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          View Movement Details
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onOpenGodowns}
          leadingIcon={<MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          View Godown Balances
        </Button>
      </div>
    </Card>
  );
};
