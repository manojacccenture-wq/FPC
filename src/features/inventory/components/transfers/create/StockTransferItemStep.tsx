import React from 'react';
import { Lock } from 'lucide-react';
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  type SelectOption,
} from '../../../../../shared/components';
import type { StockTransferFormState } from '../../../types/inventory.types';

interface StockTransferItemStepProps {
  form: StockTransferFormState;
  itemOptions: SelectOption[];
  selectedItemFallback: SelectOption | null;
  itemSearch: string;
  itemsLoading: boolean;
  itemsError: boolean;
  onItemSearchChange: (value: string) => void;
  onRetryItems: () => void;
  onChange: (patch: Partial<StockTransferFormState>) => void;
  onItemChange: (itemId: string) => void;
  onBack: () => void;
  onValidate: () => void;
  busy: boolean;
  isValidating: boolean;
}

export const StockTransferItemStep: React.FC<StockTransferItemStepProps> = ({
  form,
  itemOptions,
  selectedItemFallback,
  itemSearch,
  itemsLoading,
  itemsError,
  onItemSearchChange,
  onRetryItems,
  onChange,
  onItemChange,
  onBack,
  onValidate,
  busy,
  isValidating,
}) => (
  <Card>
    <CardHeader>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-secondary">Step 2 of 4</p>
        <CardTitle as="h2" className="mt-0.5 text-base font-bold">
          Select item and quantity
        </CardTitle>
        <CardDescription className="text-xs">
          One item per transfer. Farmer products use automatic FEFO batch selection.
        </CardDescription>
      </div>
    </CardHeader>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <Select
          id="trf-item"
          size="sm"
          label={form.stockDomain === 'Produce' ? 'Commodity' : 'Farmer product'}
          value={form.itemRefId}
          onChange={(event) => onItemChange(String(event.target.value))}
          options={itemOptions}
          placeholder={`Select ${
            form.stockDomain === 'Produce' ? 'commodity' : 'farmer product'
          }...`}
          searchable
          searchValue={itemSearch}
          onSearchChange={onItemSearchChange}
          isLoading={itemsLoading}
          loadError={itemsError ? 'Could not load items.' : null}
          onRetry={onRetryItems}
          searchPlaceholder="Search by item name or code..."
          selectedOptionFallback={selectedItemFallback}
          disabled={busy}
          emptyMessage="No matching items found"
        />
      </div>

      <Input
        id="trf-qty"
        size="sm"
        type="number"
        min={0.001}
        step={0.001}
        label={`Quantity (${form.itemUnit || 'kg'})`}
        placeholder="e.g. 2000"
        value={form.quantity}
        onChange={(event) => onChange({ quantity: event.target.value })}
        disabled={busy}
      />

      <Input
        id="trf-batch-mode"
        size="sm"
        label="Batch selection"
        value="FEFO (automatic)"
        readOnly
      />
    </div>

    <div className="mt-4 flex items-start gap-2 rounded-xl border border-default bg-surface-muted p-3 text-xs leading-relaxed text-secondary">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        Stock is checked against live balances. Nothing moves until an authorized approver approves
        and posts the request.
      </span>
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
      <Button type="button" variant="outline" size="sm" onClick={onBack} disabled={busy}>
        Back
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={onValidate}
        loading={isValidating}
        loadingText="Validating stock..."
      >
        Validate stock
      </Button>
    </div>
  </Card>
);
