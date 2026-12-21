import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  MoneyValue,
  PageHeader,
  StatusBadge,
  TabNav,
  Table,
  type TableColumn,
} from '../../../shared/components';
import {
  useApprovePurchaseVoucherMutation,
  useGetFarmerBankAccountsQuery,
  useGetPurchaseVoucherByIdQuery,
  useGetPurchaseVouchersQuery,
  useRejectPurchaseVoucherMutation,
  useSettlePurchaseVoucherMutation,
  useUploadSettlementProofMutation,
} from '../api/procurementApi';
import type {
  FeedbackState,
  PurchaseVoucherListItemDto,
} from '../types/procurement.types';
import { ProcurementStepTabs } from '../components/ProcurementStepTabs';
import { PurchaseReceiptCard } from '../components/PurchaseReceiptCard';
import { VoucherDetailsPanel } from '../components/approvals/VoucherDetailsPanel';
import { RejectVoucherModal } from '../components/approvals/RejectVoucherModal';
import {
  SettleVoucherModal,
  type SettleFormState,
} from '../components/approvals/SettleVoucherModal';

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'Submitted', label: 'Pending' },
  { key: 'Approved', label: 'Approved' },
  { key: 'Rejected', label: 'Rejected' },
] as const;

interface ProcurementQueueFilters {
  status: string;
  search: string;
}

const DEFAULT_QUEUE_FILTERS: ProcurementQueueFilters = {
  status: '',
  search: '',
};

const createDefaultSettleForm = (): SettleFormState => ({
  settlementDate: new Date().toISOString().slice(0, 10),
  utrReferenceNumber: '',
  farmerBankAccountId: '',
  proofFile: null,
});

