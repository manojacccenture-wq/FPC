import { Badge, MoneyValue, Table, type TableColumn } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit } from '../../../../shared/utils/units';
import type { PurchaseVoucherLineDto } from '../../types/procurement.types';

interface ReceiptItemsTableProps {
  lines: ReadonlyArray<PurchaseVoucherLineDto>;
}

const CATEGORY_LABELS: Record<string, string> = {
  PRODUCE: 'Produce',
  PROCESSED_PRODUCT: 'Processed',
  LIVESTOCK_PRODUCT: 'Livestock',
  INPUT_SUPPLY: 'Input Supply',
  SERVICE_EQUIPMENT: 'Service',
  Produce: 'Produce',
  ProcessedProduct: 'Processed',
  LivestockProduct: 'Livestock',
  InputSupply: 'Input Supply',
  ServiceEquipment: 'Service',
};

const receiptColumns: TableColumn<PurchaseVoucherLineDto>[] = [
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
        <p className="font-semibold text-primary">{line.commodityName}</p>
        <p className="text-[11px] text-secondary">Per {formatRateUnit(line.enteredUnit)}</p>
      </div>
    ),
  },
  {
    id: 'category',
    header: 'CATEGORY',
    cell: (line) =>
      line.commodityCategory ? (
        <Badge variant="brand" size="sm">
          {CATEGORY_LABELS[line.commodityCategory] ?? line.commodityCategory}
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
    cell: (line) => formatQuantity(line.enteredQuantity, line.enteredUnit),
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
    cell: (line) => `${line.gstRatePercent}%`,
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
        amount={line.lineTotalAmount}
        stripZeroDecimals
        className="font-bold text-brand"
      />
    ),
  },
];

export function ReceiptItemsTable({ lines }: ReceiptItemsTableProps) {
  return (
    <Table
      ariaLabel="Receipt commodity line items"
      data={lines}
      columns={receiptColumns}
      getRowKey={(line) => line.id}
    />
  );
}
