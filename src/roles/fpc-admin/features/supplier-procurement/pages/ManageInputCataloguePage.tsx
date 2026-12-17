import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Layers,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  FilterPills,
  Input,
  PageHeader,
  Pagination,
  StatusBadge,
  Table,
  type TableColumn,
} from '../../../../../shared/components';
import { useApiErrorHandler } from '../../../../../shared/forms/useApiErrorHandler';
import { useDebouncedValue } from '../../../../../shared/hooks/useDebouncedValue';
import { formatDateToDMY } from '../../../../../shared/utils/date';
import { formatIndianCurrency } from '../../../../../shared/utils/money';
import {
  useGetInputProductsQuery,
  useRemoveInputProductBatchMutation,
  useRemoveInputProductSupplierMutation,
} from '../../../../../features/supplier-procurement/api/purchaseOrdersApi';
import { AddBatchModal } from '../../../../../features/supplier-procurement/components/manage/AddBatchModal';
import { InputProductFormModal } from '../../../../../features/supplier-procurement/components/manage/InputProductFormModal';
import { LinkSupplierModal } from '../../../../../features/supplier-procurement/components/manage/LinkSupplierModal';
import {
  CATALOGUE_CATEGORY_FILTERS,
  INPUT_CATEGORY_LABELS,
} from '../../../../../features/supplier-procurement/constants/catalogueCategories';
import type {
  CatalogueCategoryFilter,
  InputProductBatchDto,
  InputProductDto,
  InputProductSupplierDto,
} from '../../../../../features/supplier-procurement/types/supplierProcurement.types';

interface ManageFiltersState {
  search: string;
  category: CatalogueCategoryFilter;
  page: number;
  pageSize: number;
}

type ActiveModalState =
  | { kind: 'none' }
  | { kind: 'product'; product: InputProductDto | null }
  | {
      kind: 'supplier';
      product: InputProductDto;
      link: InputProductSupplierDto | null;
    }
  | {
      kind: 'batch';
      product: InputProductDto;
      batch: InputProductBatchDto | null;
    };

