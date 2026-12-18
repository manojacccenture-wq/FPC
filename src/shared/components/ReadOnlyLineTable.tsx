import { Badge } from './Badge';
import { MoneyValue } from './MoneyValue';
import { Table, type TableColumn } from './Table';
import { formatIndianCurrency } from '../utils/money';

export interface ReadOnlyLineRow {
  id: string;
  productName: string;
  packDescription?: string | null;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured?: boolean;
  taxDetail?: string | null;
  gstAmount: number;
  lineTotalAmount: number;
  receivedQuantity?: number;
  remainingQuantity?: number;
  lineStatus?: string | null;
  batchSummary?: string | null;
  meta?: string | null;
}

export interface ReadOnlyLineTableProps {
  lines: ReadonlyArray<ReadOnlyLineRow>;
  showReceived?: boolean;
  showLineStatus?: boolean;
  showBatchSummary?: boolean;
  emptyMessage?: string;
}

export function ReadOnlyLineTable({
  lines,
  showReceived = false,
  showLineStatus = false,
  showBatchSummary = false,
  emptyMessage = 'No products added yet.',
}: ReadOnlyLineTableProps) {
  const columns: TableColumn<ReadOnlyLineRow>[] = [
    {
      id: 'sl',
      header: 'SL.',
      widthClassName: 'w-12',
      tone: 'secondary',
      cell: (_row, index) => index + 1,
    },
    {
      id: 'product',
      header: 'PRODUCT NAME',
      cell: (row) => (
        <div>
          <p className="font-semibold text-primary">{row.productName}</p>
          {row.packDescription && (
            <p className="text-[11px] text-secondary">{row.packDescription}</p>
          )}
          {row.meta && <p className="text-[11px] text-secondary">{row.meta}</p>}
          {showBatchSummary && row.batchSummary && (
            <p className="text-[11px] text-secondary">{row.batchSummary}</p>
          )}
        </div>
      ),
    },
    {
      id: 'category',
      header: 'CATEGORY',
      cell: (row) => (
        <Badge variant="brand" size="sm">
          {row.category.toUpperCase()}
        </Badge>
      ),
    },
    {
      id: 'ordered',
      header: 'ORDERED QTY',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold text-brand">
          {row.quantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {row.unit}
        </span>
      ),
    },
  ];

  if (showLineStatus) {
    columns.push({
      id: 'status',
      header: 'STATUS',
      cell: (row) =>
        row.lineStatus ? (
          <Badge variant="neutral" size="sm">
            {row.lineStatus}
          </Badge>
        ) : (
          '—'
        ),
    });
  }

  if (showReceived) {
    columns.push(
      {
        id: 'received',
        header: 'RECEIVED',
        align: 'right',
        tone: 'secondary',
        cell: (row) => (
          <span>
            {(row.receivedQuantity ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })}{' '}
            {row.unit}
          </span>
        ),
      },
      {
        id: 'remaining',
        header: 'REMAINING',
        align: 'right',
        cell: (row) => (
          <span className="font-semibold text-amber-700">
            {(row.remainingQuantity ?? Math.max(0, row.quantity - (row.receivedQuantity ?? 0))).toLocaleString(
              'en-IN',
              { maximumFractionDigits: 3 }
            )}{' '}
            {row.unit}
          </span>
        ),
      }
    );
  }

  columns.push(
    {
      id: 'unitPrice',
      header: 'UNIT PRICE',
      align: 'right',
      tone: 'secondary',
      cell: (row) => formatIndianCurrency(row.unitPrice, { stripZeroDecimals: true }),
    },
    {
      id: 'gst',
      header: 'GST %',
      align: 'right',
      tone: 'secondary',
      cell: (row) => (
        <div className="text-right">
          {row.gstConfigured === false ? (
            <span className="text-xs font-medium text-amber-700">Not configured</span>
          ) : (
            <>
              <span>{row.gstPercentage}%</span>
              {row.taxDetail && (
                <p className="text-[11px] text-secondary">{row.taxDetail}</p>
              )}
            </>
          )}
        </div>
      ),
    },
    {
      id: 'gstAmount',
      header: 'GST AMT',
      align: 'right',
      tone: 'secondary',
      cell: (row) => <MoneyValue amount={row.gstAmount} stripZeroDecimals />,
    },
    {
      id: 'total',
      header: 'TOTAL (₹)',
      align: 'right',
      cell: (row) => (
        <MoneyValue amount={row.lineTotalAmount} stripZeroDecimals className="font-bold text-brand" />
      ),
    }
  );

  return (
    <Table
      ariaLabel="Ordered products"
      data={lines}
      columns={columns}
      getRowKey={(row) => row.id}
      emptyState={<p className="font-medium">{emptyMessage}</p>}
    />
  );
}
