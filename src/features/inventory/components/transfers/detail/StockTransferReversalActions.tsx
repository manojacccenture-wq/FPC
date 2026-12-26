import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '../../../../../shared/components';
import { useReverseTransferRequestMutation } from '../../../api/inventoryApi';
import { STOCK_TRANSFER_RULES } from '../../../constants/stockTransferRules';
import type { StockTransferDetailDto } from '../../../types/inventory.types';
import { createClientKey, extractApiErrorMessage } from '../../../utils/stockTransferFormat';
import {
  validateActionReason,
  validateReversalQuantity,
} from '../../../utils/stockTransferValidation';

interface StockTransferReversalActionsProps {
  detail: StockTransferDetailDto;
  onDone: (message: string) => void;
}

export const StockTransferReversalActions: React.FC<StockTransferReversalActionsProps> = ({
  detail,
  onDone,
}) => {
  const [reverseQuantity, setReverseQuantity] = useState(String(detail.reversibleQuantity || ''));
  const [reverseReason, setReverseReason] = useState('');
  const [reverseIdempotencyKey] = useState(() => createClientKey('rev'));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reverse, { isLoading: isReversing }] = useReverseTransferRequestMutation();

  const handleReverse = async () => {
    setErrorMsg(null);
    const quantityError = validateReversalQuantity(
      reverseQuantity,
      detail.reversibleQuantity,
      detail.unit
    );
    if (quantityError) {
      setErrorMsg(quantityError);
      return;
    }
    const reasonError = validateActionReason(reverseReason, 'reversal');
    if (reasonError) {
      setErrorMsg(reasonError);
      return;
    }
    try {
      await reverse({
        id: detail.id,
        quantity: Number(reverseQuantity),
        reason: reverseReason.trim(),
        idempotencyKey: reverseIdempotencyKey,
      }).unwrap();
      onDone('Transfer reversal posted.');
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Action could not be completed.'));
    }
  };

  return (
    <Card className="border-success-border">
      <CardHeader>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
            Reversal
          </p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Post full or partial reversal
          </CardTitle>
          <CardDescription className="text-xs">
            Reversal moves stock from {detail.toStoreName} back to {detail.fromStoreName} with a
            new ledger reference.
          </CardDescription>
        </div>
      </CardHeader>

      <div className="space-y-4">
        {errorMsg && (
          <Alert tone="danger" variant="soft" size="sm">
            {errorMsg}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            id="trf-reverse-qty"
            size="sm"
            type="number"
            min={0.001}
            max={detail.reversibleQuantity}
            step={0.001}
            label={`Reversal quantity (${detail.unit}) · max ${detail.reversibleQuantity}`}
            value={reverseQuantity}
            onChange={(event) => setReverseQuantity(event.target.value)}
            disabled={isReversing}
          />
          <div className="md:col-span-2">
            <Textarea
              id="trf-reverse-reason"
              rows={2}
              label={`Reversal reason (min ${STOCK_TRANSFER_RULES.minActionReason} characters)`}
              value={reverseReason}
              onChange={(event) => setReverseReason(event.target.value)}
              placeholder="Explain the reason for reversing this transfer..."
              disabled={isReversing}
            />
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-border-subtle pt-4">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleReverse}
            loading={isReversing}
            loadingText="Posting reversal..."
            disabled={
              isReversing ||
              reverseReason.trim().length < STOCK_TRANSFER_RULES.minActionReason
            }
          >
            Post Reversal
          </Button>
        </div>
      </div>
    </Card>
  );
};
