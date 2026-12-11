import React from 'react';
import { Button, Input, Modal } from '../../../../shared/components';
import type { ShareholderPolicyState } from '../../types/shareholderDirectory.types';

export interface ShareholderPolicyModalProps {
  policyState: ShareholderPolicyState;
  isUpdatingPolicy: boolean;
  onClose: () => void;
  onFaceValueChange: (value: string) => void;
  onMaxSharesChange: (value: string) => void;
  onSave: () => void;
}

export const ShareholderPolicyModal: React.FC<ShareholderPolicyModalProps> = ({
  policyState,
  isUpdatingPolicy,
  onClose,
  onFaceValueChange,
  onMaxSharesChange,
  onSave,
}) => (
  <Modal
    isOpen={policyState.showPolicyModal}
    onClose={onClose}
    title="Configure FPC Share Policy"
    description="Updates Face Value per Share and Max Shares per Shareholder. Existing allotted subscriptions preserve historical snapshots."
    footer={
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" isLoading={isUpdatingPolicy} onClick={onSave}>
          Save Share Policy
        </Button>
      </div>
    }
  >
    <div className="space-y-4">
      <Input
        label="Face Value Per Share (INR)"
        type="number"
        step="0.01"
        min="1"
        value={policyState.policyFaceValue}
        onChange={(e) => onFaceValueChange(e.target.value)}
      />
      <Input
        label="Max Shares Per Shareholder"
        type="number"
        min="1"
        value={policyState.policyMaxShares}
        onChange={(e) => onMaxSharesChange(e.target.value)}
      />
    </div>
  </Modal>
);

export default ShareholderPolicyModal;
