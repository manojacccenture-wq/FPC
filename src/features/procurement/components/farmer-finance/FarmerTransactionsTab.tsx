import {
  Card,
  MoneyValue,
  ProgressBar,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { PurchaseVoucherListItemDto } from '../../types/procurement.types';

export interface FarmerTransactionsTabProps {
  vouchers: ReadonlyArray<PurchaseVoucherListItemDto>;
}

const transactionColumns: TableColumn<PurchaseVoucherListItemDto>[] = [
  { id: 'voucher', header: 'Voucher', tone: 'strong', cell: (v) => v.voucherNumber || 'Draft' },
  { id: 'date', header: 'Date', tone: 'secondary', cell: (v) => v.purchaseDate },
  { id: 'payment', header: 'Payment', tone: 'secondary', cell: (v) => v.paymentMethod },
  {
    id: 'amount',
    header: 'Amount',
    align: 'right',
    tone: 'medium',
    cell: (v) => <MoneyValue amount={v.grandTotalAmount} />,
  },
  { id: 'status', header: 'Status', cell: (v) => <StatusBadge status={v.status} /> },
  {
    id: 'settlement',
    header: 'Settlement',
    cell: (v) => <StatusBadge status={v.settlementStatus} />,
  },
];

export function FarmerTransactionsTab({ vouchers }: FarmerTransactionsTabProps) {
  const approvedVouchers = vouchers.filter((v) => v.status === 'Approved');
  const settledCount = approvedVouchers.filter(
    (v) => v.settlementStatus === 'Settled' || v.paymentMethod === 'FarmerWallet'
  ).length;
  const settlementPct =
    approvedVouchers.length > 0
      ? Math.round((settledCount / approvedVouchers.length) * 100)
      : 0;

  const monthlyTotals = approvedVouchers.reduce<Record<string, number>>((acc, v) => {
    const month = v.purchaseDate.slice(0, 7);
    acc[month] = (acc[month] ?? 0) + v.grandTotalAmount;
    return acc;
  }, {});
  const monthlyEntries = Object.entries(monthlyTotals).sort(([a], [b]) => a.localeCompare(b));
  const maxMonthVal = monthlyEntries.reduce((m, [, val]) => Math.max(m, val), 0) || 1;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-primary">Settlement progress</h3>
          <p className="mt-0.5 text-xs text-secondary">
            {settledCount} of {approvedVouchers.length} approved purchase(s) settled
          </p>
          <div className="mt-3">
            <ProgressBar percent={settlementPct} />
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-primary">Monthly procurement summary</h3>
          {monthlyEntries.length === 0 ? (
            <p className="mt-2 text-xs text-secondary">No approved purchases yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {monthlyEntries.map(([month, total]) => (
                <div key={month} className="flex items-center gap-3 text-xs">
                  <span className="w-16 font-medium text-secondary">{month}</span>
                  <div className="h-2.5 flex-1 rounded-full bg-neutral-100">
                    <div
                      className="h-2.5 rounded-full bg-brand"
                      style={{ width: `${Math.max(4, Math.round((total / maxMonthVal) * 100))}%` }}
                    />
                  </div>
                  <span className="w-24 text-right font-semibold text-primary">
                    <MoneyValue amount={total} stripZeroDecimals />
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden p-4">
        <Table
          ariaLabel="Farmer transactions"
          data={vouchers}
          columns={transactionColumns}
          getRowKey={(v) => v.id}
          emptyState={
            <p className="text-sm text-secondary">
              No produce purchase transactions yet for this farmer.
            </p>
          }
        />
      </Card>
    </div>
  );
}
