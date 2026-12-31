import {
  Alert,
  Button,
  FormField,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type { FarmerBankAccountSummaryDto } from '../../types/procurement.types';

const WITHDRAWAL_PRESETS = [500, 1000, 2500, 5000];

export interface WithdrawalFormState {
  bankAccountId: string;
  amount: string;
}

export interface RejectDialogState {
  id: string | null;
  reason: string;
}

export interface MarkPaidDialogState {
  id: string | null;
  utr: string;
}

export interface FarmerWithdrawalModalsProps {
  availableBalance: number;
  bankAccounts: ReadonlyArray<FarmerBankAccountSummaryDto>;
  createOpen: boolean;
  onCloseCreate: () => void;
  withdrawalForm: WithdrawalFormState;
  onUpdateWithdrawalForm: <K extends keyof WithdrawalFormState>(
    key: K,
    value: WithdrawalFormState[K]
  ) => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  isCreating: boolean;
  rejectDialog: RejectDialogState;
  onCloseReject: () => void;
  onChangeRejectReason: (reason: string) => void;
  onSubmitReject: (e: React.FormEvent) => void;
  paidDialog: MarkPaidDialogState;
  onClosePaid: () => void;
  onChangePaidUtr: (utr: string) => void;
  onSubmitPaid: (e: React.FormEvent) => void;
}

export function FarmerWithdrawalModals({
  availableBalance,
  bankAccounts,
  createOpen,
  onCloseCreate,
  withdrawalForm,
  onUpdateWithdrawalForm,
  onSubmitCreate,
  isCreating,
  rejectDialog,
  onCloseReject,
  onChangeRejectReason,
  onSubmitReject,
  paidDialog,
  onClosePaid,
  onChangePaidUtr,
  onSubmitPaid,
}: FarmerWithdrawalModalsProps) {
  return (
    <>
      <Modal
        isOpen={createOpen}
        onClose={onCloseCreate}
        title="New withdrawal request"
        size="md"
      >
        <form onSubmit={onSubmitCreate} className="space-y-4">
          <Alert tone="info">
            Withdrawals are transferred exclusively via <strong>Bank Transfer</strong> to a registered bank account. Available balance:{' '}
            <strong>{formatIndianCurrency(availableBalance)}</strong>.
          </Alert>
          <FormField label="Registered bank account" required>
            <Select
              value={withdrawalForm.bankAccountId}
              onChange={(e) => onUpdateWithdrawalForm('bankAccountId', e.target.value)}
              options={[
                { value: '', label: 'Select bank account...' },
                ...bankAccounts.map((a) => ({
                  value: a.id,
                  label: `${a.bankName} · ${a.maskedAccountNumber}`,
                })),
              ]}
            />
          </FormField>
          <FormField label="Withdrawal amount (₹)" required>
            <Input
              type="number"
              min="1"
              step="0.01"
              value={withdrawalForm.amount}
              onChange={(e) => onUpdateWithdrawalForm('amount', e.target.value)}
              placeholder="Enter amount"
            />
          </FormField>
          <div className="flex flex-wrap gap-2">
            {WITHDRAWAL_PRESETS.map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onUpdateWithdrawalForm('amount', String(preset))}
              >
                {formatIndianCurrency(preset, { stripZeroDecimals: true })}
              </Button>
            ))}
            {availableBalance > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onUpdateWithdrawalForm('amount', String(availableBalance))}
              >
                Full available
              </Button>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCloseCreate}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isCreating}>
              {isCreating ? 'Submitting...' : 'Submit request'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(rejectDialog.id)}
        onClose={onCloseReject}
        title="Reject withdrawal request"
        size="md"
      >
        <form onSubmit={onSubmitReject} className="space-y-4">
          <FormField label="Rejection reason" required>
            <Textarea
              rows={3}
              value={rejectDialog.reason}
              onChange={(e) => onChangeRejectReason(e.target.value)}
              placeholder="Reason for rejecting this withdrawal request..."
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onCloseReject}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive">
              Confirm reject
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(paidDialog.id)}
        onClose={onClosePaid}
        title="Mark withdrawal as paid"
        size="md"
      >
        <form onSubmit={onSubmitPaid} className="space-y-4">
          <FormField label="Bank UTR / Reference number" required>
            <Input
              value={paidDialog.utr}
              onChange={(e) => onChangePaidUtr(e.target.value)}
              placeholder="Enter UTR reference number"
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClosePaid}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Confirm paid
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
