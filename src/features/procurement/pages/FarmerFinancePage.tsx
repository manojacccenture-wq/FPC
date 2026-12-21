import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  MoneyValue,
  PageHeader,
  ProfilePageLayout,
  ProfileTabs,
  StatCard,
  StatCardGrid,
} from '../../../shared/components';
import { useGetFarmerDetailByIdQuery } from '../../farmers/api/farmersApi';
import {
  useApproveWithdrawalRequestMutation,
  useCreateWithdrawalRequestMutation,
  useGetFarmerBalanceSummaryQuery,
  useGetFarmerBankAccountsQuery,
  useGetFarmerLedgerQuery,
  useGetFarmerWithdrawalsQuery,
  useGetPurchaseVouchersQuery,
  useMarkWithdrawalPaidMutation,
  useRejectWithdrawalRequestMutation,
} from '../api/procurementApi';
import type { FeedbackState, WithdrawalRequestDto } from '../types/procurement.types';
import { FarmerProfileOverviewTab } from '../components/farmer-finance/FarmerProfileOverviewTab';
import { FarmerTransactionsTab } from '../components/farmer-finance/FarmerTransactionsTab';
import {
  FarmerLedgerTab,
  type LedgerDateFilters,
} from '../components/farmer-finance/FarmerLedgerTab';
import { FarmerWithdrawalsTab } from '../components/farmer-finance/FarmerWithdrawalsTab';
import { FarmerBankAccountsTab } from '../components/farmer-finance/FarmerBankAccountsTab';
import {
  FarmerWithdrawalModals,
  type MarkPaidDialogState,
  type RejectDialogState,
  type WithdrawalFormState,
} from '../components/farmer-finance/FarmerWithdrawalModals';

type FinanceTab = 'overview' | 'transactions' | 'ledger' | 'withdrawals' | 'bankAccounts';

const DEFAULT_LEDGER_FILTERS: LedgerDateFilters = { fromDate: '', toDate: '' };
const DEFAULT_WITHDRAWAL_FORM: WithdrawalFormState = { bankAccountId: '', amount: '' };
const DEFAULT_REJECT_DIALOG: RejectDialogState = { id: null, reason: '' };
const DEFAULT_PAID_DIALOG: MarkPaidDialogState = { id: null, utr: '' };

