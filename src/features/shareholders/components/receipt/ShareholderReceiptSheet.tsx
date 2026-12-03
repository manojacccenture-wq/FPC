import React from 'react';
import { Badge } from '../../../../shared/components';
import type { ShareholderDetailDto } from '../../api/shareholdersApi';
import type { FarmerDocumentLetterhead } from '../../../farmers/types/farmerRegistrationDocument.types';

export interface ShareholderReceiptSheetProps {
  shareholder: ShareholderDetailDto;
  letterhead: FarmerDocumentLetterhead;
}

const formatDateTime = (value?: string | null): string => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const SummaryRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex flex-col gap-0.5 border-b border-neutral-200 py-2">
    <span className="text-[11px] font-semibold uppercase tracking-wide text-secondary">{label}</span>
    <span className="text-sm font-medium text-primary break-words">{value}</span>
  </div>
);

/**
 * On-screen Shareholder Registration Receipt (`.no-print`).
 *
 * Clearly distinguishes `Submitted` (payment pending manual verification) from
 * `Approved` (payment verified and shares allotted).
 */
export const ShareholderReceiptSheet: React.FC<ShareholderReceiptSheetProps> = ({
  shareholder,
  letterhead,
}) => {
  const latestSubscription = shareholder.subscriptions?.[shareholder.subscriptions.length - 1];
  const latestPayment = latestSubscription?.payments?.[latestSubscription.payments.length - 1];
  const primaryNominee =
    shareholder.nominees?.find((n) => n.isPrimary) ?? shareholder.nominees?.[0] ?? null;

  const isApproved = shareholder.status === 'Approved';
  const isPaymentVerified = latestPayment?.verificationStatus === 'Verified';
  const isPaymentRejected = latestPayment?.verificationStatus === 'Rejected';

  const paymentStatusLabel = isPaymentVerified
    ? 'Verified'
    : isPaymentRejected
      ? 'Rejected'
      : 'Pending Verification';

  const paymentStatusVariant = isPaymentVerified
    ? 'success'
    : isPaymentRejected
      ? 'danger'
      : 'warning';

  const receiptReference =
    latestPayment?.cashReceiptNo ||
    latestPayment?.upiTransactionRef ||
    shareholder.shareholderCode ||
    shareholder.id;

  const addressSummary = [
    shareholder.village,
    shareholder.blockName,
    shareholder.district,
    shareholder.state,
    shareholder.pinCode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6 no-print">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-neutral-300 pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0F4C36]">
            SHAREHOLDER REGISTRATION RECEIPT
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-primary">
            {isApproved ? 'Shareholder Registration Confirmed' : 'Shareholder Application Submitted'}
          </h1>
          <p className="text-sm text-secondary">
            {isApproved
              ? 'Payment verified and share capital allotted by the FPC.'
              : 'Application received. Payment is awaiting manual verification by the FPC Administrator.'}
          </p>
          {letterhead.fpcName && (
            <p className="text-xs font-medium text-secondary pt-1">{letterhead.fpcName}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Badge variant={isApproved ? 'success' : 'info'} size="sm">
            Status: {shareholder.status}
          </Badge>
          <Badge variant={paymentStatusVariant} size="sm">
            Payment: {paymentStatusLabel}
          </Badge>
        </div>
      </header>

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-primary">
          Shareholder &amp; Registration Details
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
          <SummaryRow label="Shareholder Name" value={shareholder.fullName || '—'} />
          <SummaryRow
            label="Shareholder ID / Member Code"
            value={<span className="font-mono">{shareholder.shareholderCode || shareholder.id}</span>}
          />
          <SummaryRow
            label="Registration Date & Time"
            value={formatDateTime(shareholder.approvedAtUtc ?? shareholder.submittedAtUtc)}
          />
          <SummaryRow
            label="Receipt / Reference No."
            value={<span className="font-mono">{receiptReference}</span>}
          />
          <SummaryRow
            label="Mobile Number"
            value={<span className="font-mono">{shareholder.maskedMobileNumber || '—'}</span>}
          />
          <SummaryRow
            label="Aadhaar Number"
            value={<span className="font-mono">{shareholder.maskedAadhaar || '—'}</span>}
          />
          {shareholder.farmerCode && (
            <SummaryRow
              label="Linked Farmer Code"
              value={<span className="font-mono">{shareholder.farmerCode}</span>}
            />
          )}
          {addressSummary && <SummaryRow label="Address" value={addressSummary} />}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-primary">
          Shareholding &amp; Payment Summary
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
          <SummaryRow label="Subscribed Shares" value={`${shareholder.totalShares} shares`} />
          <SummaryRow
            label="Face Value / Share"
            value={`₹${shareholder.configuredFaceValuePerShare.toFixed(2)}`}
          />
          <SummaryRow
            label="Total Share Capital"
            value={`₹${shareholder.totalShareCapital.toFixed(2)}`}
          />
          <SummaryRow
            label="Payment Mode"
            value={latestPayment?.paymentMode || '—'}
          />
          <SummaryRow label="Payment Verification" value={paymentStatusLabel} />
          {latestPayment?.upiTransactionRef && (
            <SummaryRow
              label="UPI Transaction Reference"
              value={<span className="font-mono">{latestPayment.upiTransactionRef}</span>}
            />
          )}
          {latestPayment?.cashReceiptNo && (
            <SummaryRow
              label="Cash Receipt No."
              value={<span className="font-mono">{latestPayment.cashReceiptNo}</span>}
            />
          )}
          {shareholder.maskedBankAccountNumber && (
            <SummaryRow
              label="Bank Account"
              value={`${shareholder.bankName ?? 'Bank'} (${shareholder.maskedBankAccountNumber})`}
            />
          )}
          {primaryNominee && (
            <SummaryRow
              label="Primary Nominee"
              value={`${primaryNominee.fullName} (${primaryNominee.relationship})`}
            />
          )}
        </div>
      </section>

      <footer className="border-t border-neutral-300 pt-3 text-[11px] text-secondary space-y-0.5">
        <p>
          {isApproved
            ? 'This receipt confirms that the shareholder registration and payment have been verified and approved by the FPC.'
            : 'This receipt confirms submission only. Final share allotment is subject to manual payment verification by the FPC Administrator.'}
        </p>
        <p>Account numbers and Aadhaar remain masked in this receipt in accordance with privacy rules.</p>
      </footer>
    </div>
  );
};

export default ShareholderReceiptSheet;
