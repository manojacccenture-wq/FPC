import { useState } from 'react';

export interface FarmerCatalogueFiltersState {
  search: string;
  category: string;
  storeId: string;
  page: number;
  pageSize: number;
}

const initialFilters: FarmerCatalogueFiltersState = {
  search: '',
  category: 'All',
  storeId: '',
  page: 1,
  pageSize: 24,
};

export function useFarmerCatalogueFilters() {
  const [filters, setFilters] = useState<FarmerCatalogueFiltersState>(initialFilters);

  const setSearch = (search: string) => setFilters((prev) => ({ ...prev, search, page: 1 }));
  const setCategory = (category: string) => setFilters((prev) => ({ ...prev, category, page: 1 }));
  const setStoreId = (storeId: string) => setFilters((prev) => ({ ...prev, storeId, page: 1 }));
  const setPage = (page: number) => setFilters((prev) => ({ ...prev, page }));
  const resetFilters = () => setFilters(initialFilters);

  return { filters, setSearch, setCategory, setStoreId, setPage, resetFilters };
}
