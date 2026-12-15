import { useMemo } from 'react';
import {
  Card,
  MoneyValue,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import { formatQuantity, formatRateUnit } from '../../../../shared/utils/units';
import type { SalesOrderLineDto } from '../../types/sales.types';

interface ReviewOrderItemsCardProps {
  lines: SalesOrderLineDto[];
}

export function ReviewOrderItemsCard({ lines }: ReviewOrderItemsCardProps) {
  // Exact 7 columns matching reference screenshot (OD-04)
  const columns = useMemo<TableColumn<SalesOrderLineDto>[]>(
    () => [
      { id: 'product', header: 'Product', tone: 'strong', cell: (l) => l.productNameSnapshot },
      { id: 'sku', header: 'SKU', tone: 'secondary', cell: (l) => l.skuSnapshot },
      { id: 'grade', header: 'Grade / category', tone: 'secondary', cell: (l) => l.gradeLabelSnapshot },
      {
        id: 'qty',
        header: 'Quantity',
        tone: 'secondary',
        cell: (l) => formatQuantity(l.enteredQuantity, l.enteredUnit),
      },
      {
        id: 'rate',
        header: 'Unit rate',
        tone: 'secondary',
        cell: (l) =>
          `${formatIndianCurrency(l.unitRate, { stripZeroDecimals: true })} / ${formatRateUnit(l.enteredUnit)}`,
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (l) => <MoneyValue amount={l.lineTotalAmount} />,
      },
      {
        id: 'status',
        header: 'Line status',
        cell: (l) => <StatusBadge status={l.lineStatus} />,
      },
    ],
    []
  );

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-base font-semibold text-primary">Order items</h2>
      <Table
        ariaLabel="Order items"
        data={lines}
        columns={columns}
        getRowKey={(l) => l.id}
      />
    </Card>
  );
}
