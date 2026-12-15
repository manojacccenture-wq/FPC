import { Button, FormField, Input, Modal, Select } from '../../../../shared/components';
import { formatIndianCurrency } from '../../../../shared/utils/money';
import type {
  FarmerBankAccountSummaryDto,
  PurchaseVoucherDetailDto,
} from '../../types/procurement.types';

export interface SettleFormState {
  settlementDate: string;
  utrReferenceNumber: string;
  farmerBankAccountId: string;
  proofFile: File | null;
}

interface SettleVoucherModalProps {
  isOpen: boolean;
  voucher: PurchaseVoucherDetailDto | undefined;
  form: SettleFormState;
  farmerBankAccounts: FarmerBankAccountSummaryDto[];
  isSettling: boolean;
  isUploadingProof: boolean;
  onClose: () => void;
  onChange: <K extends keyof SettleFormState>(key: K, value: SettleFormState[K]) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function SettleVoucherModal({
  isOpen,
  voucher,
  form,
  farmerBankAccounts,
  isSettling,
  isUploadingProof,
  onClose,
  onChange,
  onSubmit,
}: SettleVoucherModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Settle ${voucher?.voucherNumber ?? ''}`}
      size="md"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-secondary">
          Recording {voucher?.paymentMethod} settlement for{' '}
          <strong>{formatIndianCurrency(voucher?.grandTotalAmount ?? 0)}</strong>.
        </p>
        <FormField label="Settlement date" required>
          <Input
            type="date"
            value={form.settlementDate}
            onChange={(e) => onChange('settlementDate', e.target.value)}
          />
        </FormField>

        {voucher?.paymentMethod === 'BankTransfer' && (
          <>
            <FormField label="UTR / Reference number" required>
              <Input
                value={form.utrReferenceNumber}
                onChange={(e) => onChange('utrReferenceNumber', e.target.value)}
                placeholder="Enter bank UTR number"
              />
            </FormField>
            <FormField label="Farmer bank account" required>
              <Select
                value={form.farmerBankAccountId}
                onChange={(e) => onChange('farmerBankAccountId', e.target.value)}
                options={[
                  { value: '', label: 'Select farmer bank account...' },
                  ...farmerBankAccounts.map((acc) => ({
                    value: acc.id,
                    label: `${acc.bankName} · ${acc.maskedAccountNumber}${acc.isPrimary ? ' (Primary)' : ''}`,
                  })),
                ]}
              />
            </FormField>
            <FormField label="Payment proof file (PDF / PNG / JPG, max 5 MB)" required>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                onChange={(e) => onChange('proofFile', e.target.files?.[0] ?? null)}
                className="block w-full rounded-lg border border-default bg-white px-3 py-2 text-sm text-primary file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-xs file:font-medium file:text-brand"
              />
              {form.proofFile && (
                <p className="mt-1 text-xs text-secondary">
                  Selected: {form.proofFile.name} ({Math.round(form.proofFile.size / 1024)} KB)
                </p>
              )}
            </FormField>
          </>
        )}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSettling || isUploadingProof}>
            {isUploadingProof
              ? 'Uploading proof...'
              : isSettling
                ? 'Saving...'
                : 'Confirm settlement'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
