import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Textarea,
} from '../../../../../shared/components';
import { useCancelTransferRequestMutation } from '../../../api/inventoryApi';
import { INVENTORY_ROUTES } from '../../../constants/inventoryRoutes';
import { STOCK_TRANSFER_RULES } from '../../../constants/stockTransferRules';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { extractApiErrorMessage } from '../../../utils/stockTransferFormat';
import { validateActionReason } from '../../../utils/stockTransferValidation';

interface StockTransferDraftActionsProps {
  detail: StockTransferDetailDto;
  currentUserId?: string;
  canApprove: boolean;
  onDone: (message: string) => void;
}

export const StockTransferDraftActions: React.FC<StockTransferDraftActionsProps> = ({
  detail,
  currentUserId,
  canApprove,
  onDone,
}) => {
  const navigate = useNavigate();
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancel, { isLoading: isCancelling }] = useCancelTransferRequestMutation();

  const isCreator = Boolean(currentUserId && detail.createdByUserId === currentUserId);
  const canCancelDraft = isCreator || canApprove;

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
            Draft actions
          </p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Continue or cancel draft
          </CardTitle>
          <CardDescription className="text-xs">Draft requests do not change stock.</CardDescription>
        </div>
      </CardHeader>

      <div className="space-y-3">
        {errorMsg && (
          <Alert tone="danger" variant="soft" size="sm">
            {errorMsg}
          </Alert>
        )}
        {!isCreator && (
          <Alert tone="warning" variant="soft" size="sm">
            Only the administrator who created this draft can edit it.
          </Alert>
        )}
        {!canCancelDraft && (
          <Alert tone="warning" variant="soft" size="sm">
            Only the creator, submitter, or an eligible FPC Administrator with approval permission can cancel this draft.
          </Alert>
        )}
        {canCancelDraft && (
          <Textarea
            id="trf-cancel-reason"
            rows={2}
            label={`Cancellation reason (min ${STOCK_TRANSFER_RULES.minActionReason} characters)`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain why this draft is cancelled..."
            disabled={isCancelling}
          />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
        {isCreator && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate(INVENTORY_ROUTES.transferEdit(detail.id))}
            disabled={isCancelling}
          >
            Edit Draft
          </Button>
        )}
        {canCancelDraft && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleCancel}
            loading={isCancelling}
            loadingText="Cancelling..."
            disabled={isCancelling || reason.trim().length < STOCK_TRANSFER_RULES.minActionReason}
          >
            Cancel Draft
          </Button>
        )}
      </div>
    </Card>
  );
};
