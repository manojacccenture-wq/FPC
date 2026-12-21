import React, { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CircleDollarSign,
  CreditCard,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  MoneyValue,
  PageHeader,
  ProfileHeader,
  ProfilePageLayout,
  ProfileTabs,
  StatCard,
  StatCardGrid,
  StatusBadge,
} from '../../../../../shared/components';
import { useGetBuyerByIdQuery } from '../../../../../features/business-partners/api/businessPartnersApi';
import {
  useGetBuyerLedgerQuery,
  useGetBuyerOutstandingDuesQuery,
  useGetBuyerOverviewQuery,
} from '../../../../../features/business-partners/api/buyerFinanceApi';
import {
  DEFAULT_BUYER_LEDGER_FILTERS,
  type BuyerLedgerFilters,
} from '../../../../../features/business-partners/constants/buyerFinance.constants';
import type { BuyerOutstandingInvoiceDto } from '../../../../../features/business-partners/types/businessPartner.types';
import { getInitials } from '../../../../../features/business-partners/utils/buyerFinance';
import { BuyerOverviewTab } from '../../../../../features/business-partners/components/buyer-profile/BuyerOverviewTab';
import { BuyerTransactionsTab } from '../../../../../features/business-partners/components/buyer-profile/BuyerTransactionsTab';
import { BuyerLedgerTab } from '../../../../../features/business-partners/components/buyer-profile/BuyerLedgerTab';
import { BuyerOutstandingDuesTab } from '../../../../../features/business-partners/components/buyer-profile/BuyerOutstandingDuesTab';
import { BuyerAccountStatementTab } from '../../../../../features/business-partners/components/buyer-profile/BuyerAccountStatementTab';
import { BuyerPaymentModal } from '../../../../../features/business-partners/components/buyer-profile/BuyerPaymentModal';

type BuyerProfileTab = 'overview' | 'transactions' | 'ledger' | 'outstanding' | 'statement';

const VALID_TABS: BuyerProfileTab[] = [
  'overview',
  'transactions',
  'ledger',
  'outstanding',
  'statement',
];

const TAB_ITEMS = [
  { key: 'overview' as const, label: 'Overview' },
  { key: 'transactions' as const, label: 'Transactions' },
  { key: 'ledger' as const, label: 'Account ledger' },
  { key: 'outstanding' as const, label: 'Outstanding dues' },
  { key: 'statement' as const, label: 'Account statement' },
];

interface BuyerProfilePageProps {
  readOnly?: boolean;
  basePath?: string;
}

