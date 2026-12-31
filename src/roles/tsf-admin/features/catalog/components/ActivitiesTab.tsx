import { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  Pagination,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { usePaginationState } from '../../../../../shared/hooks/usePaginationState';
import { resolveErrorMessage } from '../../../../../shared/forms';
import {
  useGetActivitiesPagedQuery,
  type FpcBusinessCatalogDto,
  type CatalogBusinessActivityDto,
} from '../../../../../features/onboarding/api/businessCatalogApi';
import { ActivityModal } from './ActivityModal';

interface ActivityFiltersState {
  search: string;
  role: '' | 'PRIMARY' | 'OTHER';
  status: 'all' | 'active' | 'inactive';
}

export interface ActivitiesTabProps {
  catalog: FpcBusinessCatalogDto | undefined;
  isCreateModalOpen: boolean;
  onCloseCreateModal: () => void;
}

export function ActivitiesTab({
  catalog,
  isCreateModalOpen,
  onCloseCreateModal,
}: ActivitiesTabProps) {
  const [filters, setFilters] = useState<ActivityFiltersState>({
    search: '',
    role: '',
    status: 'all',
  });
  const [editingActivity, setEditingActivity] = useState<CatalogBusinessActivityDto | null>(null);
  const paging = usePaginationState({ initialPage: 1, initialPageSize: 10 });

  const { data: pagedActivities, isLoading, isFetching, error } = useGetActivitiesPagedQuery({
    ...paging.paginationParams,
    search: filters.search || undefined,
    role: filters.role || undefined,
    isActive: filters.status === 'all' ? undefined : filters.status === 'active',
  });

  const sectorSelectOptions = useMemo(
    () => [
      { value: '', label: 'Select sector...' },
      ...(catalog?.sectors ?? []).map((s) => ({ value: s.id, label: s.name })),
    ],
    [catalog]
  );

  const commodityMultiOptions = useMemo(
    () =>
      (catalog?.commodities ?? []).map((c) => ({
        value: c.id,
        label: c.displayName,
        searchKeywords: [c.exactName, c.code, ...c.legacyAliases],
      })),
    [catalog]
  );

  const columns = useMemo<TableColumn<CatalogBusinessActivityDto>[]>(
    () => [
      { id: 'name', header: 'Activity Name', tone: 'strong', cell: (item) => item.name },
      {
        id: 'code',
        header: 'Code',
        tone: 'secondary',
        cellClassName: 'font-mono text-[11px]',
        cell: (item) => item.code,
      },
      { id: 'group', header: 'Group', tone: 'secondary', cell: (item) => item.categoryGroup },
      {
        id: 'defaultSector',
        header: 'Default Sector',
        tone: 'secondary',
        cell: (item) => item.defaultSectorName || '—',
      },
      {
        id: 'allowedRoles',
        header: 'Allowed Roles',
        cellClassName: 'space-x-1',
        cell: (item) => (
          <>
            {item.canBePrimary && <Badge variant="brand">Primary</Badge>}
            {item.canBeOther && <Badge variant="neutral">Other</Badge>}
          </>
        ),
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
            onClick={() => setEditingActivity(item)}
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

  const showModal = isCreateModalOpen || editingActivity !== null;
  const closeModal = () => {
    setEditingActivity(null);
    onCloseCreateModal();
  };

  return (
    <Card className="card-padding space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs" data-tour="cat-search">
          <Input
            size="sm"
            placeholder="Search by activity name, code or group"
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
          {(['', 'PRIMARY', 'OTHER'] as const).map((role) => (
            <Button
              key={role || 'ALL'}
              size="xs"
              variant={filters.role === role ? 'secondary' : 'outline'}
              onClick={() => {
                setFilters((prev) => ({ ...prev, role }));
                paging.resetPagination();
              }}
              className="text-xs h-8 px-3 rounded-full"
            >
              {role === '' ? 'All Roles' : role === 'PRIMARY' ? 'Primary' : 'Other'}
            </Button>
          ))}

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
          {resolveErrorMessage(error, 'Unable to load business activities catalog.')}
        </div>
      )}

      <Table
        data={pagedActivities?.items ?? []}
        columns={columns}
        getRowKey={(item) => item.id}
        isLoading={isLoading}
        loadingState="Loading master business activities..."
        emptyState="No matching business activities found."
        className="text-xs"
        ariaLabel="Master business activities catalog"
      />

      <Pagination
        pageNumber={paging.pageNumber}
        pageSize={paging.pageSize}
        totalCount={pagedActivities?.totalCount ?? 0}
        totalPages={pagedActivities?.totalPages ?? 1}
        onPageChange={paging.setPage}
        onPageSizeChange={paging.changePageSize}
        isLoading={isFetching}
      />

      {showModal && (
        <ActivityModal
          key={editingActivity?.id ?? 'new'}
          isOpen={showModal}
          activity={editingActivity}
          sectorSelectOptions={sectorSelectOptions}
          commodityMultiOptions={commodityMultiOptions}
          onClose={closeModal}
        />
      )}
    </Card>
  );
}
