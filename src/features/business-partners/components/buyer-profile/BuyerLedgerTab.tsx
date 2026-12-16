import { BookOpen } from 'lucide-react';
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

export interface BuyerLedgerTabProps {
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

export function BuyerLedgerTab({
  ledger,
  isLoading,
  isError,
  filters,
  onUpdateFilter,
  onResetFilters,
}: BuyerLedgerTabProps) {
  return (
    <ProfileSectionCard
      title="Account ledger"
      description="Invoices are debits and received payments are credits. Running balance is the outstanding receivable."
      icon={<BookOpen className="h-4 w-4" />}
    >
      <div className="profile-stack">
        <StatCardGrid columns={4}>
          <StatCard
            label="Opening balance"
            value={ledger ? <MoneyValue amount={ledger.openingBalance} /> : '—'}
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
          <StatCard
            label="Closing balance"
            value={ledger ? <MoneyValue amount={ledger.closingBalance} /> : '—'}
            valueClassName="text-brand"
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
          mode="ledger"
        />
      </div>
    </ProfileSectionCard>
  );
}
