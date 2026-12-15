import { useMemo } from 'react';
import {
  Button,
  Card,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { FarmerBankAccountSummaryDto } from '../../types/procurement.types';

export interface FarmerBankAccountsTabProps {
  bankAccounts: ReadonlyArray<FarmerBankAccountSummaryDto>;
  onUseForWithdrawal: (accountId: string) => void;
}

export function FarmerBankAccountsTab({
  bankAccounts,
  onUseForWithdrawal,
}: FarmerBankAccountsTabProps) {
  const columns = useMemo<TableColumn<FarmerBankAccountSummaryDto>[]>(
    () => [
      {
        id: 'holder',
        header: 'Account holder',
        tone: 'strong',
        cell: (acc) => (
          <>
            {acc.accountHolderName}{' '}
            {acc.isPrimary && <StatusBadge status="Active" label="Primary" />}
          </>
        ),
      },
      {
        id: 'bank',
        header: 'Bank / Branch',
        tone: 'secondary',
        cell: (acc) => `${acc.bankName}${acc.branchName ? ` · ${acc.branchName}` : ''}`,
      },
      {
        id: 'ifsc',
        header: 'IFSC',
        cellClassName: 'font-mono text-xs',
        tone: 'secondary',
        cell: (acc) => acc.ifscCode,
      },
      {
        id: 'accountNo',
        header: 'Account #',
        cellClassName: 'font-mono text-xs',
        tone: 'primary',
        cell: (acc) => acc.maskedAccountNumber,
      },
      {
        id: 'type',
        header: 'Type',
        tone: 'secondary',
        cell: (acc) => acc.accountType || '—',
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (acc) => (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onUseForWithdrawal(acc.id)}
          >
            Use for withdrawal
          </Button>
        ),
      },
    ],
    [onUseForWithdrawal]
  );

  return (
    <Card className="space-y-3 overflow-hidden p-4">
      <div className="rounded-lg border border-default bg-neutral-50 px-4 py-3 text-xs text-secondary">
        Read-only masked bank accounts registered for this farmer. Manage bank accounts from the Farmer Registration profile.
      </div>
      <Table
        ariaLabel="Farmer bank accounts"
        data={bankAccounts}
        columns={columns}
        getRowKey={(acc) => acc.id}
        emptyState={
          <p className="text-sm text-secondary">
            No registered bank accounts found for this farmer.
          </p>
        }
      />
    </Card>
  );
}
