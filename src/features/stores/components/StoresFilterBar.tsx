import React from 'react';
import { Search } from 'lucide-react';
import { Card, Input, Select } from '../../../shared/components';
import {
  STORE_STATUS_OPTIONS,
  STORE_TYPE_OPTIONS,
  getRecentMonthOptions,
} from '../constants/storeOptions';
import type {
  StoreDistrictFilterOptionDto,
  StoreStatus,
  StoreType,
} from '../types/store.types';

interface StoresFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  status: StoreStatus | '';
  onStatusChange: (value: StoreStatus | '') => void;
  district: string;
  onDistrictChange: (value: string) => void;
  districtOptions: StoreDistrictFilterOptionDto[];
  storeType: StoreType | '';
  onStoreTypeChange: (value: StoreType | '') => void;
  yearMonth: string;
  onYearMonthChange: (value: string) => void;
}

export const StoresFilterBar: React.FC<StoresFilterBarProps> = ({
  search,
  onSearchChange,
  status,
  onStatusChange,
  district,
  onDistrictChange,
  districtOptions,
  storeType,
  onStoreTypeChange,
  yearMonth,
  onYearMonthChange,
}) => {
  const monthOptions = getRecentMonthOptions(6);

  return (
    <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-end">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700" htmlFor="store-search-input">
            Search stores
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              id="store-search-input"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Store name or store ID"
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700" htmlFor="store-status-filter">
            Store Status
          </label>
          <Select
            id="store-status-filter"
            value={status}
            onChange={(e) => onStatusChange(e.target.value as StoreStatus | '')}
          >
            <option value="">All statuses</option>
            {STORE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700" htmlFor="store-district-filter">
            District
          </label>
          <Select
            id="store-district-filter"
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
          >
            <option value="">All districts</option>
            {districtOptions.map((opt) => (
              <option key={opt.districtName} value={opt.districtName}>
                {opt.districtName}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700" htmlFor="store-type-filter">
            Store Type
          </label>
          <Select
            id="store-type-filter"
            value={storeType}
            onChange={(e) => onStoreTypeChange(e.target.value as StoreType | '')}
          >
            <option value="">All types</option>
            {STORE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-700" htmlFor="store-month-filter">
            Date Range
          </label>
          <Select
            id="store-month-filter"
            value={yearMonth}
            onChange={(e) => onYearMonthChange(e.target.value)}
          >
            {monthOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Card>
  );
};