export function ProcurementApprovalsPage() {
  const [filters, setFilters] = useState<ProcurementQueueFilters>(DEFAULT_QUEUE_FILTERS);
  const updateFilter = <K extends keyof ProcurementQueueFilters>(
    key: K,
    value: ProcurementQueueFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };
  const resetFilters = () => setFilters(DEFAULT_QUEUE_FILTERS);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [settleOpen, setSettleOpen] = useState(false);
  const [settleForm, setSettleForm] = useState<SettleFormState>(createDefaultSettleForm);
  const updateSettleForm = <K extends keyof SettleFormState>(
    key: K,
    value: SettleFormState[K]
  ) => {
    setSettleForm((prev) => ({ ...prev, [key]: value }));
  };
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const { data: vouchersPage, isLoading } = useGetPurchaseVouchersQuery({
    status: filters.status || undefined,
    search: filters.search.trim() || undefined,
    pageNumber: 1,
    pageSize: 50,
  });
  const vouchers = vouchersPage?.items ?? [];

  const activeId = selectedId ?? vouchers[0]?.id ?? null;
  const { data: selectedVoucher } = useGetPurchaseVoucherByIdQuery(activeId ?? '', {
    skip: !activeId,
  });
  const { data: farmerBankAccounts = [] } = useGetFarmerBankAccountsQuery(
    selectedVoucher?.farmerId ?? '',
    {
      skip: !selectedVoucher?.farmerId || selectedVoucher?.paymentMethod !== 'BankTransfer',
    }
  );

  const [approveVoucher, { isLoading: isApproving }] = useApprovePurchaseVoucherMutation();
  const [rejectVoucher, { isLoading: isRejecting }] = useRejectPurchaseVoucherMutation();
  const [uploadProof, { isLoading: isUploadingProof }] = useUploadSettlementProofMutation();
  const [settleVoucher, { isLoading: isSettling }] = useSettlePurchaseVoucherMutation();

  const queueColumns = useMemo<TableColumn<PurchaseVoucherListItemDto>[]>(
    () => [
      { id: 'voucher', header: 'Voucher', tone: 'strong', cell: (v) => v.voucherNumber || 'Draft' },
      {
        id: 'farmer',
        header: 'Farmer',
        cell: (v) => (
          <div>
            <div className="font-medium text-primary">{v.farmerName}</div>
            <div className="text-xs text-secondary">{v.farmerMemberCode}</div>
          </div>
        ),
      },
      { id: 'date', header: 'Date', tone: 'secondary', cell: (v) => v.purchaseDate },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        tone: 'medium',
        cell: (v) => <MoneyValue amount={v.grandTotalAmount} />,
      },
      { id: 'status', header: 'Status', cell: (v) => <StatusBadge status={v.status} /> },
    ],
    []
  );

  const handleApprove = async () => {
    if (!selectedVoucher) return;
    setFeedback(null);
    try {
      await approveVoucher(selectedVoucher.id).unwrap();
      setFeedback({
        tone: 'success',
        message: `Voucher ${selectedVoucher.voucherNumber} approved successfully.`,
      });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message: (err as { data?: { message?: string } })?.data?.message ?? 'Approval failed.',
      });
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVoucher) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5) {
      setFeedback({ tone: 'danger', message: 'Rejection reason must be at least 5 characters.' });
      return;
    }
    setFeedback(null);
    try {
      await rejectVoucher({ id: selectedVoucher.id, body: { reason: trimmed } }).unwrap();
      setRejectOpen(false);
      setRejectReason('');
      setFeedback({
        tone: 'success',
        message: `Voucher ${selectedVoucher.voucherNumber} rejected.`,
      });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message: (err as { data?: { message?: string } })?.data?.message ?? 'Rejection failed.',
      });
    }
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVoucher) return;
    setFeedback(null);

    if (selectedVoucher.paymentMethod === 'BankTransfer') {
      if (!settleForm.farmerBankAccountId.trim()) {
        setFeedback({
          tone: 'danger',
          message: 'Select a registered farmer bank account for bank transfer settlement.',
        });
        return;
      }
      if (!settleForm.utrReferenceNumber.trim() || !settleForm.proofFile) {
        setFeedback({
          tone: 'danger',
          message: 'UTR reference and payment proof file upload are mandatory for bank transfers.',
        });
        return;
      }
    }

    try {
      let proofStoragePublicId: string | null = null;
      let proofFileName: string | null = null;
      let proofContentType: string | null = null;

      if (selectedVoucher.paymentMethod === 'BankTransfer' && settleForm.proofFile) {
        const uploaded = await uploadProof({
          id: selectedVoucher.id,
          file: settleForm.proofFile,
        }).unwrap();
        proofStoragePublicId = uploaded.proofStoragePublicId;
        proofFileName = uploaded.proofFileName;
        proofContentType = uploaded.proofContentType;
      }

      await settleVoucher({
        id: selectedVoucher.id,
        body: {
          settlementDate: settleForm.settlementDate,
          amount: selectedVoucher.grandTotalAmount,
          farmerBankAccountId:
            selectedVoucher.paymentMethod === 'BankTransfer' &&
            settleForm.farmerBankAccountId.trim()
              ? settleForm.farmerBankAccountId.trim()
              : null,
          utrReferenceNumber:
            selectedVoucher.paymentMethod === 'BankTransfer'
              ? settleForm.utrReferenceNumber.trim()
              : null,
          proofStoragePublicId,
          proofFileName,
          proofContentType,
        },
      }).unwrap();
      setSettleOpen(false);
      setSettleForm((prev) => ({
        ...prev,
        utrReferenceNumber: '',
        proofFile: null,
      }));
      setFeedback({
        tone: 'success',
        message: `Settlement recorded for ${selectedVoucher.voucherNumber}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        tone: 'danger',
        message: (err as { data?: { message?: string } })?.data?.message ?? 'Settlement failed.',
      });
    }
  };

  const hasActiveFilters = Boolean(filters.status || filters.search.trim());

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business Operations"
        title="Produce Purchase Approvals"
        description="Review submitted purchase vouchers, approve stock postings, and record settlements."
        actions={
          <Link to="/fpc/procurement/new" data-tour="proc-new-btn">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              New Purchase
            </Button>
          </Link>
        }
      />

      <ProcurementStepTabs active="approvals" />

      {feedback && <Alert tone={feedback.tone}>{feedback.message}</Alert>}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4" data-tour="proc-filters">
        <TabNav
          ariaLabel="Filter vouchers by status"
          activeKey={filters.status}
          onChange={(nextStatus) => updateFilter('status', nextStatus)}
          items={STATUS_TABS}
        />
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="w-full sm:w-72">
            <Input
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search voucher # or farmer..."
            />
          </div>
          {hasActiveFilters && (
            <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
              Clear
            </Button>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="overflow-hidden p-4 lg:col-span-7" data-tour="proc-table">
          <Table
            ariaLabel="Purchase approval queue"
            data={vouchers}
            columns={queueColumns}
            getRowKey={(v) => v.id}
            isLoading={isLoading}
            onRowClick={(v) => setSelectedId(v.id)}
            rowClassName={(v) => (v.id === activeId ? 'bg-brand-soft/70' : '')}
            emptyState={
              <p className="text-sm text-secondary">No purchase vouchers found for this filter.</p>
            }
          />
        </Card>

        <VoucherDetailsPanel
          voucher={selectedVoucher}
          isApproving={isApproving}
          onApprove={handleApprove}
          onOpenReject={() => setRejectOpen(true)}
          onOpenSettle={() => setSettleOpen(true)}
          onOpenReceipt={() => setReceiptOpen(true)}
        />
      </div>

      <RejectVoucherModal
        isOpen={rejectOpen}
        reason={rejectReason}
        isRejecting={isRejecting}
        onClose={() => setRejectOpen(false)}
        onReasonChange={setRejectReason}
        onSubmit={handleReject}
      />

      <SettleVoucherModal
        isOpen={settleOpen}
        voucher={selectedVoucher}
        form={settleForm}
        farmerBankAccounts={farmerBankAccounts}
        isSettling={isSettling}
        isUploadingProof={isUploadingProof}
        onClose={() => setSettleOpen(false)}
        onChange={updateSettleForm}
        onSubmit={handleSettle}
      />

      <Modal
        isOpen={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        title="Produce Purchase Receipt"
        size="xl"
      >
        {selectedVoucher && (
          <PurchaseReceiptCard
            voucher={selectedVoucher}
            onClose={() => setReceiptOpen(false)}
          />
        )}
      </Modal>
    </div>
  );
}

export default ProcurementApprovalsPage;
