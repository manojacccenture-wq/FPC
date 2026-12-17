import { Table, type TableColumn } from './Table';
import { cn } from '../utils/cn';

export interface ReceiveQuantityRow {
  lineId: string;
  productName: string;
  packDescription: string;
  ordered: number;
  unit: string;
  received: number;
  remaining: number;
  receivingNow: number;
}

export interface ReceiveQuantityTableProps {
  rows: ReadonlyArray<ReceiveQuantityRow>;
  onChange: (lineId: string, value: number) => void;
  errors?: Record<string, string | undefined>;
}

export function ReceiveQuantityTable({ rows, onChange, errors }: ReceiveQuantityTableProps) {
  const columns: TableColumn<ReceiveQuantityRow>[] = [
    {
      id: 'product',
      header: 'PRODUCT NAME',
      cell: (row) => (
        <div>
          <p className="font-semibold text-primary">{row.productName}</p>
          <p className="text-[11px] text-secondary">{row.packDescription}</p>
        </div>
      ),
    },
    {
      id: 'ordered',
      header: 'ORDERED',
      align: 'right',
      tone: 'secondary',
      cell: (row) =>
        `${row.ordered.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${row.unit}`,
    },
    {
      id: 'received',
      header: 'RECEIVED',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-brand">
          {row.received.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'remaining',
      header: 'REMAINING',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-amber-700">
          {row.remaining.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
    {
      id: 'receivingNow',
      header: 'RECEIVING NOW *',
      align: 'right',
      cell: (row) => {
        const error = errors?.[row.lineId];
        return (
          <div className="flex flex-col items-end gap-1">
            <div className="sp-receive-input-wrap">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={row.remaining}
                step="any"
                aria-label={`Receiving quantity for ${row.productName}`}
                aria-invalid={Boolean(error)}
                value={Number.isFinite(row.receivingNow) ? row.receivingNow : ''}
                placeholder="0"
                onChange={(event) => {
                  const raw = event.target.value;
                  const parsed = raw === '' ? 0 : Number(raw);
                  onChange(row.lineId, Number.isFinite(parsed) ? parsed : 0);
                }}
                className={cn('sp-receive-input', error && 'sp-receive-input--error')}
              />
              <span className="text-xs text-secondary">{row.unit}</span>
            </div>
            {error && <p className="text-[11px] font-medium text-danger">{error}</p>}
          </div>
        );
      },
    },
  ];

  return (
    <Table
      ariaLabel="Receive quantities"
      data={rows}
      columns={columns}
      getRowKey={(row) => row.lineId}
      containerClassName="sp-receive-table"
    />
  );
}
