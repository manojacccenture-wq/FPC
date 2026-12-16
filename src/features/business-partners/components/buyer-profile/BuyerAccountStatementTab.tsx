import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Alert,
  Button,
  FormField,
  Input,
  MoneyValue,
  ProfileSectionCard,
} from '../../../../shared/components';
import { PrintPortal } from '../../../../shared/components/print/PrintPortal';
import { useFpcLetterhead } from '../../../fpc/hooks/useFpcLetterhead';
import { useGetBuyerLedgerQuery } from '../../api/buyerFinanceApi';
import type { BuyerProfileDto } from '../../types/businessPartner.types';
import { formatBuyerDate } from '../../utils/buyerFinance';
import { BuyerLedgerTable } from './BuyerLedgerTable';
import '../../../../styles/print-document.css';

interface StatementFilterState {
  fromDate: string;
  toDate: string;
}

export interface BuyerAccountStatementTabProps {
  buyer: BuyerProfileDto;
}

export function BuyerAccountStatementTab({ buyer }: BuyerAccountStatementTabProps) {
  const [filters, setFilters] = useState<StatementFilterState>({ fromDate: '', toDate: '' });
  const [applied, setApplied] = useState<StatementFilterState>({ fromDate: '', toDate: '' });
  const letterhead = useFpcLetterhead();

  const { data: ledger, isLoading, isError } = useGetBuyerLedgerQuery({
    buyerId: buyer.id,
    from: applied.fromDate || undefined,
    to: applied.toDate || undefined,
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="profile-stack">
      <ProfileSectionCard
        title="Statement period"
        description="Choose a date range and generate a printable account statement."
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44">
            <FormField label="From date">
              <Input
                type="date"
                value={filters.fromDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, fromDate: e.target.value }))}
              />
            </FormField>
          </div>
          <div className="w-44">
            <FormField label="To date">
              <Input
                type="date"
                value={filters.toDate}
                onChange={(e) => setFilters((prev) => ({ ...prev, toDate: e.target.value }))}
              />
            </FormField>
          </div>
          <Button type="button" variant="primary" onClick={() => setApplied(filters)}>
            Generate statement
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              const empty = { fromDate: '', toDate: '' };
              setFilters(empty);
              setApplied(empty);
            }}
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handlePrint}
          >
            Download PDF
          </Button>
          <Button
            type="button"
            variant="primary"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={handlePrint}
          >
            Print
          </Button>
        </div>
      </ProfileSectionCard>

      {isError && <Alert tone="danger">Unable to load account statement.</Alert>}

      <PrintPortal>
        <div className="rounded-xl border border-default bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-default pb-4">
            <div>
              <h2 className="text-lg font-bold text-brand">
                {letterhead.fpcName || 'Farmer Producer Company'}
              </h2>
              <p className="text-xs text-secondary">{letterhead.addressLines.join(', ')}</p>
              {letterhead.contactLine && (
                <p className="text-xs text-secondary">{letterhead.contactLine}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-base font-bold uppercase tracking-wide text-brand">
                Buyer Account Statement
              </p>
              <p className="text-xs text-secondary">
                {buyer.partner.businessName} · {buyer.buyerCode} · INR
              </p>
              <p className="text-xs text-secondary">
                Period:{' '}
                {applied.fromDate ? formatBuyerDate(applied.fromDate) : 'Earliest'} to{' '}
                {applied.toDate ? formatBuyerDate(applied.toDate) : 'Today'}
              </p>
            </div>
          </div>

          <BuyerLedgerTable
            entries={ledger?.entries ?? []}
            isLoading={isLoading}
            isError={isError}
            mode="ledger"
          />

          <div className="flex justify-end border-t border-default pt-3 text-sm">
            <span className="text-secondary mr-3">Closing balance:</span>
            <strong className="text-brand">
              <MoneyValue amount={ledger?.closingBalance ?? 0} />
            </strong>
          </div>
        </div>
      </PrintPortal>
    </div>
  );
}
