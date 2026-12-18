import { useState } from 'react';
import { Alert, Button, Input, Modal, SegmentedChoice, Select, Textarea } from '../../../../shared/components';
import { farmerSellingPriceSchema } from '../../schemas/farmerPurchase.schema';
import type {
  FarmerPricingMethod,
  FarmerSellingPriceConfigDto,
  UpsertFarmerSellingPriceRequest,
} from '../../types/farmerPurchase.types';

export interface ProductOption {
  id: string;
  label: string;
}

export interface PricingStoreOption {
  id: string;
  label: string;
}

export interface FarmerPricingModalProps {
  isOpen: boolean;
  initial?: FarmerSellingPriceConfigDto | null;
  products: ReadonlyArray<ProductOption>;
  stores: ReadonlyArray<PricingStoreOption>;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (productId: string, payload: UpsertFarmerSellingPriceRequest) => Promise<void> | void;
}

export function FarmerPricingModal({
  isOpen,
  initial,
  products,
  stores,
  isLoading = false,
  onClose,
  onSubmit,
}: FarmerPricingModalProps) {
  const [form, setForm] = useState<{
    productId: string;
    storeId: string;
    pricingMethod: FarmerPricingMethod;
    manualInclusivePrice: string;
    benchmarkCostPrice: string;
    marginPercent: string;
    costBasisSource: string;
    effectiveFromDate: string;
    remarks: string;
    error: string | null;
  }>(() => ({
    productId: initial?.inputProductId ?? '',
    storeId: initial?.storeId ?? '',
    pricingMethod: (initial?.pricingMethod as FarmerPricingMethod) ?? 'Manual',
    manualInclusivePrice: initial?.manualInclusivePrice != null ? String(initial.manualInclusivePrice) : '',
    benchmarkCostPrice: initial?.benchmarkCostPrice != null ? String(initial.benchmarkCostPrice) : '',
    marginPercent: initial?.marginPercent != null ? String(initial.marginPercent) : '',
    costBasisSource: initial?.costBasisSource ?? '',
    effectiveFromDate: initial?.effectiveFromDate ?? '',
    remarks: '',
    error: null,
  }));

  const handleSubmit = async () => {
    if (!form.productId) {
      setForm((prev) => ({ ...prev, error: 'Select a product to configure.' }));
      return;
    }
    const payload: UpsertFarmerSellingPriceRequest = {
      storeId: form.storeId || null,
      pricingMethod: form.pricingMethod,
      manualInclusivePrice:
        form.pricingMethod === 'Manual' && form.manualInclusivePrice
          ? Number(form.manualInclusivePrice)
          : null,
      benchmarkCostPrice:
        form.pricingMethod === 'MarginPercentage' && form.benchmarkCostPrice
          ? Number(form.benchmarkCostPrice)
          : null,
      marginPercent:
        form.pricingMethod === 'MarginPercentage' && form.marginPercent
          ? Number(form.marginPercent)
          : null,
      effectiveFromDate: form.effectiveFromDate || null,
      costBasisSource: form.costBasisSource.trim() || null,
      remarks: form.remarks.trim() || null,
    };
    const parsed = farmerSellingPriceSchema.safeParse(payload);
    if (!parsed.success) {
      setForm((prev) => ({
        ...prev,
        error: parsed.error.issues[0]?.message ?? 'Check the pricing details.',
      }));
      return;
    }
    setForm((prev) => ({ ...prev, error: null }));
    await onSubmit(form.productId, payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initial ? 'Update Farmer Selling Price' : 'Configure Farmer Selling Price'}
      description="Enter GST-inclusive farmer selling prices. A store override takes priority over the FPC default."
      size="lg"
      showCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
            Close
          </Button>
          <Button type="button" variant="primary" onClick={() => void handleSubmit()} isLoading={isLoading}>
            Save Price
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select
          label="Product"
          required
          size="sm"
          value={form.productId}
          disabled={Boolean(initial)}
          onChange={(event) => setForm((prev) => ({ ...prev, productId: String(event.target.value) }))}
          options={[
            { value: '', label: 'Select product' },
            ...products.map((product) => ({ value: product.id, label: product.label })),
          ]}
        />
        <Select
          label="Price scope"
          size="sm"
          value={form.storeId}
          onChange={(event) => setForm((prev) => ({ ...prev, storeId: String(event.target.value) }))}
          options={[
            { value: '', label: 'FPC default (all stores)' },
            ...stores.map((store) => ({ value: store.id, label: store.label })),
          ]}
        />
        <SegmentedChoice
          options={[
            { value: 'Manual', label: 'Manual Fixed Price' },
            { value: 'MarginPercentage', label: 'Margin %' },
          ]}
          value={form.pricingMethod}
          onChange={(value) => setForm((prev) => ({ ...prev, pricingMethod: value }))}
          ariaLabel="Pricing method"
        />
        {form.pricingMethod === 'Manual' ? (
          <Input
            label="GST-inclusive selling price"
            required
            type="number"
            min="0.01"
            step="0.01"
            size="sm"
            value={form.manualInclusivePrice}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, manualInclusivePrice: event.target.value }))
            }
            helperText="Final price paid by the farmer, inclusive of GST."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Confirmed benchmark cost"
              required
              type="number"
              min="0.01"
              step="0.01"
              size="sm"
              value={form.benchmarkCostPrice}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, benchmarkCostPrice: event.target.value }))
              }
              helperText="FPC-confirmed internal cost; never auto-read from supplier links."
            />
            <Input
              label="Margin %"
              required
              type="number"
              min="0.01"
              step="0.01"
              size="sm"
              value={form.marginPercent}
              onChange={(event) => setForm((prev) => ({ ...prev, marginPercent: event.target.value }))}
              helperText="Applied to benchmark cost to derive the GST-inclusive price."
            />
            <Input
              label="Cost basis source"
              size="sm"
              value={form.costBasisSource}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, costBasisSource: event.target.value }))
              }
              placeholder="Internal note on the confirmed cost basis"
              containerClassName="sm:col-span-2"
            />
          </div>
        )}
        <Input
          label="Effective from"
          type="date"
          size="sm"
          value={form.effectiveFromDate}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, effectiveFromDate: event.target.value }))
          }
          helperText="Leave blank to use today's Indian business date."
        />
        <Textarea
          label="Remarks"
          maxLength={500}
          value={form.remarks}
          onChange={(event) => setForm((prev) => ({ ...prev, remarks: event.target.value }))}
        />
        {form.error && <Alert tone="danger" variant="bordered">{form.error}</Alert>}
      </div>
    </Modal>
  );
}
