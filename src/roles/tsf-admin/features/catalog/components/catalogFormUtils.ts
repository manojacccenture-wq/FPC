import type { CommodityItemKind } from '../../../../../features/onboarding/api/businessCatalogApi';

export const ITEM_KIND_OPTIONS: { value: CommodityItemKind; label: string }[] = [
  { value: 'PRODUCE', label: 'Raw / Crop Produce' },
  { value: 'PROCESSED_PRODUCT', label: 'Processed / Value-Added' },
  { value: 'LIVESTOCK_PRODUCT', label: 'Livestock / Aquaculture' },
  { value: 'INPUT_SUPPLY', label: 'Agri-Input / Seed / Feed' },
  { value: 'SERVICE_EQUIPMENT', label: 'Machinery / Service' },
];

export interface MultiSelectOption {
  value: string;
  label: string;
  group?: string;
  searchKeywords?: string[];
}

export interface SelectOption {
  value: string;
  label: string;
}

export const parseAliasList = (raw: string): string[] =>
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
