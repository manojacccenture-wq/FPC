import { Badge, MoneyValue, Table, type TableColumn } from '../index';
import { formatIndianCurrency } from '../../utils/money';
import type { ReceiptLineItemModel } from './receipt.types';

interface ReceiptItemsTableProps {
  lines: ReadonlyArray<ReceiptLineItemModel>;
}

const receiptColumns: TableColumn<ReceiptLineItemModel>[] = [
  {
    id: 'sl',
    header: 'SL.',
    widthClassName: 'w-12',
    tone: 'secondary',
    cell: (_line, index) => index + 1,
  },
  {
    id: 'description',
    header: 'PRODUCT DESCRIPTION',
    cell: (line) => (
      <div>
        <p className="font-semibold text-primary">{line.description}</p>
        {line.descriptionMeta && (
          <p className="text-[11px] text-secondary">{line.descriptionMeta}</p>
        )}
      </div>
    ),
  },
  {
    id: 'category',
    header: 'CATEGORY',
    cell: (line) =>
      line.categoryLabel ? (
        <Badge variant="brand" size="sm">
          {line.categoryLabel}
        </Badge>
      ) : (
        <span className="text-xs text-secondary">—</span>
      ),
  },
  {
    id: 'quantity',
    header: 'QUANTITY',
    align: 'right',
    tone: 'strong',
    cell: (line) => (
      <div>
        <span>{line.quantity}</span>
        {line.quantityMeta && (
          <p className="text-[11px] font-medium text-amber-700">{line.quantityMeta}</p>
        )}
      </div>
    ),
  },
  {
    id: 'rate',
    header: 'UNIT RATE',
    align: 'right',
    tone: 'secondary',
    cell: (line) => formatIndianCurrency(line.unitRate, { stripZeroDecimals: true }),
  },
  {
    id: 'gstPercent',
    header: 'GST %',
    align: 'right',
    tone: 'secondary',
    cell: (line) => (
      <div className="text-right">
        <span>{line.gstRatePercent}%</span>
        {line.gstMeta && (
          <p className="text-[10px] text-secondary">{line.gstMeta}</p>
        )}
      </div>
    ),
  },
  {
    id: 'gstAmount',
    header: 'GST AMT',
    align: 'right',
    tone: 'secondary',
    cell: (line) => <MoneyValue amount={line.gstAmount} stripZeroDecimals />,
  },
  {
    id: 'total',
    header: 'TOTAL (₹)',
    align: 'right',
    cell: (line) => (
      <MoneyValue
        amount={line.totalAmount}
        stripZeroDecimals
        className="font-bold text-brand"
      />
    ),
  },
];

export function ReceiptItemsTable({ lines }: ReceiptItemsTableProps) {
  return (
    <Table
      ariaLabel="Receipt line items"
      data={lines}
      columns={receiptColumns}
      getRowKey={(line) => line.id}
    />
  );
}