export function ManageInputCataloguePage() {
  const navigate = useNavigate();
  const { resolveErrorMessage } = useApiErrorHandler();

  const [filters, setFilters] = useState<ManageFiltersState>({
    search: '',
    category: 'All',
    page: 1,
    pageSize: 10,
  });
  const [modalState, setModalState] = useState<ActiveModalState>({
    kind: 'none',
  });
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  const debouncedSearch = useDebouncedValue(filters.search, 300);

  const {
    data: productsPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useGetInputProductsQuery(
    {
      search: debouncedSearch || undefined,
      category: filters.category === 'All' ? undefined : filters.category,
      pageNumber: filters.page,
      pageSize: filters.pageSize,
    },
    {
      refetchOnFocus: true,
      refetchOnMountOrArgChange: true,
    }
  );

  const [removeSupplier] = useRemoveInputProductSupplierMutation();
  const [removeBatch] = useRemoveInputProductBatchMutation();

  const products = productsPage?.items ?? [];

  const handleRemoveSupplier = useCallback(
    async (productId: string, linkId: string) => {
      setFeedback(null);
      try {
        await removeSupplier({ productId, linkId }).unwrap();
        setFeedback({ tone: 'success', message: 'Supplier link removed.' });
      } catch (err) {
        setFeedback({
          tone: 'danger',
          message: resolveErrorMessage(err, 'Could not remove supplier link.'),
        });
      }
    },
    [removeSupplier, resolveErrorMessage]
  );

  const handleRemoveBatch = useCallback(
    async (productId: string, batchId: string) => {
      setFeedback(null);
      try {
        await removeBatch({ productId, batchId }).unwrap();
        setFeedback({ tone: 'success', message: 'Batch removed.' });
      } catch (err) {
        setFeedback({
          tone: 'danger',
          message: resolveErrorMessage(err, 'Could not remove batch.'),
        });
      }
    },
    [removeBatch, resolveErrorMessage]
  );

  const columns = useMemo<TableColumn<InputProductDto>[]>(
    () => [
      {
        id: 'product',
        header: 'Input Product',
        cell: (row) => (
          <div className="space-y-1">
            <p className="font-semibold text-primary">{row.name}</p>
            <p className="text-xs text-secondary">
              SKU: {row.sku} · {row.packDescription} ({row.unit})
            </p>
            {(row.commodityName || row.commodityCode) && (
              <p className="text-[11px] text-secondary">
                Commodity:{' '}
                <span className="font-medium text-primary">
                  {row.commodityName || row.commodityCode}
                </span>
                {row.commodityCode ? ` (${row.commodityCode})` : ''}
              </p>
            )}
            <Badge variant={row.gstConfigured ? 'brand' : 'warning'} size="sm">
              {row.gstConfigured
                ? `CGST ${row.cgstRatePercent ?? 0}% + SGST ${row.sgstRatePercent ?? 0}% | IGST ${row.igstRatePercent ?? 0}%`
                : 'GST not configured'}
            </Badge>
          </div>
        ),
      },
      {
        id: 'category',
        header: 'Category',
        cell: (row) => (
          <Badge variant="neutral" size="sm">
            {INPUT_CATEGORY_LABELS[row.category] ?? row.category}
          </Badge>
        ),
      },
      {
        id: 'suppliers',
        header: 'Linked Suppliers & Pricing',
        cell: (row) =>
          row.supplierLinks.length === 0 ? (
            <span className="text-xs text-secondary">No suppliers linked</span>
          ) : (
            <div className="space-y-1">
              {row.supplierLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex flex-wrap items-center gap-1.5 text-xs"
                >
                  <span className="font-medium text-primary">
                    {link.supplierName}
                  </span>
                  <span className="text-secondary">
                    · {formatIndianCurrency(link.unitPrice)}/{row.unit}
                  </span>
                  {link.isPreferred && (
                    <Badge variant="brand" size="sm">
                      Preferred
                    </Badge>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Edit price for ${link.supplierName}`}
                    onClick={() =>
                      setModalState({ kind: 'supplier', product: row, link })
                    }
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Remove ${link.supplierName}`}
                    onClick={() => void handleRemoveSupplier(row.id, link.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          ),
      },
      {
        id: 'batches',
        header: 'Batches & Availability',
        cell: (row) =>
          row.batches.length === 0 ? (
            <span className="text-xs text-secondary">No batches</span>
          ) : (
            <div className="space-y-1">
              {row.batches.map((batch) => (
                <div
                  key={batch.id}
                  className="flex flex-wrap items-center gap-1.5 text-xs"
                >
                  <span className="font-medium text-primary">
                    {batch.batchNumber}
                  </span>
                  <span className="text-secondary">
                    · {batch.availableQuantity} {row.unit}
                    {batch.expiryDate
                      ? ` · Exp ${formatDateToDMY(batch.expiryDate)}`
                      : ''}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Edit batch ${batch.batchNumber}`}
                    onClick={() =>
                      setModalState({ kind: 'batch', product: row, batch })
                    }
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Remove batch ${batch.batchNumber}`}
                    onClick={() => void handleRemoveBatch(row.id, batch.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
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
          <div className="flex flex-wrap justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leftIcon={<Pencil className="h-3 w-3" />}
              onClick={() => setModalState({ kind: 'product', product: row })}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leftIcon={<Link2 className="h-3 w-3" />}
              onClick={() =>
                setModalState({ kind: 'supplier', product: row, link: null })
              }
            >
              + Supplier
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              leftIcon={<Layers className="h-3 w-3" />}
              onClick={() =>
                setModalState({ kind: 'batch', product: row, batch: null })
              }
            >
              + Batch
            </Button>
          </div>
        ),
      },
    ],
    [handleRemoveBatch, handleRemoveSupplier]
  );

  return (
    <div className="sp-page space-y-4">
      <PageHeader
        eyebrow="AGRI BUSINESS · SERVICES & INPUT PROCUREMENT"
        title="Manage Input Catalogue"
        description="Configure FPC input products, link verified suppliers with unit prices, and manage available batches."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => navigate('/fpc/procurement/input-catalogue')}
            >
              Back to Catalogue
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setModalState({ kind: 'product', product: null })}
            >
              Add Input Product
            </Button>
          </div>
        }
      />

      {feedback && (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === 'success' ? 'Saved' : 'Action failed'}
        >
          {feedback.message}
        </Alert>
      )}

      {isError && (
        <Alert tone="danger" title="Could not load input products">
          {resolveErrorMessage(error, 'Failed to load input products.')}
        </Alert>
      )}

      <div className="sp-orders-toolbar">
        <div className="sp-orders-search">
          <Input
            type="search"
            size="sm"
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                search: e.target.value,
                page: 1,
              }))
            }
            placeholder="Search by product name or SKU..."
            aria-label="Search input products"
            leadingIcon={<Search className="h-4 w-4" aria-hidden="true" />}
          />
        </div>
        <FilterPills
          options={CATALOGUE_CATEGORY_FILTERS}
          value={filters.category}
          onChange={(category) =>
            setFilters((prev) => ({
              ...prev,
              category: category as CatalogueCategoryFilter,
              page: 1,
            }))
          }
          ariaLabel="Input product category"
        />
      </div>

      <Table<InputProductDto>
        columns={columns}
        data={products}
        getRowKey={(row) => row.id}
        isLoading={isLoading || (isFetching && products.length === 0)}
        emptyState="No input products configured yet. Click 'Add Input Product' to create your first catalogue item."
      />

      {productsPage && productsPage.totalCount > 0 && (
        <Pagination
          pageNumber={productsPage.pageNumber}
          pageSize={productsPage.pageSize}
          totalCount={productsPage.totalCount}
          totalPages={productsPage.totalPages}
          onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
          onPageSizeChange={(pageSize) =>
            setFilters((prev) => ({ ...prev, pageSize, page: 1 }))
          }
          isLoading={isFetching}
          showPageSizeSelector
          showTotalRecords
        />
      )}

      {modalState.kind === 'product' && (
        <InputProductFormModal
          key={modalState.product?.id ?? 'new-product'}
          isOpen
          product={modalState.product}
          onClose={() => setModalState({ kind: 'none' })}
          onSaved={(message) => setFeedback({ tone: 'success', message })}
        />
      )}

      {modalState.kind === 'supplier' && (
        <LinkSupplierModal
          key={`${modalState.product.id}-${modalState.link?.id ?? 'new-link'}`}
          isOpen
          product={modalState.product}
          existingLink={modalState.link}
          onClose={() => setModalState({ kind: 'none' })}
          onSaved={(message) => setFeedback({ tone: 'success', message })}
        />
      )}

      {modalState.kind === 'batch' && (
        <AddBatchModal
          key={`${modalState.product.id}-${modalState.batch?.id ?? 'new-batch'}`}
          isOpen
          product={modalState.product}
          existingBatch={modalState.batch}
          onClose={() => setModalState({ kind: 'none' })}
          onSaved={(message) => setFeedback({ tone: 'success', message })}
        />
      )}
    </div>
  );
}

export default ManageInputCataloguePage;
