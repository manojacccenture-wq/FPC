import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Textarea,
} from '../../../../../shared/components';
import {
  useApproveTransferRequestMutation,
  useCancelTransferRequestMutation,
  useRejectTransferRequestMutation,
} from '../../../api/inventoryApi';
import { STOCK_TRANSFER_RULES } from '../../../constants/stockTransferRules';
import type {
  StockTransferDetailDto,
  StockTransferPolicyDto,
} from '../../../types/inventory.types';
import { extractApiErrorMessage } from '../../../utils/stockTransferFormat';
import {
  validateActionReason,
  validateSelfApprovalJustification,
} from '../../../utils/stockTransferValidation';

interface StockTransferPendingActionsProps {
  detail: StockTransferDetailDto;
  currentUserId?: string;
  canUpdate: boolean;
  canApprove: boolean;
  policy?: StockTransferPolicyDto | null;
  policyLoading?: boolean;
  policyError?: boolean;
  onRetryPolicy?: () => void;
  onDone: (message: string) => void;
}

export const StockTransferPendingActions: React.FC<StockTransferPendingActionsProps> = ({
  detail,
  currentUserId,
  canUpdate,
  canApprove,
  policy,
  policyLoading = false,
  policyError = false,
  onRetryPolicy,
  onDone,
}) => {
  const [remarks, setRemarks] = useState('');
  const [selfApprovalJustification, setSelfApprovalJustification] = useState('');
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [approve, { isLoading: isApproving }] = useApproveTransferRequestMutation();
  const [reject, { isLoading: isRejecting }] = useRejectTransferRequestMutation();
  const [cancel, { isLoading: isCancelling }] = useCancelTransferRequestMutation();

  const busy = isApproving || isRejecting || isCancelling;
  const isReasonTooShort = reason.trim().length < STOCK_TRANSFER_RULES.minActionReason;
  const isSameMaker = Boolean(
    currentUserId &&
      (detail.createdByUserId === currentUserId || detail.submittedByUserId === currentUserId)
  );

  const makerCheckerMandatory = policy?.makerCheckerMandatory ?? false;
  const allowSingleAdminSelfApproval = policy?.allowSingleAdminSelfApproval ?? false;
  const canSelfApprove =
    isSameMaker && Boolean(policy) && !makerCheckerMandatory && allowSingleAdminSelfApproval;
  const selfBlockedByMakerChecker = isSameMaker && Boolean(policy) && makerCheckerMandatory;
  const selfBlockedByPolicy =
    isSameMaker && Boolean(policy) && !makerCheckerMandatory && !allowSingleAdminSelfApproval;
  const selfBlockedByUnavailablePolicy = isSameMaker && !policy;

  const canCancel = canUpdate && (isSameMaker || canApprove);
  const rejectBlockedByMakerChecker = isSameMaker && makerCheckerMandatory;
  const approveDisabled = busy || (isSameMaker && !canSelfApprove);
  const rejectDisabled = busy || isReasonTooShort || rejectBlockedByMakerChecker;

  const handleApprove = async () => {
    setErrorMsg(null);
    if (isSameMaker) {
      if (!canSelfApprove) {
        setErrorMsg(
          selfBlockedByMakerChecker
            ? 'Maker-checker is mandatory while two or more eligible FPC Administrators exist. Another administrator must approve this transfer.'
            : selfBlockedByPolicy
              ? 'Self-approval is disabled by default for this FPC. Enable the single-administrator self-approval policy with a justification before approving your own request.'
              : 'The approval policy could not be loaded. Self-approval stays disabled until the policy loads.'
        );
        return;
      }
      const validationError = validateSelfApprovalJustification(selfApprovalJustification);
      if (validationError) {
        setErrorMsg(validationError);
        return;
      }
    }
    try {
      await approve({
        id: detail.id,
        remarks: remarks.trim() || undefined,
        selfApprovalJustification: canSelfApprove
          ? selfApprovalJustification.trim()
          : undefined,
      }).unwrap();
      onDone('Transfer approved and posted. Both godown balances were updated once.');
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Action could not be completed.'));
    }
  };

  const handleReject = async () => {
    setErrorMsg(null);
    const validationError = validateActionReason(reason, 'rejection');
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    try {
      await reject({ id: detail.id, reason: reason.trim() }).unwrap();
      onDone('Transfer rejected. No stock was posted.');
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Action could not be completed.'));
    }
  };

  const handleCancel = async () => {
    setErrorMsg(null);
    const validationError = validateActionReason(reason, 'cancellation');
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    try {
      await cancel({ id: detail.id, reason: reason.trim() }).unwrap();
      onDone('Transfer cancelled. No stock was posted.');
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Action could not be completed.'));
    }
  };

  return (
    <Card className="border-success-border">
      <CardHeader>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
            Approval
          </p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Review and post transfer
          </CardTitle>
          <CardDescription className="text-xs">
            Approval posts the source debit, destination credit and ledger rows in one transaction.
          </CardDescription>
        </div>
      </CardHeader>

      <div className="space-y-4">
        {errorMsg && (
          <Alert tone="danger" variant="soft" size="sm">
            {errorMsg}
          </Alert>
        )}

        {canApprove && (
          <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-muted/60 p-3 text-xs text-secondary">
            {policyLoading && !policy && (
              <p role="status">Loading approval policy…</p>
            )}
            {policyError && !policy && (
              <p className="inventory-form-error" role="alert">
                Approval policy could not be loaded.{' '}
                {onRetryPolicy && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-auto p-0 min-w-0 font-semibold text-[#115E3B] hover:bg-transparent hover:underline"
                    onClick={onRetryPolicy}
                  >
                    Retry
                  </Button>
                )}
              </p>
            )}
            {policy && (
              <>
                <p>
                  Eligible FPC Administrators: <strong>{policy.liveEligibleApproverCount}</strong>
                </p>
                <p>
                  Maker-checker:{' '}
                  <strong>
                    {policy.makerCheckerMandatory
                      ? 'Mandatory (another eligible administrator must approve)'
                      : policy.allowSingleAdminSelfApproval
                        ? 'Single-administrator self-approval allowed with a written justification'
                        : 'Single-administrator self-approval disabled'}
                  </strong>
                </p>
              </>
            )}
          </div>
        )}

        {canApprove && selfBlockedByMakerChecker && (
          <Alert tone="warning" variant="soft" size="sm">
            Maker-checker is mandatory while {policy?.liveEligibleApproverCount} eligible FPC
            Administrators exist. Another administrator must approve or reject this transfer. Use
            Cancel Request to withdraw it.
          </Alert>
        )}

        {canApprove && selfBlockedByPolicy && (
          <Alert tone="warning" variant="soft" size="sm">
            Self-approval is disabled by default for this FPC. Enable the single-administrator
            self-approval policy with a justification before approving your own request.
          </Alert>
        )}

        {canApprove && selfBlockedByUnavailablePolicy && !policyLoading && (
          <Alert tone="warning" variant="soft" size="sm">
            The approval policy could not be loaded. Self-approval stays disabled until the policy
            loads.
          </Alert>
        )}

        {!canApprove && isSameMaker && canUpdate && (
          <p className="inventory-modal-note">
            You can cancel this request. Approval requires inventory:approve permission.
          </p>
        )}

        {canApprove && !selfBlockedByMakerChecker && (
          <div className="space-y-3">
            <Textarea
              id="trf-approve-remarks"
              rows={2}
              label="Approver remarks (optional)"
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Optional approval note..."
              disabled={busy}
            />
            {canSelfApprove && (
              <Textarea
                id="trf-self-justification"
                rows={2}
                label={`Self-approval justification (min ${STOCK_TRANSFER_RULES.minGovernanceReason} characters)`}
                value={selfApprovalJustification}
                onChange={(event) => setSelfApprovalJustification(event.target.value)}
                placeholder="Required only when the single-administrator self-approval policy is enabled..."
                disabled={busy}
              />
            )}
          </div>
        )}

        {(canApprove || canCancel) && (
          <Textarea
            id="trf-action-reason"
            rows={2}
            label={`Rejection or cancellation reason (min ${STOCK_TRANSFER_RULES.minActionReason} characters)`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Required to reject or cancel this request..."
            disabled={busy}
          />
        )}

        {canUpdate && !canCancel && (
          <p className="inventory-modal-note">
            Only the creator, submitter, or an eligible FPC Administrator with approval permission
            can cancel this request.
          </p>
        )}

        <div className="flex flex-col gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
          {canCancel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCancel}
              loading={isCancelling}
              loadingText="Cancelling..."
              disabled={busy || isReasonTooShort}
            >
              Cancel Request
            </Button>
          ) : (
            <span />
          )}

          {canApprove && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleReject}
                loading={isRejecting}
                loadingText="Rejecting..."
                disabled={rejectDisabled}
              >
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApprove}
                loading={isApproving}
                loadingText="Approving & posting..."
                disabled={approveDisabled}
              >
                Approve &amp; Post
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};
