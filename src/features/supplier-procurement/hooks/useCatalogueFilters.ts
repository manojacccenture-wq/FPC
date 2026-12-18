import { useState } from 'react';
import type {
  CatalogueCategoryFilter,
  InputProductCategory,
  PurchaseOrderFilterParams,
  PurchaseOrderStatus,
} from '../types/supplierProcurement.types';

export interface CatalogueFiltersState {
  search: string;
  category: CatalogueCategoryFilter;
  supplierId: string;
  page: number;
  pageSize: number;
}

const initialCatalogueFilters: CatalogueFiltersState = {
  search: '',
  category: 'All',
  supplierId: '',
  page: 1,
  pageSize: 24,
};

export function useCatalogueFilters() {
  const [filters, setFilters] = useState<CatalogueFiltersState>(initialCatalogueFilters);

  const setSearch = (search: string) =>
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  const setCategory = (category: InputProductCategory | 'All') =>
    setFilters((prev) => ({ ...prev, category, page: 1 }));
  const setSupplierId = (supplierId: string) =>
    setFilters((prev) => ({ ...prev, supplierId, page: 1 }));
  const setPage = (page: number) => setFilters((prev) => ({ ...prev, page }));

  return { filters, setSearch, setCategory, setSupplierId, setPage };
}

export interface PurchaseOrdersFiltersState {
  search: string;
  status: 'All' | PurchaseOrderStatus;
  supplierId: string;
  page: number;
  pageSize: number;
}

const initialOrderFilters: PurchaseOrdersFiltersState = {
  search: '',
  status: 'All',
  supplierId: '',
  page: 1,
  pageSize: 10,
};

export function usePurchaseOrderFilters() {
  const [filters, setFilters] = useState<PurchaseOrdersFiltersState>(initialOrderFilters);

  const setSearch = (search: string) => setFilters((prev) => ({ ...prev, search, page: 1 }));
  const setStatus = (status: 'All' | PurchaseOrderStatus) =>
    setFilters((prev) => ({ ...prev, status, page: 1 }));
  const setSupplierId = (supplierId: string) =>
    setFilters((prev) => ({ ...prev, supplierId, page: 1 }));
  const setPage = (page: number) => setFilters((prev) => ({ ...prev, page }));
  const setPageSize = (pageSize: number) => setFilters((prev) => ({ ...prev, pageSize, page: 1 }));

  const queryParams: PurchaseOrderFilterParams = {
    search: filters.search,
    status: filters.status,
    supplierId: filters.supplierId || undefined,
    pageNumber: filters.page,
    pageSize: filters.pageSize,
  };

  return { filters, queryParams, setSearch, setStatus, setSupplierId, setPage, setPageSize };
}
