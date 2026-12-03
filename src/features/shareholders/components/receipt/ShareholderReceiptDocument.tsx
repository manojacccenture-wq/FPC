import type { FC } from 'react';
import type { ShareholderDetailDto } from '../../api/shareholdersApi';
import type { FarmerDocumentLetterhead } from '../../../farmers/types/farmerRegistrationDocument.types';

export interface ShareholderReceiptDocumentProps {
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

/**
 * Printable / Save-as-PDF A4 Shareholder Registration Receipt.
 *
 * Reuses the semantic `.a4-doc` classes from `print-document.css` and is
 * rendered inside `PrintPortal` (`#print-root`) so only the receipt prints.
 */
export const ShareholderReceiptDocument: FC<ShareholderReceiptDocumentProps> = ({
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
    <article className="a4-doc">
      <header className="a4-letterhead">
        <div className="a4-letterhead-logo">
          {letterhead.logoUrl ? (
            <img src={letterhead.logoUrl} alt={`${letterhead.fpcName || 'FPC'} logo`} />
          ) : (
            letterhead.initials
          )}
        </div>
        <div className="a4-letterhead-text">
          <p className="a4-fpc-name">{letterhead.fpcName || 'Farmer Producer Company'}</p>
          {letterhead.addressLines.map((line) => (
            <p className="a4-letterhead-line" key={line}>
              {line}
            </p>
          ))}
          {letterhead.contactLine && <p className="a4-letterhead-line">{letterhead.contactLine}</p>}
        </div>
      </header>

      <h1 className="a4-title">
        <span>SHAREHOLDER REGISTRATION RECEIPT</span>
      </h1>
      <p className="a4-instructions">
        <span>
          {isApproved
            ? 'Official confirmation of shareholder registration and verified share capital allotment.'
            : 'Official submission receipt. Payment is awaiting manual verification before final allotment.'}
        </span>
      </p>

      <section className="a4-section">
        <h2 className="a4-section-title">1. Shareholder &amp; Registration Summary</h2>
        <table className="a4-table">
          <tbody>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Shareholder Name</th>
              <td className="a4-cell-value">{shareholder.fullName || '—'}</td>
              <th className="a4-cell-label" scope="row">Shareholder ID</th>
              <td className="a4-cell-value a4-mono">{shareholder.shareholderCode || shareholder.id}</td>
            </tr>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Registration Status</th>
              <td className="a4-cell-value">{shareholder.status}</td>
              <th className="a4-cell-label" scope="row">Date &amp; Time</th>
              <td className="a4-cell-value">
                {formatDateTime(shareholder.approvedAtUtc ?? shareholder.submittedAtUtc)}
              </td>
            </tr>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Mobile (Masked)</th>
              <td className="a4-cell-value a4-mono">{shareholder.maskedMobileNumber || '—'}</td>
              <th className="a4-cell-label" scope="row">Aadhaar (Masked)</th>
              <td className="a4-cell-value a4-mono">{shareholder.maskedAadhaar || '—'}</td>
            </tr>
            {(shareholder.farmerCode || addressSummary) && (
              <tr className="a4-table-row">
                <th className="a4-cell-label" scope="row">Linked Farmer Code</th>
                <td className="a4-cell-value a4-mono">{shareholder.farmerCode || '—'}</td>
                <th className="a4-cell-label" scope="row">Address</th>
                <td className="a4-cell-value">{addressSummary || '—'}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="a4-section">
        <h2 className="a4-section-title">2. Shareholding &amp; Payment Details</h2>
        <table className="a4-table">
          <tbody>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Subscribed Shares</th>
              <td className="a4-cell-value">{shareholder.totalShares}</td>
              <th className="a4-cell-label" scope="row">Face Value / Share</th>
              <td className="a4-cell-value">₹{shareholder.configuredFaceValuePerShare.toFixed(2)}</td>
            </tr>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Total Share Capital</th>
              <td className="a4-cell-value">₹{shareholder.totalShareCapital.toFixed(2)}</td>
              <th className="a4-cell-label" scope="row">Payment Mode</th>
              <td className="a4-cell-value">{latestPayment?.paymentMode || '—'}</td>
            </tr>
            <tr className="a4-table-row">
              <th className="a4-cell-label" scope="row">Payment Verification</th>
              <td className="a4-cell-value">{paymentStatusLabel}</td>
              <th className="a4-cell-label" scope="row">Receipt / Reference No.</th>
              <td className="a4-cell-value a4-mono">{receiptReference}</td>
            </tr>
            {(shareholder.maskedBankAccountNumber || primaryNominee) && (
              <tr className="a4-table-row">
                <th className="a4-cell-label" scope="row">Bank Account</th>
                <td className="a4-cell-value">
                  {shareholder.maskedBankAccountNumber
                    ? `${shareholder.bankName ?? 'Bank'} (${shareholder.maskedBankAccountNumber})`
                    : '—'}
                </td>
                <th className="a4-cell-label" scope="row">Primary Nominee</th>
                <td className="a4-cell-value">
                  {primaryNominee
                    ? `${primaryNominee.fullName} (${primaryNominee.relationship})`
                    : '—'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="a4-section">
        <h2 className="a4-section-title">3. Acknowledgement</h2>
        <p className="a4-declaration">
          {isApproved
            ? 'This receipt confirms that the shareholder application and capital payment have been verified and approved by the FPC.'
            : 'This receipt confirms submission of the shareholder application. Final approval and allotment are pending manual payment verification by the FPC Administrator.'}
        </p>
      </section>

      <div className="a4-signatures">
        <div className="a4-signature">
          <span className="a4-signature-value">{'\u00A0'}</span>
          <span className="a4-signature-caption">Shareholder Signature</span>
        </div>
        <div className="a4-signature">
          <span className="a4-signature-value">{isApproved ? 'FPC Administrator' : '\u00A0'}</span>
          <span className="a4-signature-caption">Authorised FPC Signatory</span>
        </div>
      </div>

      <footer className="a4-closing">
        <span>Generated by FPC Management Portal · Masked PII preserved</span>
        <span>Ref: {receiptReference}</span>
      </footer>
    </article>
  );
};

export default ShareholderReceiptDocument;
