import { RotateCcw } from 'lucide-react';
import { Button, FormField, Input } from '../../../../shared/components';
import type { BuyerLedgerFilters } from '../../constants/buyerFinance.constants';

export interface BuyerLedgerFilterBarProps {
  filters: BuyerLedgerFilters;
  onUpdateFilter: <K extends keyof BuyerLedgerFilters>(
    key: K,
    value: BuyerLedgerFilters[K]
  ) => void;
  onResetFilters: () => void;
}

export function BuyerLedgerFilterBar({
  filters,
  onUpdateFilter,
  onResetFilters,
}: BuyerLedgerFilterBarProps) {
  const hasFilters = Boolean(filters.fromDate || filters.toDate);

  return (
    <div className="profile-filter-bar">
      <FormField label="From date" className="profile-filter-bar__field">
        <Input
          type="date"
          value={filters.fromDate}
          onChange={(event) => onUpdateFilter('fromDate', event.target.value)}
          aria-label="Ledger from date"
        />
      </FormField>
      <FormField label="To date" className="profile-filter-bar__field">
        <Input
          type="date"
          value={filters.toDate}
          onChange={(event) => onUpdateFilter('toDate', event.target.value)}
          aria-label="Ledger to date"
        />
      </FormField>
      {hasFilters && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onResetFilters}
          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
        >
          Reset filters
        </Button>
      )}
    </div>
  );
}
