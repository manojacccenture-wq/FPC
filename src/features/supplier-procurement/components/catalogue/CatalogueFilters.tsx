import { Search } from 'lucide-react';
import { FilterPills, Input } from '../../../../shared/components';
import { CATALOGUE_CATEGORY_FILTERS } from '../../constants/catalogueCategories';
import type { CatalogueCategoryFilter } from '../../types/supplierProcurement.types';

export interface CatalogueFiltersProps {
  search: string;
  category: CatalogueCategoryFilter;
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: CatalogueCategoryFilter) => void;
}

export function CatalogueFilters({
  search,
  category,
  onSearchChange,
  onCategoryChange,
}: CatalogueFiltersProps) {
  return (
    <div className="sp-catalogue-toolbar">
      <div className="sp-catalogue-search">
        <Input
          type="search"
          size="sm"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search seed, fertiliser, pesticide, equipment..."
          aria-label="Search products"
          leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
        />
      </div>
      <FilterPills
        options={CATALOGUE_CATEGORY_FILTERS}
        value={category}
        onChange={onCategoryChange}
        ariaLabel="Product categories"
      />
    </div>
  );
}
