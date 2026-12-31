import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Button, Modal } from '../../../../../shared/components';
import type { FpcRecord } from '../utils/onboardFpcRecords';

export interface DeleteFpcConfirmModalProps {
  fpcToDelete: FpcRecord | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation modal for soft-deleting an FPC directory record while preserving audit history.
 */
export const DeleteFpcConfirmModal: React.FC<DeleteFpcConfirmModalProps> = ({
  fpcToDelete,
  isDeleting,
  onCancel,
  onConfirm,
}) => (
  <Modal
    isOpen={!!fpcToDelete}
    onClose={() => {
      if (!isDeleting) {
        onCancel();
      }
    }}
    size="sm"
    showCloseButton={!isDeleting}
    title={
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-red-50 text-danger flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4 stroke-[2]" />
        </div>
        <span className="text-base font-bold text-primary">Delete FPC</span>
      </div>
    }
    description="Are you sure you want to delete this Farmer Producer Company?"
    footer={
      <div className="flex items-center justify-end gap-3 w-full">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          disabled={isDeleting}
          className="text-xs"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={onConfirm}
          loading={isDeleting}
          disabled={isDeleting}
          leadingIcon={<Trash2 className="w-3.5 h-3.5" />}
          className="text-xs"
        >
          Delete FPC
        </Button>
      </div>
    }
  >
    {fpcToDelete && (
      <div className="space-y-3.5 text-xs">
        <div className="p-3 rounded-xl bg-neutral-50 border border-default space-y-1.5">
          <div className="font-semibold text-primary text-sm">{fpcToDelete.name}</div>
          <div className="flex items-center gap-2 text-secondary">
            <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-default text-[11px]">
              {fpcToDelete.cin || fpcToDelete.id}
            </span>
            <span>&bull;</span>
            <span>{fpcToDelete.location}</span>
          </div>
        </div>

        <p className="text-secondary leading-relaxed">
          This action will soft-delete the FPC record and remove it from active directory listings
          and onboarding workflows. Historical audit logs, approval records, and statutory financial
          data will remain archived in accordance with data retention compliance policies.
        </p>
      </div>
    )}
  </Modal>
);
