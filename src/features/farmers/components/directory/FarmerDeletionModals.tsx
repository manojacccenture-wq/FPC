import React from 'react';
import { ConfirmationModal } from '../../../../shared/components';
import type { FarmerDeletionTargets } from '../../types/farmerDirectory.types';

export interface FarmerDeletionModalsProps {
  targets: FarmerDeletionTargets;
  isDeletingA: boolean;
  isDeletingB: boolean;
  onCloseOptionA: () => void;
  onConfirmOptionA: (reason?: string) => void;
  onCloseOptionB: () => void;
  onConfirmOptionB: () => void;
}

export const FarmerDeletionModals: React.FC<FarmerDeletionModalsProps> = ({
  targets,
  isDeletingA,
  isDeletingB,
  onCloseOptionA,
  onConfirmOptionA,
  onCloseOptionB,
  onConfirmOptionB,
}) => (
  <>
    {/* Option A Deletion: Approved / Submitted */}
    <ConfirmationModal
      isOpen={Boolean(targets.optionATarget)}
      onClose={onCloseOptionA}
      onConfirm={onConfirmOptionA}
      title="Option A — Soft-Delete Approved Farmer"
      description={`Confirm soft-deletion of ${targets.optionATarget?.fullName ?? 'farmer'} (${targets.optionATarget?.memberCode ?? ''}). Preserves audit trail and any linked shareholder profile.`}
      confirmLabel="Confirm Approved Delete"
      variant="destructive"
      isLoading={isDeletingA}
      remarksLabel="Mandatory Deletion Reason"
      remarksPlaceholder="Minimum 5 characters..."
      remarksRequired
      remarksMinLength={5}
    />

    {/* Option B Deletion: Draft Only */}
    <ConfirmationModal
      isOpen={Boolean(targets.optionBTarget)}
      onClose={onCloseOptionB}
      onConfirm={onConfirmOptionB}
      title="Option B — Delete Farmer Draft"
      description={`Delete draft profile for ${targets.optionBTarget?.fullName ?? 'draft'} (${targets.optionBTarget?.memberCode ?? ''})? Only Draft records may be deleted via Option B.`}
      confirmLabel="Delete Draft"
      variant="destructive"
      isLoading={isDeletingB}
    />
  </>
);

export default FarmerDeletionModals;
