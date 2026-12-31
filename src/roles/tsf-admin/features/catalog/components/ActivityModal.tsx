import { useState, type FormEvent } from 'react';
import { Button, Checkbox, Input, Modal, MultiSelect, Select } from '../../../../../shared/components';
import { resolveErrorMessage } from '../../../../../shared/forms';
import {
  useCreateActivityMutation,
  useUpdateActivityMutation,
  type CatalogBusinessActivityDto,
} from '../../../../../features/onboarding/api/businessCatalogApi';
import { parseAliasList, type MultiSelectOption, type SelectOption } from './catalogFormUtils';

interface ActivityFormState {
  id: string | null;
  code: string;
  name: string;
  categoryGroup: string;
  defaultSectorId: string;
  canBePrimary: boolean;
  canBeOther: boolean;
  isServiceActivity: boolean;
  aliasesText: string;
  recommendedCommodityIds: string[];
  displayOrder: string;
  isActive: boolean;
}

function buildInitialForm(item: CatalogBusinessActivityDto | null): ActivityFormState {
  if (!item) {
    return {
      id: null,
      code: '',
      name: '',
      categoryGroup: 'Crop & Horticulture',
      defaultSectorId: '',
      canBePrimary: true,
      canBeOther: true,
      isServiceActivity: false,
      aliasesText: '',
      recommendedCommodityIds: [],
      displayOrder: '100',
      isActive: true,
    };
  }
  return {
    id: item.id,
    code: item.code,
    name: item.name,
    categoryGroup: item.categoryGroup,
    defaultSectorId: item.defaultSectorId ?? '',
    canBePrimary: item.canBePrimary,
    canBeOther: item.canBeOther,
    isServiceActivity: item.isServiceActivity,
    aliasesText: (item.legacyAliases ?? []).join(', '),
    recommendedCommodityIds: item.recommendedCommodityIds ?? [],
    displayOrder: String(item.displayOrder ?? 0),
    isActive: item.isActive,
  };
}

export interface ActivityModalProps {
  isOpen: boolean;
  activity: CatalogBusinessActivityDto | null;
  sectorSelectOptions: SelectOption[];
  commodityMultiOptions: MultiSelectOption[];
  onClose: () => void;
}

export function ActivityModal({
  isOpen,
  activity,
  sectorSelectOptions,
  commodityMultiOptions,
  onClose,
}: ActivityModalProps) {
  const [form, setForm] = useState<ActivityFormState>(() => buildInitialForm(activity));
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createActivity, { isLoading: isCreating }] = useCreateActivityMutation();
  const [updateActivity, { isLoading: isUpdating }] = useUpdateActivityMutation();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      categoryGroup: form.categoryGroup.trim() || 'General',
      defaultSectorId: form.defaultSectorId || null,
      canBePrimary: form.canBePrimary,
      canBeOther: form.canBeOther,
      isServiceActivity: form.isServiceActivity,
      legacyAliases: parseAliasList(form.aliasesText),
      recommendedCommodityIds: form.recommendedCommodityIds,
      displayOrder: Number(form.displayOrder) || 0,
      isActive: form.isActive,
    };

    try {
      if (form.id) {
        await updateActivity({ id: form.id, body: payload }).unwrap();
      } else {
        await createActivity(payload).unwrap();
      }
      onClose();
    } catch (err) {
      setSubmitError(resolveErrorMessage(err, 'Failed to save master business activity.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={form.id ? 'Edit Business Activity' : 'Add Business Activity'}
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
            placeholder="COLD_CHAIN"
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
          />
          <Input
            label="Category Group *"
            required
            placeholder="Inputs, Processing & Services"
            value={form.categoryGroup}
            onChange={(e) => setForm((p) => ({ ...p, categoryGroup: e.target.value }))}
          />
          <div className="md:col-span-2">
            <Input
              label="Activity Name *"
              required
              placeholder="Cold Chain & Reefer Logistics"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <Select
            label="Default Sector"
            value={form.defaultSectorId}
            onChange={(e) => setForm((p) => ({ ...p, defaultSectorId: e.target.value }))}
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
              label="Recommended Commodities"
              options={commodityMultiOptions}
              value={form.recommendedCommodityIds}
              onChange={(vals) => setForm((p) => ({ ...p, recommendedCommodityIds: vals }))}
              placeholder="Select recommended commodities..."
            />
          </div>
          <div className="md:col-span-2">
            <Input
              label="Legacy Aliases (comma-separated)"
              placeholder="cold storage, refrigeration"
              value={form.aliasesText}
              onChange={(e) => setForm((p) => ({ ...p, aliasesText: e.target.value }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <Checkbox
            size="sm"
            label="Can be Primary Activity"
            checked={form.canBePrimary}
            onChange={(e) => setForm((p) => ({ ...p, canBePrimary: e.target.checked }))}
            labelClassName="text-xs font-semibold text-primary"
          />
          <Checkbox
            size="sm"
            label="Can be Other Activity"
            checked={form.canBeOther}
            onChange={(e) => setForm((p) => ({ ...p, canBeOther: e.target.checked }))}
            labelClassName="text-xs font-semibold text-primary"
          />
          <Checkbox
            size="sm"
            label="Service / Processing Activity"
            checked={form.isServiceActivity}
            onChange={(e) => setForm((p) => ({ ...p, isServiceActivity: e.target.checked }))}
            labelClassName="text-xs font-semibold text-primary"
          />
          <Checkbox
            size="sm"
            label="Active"
            checked={form.isActive}
            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
            labelClassName="text-xs font-semibold text-primary"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={isCreating || isUpdating}>
            Save Activity
          </Button>
        </div>
      </form>
    </Modal>
  );
}
