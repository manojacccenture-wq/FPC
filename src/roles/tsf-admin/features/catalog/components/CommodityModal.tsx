import { useState, type FormEvent } from 'react';
import { Button, Checkbox, Input, Modal, MultiSelect, Select } from '../../../../../shared/components';
import { resolveErrorMessage } from '../../../../../shared/forms';
import {
  useCreateCommodityMutation,
  useUpdateCommodityMutation,
  type CatalogCommodityDto,
  type CommodityItemKind,
} from '../../../../../features/onboarding/api/businessCatalogApi';
import {
  ITEM_KIND_OPTIONS,
  parseAliasList,
  type MultiSelectOption,
  type SelectOption,
} from './catalogFormUtils';

interface CommodityFormState {
  id: string | null;
  code: string;
  exactName: string;
  displayName: string;
  primarySectorId: string;
  sectorIds: string[];
  businessActivityIds: string[];
  itemKind: CommodityItemKind;
  aliasesText: string;
  displayOrder: string;
  isActive: boolean;
}

function buildInitialForm(item: CatalogCommodityDto | null): CommodityFormState {
  if (!item) {
    return {
      id: null,
      code: '',
      exactName: '',
      displayName: '',
      primarySectorId: '',
      sectorIds: [],
      businessActivityIds: [],
      itemKind: 'PRODUCE',
      aliasesText: '',
      displayOrder: '100',
      isActive: true,
    };
  }
  return {
    id: item.id,
    code: item.code,
    exactName: item.exactName,
    displayName: item.displayName,
    primarySectorId: item.primarySectorId ?? '',
    sectorIds: item.sectorIds ?? [],
    businessActivityIds: item.businessActivityIds ?? [],
    itemKind: item.itemKind,
    aliasesText: (item.legacyAliases ?? []).join(', '),
    displayOrder: String(item.displayOrder ?? 0),
    isActive: item.isActive,
  };
}

export interface CommodityModalProps {
  isOpen: boolean;
  commodity: CatalogCommodityDto | null;
  sectorSelectOptions: SelectOption[];
  sectorMultiOptions: MultiSelectOption[];
  activityMultiOptions: MultiSelectOption[];
  onClose: () => void;
}

export function CommodityModal({
  isOpen,
  commodity,
  sectorSelectOptions,
  sectorMultiOptions,
  activityMultiOptions,
  onClose,
}: CommodityModalProps) {
  const [form, setForm] = useState<CommodityFormState>(() => buildInitialForm(commodity));
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createCommodity, { isLoading: isCreating }] = useCreateCommodityMutation();
  const [updateCommodity, { isLoading: isUpdating }] = useUpdateCommodityMutation();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload = {
      code: form.code.trim(),
      exactName: form.exactName.trim(),
      displayName: form.displayName.trim(),
      primarySectorId: form.primarySectorId || null,
      sectorIds: form.sectorIds,
      businessActivityIds: form.businessActivityIds,
      itemKind: form.itemKind,
      legacyAliases: parseAliasList(form.aliasesText),
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    };

    try {
      if (form.id) {
        await updateCommodity({ id: form.id, body: payload }).unwrap();
      } else {
        await createCommodity(payload).unwrap();
      }
      onClose();
    } catch (err) {
      setSubmitError(resolveErrorMessage(err, 'Failed to save master commodity entry.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={form.id ? 'Edit Master Commodity' : 'Add Master Commodity'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div className="catalog-status-banner catalog-status-banner--error">{submitError}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Stable Code *"
            required
            disabled={Boolean(form.id)}
            placeholder="BLACK_RICE"
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            helperText={
              form.id
                ? 'Immutable after creation.'
                : 'Uppercase identifier, independent of display name.'
            }
          />
          <Select
            label="Item Kind *"
            value={form.itemKind}
            onChange={(e) =>
              setForm((p) => ({ ...p, itemKind: e.target.value as CommodityItemKind }))
            }
            options={ITEM_KIND_OPTIONS}
          />
          <Input
            label="Exact Name *"
            required
            placeholder="Black Rice"
            value={form.exactName}
            onChange={(e) => setForm((p) => ({ ...p, exactName: e.target.value }))}
          />
          <Input
            label="Display Name *"
            required
            placeholder="Black Rice (Chak-Hao)"
            value={form.displayName}
            onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
          />
          <Select
            label="Primary Sector"
            value={form.primarySectorId}
            onChange={(e) => setForm((p) => ({ ...p, primarySectorId: e.target.value }))}
            options={sectorSelectOptions}
          />
          <Input
            label="Display Order"
            type="number"
            value={form.displayOrder}
            onChange={(e) => setForm((p) => ({ ...p, displayOrder: e.target.value }))}
          />
          <div className="md:col-span-2">
            <MultiSelect
              label="All Mapped Sectors"
              options={sectorMultiOptions}
              value={form.sectorIds}
              onChange={(vals) => setForm((p) => ({ ...p, sectorIds: vals }))}
              placeholder="Select sectors..."
            />
          </div>
          <div className="md:col-span-2">
            <MultiSelect
              label="Linked Business Activities"
              options={activityMultiOptions}
              value={form.businessActivityIds}
              onChange={(vals) => setForm((p) => ({ ...p, businessActivityIds: vals }))}
              placeholder="Select activities that handle this commodity..."
            />
          </div>
          <div className="md:col-span-2">
            <Input
              label="Legacy Aliases (comma-separated)"
              placeholder="chak hao, kala chawal"
              value={form.aliasesText}
              onChange={(e) => setForm((p) => ({ ...p, aliasesText: e.target.value }))}
            />
          </div>
        </div>

        <Checkbox
          size="sm"
          label="Active (selectable by FPCs)"
          checked={form.isActive}
          onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
          labelClassName="text-xs font-semibold text-primary"
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isCreating || isUpdating}>
            Save Commodity
          </Button>
        </div>
      </form>
    </Modal>
  );
}
