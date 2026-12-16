import { Badge, MoneyValue, Table, type TableColumn } from '../../../../shared/components';
import type { BuyerLedgerEntryDto } from '../../types/businessPartner.types';
import { formatBuyerDate } from '../../utils/buyerFinance';

export interface BuyerLedgerTableProps {
  entries: ReadonlyArray<BuyerLedgerEntryDto>;
  isLoading?: boolean;
  isError?: boolean;
  mode: 'ledger' | 'transactions';
}

function debitCell(entry: BuyerLedgerEntryDto) {
  return entry.debitAmount > 0 ? (
    <MoneyValue amount={entry.debitAmount} className="text-rose-700" />
  ) : (
    '—'
  );
}

function creditCell(entry: BuyerLedgerEntryDto) {
  return entry.creditAmount > 0 ? (
    <MoneyValue amount={entry.creditAmount} className="text-emerald-700" />
  ) : (
    '—'
  );
}

const ledgerColumns: TableColumn<BuyerLedgerEntryDto>[] = [
  { id: 'date', header: 'Date', tone: 'secondary', cell: (row) => formatBuyerDate(row.entryDate) },
  {
    id: 'reference',
    header: 'Reference',
    tone: 'medium',
    cell: (row) => <span className="font-mono text-xs">{row.referenceNumber || '—'}</span>,
  },
  { id: 'description', header: 'Particulars', cell: (row) => row.description },
  { id: 'debit', header: 'Debit', align: 'right', cell: debitCell },
  { id: 'credit', header: 'Credit', align: 'right', cell: creditCell },
  {
    id: 'running',
    header: 'Running balance',
    align: 'right',
    tone: 'strong',
    cell: (row) => <MoneyValue amount={row.runningBalance} />,
  },
];

const transactionColumns: TableColumn<BuyerLedgerEntryDto>[] = [
  {
    id: 'type',
    header: 'Type',
    cell: (row) => (
      <Badge variant={row.entryType === 'Credit' ? 'success' : 'warning'} size="sm" pill>
        {row.entryType === 'Credit' ? 'Payment' : 'Invoice'}
      </Badge>
    ),
  },
  { id: 'date', header: 'Date', tone: 'secondary', cell: (row) => formatBuyerDate(row.entryDate) },
  {
    id: 'reference',
    header: 'Reference',
    tone: 'medium',
    cell: (row) => <span className="font-mono text-xs">{row.referenceNumber || '—'}</span>,
  },
  { id: 'description', header: 'Description', cell: (row) => row.description },
  { id: 'debit', header: 'Debit', align: 'right', cell: debitCell },
  { id: 'credit', header: 'Credit', align: 'right', cell: creditCell },
  {
    id: 'running',
    header: 'Balance',
    align: 'right',
    tone: 'strong',
    cell: (row) => <MoneyValue amount={row.runningBalance} />,
  },
];

export function BuyerLedgerTable({
  entries,
  isLoading = false,
  isError = false,
  mode,
}: BuyerLedgerTableProps) {
  return (
    <Table
      ariaLabel={mode === 'ledger' ? 'Buyer account ledger' : 'Buyer transactions'}
      data={entries}
      columns={mode === 'ledger' ? ledgerColumns : transactionColumns}
      getRowKey={(row) => row.id}
      isLoading={isLoading}
      loadingState={<p className="text-sm text-secondary">Loading account entries...</p>}
      error={
        isError ? (
          <p className="text-sm text-rose-700">Account entries could not be loaded.</p>
        ) : undefined
      }
      emptyState={
        <p className="text-sm text-secondary">
          {mode === 'ledger'
            ? 'No ledger entries found for this period.'
            : 'No transactions recorded yet.'}
        </p>
      }
    />
  );
}
