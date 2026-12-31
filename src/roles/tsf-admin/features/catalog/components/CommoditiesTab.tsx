import { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Pagination,
  Select,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { resolveErrorMessage } from '../../../../../shared/forms';
import {
  useGetCommoditiesPagedQuery,
  type FpcBusinessCatalogDto,
  type CatalogCommodityDto,
} from '../../../../../features/onboarding/api/businessCatalogApi';
import { CommodityModal } from './CommodityModal';

interface CommodityFiltersState {
  search: string;
  sectorId: string;
  status: 'all' | 'active' | 'inactive';
}

export interface CommoditiesTabProps {
  catalog: FpcBusinessCatalogDto | undefined;
  isCreateModalOpen: boolean;
  onCloseCreateModal: () => void;
  onTotalCountChange?: (count: number) => void;
}

export function CommoditiesTab({
  catalog,
  isCreateModalOpen,
  onCloseCreateModal,
}: CommoditiesTabProps) {
  const [filters, setFilters] = useState<CommodityFiltersState>({
    search: '',
    sectorId: '',
    status: 'all',
  });
  const [editingCommodity, setEditingCommodity] = useState<CatalogCommodityDto | null>(null);
  const paging = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: pagedCommodities, isLoading, isFetching, error } = useGetCommoditiesPagedQuery({
    ...paging.paginationParams,
    search: filters.search || undefined,
    sectorId: filters.sectorId || undefined,
    isActive: filters.status === 'all' ? undefined : filters.status === 'active',
  });

  const sectorSelectOptions = useMemo(
    () => [
      { value: '', label: 'Select sector...' },
      ...(catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
    ],
    [catalog]
  );

  const sectorMultiOptions = useMemo(
    () => (catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
    [catalog]
  );

  const activityMultiOptions = useMemo(
    () =>
      (catalog?.activities ?? []).map((a) => ({
        value: a.id,
        label: a.name,
        group: a.categoryGroup,
      })),
    [catalog]
  );

  const columns = useMemo<TableColumn<CatalogCommodityDto>[]>(
    () => [
      { id: 'displayName', header: 'Display Name', tone: 'strong', cell: (item) => item.displayName },
      { id: 'exactName', header: 'Exact Name', tone: 'secondary', cell: (item) => item.exactName },
      {
        id: 'code',
        header: 'Code',
        tone: 'secondary',
        cellClassName: 'font-mono text-[11px]',
        cell: (item) => item.code,
      },
      {
        id: 'primarySector',
        header: 'Primary Sector',
        tone: 'secondary',
        cell: (item) => item.primarySectorName || '—',
      },
      { id: 'kind', header: 'Kind', tone: 'secondary', cell: (item) => item.itemKind },
      {
        id: 'aliases',
        header: 'Aliases',
        tone: 'secondary',
        cellClassName: 'max-w-[180px] truncate',
        cell: (item) => (item.legacyAliases.length > 0 ? item.legacyAliases.join(', ') : '—'),
      },
      {
        id: 'status',
        header: 'Status',
        cell: (item) => (
          <Badge variant={item.isActive ? 'success' : 'neutral'}>
            {item.isActive ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (item) => (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => setEditingCommodity(item)}
            className="text-brand hover:bg-brand-soft"
          >
            <Pencil className="w-3.5 h-3.5 mr-1" />
            Edit
          </Button>
        ),
      },
    ],
    []
  );

  const showModal = isCreateModalOpen || editingCommodity !== null;
  const closeModal = () => {
    setEditingCommodity(null);
    onCloseCreateModal();
  };

  return (
    <Card className="card-padding space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs" data-tour="cat-search">
          <Input
            size="sm"
            placeholder="Search by exact name, display name, code or alias"
            value={filters.search}
            onChange={(e) => {
              setFilters((prev) => ({ ...prev, search: e.target.value }));
              paging.resetPagination();
            }}
            leadingIcon={<Search className="w-4 h-4 text-secondary" />}
            className="h-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-48">
            <Select
              size="sm"
              value={filters.sectorId}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, sectorId: e.target.value }));
                paging.resetPagination();
              }}
              options={[
                { value: '', label: 'All Sectors' },
                ...(catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>

          {(['all', 'active', 'inactive'] as const).map((st) => (
            <Button
              key={st}
              size="xs"
              variant={filters.status === st ? 'secondary' : 'outline'}
              onClick={() => {
                setFilters((prev) => ({ ...prev, status: st }));
                paging.resetPagination();
              }}
              className="text-xs h-8 px-3 rounded-full capitalize"
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      {error && (
        <div className="catalog-status-banner catalog-status-banner--error">
          {resolveErrorMessage(error, 'Unable to load commodities catalog.')}
        </div>
      )}

      <Table
        data={pagedCommodities?.items ?? []}
        columns={columns}
        getRowKey={(item) => item.id}
        isLoading={isLoading}
        loadingState="Loading master commodities..."
        emptyState="No matching commodities found."
        className="text-xs"
        ariaLabel="Master commodities catalog"
      />

      <Pagination
        pageNumber={paging.pageNumber}
        pageSize={paging.pageSize}
        totalCount={pagedCommodities?.totalCount ?? 0}
        totalPages={pagedCommodities?.totalPages ?? 1}
        onPageChange={paging.setPage}
        onPageSizeChange={paging.changePageSize}
        isLoading={isFetching}
      />

      {showModal && (
        <CommodityModal
          key={editingCommodity?.id ?? 'new'}
          isOpen={showModal}
          commodity={editingCommodity}
          sectorSelectOptions={sectorSelectOptions}
          sectorMultiOptions={sectorMultiOptions}
          activityMultiOptions={activityMultiOptions}
          onClose={closeModal}
        />
      )}
    </Card>
  );
}