export const BuyerProfilePage: React.FC<BuyerProfilePageProps> = ({
  readOnly = false,
  basePath = '/fpc/buyers',
}) => {
  const navigate = useNavigate();
  const { buyerId = '' } = useParams<{ buyerId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') as BuyerProfileTab | null;
  const activeTab: BuyerProfileTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview';
  const setTab = (next: BuyerProfileTab) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      updated.set('tab', next);
      return updated;
    });
  };

  const [ledgerFilters, setLedgerFilters] = useState<BuyerLedgerFilters>(
    DEFAULT_BUYER_LEDGER_FILTERS
  );
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    targetInvoice: BuyerOutstandingInvoiceDto | null;
  }>({ open: false, targetInvoice: null });
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; message: string } | null>(
    null
  );

  const { data: buyer, isLoading, isError } = useGetBuyerByIdQuery(buyerId, { skip: !buyerId });
  const { data: overview } = useGetBuyerOverviewQuery(buyerId, { skip: !buyerId });
  const {
    data: ledger,
    isLoading: isLedgerLoading,
    isError: isLedgerError,
  } = useGetBuyerLedgerQuery(
    {
      buyerId,
      from: ledgerFilters.fromDate || undefined,
      to: ledgerFilters.toDate || undefined,
    },
    { skip: !buyerId || (activeTab !== 'ledger' && activeTab !== 'transactions') }
  );
  const {
    data: dues,
    isLoading: isDuesLoading,
    isError: isDuesError,
  } = useGetBuyerOutstandingDuesQuery(buyerId, {
    skip: !buyerId || activeTab !== 'outstanding',
  });

  if (isLoading) {
    return <div className="p-8 text-sm text-secondary">Loading buyer profile...</div>;
  }

  if (isError || !buyer) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate(basePath)}>
          Back to all records
        </Button>
        <Alert tone="danger" title="Buyer not found">
          The requested buyer could not be found or you do not have access to it.
        </Alert>
      </div>
    );
  }

  const openBalance = overview?.openBalance ?? 0;
  const creditLimit = overview?.creditLimit ?? buyer.creditLimit ?? 0;
  const creditUsedPct = overview?.creditUtilizationPercent ?? 0;

  const updateLedgerFilter = <K extends keyof BuyerLedgerFilters>(
    key: K,
    value: BuyerLedgerFilters[K]
  ) => {
    setLedgerFilters((prev) => ({ ...prev, [key]: value }));
  };

  const tabsNode = (
    <ProfileTabs<BuyerProfileTab>
      ariaLabel="Buyer profile sections"
      dataTourPrefix="buyer-profile"
      activeKey={activeTab}
      onChange={setTab}
      items={TAB_ITEMS}
    />
  );

  const openPaymentModal = (targetInvoice: BuyerOutstandingInvoiceDto | null = null) => {
    setPaymentModal({ open: true, targetInvoice });
  };

  const handleProduceSale = () => {
    navigate(`/fpc/sales/orders/new?buyerId=${encodeURIComponent(buyer.id)}`);
  };

  return (
    <>
      <ProfilePageLayout
        header={
          activeTab === 'overview' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<ArrowLeft className="h-4 w-4" />}
                  onClick={() => navigate(basePath)}
                >
                  Back to all records
                </Button>
                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Plus className="h-4 w-4" />}
                      onClick={handleProduceSale}
                    >
                      Produce sale
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={openBalance <= 0}
                      data-tour="buyer-record-payment"
                      onClick={() => openPaymentModal(null)}
                    >
                      Record payment
                    </Button>
                  </div>
                )}
              </div>

              <ProfileHeader
                avatarLabel={getInitials(buyer.partner.businessName)}
                title={buyer.partner.businessName}
                subtitle={`${buyer.partner.contactPerson || '—'} · ${buyer.partner.district || '—'}, ${buyer.partner.state || '—'}`}
                badges={
                  <>
                    <Badge variant="neutral">{buyer.buyerCode}</Badge>
                    <Badge variant="info">{buyer.buyerType}</Badge>
                    <StatusBadge status={buyer.status} />
                  </>
                }
                actions={
                  !readOnly ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`${basePath}/${buyer.id}/edit`)}
                    >
                      Edit buyer
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <PageHeader
              eyebrow="Buyer Profile"
              title={
                activeTab === 'ledger'
                  ? 'Account ledger'
                  : activeTab === 'outstanding'
                    ? 'Outstanding dues'
                    : activeTab === 'statement'
                      ? 'Account statement'
                      : 'Transactions'
              }
              description={`${buyer.partner.businessName} · ${buyer.buyerCode}`}
              actions={
                <>
                  <Button type="button" variant="secondary" onClick={() => setTab('overview')}>
                    Buyer overview
                  </Button>
                  {!readOnly && (
                    <Button
                      type="button"
                      variant="primary"
                      disabled={openBalance <= 0}
                      onClick={() => openPaymentModal(null)}
                    >
                      Record payment
                    </Button>
                  )}
                </>
              }
            />
          )
        }
        notice={feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}
        metrics={
          activeTab === 'overview' ? (
            <StatCardGrid columns={4}>
              <StatCard
                label="Open balance"
                value={<MoneyValue amount={openBalance} />}
                hint="Outstanding receivable"
                icon={<CircleDollarSign className="h-4 w-4" />}
                tone={openBalance > 0 ? 'warning' : 'success'}
              />
              <StatCard
                label="Credit limit"
                value={<MoneyValue amount={creditLimit} />}
                hint="Approved credit facility"
                icon={<CreditCard className="h-4 w-4" />}
              />
              <StatCard
                label="Credit utilisation"
                value={`${creditUsedPct.toFixed(1)}%`}
                hint={
                  <>
                    Used <MoneyValue amount={openBalance} /> of <MoneyValue amount={creditLimit} />
                  </>
                }
                icon={<TrendingUp className="h-4 w-4" />}
                tone={creditUsedPct > 90 ? 'danger' : creditUsedPct > 70 ? 'warning' : 'default'}
              />
              <StatCard
                label="Payment terms"
                value={`${buyer.paymentTermsDays} days`}
                hint="Invoice due basis"
                icon={<CalendarClock className="h-4 w-4" />}
              />
            </StatCardGrid>
          ) : undefined
        }
        tabs={tabsNode}
      >
        {activeTab === 'overview' && (
          <BuyerOverviewTab
            buyer={buyer}
            overview={overview}
            readOnly={readOnly}
            onViewAllTransactions={() => setTab('transactions')}
            onViewOutstanding={() => setTab('outstanding')}
            onViewLedger={() => setTab('ledger')}
          />
        )}

        {activeTab === 'transactions' && (
          <BuyerTransactionsTab
            ledger={ledger}
            isLoading={isLedgerLoading}
            isError={isLedgerError}
            filters={ledgerFilters}
            onUpdateFilter={updateLedgerFilter}
            onResetFilters={() => setLedgerFilters(DEFAULT_BUYER_LEDGER_FILTERS)}
          />
        )}

        {activeTab === 'ledger' && (
          <div data-tour="buyer-ledger-content">
            <BuyerLedgerTab
              ledger={ledger}
              isLoading={isLedgerLoading}
              isError={isLedgerError}
              filters={ledgerFilters}
              onUpdateFilter={updateLedgerFilter}
              onResetFilters={() => setLedgerFilters(DEFAULT_BUYER_LEDGER_FILTERS)}
            />
          </div>
        )}

        {activeTab === 'outstanding' && (
          <BuyerOutstandingDuesTab
            dues={dues}
            creditLimit={creditLimit}
            isLoading={isDuesLoading}
            isError={isDuesError}
            readOnly={readOnly}
            onApplyPayment={(invoice) => openPaymentModal(invoice)}
          />
        )}

        {activeTab === 'statement' && <BuyerAccountStatementTab buyer={buyer} />}
      </ProfilePageLayout>

      {paymentModal.open && (
        <BuyerPaymentModal
          key={paymentModal.targetInvoice?.salesOrderId ?? 'fifo'}
          isOpen={paymentModal.open}
          buyerId={buyer.id}
          buyerName={buyer.partner.businessName}
          openBalance={openBalance}
          targetInvoice={paymentModal.targetInvoice}
          onClose={() => setPaymentModal({ open: false, targetInvoice: null })}
          onSuccess={(message) => setFeedback({ tone: 'success', message })}
        />
      )}
    </>
  );
};

export const TsfBuyerProfilePage = BuyerProfilePage;
export default BuyerProfilePage;
