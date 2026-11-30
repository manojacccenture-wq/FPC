import React from 'react';
import type { FarmerDetailDto } from '../../../shared/api/endpoints/farmers.endpoints';
import type { WizardStepDefinition } from '../../../shared/forms/wizard/types';

export interface FarmerAcknowledgmentSheetProps {
  farmer: FarmerDetailDto;
  steps: readonly WizardStepDefinition[];
  authorisedRepresentative?: string | null;
}

const formatSubmittedAt = (value?: string | null): string => {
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
 * Official post-submission acknowledgement, rendered only after the backend has
 * confirmed the farmer record (Approved / Submitted). Never shown optimistically.
 */
export const FarmerAcknowledgmentSheet: React.FC<FarmerAcknowledgmentSheetProps> = ({
  farmer,
  steps,
  authorisedRepresentative,
}) => (
  <div className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-5 no-print">
    <header className="space-y-1 border-b border-neutral-300 pb-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0F4C36]">
        OFFICIAL SUBMISSION ACKNOWLEDGEMENT
      </p>
      <h1 className="text-xl sm:text-2xl font-bold text-primary">Farmer Successfully Onboarded!</h1>
      <p className="text-sm text-secondary">Farmer has been register successfully</p>
    </header>

    <section className="space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-primary">Application Summary</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
        <SummaryRow label="Farmer name" value={farmer.fullName || '—'} />
        <SummaryRow label="Farmer ID / Member code" value={<span className="font-mono">{farmer.memberCode || '—'}</span>} />
        {authorisedRepresentative && (
          <SummaryRow label="Authorised representative" value={authorisedRepresentative} />
        )}
        <SummaryRow
          label="Submission date & time"
          value={formatSubmittedAt(farmer.approvedAtUtc ?? farmer.lastModifiedAtUtc ?? farmer.createdAtUtc)}
        />
        <SummaryRow
          label="Status"
          value={<span className="font-semibold text-[#0F4C36]">{farmer.status}</span>}
        />
        <SummaryRow label="Mobile" value={farmer.maskedMobileNumber || '—'} />
        <SummaryRow label="Village" value={farmer.village || '—'} />
      </div>
    </section>

    <section className="space-y-2">
      <h2 className="text-sm font-bold uppercase tracking-wide text-primary">Completed Steps</h2>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {steps.map((step) => (
          <li key={step.id} className="flex items-center gap-2 text-sm text-primary">
            <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#0F4C36] text-[11px] font-bold flex items-center justify-center shrink-0">
              {step.number}
            </span>
            {step.label}
          </li>
        ))}
      </ol>
    </section>

    <footer className="border-t border-neutral-300 pt-3 text-[11px] text-secondary space-y-0.5">
      <p>This acknowledgement confirms the farmer record was received and approved by the FPC.</p>
      <p>Account numbers and Aadhaar remain masked in this document by design.</p>
    </footer>
  </div>
);

export default FarmerAcknowledgmentSheet;
