import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Card } from '../../../../shared/components/Card';
import type { FpcInvitation } from '../../types';

export interface RegistrationSubmittedCardProps {
  invitation: FpcInvitation;
  applicationReference: string;
  onReviewDetails: () => void;
  onBackToLogin: () => void;
}

/**
 * Confirmation card displayed after successful onboarding submission for administrative review.
 */
export const RegistrationSubmittedCard: React.FC<RegistrationSubmittedCardProps> = ({
  invitation,
  applicationReference,
  onReviewDetails,
  onBackToLogin,
}) => (
  <Card
    variant="default"
    className="p-8 sm:p-12 rounded-2xl border-neutral-200/80 shadow-sm text-center max-w-2xl mx-auto space-y-6"
  >
    <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#0F4C36] mx-auto flex items-center justify-center">
      <CheckCircle2 className="w-9 h-9 stroke-[2]" />
    </div>
    <div className="space-y-2">
      <span className="inline-block px-3 py-1 rounded-full font-semibold bg-emerald-50 text-[#0F4C36]">
        <small className="font-semibold">Registration Complete</small>
      </span>
      <h2 className="modal-title text-primary">Application Submitted Successfully</h2>
      <p className="text-secondary max-w-md mx-auto leading-relaxed">
        Your onboarding records for{' '}
        <strong className="text-primary font-semibold">{invitation.companyName}</strong>{' '}
        have been securely submitted to the Tata Steel Foundation (TSF) Administrative team for
        statutory review and verification.
      </p>
    </div>

    <div className="bg-[#F8FAF9] rounded-xl p-4 text-xs text-secondary border border-neutral-200/80 space-y-2 text-left max-w-md mx-auto">
      <div className="flex justify-between">
        <span className="text-neutral-500">Application Reference:</span>
        <span className="font-mono font-semibold text-primary">{applicationReference}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-neutral-500">Nominated Admin:</span>
        <span className="font-semibold text-primary">{invitation.nominatedAdmin}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-neutral-500">Official Email:</span>
        <span className="font-semibold text-primary">{invitation.email}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-neutral-500">Status:</span>
        <span className="font-semibold text-emerald-700">Pending TSF Review</span>
      </div>
    </div>

    <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
      <Button
        type="button"
        variant="outline"
        onClick={onReviewDetails}
        className="w-full sm:w-auto rounded-full bg-white text-secondary text-xs px-6 py-2.5 border-neutral-200 shadow-2xs hover:bg-neutral-50"
      >
        Review Application Details
      </Button>
      <Button
        type="button"
        variant="primary"
        onClick={onBackToLogin}
        className="w-full sm:w-auto rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-7 py-2.5 text-xs font-semibold shadow-2xs"
      >
        Return to Login
      </Button>
    </div>
  </Card>
);
