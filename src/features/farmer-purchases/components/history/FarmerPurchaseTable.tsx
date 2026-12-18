import { Button, StatusBadge, Table, type TableColumn } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { FarmerPurchaseListItemDto } from '../../types/farmerPurchase.types';
import {
  displayIsoDate,
  farmerSaleStatusLabel,
  formatFarmerSalePaymentMethod,
} from '../../utils/farmerPurchase.utils';

export interface FarmerPurchaseTableProps {
  rows: ReadonlyArray<FarmerPurchaseListItemDto>;
  onOpen: (row: FarmerPurchaseListItemDto) => void;
  showActions?: boolean;
}

export function FarmerPurchaseTable({
  rows,
  onOpen,
  showActions = true,
}: FarmerPurchaseTableProps) {
  const columns: TableColumn<FarmerPurchaseListItemDto>[] = [
    {
      id: 'receipt',
      header: 'TRANSACTION / RECEIPT',
      cell: (row) => (
        <div>
          <p className="font-semibold text-brand">{row.receiptNumber}</p>
          <p className="text-[11px] text-secondary">{row.transactionNumber} · {displayIsoDate(row.transactionDate)}</p>
        </div>
      ),
    },
    {
      id: 'farmer',
      header: 'FARMER',
      cell: (row) => (
        <div>
          <p className="font-medium text-primary">{row.farmerName}</p>
          <p className="text-[11px] text-secondary">{row.farmerCode}</p>
        </div>
      ),
    },
    {
      id: 'store',
      header: 'STORE',
      tone: 'secondary',
      cell: (row) => (
        <div>
          <p className="font-medium text-primary">{row.storeName}</p>
          <p className="text-[11px] text-secondary">{row.storeCode}</p>
        </div>
      ),
    },
    {
      id: 'payment',
      header: 'PAYMENT',
      tone: 'secondary',
      cell: (row) => (
        <div>
          <p>{formatFarmerSalePaymentMethod(row.paymentMethod)}</p>
          <p className="text-[11px] text-secondary">{farmerSaleStatusLabel(row.paymentStatus)}</p>
        </div>
      ),
    },
    {
      id: 'total',
      header: 'TOTAL',
      align: 'right',
      cell: (row) => (
        <div className="text-right">
          <p className="font-semibold text-primary">
            {formatIndianCurrency(row.grandTotalAmount, { stripZeroDecimals: true })}
          </p>
          {row.reversedTotalAmount > 0 && (
            <p className="text-[11px] text-danger">
              Reversed {formatIndianCurrency(row.reversedTotalAmount, { stripZeroDecimals: true })}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'STATUS',
      cell: (row) => (
        <div className="space-y-1">
          <StatusBadge
            status={row.status}
            label={farmerSaleStatusLabel(row.status)}
          />
          {row.canCancel ? (
            <p className="text-[11px] text-success">Within 24h window</p>
          ) : (
            <p className="text-[11px] text-secondary">24h window closed</p>
          )}
          {row.reversalCount > 0 && (
            <p className="text-[11px] text-secondary">
              {row.reversalCount} reversal{row.reversalCount === 1 ? '' : 's'}
            </p>
          )}
        </div>
      ),
    },
  ];

  if (showActions) {
    columns.push({
      id: 'actions',
      header: 'ACTIONS',
      cell: (row) => (
        <Button type="button" variant="outline" size="sm" onClick={() => onOpen(row)}>
          {row.reversalCount > 0 ? 'Receipt & Reversals' : 'Open Receipt'}
        </Button>
      ),
    });
  }

  return (
    <Table
      ariaLabel="Farmer purchase history"
      data={rows}
      columns={columns}
      getRowKey={(row) => row.id}
      emptyState={<p className="font-medium text-xs text-secondary">No farmer purchases match these filters.</p>}
    />
  );
}
