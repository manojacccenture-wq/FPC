import { Download, Plus, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Pagination,
  Select,
  Table,
  type TableColumn,
} from '../../../shared/components';
import type { PartnerFilterState } from '../hooks/usePartnerFilters';

interface PartnerListingTableProps<T> {
  eyebrow?: string;
  title: string;
  subtitle: string;
  searchLabel: string;
  searchPlaceholder: string;
  filterLabel: string;
  filterAllLabel: string;
  filterOptions: { value: string; label: string }[];
  addButtonLabel: string;
  footerSubjectPlural: string;
  filters: PartnerFilterState;
  onSearchChange: (val: string) => void;
  onCategoryOrTypeChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  items: T[];
  totalCount: number;
  totalPages: number;
  columns: TableColumn<T>[];
  getRowKey: (row: T) => string;
  isLoading?: boolean;
  readOnly?: boolean;
  onAdd: () => void;
  onExportCsv: () => void;
}

export function PartnerListingTable<T>({
  eyebrow = 'AGRI BUSINESS',
  title,
  subtitle,
  searchLabel,
  searchPlaceholder,
  filterLabel,
  filterAllLabel,
  filterOptions,
  addButtonLabel,
  footerSubjectPlural,
  filters,
  onSearchChange,
  onCategoryOrTypeChange,
  onPageChange,
  onPageSizeChange,
  items,
  totalCount,
  totalPages,
  columns,
  getRowKey,
  isLoading = false,
  readOnly = false,
  onAdd,
  onExportCsv,
}: PartnerListingTableProps<T>) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
            {eyebrow}
          </p>
          <div className="mt-1 flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <Badge variant="success" size="sm" pill>
              Online
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <Button type="button" variant="secondary" onClick={onExportCsv} disabled={items.length === 0} className="gap-2">
            <Download className="w-4 h-4" />
            Export
          </Button>
          {!readOnly && (
            <Button type="button" variant="primary" data-tour="partner-add-btn" onClick={onAdd} className="gap-2">
              <Plus className="w-4 h-4" />
              {addButtonLabel}
            </Button>
          )}
        </div>
      </div>

      <Card className="p-4 bg-white border border-slate-200/80 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="flex flex-col gap-1.5" data-tour="partner-search">
            <label className="text-xs font-medium text-slate-700">{searchLabel}</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={filters.search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5" data-tour="partner-filter">
            <label className="text-xs font-medium text-slate-700">{filterLabel}</label>
            <Select
              value={filters.categoryOrType}
              onChange={(e) => onCategoryOrTypeChange(e.target.value)}
            >
              <option value="">{filterAllLabel}</option>
              {filterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card className="bg-white border border-slate-200/80 shadow-xs overflow-hidden" data-tour="partner-table">
        <Table
          data={items}
          columns={columns}
          getRowKey={getRowKey}
          isLoading={isLoading}
          emptyState={`No ${footerSubjectPlural} found.`}
        />

        {totalCount > 0 && (
          <div className="px-5 py-3 border-t border-slate-100">
            <Pagination pageNumber={filters.pageNumber} pageSize={filters.pageSize} totalCount={totalCount} totalPages={Math.max(1, totalPages)} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} isLoading={isLoading} />
          </div>
        )}
      </Card>

      <p className="text-xs text-slate-500 px-1">
        Showing {totalCount} {totalCount === 1 ? footerSubjectPlural.replace(/s$/, '') : footerSubjectPlural} • Bank accounts are masked for privacy.
      </p>
    </div>
  );
}
