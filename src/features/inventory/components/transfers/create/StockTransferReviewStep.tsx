import React, { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  CardTitle,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import type {
  StockTransferFormState,
  StockTransferPreviewDto,
} from '../../../types/inventory.types';
import { formatInventoryQuantity } from '../../../utils/inventoryFormat';
import {
  formatTransferSystemDate,
  transferDomainLabel,
  transferPurposeLabel,
} from '../../../utils/stockTransferFormat';
import { StockTransferFactList, type StockTransferFact } from '../StockTransferFactList';
import { StockTransferReviewCards } from './StockTransferReviewCards';
import { StockTransferStockCheck } from './StockTransferStockCheck';

interface StockTransferReviewStepProps {
  preview: StockTransferPreviewDto;
  quantity: number;
  form: StockTransferFormState;
  currentUserName?: string;
  draftId: string | null;
  draftReference: string | null;
  draftSaveError: string | null;
  isSavingDraft: boolean;
  isPreviewing: boolean;
  isSubmitting: boolean;
  onRetrySaveDraft: () => void;
  onEditInformation: () => void;
  onEditItem: () => void;
  onBack: () => void;
  onSubmit: () => void;
}

export const StockTransferReviewStep: React.FC<StockTransferReviewStepProps> = ({
  preview,
  quantity,
  form,
  currentUserName,
  draftId,
  draftReference,
  draftSaveError,
  isSavingDraft,
  isPreviewing,
  isSubmitting,
  onRetrySaveDraft,
  onEditInformation,
  onEditItem,
  onBack,
  onSubmit,
}) => {
  const infoFacts: StockTransferFact[] = [
    { label: 'Inventory type', value: transferDomainLabel(form.stockDomain) },
    { label: 'Purpose', value: transferPurposeLabel(form.transferPurpose) },
    { label: 'Transfer date', value: formatTransferSystemDate() },
    { label: 'Route', value: `${preview.fromStoreName} → ${preview.toStoreName}` },
    { label: 'Requested by', value: currentUserName || '—' },
    {
      label: 'Draft reference',
      value: draftReference ? `TRF ${draftReference}` : 'Generated on validation',
    },
    ...(form.remarks.trim()
      ? [{ label: 'Remarks', value: form.remarks.trim() }]
      : []),
  ];

  const itemFacts: StockTransferFact[] = [
    { label: 'Unit', value: preview.unit },
    {
      label: 'Available at source',
      value: `${formatInventoryQuantity(preview.sourceAvailable)} ${preview.unit}`,
    },
    {
      label: 'Transfer quantity',
      value: `${formatInventoryQuantity(quantity)} ${preview.unit}`,
    },
    {
      label: 'Destination balance',
      value: `${formatInventoryQuantity(preview.destinationOnHand)} ${preview.unit}`,
    },
  ];

  const columns = useMemo<TableColumn<StockTransferPreviewDto>[]>(
    () => [
      {
        id: 'reference',
        header: 'Transfer ref',
        tone: 'strong',
        cell: () => draftReference || '—',
      },
      {
        id: 'domain',
        header: 'Inventory type',
        cell: (row) => transferDomainLabel(row.stockDomain),
      },
      {
        id: 'item',
        header: 'Item / SKU',
        cell: (row) => (
          <>
            {row.itemName}
            <span className="text-[11px] text-secondary"> · {row.itemCode}</span>
          </>
        ),
      },
      { id: 'source', header: 'Source godown', cell: (row) => row.fromStoreName },
      { id: 'destination', header: 'Destination', cell: (row) => row.toStoreName },
      {
        id: 'available',
        header: 'Available',
        cell: (row) => `${formatInventoryQuantity(row.sourceAvailable)} ${row.unit}`,
      },
      {
        id: 'quantity',
        header: 'Transfer qty',
        cell: (row) => `${formatInventoryQuantity(quantity)} ${row.unit}`,
      },
      {
        id: 'remaining',
        header: 'Remaining',
        cell: (row) => `${formatInventoryQuantity(Math.max(0, row.sourceRemainingOnHand))} ${row.unit}`,
      },
    ],
    [draftReference, quantity]
  );

  const draftReady = Boolean(draftId && !isSavingDraft && !draftSaveError);
  const submitDisabled =
    !preview.isValid || !draftReady || isPreviewing || isSavingDraft || isSubmitting;

  return (
    <div className="space-y-4">
      <StockTransferReviewCards preview={preview} quantity={quantity} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            action={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onEditInformation}
                disabled={isPreviewing || isSavingDraft || isSubmitting}
              >
                Edit
              </Button>
            }
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Review</p>
            <CardTitle as="h2" className="mt-0.5 text-base font-bold">
              Transfer information
            </CardTitle>
          </CardHeader>
          <StockTransferFactList facts={infoFacts} />
        </Card>

        <Card>
          <CardHeader
            action={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onEditItem}
                disabled={isPreviewing || isSavingDraft || isSubmitting}
              >
                Edit
              </Button>
            }
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">
              Selected item
            </p>
            <CardTitle as="h2" className="mt-0.5 text-base font-bold">
              {preview.itemName}{' '}
              <span className="text-[11px] font-medium text-secondary">{preview.itemCode}</span>
            </CardTitle>
          </CardHeader>
          <StockTransferFactList facts={itemFacts} />
          <p className="mt-4 text-[11px] text-secondary">1 item selected · Single-item transfer</p>
        </Card>
      </div>

      <StockTransferStockCheck preview={preview} />

      <Card padding="none" className="overflow-hidden">
        <div className="p-4">
          <Table<StockTransferPreviewDto>
            data={[preview]}
            columns={columns}
            getRowKey={(row) => row.itemRefId}
            ariaLabel="Selected transfer item review"
          />
        </div>
      </Card>

      <Alert
        tone="warning"
        variant="soft"
        size="md"
        icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        title={<span className="text-[13px] font-bold text-primary">Posting guard</span>}
        aria-label="Posting guard"
      >
        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-secondary">
          <li>Duplicate transfer reference is checked before any stock update.</li>
          <li>This request is pending until an authorized approver approves it.</li>
          <li>Source and destination balances remain unchanged until approval posts both once.</li>
        </ul>
      </Alert>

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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          disabled={isPreviewing || isSavingDraft || isSubmitting}
        >
          Back · Edit
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSubmit}
            disabled={submitDisabled}
          >
            Submit for Approval
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onSubmit}
            loading={isSubmitting}
            loadingText="Submitting..."
            disabled={submitDisabled}
          >
            Confirm Transfer
          </Button>
        </div>
      </div>
    </div>
  );
};
