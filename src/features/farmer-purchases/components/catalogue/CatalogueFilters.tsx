import { Search } from 'lucide-react';
import { FilterPills, Input } from '../../../../shared/components';
import { CATALOGUE_CATEGORY_FILTERS } from '../../../supplier-procurement/constants/catalogueCategories';

export interface FarmerCatalogueFiltersProps {
  search: string;
  category: string;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
}

export function CatalogueFilters({
  search,
  category,
  onSearchChange,
  onCategoryChange,
}: FarmerCatalogueFiltersProps) {
  return (
    <div className="sp-catalogue-toolbar">
      <div className="sp-catalogue-search">
        <Input
          type="search"
          size="sm"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search seed, fertiliser, pesticide, equipment..."
          aria-label="Search farmer products"
          leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
        />
      </div>
      <FilterPills
        options={CATALOGUE_CATEGORY_FILTERS}
        value={category as (typeof CATALOGUE_CATEGORY_FILTERS)[number]['value']}
        onChange={(value) => onCategoryChange(String(value))}
        ariaLabel="Farmer product categories"
      />
    </div>
  );
}
