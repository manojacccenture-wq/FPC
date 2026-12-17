import type { CatalogueCategoryFilter, InputProductCategory } from '../types/supplierProcurement.types';

export const CATALOGUE_CATEGORY_FILTERS: ReadonlyArray<{
  value: CatalogueCategoryFilter;
  label: string;
}> = [
  { value: 'All', label: 'All' },
  { value: 'Seeds', label: 'Seeds' },
  { value: 'Fertiliser', label: 'Fertiliser' },
  { value: 'Pesticide', label: 'Pesticide' },
  { value: 'Equipment', label: 'Equipment' },
  { value: 'Tools', label: 'Tools' },
  { value: 'FarmingInputs', label: 'Farming inputs' },
];

export const INPUT_CATEGORY_LABELS: Record<InputProductCategory, string> = {
  Seeds: 'Seeds',
  Fertiliser: 'Fertiliser',
  Pesticide: 'Pesticide',
  Equipment: 'Equipment',
  Tools: 'Tools',
  FarmingInputs: 'Farming Inputs',
};

export const INPUT_PRODUCT_CATEGORIES: ReadonlyArray<InputProductCategory> = [
  'Seeds',
  'Fertiliser',
  'Pesticide',
  'Equipment',
  'Tools',
  'FarmingInputs',
];

export const PURCHASE_ORDER_STATUS_FILTERS: ReadonlyArray<{
  value: 'All' | 'PendingDelivery' | 'PartiallyReceived' | 'Received';
  label: string;
}> = [
  { value: 'All', label: 'All' },
  { value: 'PendingDelivery', label: 'Pending Delivery' },
  { value: 'PartiallyReceived', label: 'Partially Received' },
  { value: 'Received', label: 'Received' },
];

export const INPUT_UNITS: ReadonlyArray<string> = [
  'kg',
  'bag',
  'litre',
  'unit',
  'nos',
  'kit',
  'pack',
];
