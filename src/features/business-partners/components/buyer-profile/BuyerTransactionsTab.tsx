import { ArrowLeftRight } from 'lucide-react';
import {
  MoneyValue,
  ProfileSectionCard,
  StatCard,
  StatCardGrid,
} from '../../../../shared/components';
import type { BuyerLedgerDto } from '../../types/businessPartner.types';
import type { BuyerLedgerFilters } from '../../constants/buyerFinance.constants';
import { BuyerLedgerFilterBar } from './BuyerLedgerFilterBar';
import { BuyerLedgerTable } from './BuyerLedgerTable';

export interface BuyerTransactionsTabProps {
  ledger?: BuyerLedgerDto;
  isLoading: boolean;
  isError: boolean;
  filters: BuyerLedgerFilters;
  onUpdateFilter: <K extends keyof BuyerLedgerFilters>(
    key: K,
    value: BuyerLedgerFilters[K]
  ) => void;
  onResetFilters: () => void;
}

export function BuyerTransactionsTab({
  ledger,
  isLoading,
  isError,
  filters,
  onUpdateFilter,
  onResetFilters,
}: BuyerTransactionsTabProps) {
  return (
    <ProfileSectionCard
      title="Transactions"
      description="All sales invoices and buyer receipts for the selected period."
      icon={<ArrowLeftRight className="h-4 w-4" />}
    >
      <div className="profile-stack">
        <StatCardGrid columns={3}>
          <StatCard
            label="Transactions"
            value={ledger?.entries.length ?? 0}
            hint="Invoices and payments"
          />
          <StatCard
            label="Total debits"
            value={ledger ? <MoneyValue amount={ledger.totalDebit} /> : '—'}
            valueClassName="text-rose-700"
          />
          <StatCard
            label="Total credits"
            value={ledger ? <MoneyValue amount={ledger.totalCredit} /> : '—'}
            valueClassName="text-emerald-700"
          />
        </StatCardGrid>

        <BuyerLedgerFilterBar
          filters={filters}
          onUpdateFilter={onUpdateFilter}
          onResetFilters={onResetFilters}
        />

        <BuyerLedgerTable
          entries={ledger?.entries ?? []}
          isLoading={isLoading}
          isError={isError}
          mode="transactions"
        />
      </div>
    </ProfileSectionCard>
  );
}
