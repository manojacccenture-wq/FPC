import React from 'react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
  type SelectOption,
} from '../../../../../shared/components';
import { STOCK_TRANSFER_RULES } from '../../../constants/stockTransferRules';
import type {
  StockDomain,
  StockTransferDetailDto,
  StockTransferFormState,
  TransferPurpose,
} from '../../../types/inventory.types';
import { formatTransferSystemDate } from '../../../utils/stockTransferFormat';

const DOMAIN_OPTIONS: SelectOption[] = [
  { value: 'Produce', label: 'Commodity (kg)' },
  { value: 'Input', label: 'Farmer product (batch FEFO)' },
];

interface StockTransferInformationStepProps {
  form: StockTransferFormState;
  initialDraft?: StockTransferDetailDto;
  currentUserName?: string;
  canApprove: boolean;
  busy: boolean;
  godownOptions: SelectOption[];
  destinationOptions: SelectOption[];
  godownsLoading: boolean;
  godownsError: boolean;
  onRetryGodowns: () => void;
  onChange: (patch: Partial<StockTransferFormState>) => void;
  onDomainChange: (domain: StockDomain) => void;
  onPurposeChange: (purpose: TransferPurpose) => void;
  onNext: () => void;
  onCancel: () => void;
}

export const StockTransferInformationStep: React.FC<StockTransferInformationStepProps> = ({
  form,
  initialDraft,
  currentUserName,
  canApprove,
  busy,
  godownOptions,
  destinationOptions,
  godownsLoading,
  godownsError,
  onRetryGodowns,
  onChange,
  onDomainChange,
  onPurposeChange,
  onNext,
  onCancel,
}) => {
  const purposeOptions: SelectOption[] = [
    { value: 'Standard', label: 'Standard transfer (non-expired only)' },
    ...(form.stockDomain === 'Input' &&
    (canApprove || form.transferPurpose === 'QuarantineDisposal')
      ? [{ value: 'QuarantineDisposal', label: 'Quarantine disposal (expired allowed)' }]
      : []),
  ];

  const godownLoadError = godownsError ? 'Could not load godowns.' : null;
  const noQuarantineGodown =
    form.transferPurpose === 'QuarantineDisposal' &&
    destinationOptions.length === 0 &&
    !godownsLoading;

  return (
    <Card>
      <CardHeader>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Step 1 of 4</p>
          <CardTitle as="h2" className="mt-0.5 text-base font-bold">
            Transfer information
          </CardTitle>
          <CardDescription className="text-xs">
            Choose the route and transfer purpose. Transfer date is system generated.
          </CardDescription>
        </div>
      </CardHeader>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Select
          id="trf-domain"
          size="sm"
          label="Inventory type"
          value={form.stockDomain}
          disabled={Boolean(initialDraft)}
          onChange={(event) => onDomainChange(String(event.target.value) as StockDomain)}
          options={DOMAIN_OPTIONS}
        />

        <Select
          id="trf-purpose"
          size="sm"
          label="Transfer purpose"
          value={form.transferPurpose}
          onChange={(event) => onPurposeChange(String(event.target.value) as TransferPurpose)}
          options={purposeOptions}
        />

        <Input
          id="trf-date"
          size="sm"
          label="Transfer date"
          value={`${formatTransferSystemDate()} (system generated)`}
          readOnly
        />

        <Input
          id="trf-requested-by"
          size="sm"
          label="Requested by"
          value={currentUserName || '—'}
          readOnly
        />

        <Select
          id="trf-from"
          size="sm"
          label="From"
          value={form.fromStoreId}
          onChange={(event) => onChange({ fromStoreId: String(event.target.value) })}
          options={godownOptions}
          placeholder={godownsLoading ? 'Loading godowns...' : 'Select source godown...'}
          isLoading={godownsLoading}
          loadError={godownLoadError}
          onRetry={onRetryGodowns}
          disabled={busy}
          searchable
          searchPlaceholder="Search source godown..."
          emptyMessage="No active godowns found"
        />

        <Select
          id="trf-to"
          size="sm"
          label="To"
          value={form.toStoreId}
          onChange={(event) => onChange({ toStoreId: String(event.target.value) })}
          options={destinationOptions}
          placeholder={
            form.transferPurpose === 'QuarantineDisposal'
              ? 'Select quarantine godown...'
              : 'Select destination godown...'
          }
          isLoading={godownsLoading}
          loadError={godownLoadError}
          onRetry={onRetryGodowns}
          disabled={busy}
          searchable
          searchPlaceholder="Search destination godown..."
          emptyMessage="No active godowns found"
          helperText={
            noQuarantineGodown
              ? 'No active quarantine godown found. Designate one in Store Management first.'
              : undefined
          }
        />

        {form.transferPurpose === 'QuarantineDisposal' && (
          <div className="md:col-span-2">
            <Textarea
              id="trf-exp-reason"
              rows={2}
              label={`Quarantine / expired stock justification (min ${STOCK_TRANSFER_RULES.minQuarantineReason} characters)`}
              value={form.expiredExceptionReason}
              onChange={(event) => onChange({ expiredExceptionReason: event.target.value })}
              placeholder="Explain why expired stock is moving to quarantine disposal..."
              disabled={busy}
            />
          </div>
        )}

        <div className="md:col-span-2">
          <Textarea
            id="trf-remarks"
            rows={2}
            label="Remarks (optional)"
            value={form.remarks}
            onChange={(event) => onChange({ remarks: event.target.value })}
            placeholder="Optional transfer notes..."
            disabled={busy}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={onNext} disabled={busy}>
          Continue to items
        </Button>
      </div>
    </Card>
  );
};
