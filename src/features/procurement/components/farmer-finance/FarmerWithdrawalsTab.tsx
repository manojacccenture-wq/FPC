import { useMemo } from 'react';
import {
  Button,
  Card,
  MoneyValue,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { WithdrawalRequestDto } from '../../types/procurement.types';

export interface FarmerWithdrawalsTabProps {
  withdrawals: ReadonlyArray<WithdrawalRequestDto>;
  onApprove: (w: WithdrawalRequestDto) => void;
  onOpenReject: (id: string) => void;
  onOpenMarkPaid: (id: string) => void;
}

export function FarmerWithdrawalsTab({
  withdrawals,
  onApprove,
  onOpenReject,
  onOpenMarkPaid,
}: FarmerWithdrawalsTabProps) {
  const columns = useMemo<TableColumn<WithdrawalRequestDto>[]>(
    () => [
      { id: 'requestNo', header: 'Request #', tone: 'strong', cell: (w) => w.requestNumber },
      {
        id: 'bank',
        header: 'Bank account',
        tone: 'secondary',
        cell: (w) => `${w.bankName} · ${w.maskedBankAccount}`,
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (w) => <MoneyValue amount={w.amount} />,
      },
      {
        id: 'approval',
        header: 'Approval',
        cell: (w) => <StatusBadge status={w.approvalStatus} />,
      },
      {
        id: 'payment',
        header: 'Payment',
        cell: (w) => (
          <>
            <StatusBadge status={w.paymentStatus} />
            {w.utrReferenceNumber ? (
              <span className="ml-2 text-xs text-secondary">({w.utrReferenceNumber})</span>
            ) : null}
          </>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (w) => (
          <div className="inline-flex gap-2">
            {w.approvalStatus === 'Submitted' && (
              <>
                <Button size="sm" variant="primary" onClick={() => onApprove(w)}>
                  Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => onOpenReject(w.id)}>
                  Reject
                </Button>
              </>
            )}
            {w.approvalStatus === 'Approved' && w.paymentStatus === 'Pending' && (
              <Button size="sm" variant="primary" onClick={() => onOpenMarkPaid(w.id)}>
                Mark paid
              </Button>
            )}
          </div>
        ),
      },
    ],
    [onApprove, onOpenReject, onOpenMarkPaid]
  );

  return (
    <Card className="overflow-hidden p-4">
      <Table
        ariaLabel="Farmer withdrawals"
        data={withdrawals}
        columns={columns}
        getRowKey={(w) => w.id}
        emptyState={<p className="text-sm text-secondary">No withdrawal requests yet.</p>}
      />
    </Card>
  );
}
