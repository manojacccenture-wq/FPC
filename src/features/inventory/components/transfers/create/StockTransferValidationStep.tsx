import React from 'react';
import {
  Alert,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../../../shared/components';
import type { StockTransferPreviewDto } from '../../../types/inventory.types';
import { StockTransferStockCheck } from './StockTransferStockCheck';

interface StockTransferValidationStepProps {
  preview: StockTransferPreviewDto | null;
  draftSaveError: string | null;
  isSavingDraft: boolean;
  isPreviewing: boolean;
  onRetrySaveDraft: () => void;
  onBack: () => void;
  onContinue: () => void;
}

export const StockTransferValidationStep: React.FC<StockTransferValidationStepProps> = ({
  preview,
  draftSaveError,
  isSavingDraft,
  isPreviewing,
  onRetrySaveDraft,
  onBack,
  onContinue,
}) => (
  <Card>
    <CardHeader>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Step 3 of 4</p>
        <CardTitle as="h2" className="mt-0.5 text-base font-bold">
          Validate stock
        </CardTitle>
        <CardDescription className="text-xs">
          Live source balance and destination projection before review.
        </CardDescription>
      </div>
    </CardHeader>

    <div className="space-y-3">
      {preview ? (
        <StockTransferStockCheck preview={preview} />
      ) : (
        <p className="py-6 text-center text-sm text-secondary">
          No stock check result available.
        </p>
      )}

      {isSavingDraft && !draftSaveError && (
        <p className="text-xs font-medium text-secondary" role="status">
          Saving draft in background…
        </p>
      )}

      {draftSaveError && (
        <Alert tone="danger" variant="soft" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{draftSaveError}</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onRetrySaveDraft}
              loading={isSavingDraft}
              loadingText="Retrying..."
            >
              Retry draft save
            </Button>
          </div>
        </Alert>
      )}
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onBack}
        disabled={isPreviewing || isSavingDraft}
      >
        Back
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={onContinue}
        disabled={!preview?.isValid || isPreviewing}
      >
        Continue to review
      </Button>
    </div>
  </Card>
);
