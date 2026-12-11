import React from 'react';
import { ConfirmationModal } from '../../../../shared/components';
import type { ShareholderActionTargets } from '../../types/shareholderDirectory.types';

export interface ShareholderActionModalsProps {
  targets: ShareholderActionTargets;
  isVerifying: boolean;
  isDeletingA: boolean;
  isDeletingB: boolean;
  onCloseVerify: () => void;
  onConfirmVerify: (remarks?: string) => void;
  onCloseOptionA: () => void;
  onConfirmOptionA: (reason?: string) => void;
  onCloseOptionB: () => void;
  onConfirmOptionB: () => void;
}

export const ShareholderActionModals: React.FC<ShareholderActionModalsProps> = ({
  targets,
  isVerifying,
  isDeletingA,
  isDeletingB,
  onCloseVerify,
  onConfirmVerify,
  onCloseOptionA,
  onConfirmOptionA,
  onCloseOptionB,
  onConfirmOptionB,
}) => (
  <>
    {/* Payment Verification Confirmation Modal (mandatory physical cash acknowledgement when CASH) */}
    <ConfirmationModal
      isOpen={Boolean(targets.verifyTarget)}
      onClose={onCloseVerify}
      onConfirm={onConfirmVerify}
      title={
        targets.verifyTarget?.latestPaymentMode === 'CASH'
          ? 'Confirm Physical Cash Receipt & Direct Approval'
          : 'Manually Verify UPI Receipt & Direct Approval'
      }
      description={`Verify payment for ${targets.verifyTarget?.fullName ?? 'shareholder'} and execute Direct Shareholder Approval immediately.`}
      confirmLabel="Verify & Approve Shareholder"
      isLoading={isVerifying}
      confirmCheckboxLabel={
        targets.verifyTarget?.latestPaymentMode === 'CASH'
          ? 'I explicitly confirm that the physical cash payment has been received in the FPC chest/counter.'
          : 'I confirm that the UPI UTR receipt has been independently verified against the FPC bank account/UPI app.'
      }
      remarksLabel="Verification Remarks"
      remarksRequired
      remarksMinLength={5}
    />

    {/* Option A Delete */}
    <ConfirmationModal
      isOpen={Boolean(targets.optionATarget)}
      onClose={onCloseOptionA}
      onConfirm={onConfirmOptionA}
      title="Option A — Soft-Delete Shareholder"
      description={`Confirm soft-deletion of ${targets.optionATarget?.fullName ?? 'shareholder'}. Preserves audit logs.`}
      confirmLabel="Confirm Delete"
      variant="destructive"
      isLoading={isDeletingA}
      remarksLabel="Mandatory Deletion Reason"
      remarksRequired
      remarksMinLength={5}
    />

    {/* Option B Draft Delete */}
    <ConfirmationModal
      isOpen={Boolean(targets.optionBTarget)}
      onClose={onCloseOptionB}
      onConfirm={onConfirmOptionB}
      title="Option B — Delete Shareholder Draft"
      description="Delete this Draft shareholder application?"
      confirmLabel="Delete Draft"
      variant="destructive"
      isLoading={isDeletingB}
    />
  </>
);

export default ShareholderActionModals;
