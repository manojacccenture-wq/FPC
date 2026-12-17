import { useCallback, useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Pagination,
  Select,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { useApiErrorHandler } from '../../../../../shared/forms/useApiErrorHandler';
import { useDebouncedValue } from '../../../../../shared/hooks/useDebouncedValue';
import { formatDateToDMY } from '../../../../../shared/utils/date';
import {
  useGetCatalogTaxConfigsPagedQuery,
  useUpdateCommodityTaxConfigStatusMutation,
  type CatalogCommodityDto,
  type CommodityTaxConfigDetailDto,
} from '../../../../../features/onboarding/api/businessCatalogApi';
import { TaxConfigModal } from './TaxConfigModal';

interface TaxFiltersState {
  search: string;
  isActive: 'all' | 'active' | 'inactive';
  page: number;
  pageSize: number;
}

export interface TaxConfigsTabProps {
  commodities: CatalogCommodityDto[];
  isCreateModalOpen: boolean;
  onCloseCreateModal: () => void;
}

export function TaxConfigsTab({
  commodities,
  isCreateModalOpen,
  onCloseCreateModal,
}: TaxConfigsTabProps) {
  const { resolveErrorMessage } = useApiErrorHandler();

  const [taxFilters, setTaxFilters] = useState<TaxFiltersState>({
    search: '',
    isActive: 'all',
    page: 1,
    pageSize: 10,
  });
  const [editingTaxConfig, setEditingTaxConfig] =
    useState<CommodityTaxConfigDetailDto | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(taxFilters.search, 300);

  const {
    data: taxConfigsPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useGetCatalogTaxConfigsPagedQuery({
    search: debouncedSearch || undefined,
    isActive:
      taxFilters.isActive === 'all'
        ? undefined
        : taxFilters.isActive === 'active',
    pageNumber: taxFilters.page,
    pageSize: taxFilters.pageSize,
  });

  const [updateStatus, { isLoading: isTogglingStatus }] =
    useUpdateCommodityTaxConfigStatusMutation();

  const handleToggleStatus = useCallback(
    async (row: CommodityTaxConfigDetailDto) => {
      setFeedback(null);
      try {
        await updateStatus({
          id: row.id,
          isActive: !row.isActive,
        }).unwrap();
        setFeedback({
          tone: 'success',
          message: `GST configuration for "${row.commodityName}" ${row.isActive ? 'deactivated' : 'activated'}.`,
        });
      } catch (err) {
        setFeedback({
          tone: 'danger',
          message: resolveErrorMessage(err, 'Failed to update GST status.'),
        });
      }
    },
    [resolveErrorMessage, updateStatus]
  );

  const columns = useMemo<TableColumn<CommodityTaxConfigDetailDto>[]>(
    () => [
      {
        id: 'commodity',
        header: 'Commodity',
        cell: (row) => (
          <div className="space-y-0.5">
            <p className="font-medium text-primary">{row.commodityName}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-secondary">{row.commodityCode}</span>
              {row.itemKind && (
                <Badge variant="neutral" size="sm">
                  {row.itemKind}
                </Badge>
              )}
            </div>
          </div>
        ),
      },
      {
        id: 'cgst',
        header: 'CGST',
        align: 'right',
        cell: (row) => `${row.cgstRatePercent}%`,
      },
      {
        id: 'sgst',
        header: 'SGST',
        align: 'right',
        cell: (row) => `${row.sgstRatePercent}%`,
      },
      {
        id: 'igst',
        header: 'IGST',
        align: 'right',
        cell: (row) => `${row.igstRatePercent}%`,
      },
      {
        id: 'effectiveDates',
        header: 'Effective Period',
        cell: (row) => (
          <span className="text-xs text-secondary">
            {formatDateToDMY(row.effectiveFromDate)} →{' '}
            {row.effectiveToDate ? formatDateToDMY(row.effectiveToDate) : 'Open-ended'}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: (row) => (
          <StatusBadge
            status={row.isActive ? 'active' : 'inactive'}
            label={row.isActive ? 'Active' : 'Inactive'}
          />
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'right',
        cell: (row) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leftIcon={<Pencil className="h-3 w-3" />}
              onClick={() => setEditingTaxConfig(row)}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={isTogglingStatus}
              onClick={() => void handleToggleStatus(row)}
            >
              {row.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        ),
      },
    ],
    [handleToggleStatus, isTogglingStatus]
  );

  const items = taxConfigsPage?.items ?? [];
  const modalConfig = editingTaxConfig;
  const showModal = isCreateModalOpen || editingTaxConfig !== null;

  return (
    <Card className="card-padding space-y-4">
      {feedback && (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === 'success' ? 'Saved' : 'Action failed'}
        >
          {feedback.message}
        </Alert>
      )}

      {isError && (
        <Alert tone="danger" title="Unable to load GST configurations">
          {resolveErrorMessage(error, 'Failed to load GST configurations.')}
        </Alert>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="w-full md:max-w-xs">
          <Input
            size="sm"
            placeholder="Search by commodity name or code..."
            value={taxFilters.search}
            leadingIcon={<Search className="h-4 w-4" />}
            onChange={(e) =>
              setTaxFilters((prev) => ({
                ...prev,
                search: e.target.value,
                page: 1,
              }))
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <Select
            size="sm"
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active only' },
              { value: 'inactive', label: 'Inactive only' },
            ]}
            value={taxFilters.isActive}
            onChange={(e) =>
              setTaxFilters((prev) => ({
                ...prev,
                isActive: e.target.value as TaxFiltersState['isActive'],
                page: 1,
              }))
            }
          />
          <Badge variant="neutral" size="sm">
            {taxConfigsPage?.totalCount ?? 0} configs
          </Badge>
        </div>
      </div>

      <Table<CommodityTaxConfigDetailDto>
        columns={columns}
        data={items}
        getRowKey={(row) => row.id}
        isLoading={isLoading || (isFetching && items.length === 0)}
        emptyState="No GST configurations added yet. Click 'Add GST Rate' to configure CGST, SGST, and IGST for a commodity."
      />

      {taxConfigsPage && taxConfigsPage.totalCount > 0 && (
        <Pagination
          pageNumber={taxConfigsPage.pageNumber}
          pageSize={taxConfigsPage.pageSize}
          totalCount={taxConfigsPage.totalCount}
          totalPages={taxConfigsPage.totalPages}
          onPageChange={(page) => setTaxFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(pageSize) =>
            setTaxFilters((prev) => ({ ...prev, pageSize, page: 1 }))
          }
          isLoading={isFetching}
          showPageSizeSelector
          showTotalRecords
        />
      )}

      {showModal && (
        <TaxConfigModal
          key={modalConfig?.id ?? 'new-tax-config'}
          isOpen
          taxConfig={modalConfig}
          commodities={commodities}
          onClose={() => {
            setEditingTaxConfig(null);
            onCloseCreateModal();
          }}
          onSaved={(message) => setFeedback({ tone: 'success', message })}
        />
      )}
    </Card>
  );
}
