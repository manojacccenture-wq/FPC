import { useMemo, useState } from 'react';
import {
  Building2,
  CreditCard,
  Eye,
  FileText,
  ReceiptText,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  MoneyValue,
  ProfileDetailsGrid,
  ProfileSectionCard,
  ProgressBar,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../shared/components';
import { useRevealPartnerMobileMutation } from '../../api/businessPartnersApi';
import type {
  BuyerFinanceOverviewDto,
  BuyerLedgerEntryDto,
  BuyerProfileDto,
} from '../../types/businessPartner.types';
import { formatBuyerDate } from '../../utils/buyerFinance';

export interface BuyerOverviewTabProps {
  buyer: BuyerProfileDto;
  overview?: BuyerFinanceOverviewDto;
  readOnly: boolean;
  onViewAllTransactions: () => void;
  onViewOutstanding: () => void;
  onViewLedger: () => void;
}

export function BuyerOverviewTab({
  buyer,
  overview,
  readOnly,
  onViewAllTransactions,
  onViewOutstanding,
  onViewLedger,
}: BuyerOverviewTabProps) {
  const { partner } = buyer;
  const [revealedMobile, setRevealedMobile] = useState<string | null>(null);
  const [revealMobile, { isLoading: isRevealing }] = useRevealPartnerMobileMutation();

  const openBalance = overview?.openBalance ?? 0;
  const creditLimit = overview?.creditLimit ?? buyer.creditLimit ?? 0;
  const creditUsedPct = Math.min(100, Math.max(0, overview?.creditUtilizationPercent ?? 0));
  const availableCredit = Math.max(0, creditLimit - openBalance);

  const handleRevealMobile = async () => {
    try {
      const res = await revealMobile({ partnerId: partner.id, reason: 'Buyer profile overview verification' }).unwrap();
      setRevealedMobile(res.mobileNumber);
    } catch {
      // Keep masked value if reveal fails
    }
  };

  const activityColumns = useMemo<TableColumn<BuyerLedgerEntryDto>[]>(
    () => [
      { id: 'date', header: 'Date', tone: 'secondary', cell: (e) => formatBuyerDate(e.entryDate) },
      { id: 'ref', header: 'Reference', tone: 'strong', cell: (e) => e.referenceNumber || '—' },
      { id: 'desc', header: 'Activity', cell: (e) => e.description },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (e) => (
          <MoneyValue amount={e.entryType === 'Debit' ? e.debitAmount : e.creditAmount} />
        ),
      },
      {
        id: 'action',
        header: 'Action',
        align: 'right',
        cell: (e) => (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={e.entryType === 'Debit' ? onViewOutstanding : onViewLedger}
          >
            {e.entryType === 'Debit' ? 'View dues' : 'View ledger'}
          </Button>
        ),
      },
    ],
    [onViewLedger, onViewOutstanding]
  );

  return (
    <div className="profile-stack">
      {openBalance > 0 && (
        <Alert tone="warning" title="Deletion blocked by open balance">
          This buyer has an outstanding receivable balance of{' '}
          <strong>
            <MoneyValue amount={openBalance} />
          </strong>
          . Clear all open dues before deleting this buyer record.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column */}
        <div className="space-y-5 lg:col-span-7">
          <ProfileSectionCard
            title="Business & contact details"
            description="Registered buyer identity, tax identifiers and contact details."
            icon={<Building2 className="h-4 w-4" />}
          >
            <ProfileDetailsGrid
              columns={2}
              items={[
                { label: 'Record ID', value: buyer.buyerCode },
                { label: 'Buyer type', value: buyer.buyerType },
                { label: 'GSTIN', value: partner.gstin || '—' },
                { label: 'PAN', value: partner.pan || '—' },
                { label: 'Contact person', value: partner.contactPerson || '—' },
                {
                  label: 'Mobile',
                  value: (
                    <span className="inline-flex items-center gap-2">
                      <span>{revealedMobile ?? partner.maskedMobileNumber ?? '—'}</span>
                      {!readOnly && !revealedMobile && partner.maskedMobileNumber && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={isRevealing}
                          leftIcon={<Eye className="h-3.5 w-3.5" />}
                          onClick={handleRevealMobile}
                        >
                          Reveal
                        </Button>
                      )}
                    </span>
                  ),
                },
                { label: 'District & State', value: `${partner.district || '—'}, ${partner.state || '—'}` },
                { label: 'PIN code', value: partner.pinCode || '—' },
                { label: 'Address', value: partner.address || '—' },
              ]}
            />
          </ProfileSectionCard>

          <ProfileSectionCard
            title="Recent sale"
            description="Latest submitted outward produce sale for this buyer."
            icon={<ReceiptText className="h-4 w-4" />}
          >
            {!overview?.recentSale ? (
              <p className="text-sm text-secondary">No sales orders recorded for this buyer yet.</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-primary">
                      {overview.recentSale.orderNumber}
                    </p>
                    <p className="text-xs text-secondary">
                      Order date: {formatBuyerDate(overview.recentSale.orderDate)} · Due:{' '}
                      {formatBuyerDate(overview.recentSale.dueDate)}
                    </p>
                  </div>
                  <StatusBadge status={overview.recentSale.status} />
                </div>
                <ProfileDetailsGrid
                  columns={3}
                  items={[
                    { label: 'Order total', value: <MoneyValue amount={overview.recentSale.grandTotalAmount} /> },
                    { label: 'Received', value: <MoneyValue amount={overview.recentSale.receivedAmount} /> },
                    { label: 'Outstanding', value: <MoneyValue amount={overview.recentSale.outstandingAmount} /> },
                  ]}
                />
              </div>
            )}
          </ProfileSectionCard>
        </div>

        {/* Right column */}
        <div className="space-y-5 lg:col-span-5">
          <ProfileSectionCard
            title="Credit utilisation"
            description="Open receivable balance relative to approved credit limit."
            icon={<TrendingUp className="h-4 w-4" />}
          >
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold tabular-nums text-primary">
                  {creditUsedPct.toFixed(1)}%
                </span>
                <span className="text-xs text-secondary">
                  of <MoneyValue amount={creditLimit} />
                </span>
              </div>
              <ProgressBar percent={creditUsedPct} />
              <div className="flex justify-between text-xs text-secondary">
                <span>
                  Used: <strong className="text-primary"><MoneyValue amount={openBalance} /></strong>
                </span>
                <span>
                  Available: <strong className="text-primary"><MoneyValue amount={availableCredit} /></strong>
                </span>
              </div>
            </div>
          </ProfileSectionCard>

          <ProfileSectionCard
            title="Collection summary"
            description="Total invoiced and collected across all orders."
            icon={<CreditCard className="h-4 w-4" />}
          >
            <ProfileDetailsGrid
              columns={2}
              items={[
                { label: 'Total invoiced', value: <MoneyValue amount={overview?.totalInvoiced ?? 0} /> },
                { label: 'Total paid', value: <MoneyValue amount={overview?.totalPaid ?? 0} /> },
                { label: 'Open invoices', value: overview?.openInvoicesCount ?? 0 },
                { label: 'Overdue invoices', value: overview?.overdueInvoicesCount ?? 0 },
                {
                  label: 'Last payment',
                  value: overview?.lastPaymentDate
                    ? `${formatBuyerDate(overview.lastPaymentDate)} (${overview.lastPaymentAmount ?? 0})`
                    : 'No payments yet',
                },
              ]}
            />
          </ProfileSectionCard>

          <ProfileSectionCard
            title="Documents"
            description="Attached business partner documents."
            icon={<FileText className="h-4 w-4" />}
          >
            {!partner.documents || partner.documents.length === 0 ? (
              <p className="text-sm text-secondary">No documents uploaded yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {partner.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border border-default px-3 py-2"
                  >
                    <span className="truncate font-medium text-primary">
                      {doc.documentType || doc.fileName}
                    </span>
                    <Badge variant="neutral">{doc.fileName}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </ProfileSectionCard>
        </div>
      </div>

      <ProfileSectionCard
        title="Recent account activity"
        description="Latest invoice debits and payment credits."
        icon={<ShieldAlert className="h-4 w-4" />}
        actions={
          <Button type="button" variant="secondary" size="sm" onClick={onViewAllTransactions}>
            View all transactions
          </Button>
        }
      >
        <Table
          ariaLabel="Recent buyer account activity"
          data={overview?.recentActivity ?? []}
          columns={activityColumns}
          getRowKey={(e) => e.id}
          emptyState={<p className="text-sm text-secondary">No account activity recorded yet.</p>}
        />
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Credit & commercial terms"
        description="Approved commercial governance settings for this buyer."
      >
        <ProfileDetailsGrid
          columns={3}
          items={[
            { label: 'Credit limit', value: <MoneyValue amount={buyer.creditLimit} /> },
            { label: 'Payment terms', value: `${buyer.paymentTermsDays} days` },
            { label: 'Business status', value: <StatusBadge status={buyer.status} /> },
            { label: 'Open balance', value: <MoneyValue amount={openBalance} /> },
            { label: 'Available credit', value: <MoneyValue amount={availableCredit} /> },
            { label: 'Buyer code', value: buyer.buyerCode },
          ]}
        />
      </ProfileSectionCard>
    </div>
  );
}
