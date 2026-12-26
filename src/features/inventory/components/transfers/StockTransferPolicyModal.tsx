import React, { useState } from 'react';
import { useAppSelector } from '../../../../app/store/hooks';
import { Alert, Button, Checkbox, Modal, Textarea } from '../../../../shared/components';
import {
  useGetStockTransferPolicyQuery,
  useUpdateStockTransferPolicyMutation,
} from '../../api/inventoryApi';
import { STOCK_TRANSFER_RULES } from '../../constants/stockTransferRules';
import { extractApiErrorMessage } from '../../utils/stockTransferFormat';
import { validateGovernanceReason } from '../../utils/stockTransferValidation';
import { StockTransferFactList, type StockTransferFact } from './StockTransferFactList';

interface StockTransferPolicyModalProps {
  isOpen: boolean;
  canEditPolicy: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const StockTransferPolicyModal: React.FC<StockTransferPolicyModalProps> = ({
  isOpen,
  canEditPolicy,
  onClose,
  onSaved,
}) => {
  const activeFpcId = useAppSelector((state) => state.auth.activeFpcId);
  const { data: policy, isLoading, isError, refetch } = useGetStockTransferPolicyQuery(activeFpcId ? { fpcId: activeFpcId } : undefined, {
    skip: !isOpen || !activeFpcId,
  });
  const [updatePolicy, { isLoading: isSaving }] = useUpdateStockTransferPolicyMutation();

  const [allowSelfOverride, setAllowSelfOverride] = useState<boolean | null>(null);
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allowSelf = allowSelfOverride ?? policy?.allowSingleAdminSelfApproval ?? false;

  const handleClose = () => {
    setAllowSelfOverride(null);
    setReason('');
    setErrorMsg(null);
    onClose();
  };

  const handleSave = async () => {
    setErrorMsg(null);
    if (allowSelf) {
      const validationError = validateGovernanceReason(reason);
      if (validationError) {
        setErrorMsg(validationError);
        return;
      }
    }
    try {
      await updatePolicy({
        allowSingleAdminSelfApproval: allowSelf,
        reason: reason.trim() || undefined,
      }).unwrap();
      onSaved('Stock transfer approval policy updated.');
      handleClose();
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Unable to update transfer policy.'));
    }
  };

  const facts: StockTransferFact[] = policy
    ? [
        { label: 'Eligible FPC Admins', value: policy.liveEligibleApproverCount },
        {
          label: 'Maker-checker mode',
          value: policy.makerCheckerMandatory
            ? 'Mandatory (2+ eligible admins)'
            : 'Single-admin mode available',
        },
        { label: 'Last updated by', value: policy.updatedByName || 'Default policy' },
        ...(policy.updatedReason
          ? [{ label: 'Last justification', value: policy.updatedReason }]
          : []),
      ]
    : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Stock Transfer Approval Policy"
      description="Governance settings for your FPC only. When 2 or more eligible FPC Admins exist, independent maker-checker approval is always mandatory."
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={handleClose}>
            Close
          </Button>
          {canEditPolicy && (
            <Button
              type="button"
              size="sm"
              loading={isSaving}
              loadingText="Saving policy..."
              onClick={handleSave}
              disabled={isLoading || !policy}
            >
              Save Policy
            </Button>
          )}
        </>
      }
    >
      {isLoading && !policy ? (
        <div className="space-y-2 py-4" role="status">
          <p className="text-sm text-secondary">Loading policy...</p>
          <div className="h-4 w-2/3 animate-pulse rounded bg-surface-active" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-surface-active" />
        </div>
      ) : isError && !policy ? (
        <Alert tone="danger" variant="bordered" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Unable to load the approval policy.</span>
            <Button type="button" variant="ghost" size="xs" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : policy ? (
        <div className="space-y-4">
          {errorMsg && <Alert tone="danger" variant="soft" size="sm">{errorMsg}</Alert>}

          <StockTransferFactList facts={facts} />

          <Checkbox
            id="trf-policy-allow-self"
            checked={allowSelf}
            disabled={!canEditPolicy || isSaving}
            onChange={(event) => setAllowSelfOverride(event.target.checked)}
            containerClassName="items-start gap-2.5"
            labelClassName="text-[13px] font-normal text-primary"
            label="Allow single-administrator self-approval exception (defaults to OFF; ignored whenever 2+ eligible admins exist)"
          />

          {canEditPolicy && (
            <Textarea
              id="trf-policy-reason"
              rows={2}
              label={`Governance justification ${
                allowSelf
                  ? `(min ${STOCK_TRANSFER_RULES.minGovernanceReason} chars required)`
                  : '(optional)'
              }`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Record the FPC governance reason for this policy change..."
              disabled={isSaving}
            />
          )}
        </div>
      ) : null}
    </Modal>
  );
}
