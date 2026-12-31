import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Input, Select, type SelectOption } from '../../../../shared/components';
import type { EntityLookupOption } from '../../../../shared/types/entityLookup.types';
import {
  SupplierLookupSelect,
  type SupplierLookupResultItem,
} from '../../../business-partners/components/lookup/SupplierLookupSelect';
import {
  INPUT_CATEGORY_LABELS,
  INPUT_PRODUCT_CATEGORIES,
} from '../../../supplier-procurement/constants/catalogueCategories';
import type {
  FarmerProductDatePreset,
  FarmerProductStatusFilter,
} from '../../types/inventory.types';

export interface FarmerProductFiltersState {
  search: string;
  category: string;
  storeId: string;
  stockStatus: FarmerProductStatusFilter;
  supplierId: string;
  supplierFallback: EntityLookupOption<SupplierLookupResultItem> | null;
  unit: string;
  datePreset: FarmerProductDatePreset;
  dateFrom: string;
  dateTo: string;
}

interface FarmerProductFilterBarProps {
  filters: FarmerProductFiltersState;
  storeOptions: SelectOption[];
  godownsLoading?: boolean;
  godownsError?: boolean;
  onRetryGodowns?: () => void;
  availableUnits: ReadonlyArray<string>;
  onPatchFilters: (patch: Partial<FarmerProductFiltersState>) => void;
  onDatePresetChange: (preset: FarmerProductDatePreset) => void;
  onReset: () => void;
}

const CATEGORY_OPTIONS = [
  { value: '', label: 'Category' },
  ...INPUT_PRODUCT_CATEGORIES.map((category) => ({
    value: category,
    label: INPUT_CATEGORY_LABELS[category],
  })),
];

const STATUS_OPTIONS: Array<{ value: FarmerProductStatusFilter; label: string }> = [
  { value: '', label: 'Status' },
  { value: 'Active', label: 'Active' },
  { value: 'LowStock', label: 'Low stock' },
  { value: 'OutOfStock', label: 'Out of stock' },
  { value: 'Inactive', label: 'Inactive' },
  { value: 'ReorderNotConfigured', label: 'Reorder not configured' },
];

const DATE_PRESET_OPTIONS: Array<{ value: FarmerProductDatePreset; label: string }> = [
  { value: 'all', label: 'Date range' },
  { value: 'today', label: 'Today' },
  { value: 'last7', label: 'Last 7 days' },
  { value: 'last30', label: 'Last 30 days' },
  { value: 'thisFy', label: 'This FY' },
  { value: 'custom', label: 'Custom range' },
];

export const FarmerProductFilterBar: React.FC<FarmerProductFilterBarProps> = ({
  filters,
  storeOptions,
  godownsLoading = false,
  godownsError = false,
  onRetryGodowns,
  availableUnits,
  onPatchFilters,
  onDatePresetChange,
  onReset,
}) => {
  const unitOptions = [
    { value: '', label: 'Unit' },
    ...availableUnits.map((unit) => ({ value: unit, label: unit })),
  ];

  const godownOptions = storeOptions.map((option) =>
    option.value === '' ? { value: '', label: 'Godown' } : option
  );

  return (
    <div className="inventory-filter-row inventory-fp-filter-row">
      <div className="inventory-search-field inventory-fp-search">
        <Input
          label="Search product / SKU"
          size="sm"
          value={filters.search}
          onChange={(e) => onPatchFilters({ search: e.target.value })}
          placeholder="Urea, INP-003..."
        />
      </div>

      <div className="inventory-fp-filter-item">
        <Select
          aria-label="Category"
          size="sm"
          value={filters.category}
          onChange={(e) => onPatchFilters({ category: String(e.target.value) })}
          options={CATEGORY_OPTIONS}
        />
      </div>

      <div className="inventory-fp-filter-item">
        <Select
          aria-label="Godown"
          size="sm"
          value={filters.storeId}
          onChange={(e) => onPatchFilters({ storeId: String(e.target.value) })}
          options={godownOptions}
          searchable
          isLoading={godownsLoading}
          loadError={godownsError ? 'Could not load godown options.' : null}
          onRetry={onRetryGodowns}
          emptyMessage="No godowns found"
        />
      </div>

      <div className="inventory-fp-filter-item">
        <Select
          aria-label="Status"
          size="sm"
          value={filters.stockStatus}
          onChange={(e) =>
            onPatchFilters({ stockStatus: String(e.target.value) as FarmerProductStatusFilter })
          }
          options={STATUS_OPTIONS}
        />
      </div>

      <div className="inventory-fp-filter-item inventory-fp-filter-item--supplier">
        <SupplierLookupSelect
          variant="directory"
          aria-label="Supplier"
          size="sm"
          value={filters.supplierId}
          placeholder="Supplier"
          allowClear
          clearLabel="All suppliers"
          selectedOptionFallback={filters.supplierFallback}
          onChange={(supplierId, supplier) =>
            onPatchFilters({
              supplierId,
              supplierFallback: supplier
                ? {
                    value: supplierId,
                    label: 'businessName' in supplier ? supplier.businessName : supplier.supplierName,
                    raw: supplier,
                  }
                : null,
            })
          }
        />
      </div>

      <div className="inventory-fp-filter-item inventory-fp-filter-item--unit">
        <Select
          aria-label="Unit"
          size="sm"
          value={filters.unit}
          onChange={(e) => onPatchFilters({ unit: String(e.target.value) })}
          options={unitOptions}
        />
      </div>

      <div className="inventory-fp-filter-item">
        <Select
          aria-label="Date range"
          size="sm"
          value={filters.datePreset}
          onChange={(e) => onDatePresetChange(String(e.target.value) as FarmerProductDatePreset)}
          options={DATE_PRESET_OPTIONS}
        />
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        iconOnly
        aria-label="Reset filters"
        title="Reset filters"
        onClick={onReset}
      >
        <RotateCcw size={15} />
      </Button>

      {filters.datePreset === 'custom' && (
        <div className="inventory-fp-custom-dates">
          <Input
            label="From date"
            type="date"
            size="sm"
            value={filters.dateFrom}
            onChange={(e) => onPatchFilters({ dateFrom: e.target.value })}
          />
          <Input
            label="To date"
            type="date"
            size="sm"
            value={filters.dateTo}
            onChange={(e) => onPatchFilters({ dateTo: e.target.value })}
          />
        </div>
      )}
    </div>
  );
};
