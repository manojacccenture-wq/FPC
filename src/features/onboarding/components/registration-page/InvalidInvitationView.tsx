import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '../../../../shared/components/Button';
import { Card } from '../../../../shared/components/Card';
import { RegistrationHeaderBar } from './RegistrationHeaderBar';

export interface InvalidInvitationViewProps {
  rawToken: string;
  errorMessage?: string | null;
  onBackToLogin: () => void;
}

/**
 * Fallback gatekeeper screen shown when an invitation token is missing, invalid, or expired.
 */
export const InvalidInvitationView: React.FC<InvalidInvitationViewProps> = ({
  rawToken,
  errorMessage,
  onBackToLogin,
}) => (
  <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-between p-4 sm:p-6 lg:p-8">
    <RegistrationHeaderBar
      onBackToLogin={onBackToLogin}
      className="max-w-5xl w-full mx-auto"
    />

    <main className="max-w-lg w-full mx-auto my-auto">
      <Card
        variant="default"
        className="p-8 rounded-2xl border-neutral-200/80 shadow-sm text-center"
      >
        <div className="w-14 h-14 rounded-full bg-danger-soft text-danger mx-auto flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8 stroke-[1.5]" />
        </div>
        <h1 className="modal-title text-primary mb-2">Invalid or Expired Invitation</h1>
        <p className="text-secondary mb-6 leading-relaxed">
          {errorMessage ||
            (!rawToken
              ? 'No invitation token was supplied in the registration link. Please use the complete link provided in your invitation email.'
              : 'This invitation link is not valid or has expired. Please contact your Tata Steel Foundation (TSF) Administrator to issue a new onboarding invitation.')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            type="button"
            variant="primary"
            onClick={onBackToLogin}
            className="w-full sm:w-auto rounded-full bg-[#0F4C36] hover:bg-[#0B3B2A] text-white px-6 py-2.5 font-semibold"
          >
            Return to Login
          </Button>
        </div>
      </Card>
    </main>

    <footer className="max-w-5xl w-full mx-auto text-center text-neutral-400">
      <small>© {new Date().getFullYear()} Tata Steel Foundation • FPC Management System</small>
    </footer>
  </div>
);
