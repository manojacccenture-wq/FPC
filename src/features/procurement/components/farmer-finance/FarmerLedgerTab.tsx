import {
  Button,
  Card,
  FormField,
  Input,
  MoneyValue,
  StatCard,
  StatCardGrid,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import type { FarmerLedgerEntryDto } from '../../types/procurement.types';

export interface LedgerDateFilters {
  fromDate: string;
  toDate: string;
}

export interface FarmerLedgerTabProps {
  ledger: ReadonlyArray<FarmerLedgerEntryDto>;
  postedBalance: number;
  filters: LedgerDateFilters;
  onUpdateFilter: <K extends keyof LedgerDateFilters>(
    key: K,
    value: LedgerDateFilters[K]
  ) => void;
  onResetFilters: () => void;
}

const ledgerColumns: TableColumn<FarmerLedgerEntryDto>[] = [
  { id: 'date', header: 'Date', tone: 'secondary', cell: (row) => row.entryDate },
  { id: 'description', header: 'Description', tone: 'primary', cell: (row) => row.description },
  {
    id: 'credit',
    header: 'Credit',
    align: 'right',
    cell: (row) =>
      row.creditAmount > 0 ? (
        <MoneyValue amount={row.creditAmount} className="text-emerald-700" />
      ) : (
        '—'
      ),
  },
  {
    id: 'debit',
    header: 'Debit',
    align: 'right',
    cell: (row) =>
      row.debitAmount > 0 ? (
        <MoneyValue amount={row.debitAmount} className="text-rose-700" />
      ) : (
        '—'
      ),
  },
  {
    id: 'running',
    header: 'Running balance',
    align: 'right',
    tone: 'strong',
    cell: (row) => <MoneyValue amount={row.runningBalance} />,
  },
];

export function FarmerLedgerTab({
  ledger,
  postedBalance,
  filters,
  onUpdateFilter,
  onResetFilters,
}: FarmerLedgerTabProps) {
  const openingBalance =
    ledger.length > 0
      ? ledger[0].runningBalance - ledger[0].creditAmount + ledger[0].debitAmount
      : postedBalance;
  const closingBalance =
    ledger.length > 0 ? ledger[ledger.length - 1].runningBalance : openingBalance;
  const hasLedgerFilters = Boolean(filters.fromDate || filters.toDate);

  return (
    <Card className="space-y-4 p-4">
      <StatCardGrid columns={2}>
        <StatCard label="Opening balance" value={<MoneyValue amount={openingBalance} />} />
        <StatCard
          label="Closing balance"
          value={<MoneyValue amount={closingBalance} />}
          valueClassName="text-brand"
        />
      </StatCardGrid>

      <div className="flex flex-wrap items-end gap-3">
        <FormField label="From date">
          <Input
            type="date"
            value={filters.fromDate}
            onChange={(e) => onUpdateFilter('fromDate', e.target.value)}
          />
        </FormField>
        <FormField label="To date">
          <Input
            type="date"
            value={filters.toDate}
            onChange={(e) => onUpdateFilter('toDate', e.target.value)}
          />
        </FormField>
        {hasLedgerFilters && (
          <Button variant="secondary" onClick={onResetFilters}>
            Reset filters
          </Button>
        )}
      </div>

      <Table
        ariaLabel="Farmer account ledger"
        data={ledger}
        columns={ledgerColumns}
        getRowKey={(row) => row.id}
        emptyState={<p className="text-sm text-secondary">No ledger entries posted yet.</p>}
      />
    </Card>
  );
}