export function FarmerFinancePage() {
  const { farmerId = '' } = useParams<{ farmerId: string }>();
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [ledgerFilters, setLedgerFilters] = useState<LedgerDateFilters>(DEFAULT_LEDGER_FILTERS);
  const [createOpen, setCreateOpen] = useState(false);
  const [withdrawalForm, setWithdrawalForm] = useState<WithdrawalFormState>(DEFAULT_WITHDRAWAL_FORM);
  const [rejectDialog, setRejectDialog] = useState<RejectDialogState>(DEFAULT_REJECT_DIALOG);
  const [paidDialog, setPaidDialog] = useState<MarkPaidDialogState>(DEFAULT_PAID_DIALOG);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const updateLedgerFilter = <K extends keyof LedgerDateFilters>(
    key: K,
    value: LedgerDateFilters[K]
  ) => {
    setLedgerFilters((prev) => ({ ...prev, [key]: value }));
  };

  const updateWithdrawalForm = <K extends keyof WithdrawalFormState>(
    key: K,
    value: WithdrawalFormState[K]
  ) => {
    setWithdrawalForm((prev) => ({ ...prev, [key]: value }));
  };

  const { data: farmerDetail, isLoading: isFarmerLoading } = useGetFarmerDetailByIdQuery(
    farmerId,
    { skip: !farmerId }
  );
  const { data: balance } = useGetFarmerBalanceSummaryQuery(farmerId, { skip: !farmerId });
  const { data: vouchersPage } = useGetPurchaseVouchersQuery(
    { farmerId, pageNumber: 1, pageSize: 100 },
    { skip: !farmerId }
  );
  const { data: ledger = [] } = useGetFarmerLedgerQuery(
    {
      farmerId,
      from: ledgerFilters.fromDate || undefined,
      to: ledgerFilters.toDate || undefined,
    },
    { skip: !farmerId }
  );
  const { data: withdrawals = [] } = useGetFarmerWithdrawalsQuery(farmerId, {
    skip: !farmerId,
  });
  const { data: bankAccounts = [] } = useGetFarmerBankAccountsQuery(farmerId, {
    skip: !farmerId,
  });

  const [createWithdrawal, { isLoading: isCreating }] = useCreateWithdrawalRequestMutation();
  const [approveWithdrawal] = useApproveWithdrawalRequestMutation();
  const [rejectWithdrawal] = useRejectWithdrawalRequestMutation();
  const [markPaid] = useMarkWithdrawalPaidMutation();

  const handleCreateWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const numAmount = Number(withdrawalForm.amount);
    if (!withdrawalForm.bankAccountId) {
      setFeedback({ tone: 'danger', message: 'Select a registered bank account.' });
      return;
    }
    if (!numAmount || numAmount <= 0) {
      setFeedback({ tone: 'danger', message: 'Withdrawal amount must be greater than zero.' });
      return;
    }
    try {
      await createWithdrawal({
        farmerId,
        farmerBankAccountId: withdrawalForm.bankAccountId,
        amount: numAmount,
      }).unwrap();
      setCreateOpen(false);
      setWithdrawalForm(DEFAULT_WITHDRAWAL_FORM);
      setFeedback({
        tone: 'success',
        message: 'Withdrawal request submitted and amount placed on hold.',
      });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message:
          (err as { data?: { message?: string } })?.data?.message ??
          'Failed to create withdrawal request.',
      });
    }
  };

  const handleApproveWithdrawal = async (w: WithdrawalRequestDto) => {
    setFeedback(null);
    try {
      await approveWithdrawal(w.id).unwrap();
      setFeedback({ tone: 'success', message: `Approved withdrawal ${w.requestNumber}.` });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message:
          (err as { data?: { message?: string } })?.data?.message ??
          'Failed to approve withdrawal.',
      });
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectDialog.id) return;
    setFeedback(null);
    try {
      await rejectWithdrawal({
        id: rejectDialog.id,
        reason: rejectDialog.reason.trim(),
      }).unwrap();
      setRejectDialog(DEFAULT_REJECT_DIALOG);
      setFeedback({ tone: 'success', message: 'Withdrawal rejected and hold released.' });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message:
          (err as { data?: { message?: string } })?.data?.message ??
          'Failed to reject withdrawal.',
      });
    }
  };

  const handleMarkPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paidDialog.id) return;
    setFeedback(null);
    try {
      await markPaid({
        id: paidDialog.id,
        utrReferenceNumber: paidDialog.utr.trim(),
      }).unwrap();
      setPaidDialog(DEFAULT_PAID_DIALOG);
      setFeedback({
        tone: 'success',
        message: 'Withdrawal marked as paid and debit posted to ledger.',
      });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message:
          (err as { data?: { message?: string } })?.data?.message ?? 'Failed to mark paid.',
      });
    }
  };

  return (
    <ProfilePageLayout
      header={
        <PageHeader
          eyebrow="Individual Record"
          title="Farmer individual overview"
          description={`${balance?.farmerFullName ?? farmerDetail?.fullName ?? 'Farmer Account'} · ${balance?.farmerMemberCode ?? farmerDetail?.memberCode ?? farmerId}`}
          actions={
            <>
              <Link to={`/fpc/farmers/${farmerId}/acknowledgement`}>
                <Button variant="secondary">View registration A4</Button>
              </Link>
              <Link to={`/fpc/procurement/new?farmerId=${encodeURIComponent(farmerId)}`}>
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                  New Purchase
                </Button>
              </Link>
              <Button variant="outline" data-tour="farmer-new-withdrawal" onClick={() => setCreateOpen(true)}>
                New withdrawal request
              </Button>
            </>
          }
        />
      }
      notice={feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}
      metrics={
        <StatCardGrid columns={5}>
          <StatCard label="Posted balance" value={<MoneyValue amount={balance?.postedBalance ?? 0} />} />
          <StatCard
            label="Active holds"
            value={<MoneyValue amount={balance?.activeHolds ?? 0} />}
            valueClassName="text-amber-700"
          />
          <StatCard
            label="Available balance"
            value={<MoneyValue amount={balance?.availableBalance ?? 0} />}
            valueClassName="text-brand"
          />
          <StatCard label="Approved purchases" value={balance?.approvedPurchasesCount ?? 0} />
          <StatCard label="Pending settlements" value={balance?.pendingSettlementsCount ?? 0} />
        </StatCardGrid>
      }
      tabs={
        <ProfileTabs<FinanceTab>
          ariaLabel="Farmer finance sections"
          dataTourPrefix="farmer-finance"
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'overview', label: 'Profile' },
            { key: 'transactions', label: 'Transactions' },
            { key: 'ledger', label: 'Account ledger' },
            { key: 'withdrawals', label: 'Withdrawals' },
            { key: 'bankAccounts', label: 'Bank accounts' },
          ]}
        />
      }
    >
      {tab === 'overview' && (
        isFarmerLoading ? (
          <Card className="p-8 text-center text-sm text-secondary">
            Loading farmer profile...
          </Card>
        ) : farmerDetail ? (
          <FarmerProfileOverviewTab farmer={farmerDetail} bankAccounts={bankAccounts} />
        ) : (
          <Alert tone="danger">Farmer record could not be loaded for this ID.</Alert>
        )
      )}

      {tab === 'transactions' && <FarmerTransactionsTab vouchers={vouchersPage?.items ?? []} />}

      {tab === 'ledger' && (
        <FarmerLedgerTab
          ledger={ledger}
          postedBalance={balance?.postedBalance ?? 0}
          filters={ledgerFilters}
          onUpdateFilter={updateLedgerFilter}
          onResetFilters={() => setLedgerFilters(DEFAULT_LEDGER_FILTERS)}
        />
      )}

      {tab === 'withdrawals' && (
        <FarmerWithdrawalsTab
          withdrawals={withdrawals}
          onApprove={handleApproveWithdrawal}
          onOpenReject={(id) => setRejectDialog({ id, reason: '' })}
          onOpenMarkPaid={(id) => setPaidDialog({ id, utr: '' })}
        />
      )}

      {tab === 'bankAccounts' && (
        <FarmerBankAccountsTab
          bankAccounts={bankAccounts}
          onUseForWithdrawal={(bankAccountId) => {
            setWithdrawalForm((prev) => ({ ...prev, bankAccountId }));
            setCreateOpen(true);
          }}
        />
      )}

      <FarmerWithdrawalModals
        availableBalance={balance?.availableBalance ?? 0}
        bankAccounts={bankAccounts}
        createOpen={createOpen}
        onCloseCreate={() => setCreateOpen(false)}
        withdrawalForm={withdrawalForm}
        onUpdateWithdrawalForm={updateWithdrawalForm}
        onSubmitCreate={handleCreateWithdrawal}
        isCreating={isCreating}
        rejectDialog={rejectDialog}
        onCloseReject={() => setRejectDialog(DEFAULT_REJECT_DIALOG)}
        onChangeRejectReason={(reason) =>
          setRejectDialog((prev) => ({ ...prev, reason }))
        }
        onSubmitReject={handleReject}
        paidDialog={paidDialog}
        onClosePaid={() => setPaidDialog(DEFAULT_PAID_DIALOG)}
        onChangePaidUtr={(utr) => setPaidDialog((prev) => ({ ...prev, utr }))}
        onSubmitPaid={handleMarkPaid}
      />
    </ProfilePageLayout>
  );
}

export default FarmerFinancePage;
