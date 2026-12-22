import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  ConfirmationModal,
  Input,
  Modal,
  Pagination,
  Select,
} from '../../../shared/components';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';
import { usePaginationState } from '../../../shared/hooks/usePaginationState';
import { hasAnyPermission, useHasPermission } from '../../../shared/guards/permissions';
import { useAppSelector } from '../../../app/store/hooks';
import { formatIndianCurrency } from '../../../shared/utils/money';
import { useGetStoresQuery } from '../../stores/api/storesApi';
import {
  useDeleteInventoryItemMutation,
  useGetInventoryItemsQuery,
} from '../api/inventoryApi';
import { InventoryItemModal } from '../components/InventoryItemModal';
import {
  InventoryPageTabs,
  type InventoryTabKey,
} from '../components/InventoryPageTabs';
import { MovementHistoryModal } from '../components/MovementHistoryModal';
import { StockMovementModal } from '../components/StockMovementModal';
import type { InventoryItemDto, InventoryItemType } from '../types/inventory.types';
import {
  formatInventoryDateTime,
  formatInventoryQuantity,
} from '../utils/inventoryFormat';

interface InventoryItemsPageProps {
  itemType: InventoryItemType;
}

interface ItemFiltersState {
  search: string;
  storeId: string;
  status: string;
}

interface ItemUiState {
  formOpen: boolean;
  editingItem: InventoryItemDto | null;
  viewItem: InventoryItemDto | null;
  deletingItem: InventoryItemDto | null;
  adjustmentOpen: boolean;
  transferOpen: boolean;
  historyOpen: boolean;
  errorMessage: string | null;
}

const INITIAL_FILTERS: ItemFiltersState = { search: '', storeId: '', status: '' };
const INITIAL_UI: ItemUiState = {
  formOpen: false,
  editingItem: null,
  viewItem: null,
  deletingItem: null,
  adjustmentOpen: false,
  transferOpen: false,
  historyOpen: false,
  errorMessage: null,
};

function apiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { data?: { message?: string } };
  return apiErr?.data?.message || fallback;
}

export const InventoryItemsPage: React.FC<InventoryItemsPageProps> = ({ itemType }) => {
  const navigate = useNavigate();
  const currentUser = useAppSelector((state) => state.auth.currentUser);
  const canCreate = useHasPermission('inventory:create');
  const canUpdate = useHasPermission('inventory:update');
  const canDelete = useHasPermission('inventory:delete');
  const canView = hasAnyPermission(currentUser, ['inventory:view']);

  const [filters, setFilters] = useState<ItemFiltersState>(INITIAL_FILTERS);
  const [ui, setUi] = useState<ItemUiState>(INITIAL_UI);

  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const { pageNumber, pageSize, setPage, changePageSize, resetPagination } = usePaginationState({
    initialPageSize: 10,
  });

  const { data: itemsPage, isLoading, refetch, isFetching } = useGetInventoryItemsQuery({
    itemType,
    search: debouncedSearch || undefined,
    storeId: filters.storeId || undefined,
    isActive: filters.status === 'Active' ? true : filters.status === 'Inactive' ? false : undefined,
    pageNumber,
    pageSize,
  });
  const { data: storesPage } = useGetStoresQuery({ pageNumber: 1, pageSize: 100 });

  const items = itemsPage?.items ?? [];
  const totalCount = itemsPage?.totalCount ?? 0;
  const totalPages = itemsPage?.totalPages ?? 1;
  const stores = useMemo(() => storesPage?.items ?? [], [storesPage?.items]);

  const storeOptions = useMemo(
    () => [
      { value: '', label: 'All godowns' },
      ...stores.map((store) => ({
        value: store.id,
        label: `${store.storeName} · ${store.storeCode}`,
      })),
    ],
    [stores]
  );

  const patchFilters = (patch: Partial<ItemFiltersState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    resetPagination();
  };

  const patchUi = (patch: Partial<ItemUiState>) =>
    setUi((prev) => ({ ...prev, ...patch }));

  const isCommodity = itemType === 'Commodity';
  const singularLabel = isCommodity ? 'Commodity' : 'Farmer Product';
  const pageTitle = isCommodity ? 'Commodity Inventory' : 'Farmer Products Inventory';
  const pageSubtitle = isCommodity
    ? 'Manage commodity stock across all FPC godowns.'
    : 'Manage farmer product stock across all FPC godowns.';

  const godownLabel = (item: InventoryItemDto): string => {
    if (item.stocks.length === 0) return '—';
    if (item.stocks.length === 1) return item.stocks[0].storeName;
    return `${item.stocks[0].storeName} +${item.stocks.length - 1}`;
  };

  const openCreate = () => patchUi({ formOpen: true, editingItem: null });
  const openEdit = (item: InventoryItemDto) => patchUi({ formOpen: true, editingItem: item });
  const closeForm = () => patchUi({ formOpen: false, editingItem: null });

  const [deleteItem, { isLoading: isDeleting }] = useDeleteInventoryItemMutation();

  const handleConfirmDelete = async () => {
    const target = ui.deletingItem;
    if (!target) return;
    patchUi({ errorMessage: null });
    try {
      await deleteItem(target.id).unwrap();
      patchUi({ deletingItem: null });
    } catch (err: unknown) {
      patchUi({
        deletingItem: null,
        errorMessage: apiErrorMessage(err, 'Could not delete the item.'),
      });
    }
  };

  const handleTabNavigate = (key: InventoryTabKey) => {
    if (key === 'overview') {
      navigate('/fpc/inventory');
      return;
    }
    if (key === 'godowns') {
      navigate('/fpc/stores');
      return;
    }
    if (key === 'transfers') {
      patchUi({ transferOpen: true });
      return;
    }
    if (key === 'movements') {
      patchUi({ historyOpen: true });
      return;
    }
    patchUi({ adjustmentOpen: true });
  };

  return (
    <div className="inventory-page">
      <InventoryPageTabs onNavigate={handleTabNavigate} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inventory-page-eyebrow">INVENTORY MANAGEMENT</p>
          <h1 className="inventory-page-title">{pageTitle}</h1>
          <p className="inventory-page-subtitle">{pageSubtitle}</p>
        </div>
        {canCreate && (
          <div className="inventory-toolbar-actions">
            <button
              type="button"
              className="inventory-pill-button is-soft"
              onClick={() => patchUi({ adjustmentOpen: true })}
            >
              New Stock Adjustment
            </button>
            <button
              type="button"
              className="inventory-pill-button is-solid"
              onClick={openCreate}
            >
              Add {singularLabel}
            </button>
          </div>
        )}
      </div>

      {ui.errorMessage && (
        <Alert tone="danger" title="Action failed">
          {ui.errorMessage}
        </Alert>
      )}

      <div className="inventory-filter-row">
        <div className="inventory-search-field">
          <Input
            label="Search"
            size="sm"
            value={filters.search}
            onChange={(e) => patchFilters({ search: e.target.value })}
            placeholder={`Search ${isCommodity ? 'commodities' : 'farmer products'} by name or code`}
          />
        </div>
        <div className="w-full sm:w-56">
          <Select
            label="Godown"
            size="sm"
            value={filters.storeId}
            onChange={(e) => patchFilters({ storeId: String(e.target.value) })}
            options={storeOptions}
            searchable
          />
        </div>
        <div className="w-full sm:w-40">
          <Select
            label="Status"
            size="sm"
            value={filters.status}
            onChange={(e) => patchFilters({ status: String(e.target.value) })}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'Active', label: 'Active' },
              { value: 'Inactive', label: 'Inactive' },
            ]}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          Refresh
        </Button>
      </div>

      <div className="inventory-table-card">
        <div className="inventory-table-scroll">
          <table className="inventory-table" aria-label={`${pageTitle} table`}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Item</th>
                <th>Category</th>
                <th>Godown</th>
                <th>On hand</th>
                <th>Unit value</th>
                <th>Stock value</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="inventory-table__empty">
                    Loading inventory items…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="inventory-table__empty">
                    No inventory items found.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="is-muted">{item.code}</td>
                    <td className="is-strong">{item.name}</td>
                    <td className="is-muted">{item.category || '—'}</td>
                    <td className="is-muted">{godownLabel(item)}</td>
                    <td>
                      {formatInventoryQuantity(item.quantityOnHand)} {item.unit}
                    </td>
                    <td>{formatIndianCurrency(item.unitPrice)}</td>
                    <td>{formatIndianCurrency(item.stockValue)}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inventory-status ${
                            item.isActive ? 'is-active' : 'is-inactive'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Inactive'}
                        </span>
                        {item.isLowStock && (
                          <span className="inventory-status is-low">Low stock</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          type="button"
                          className="inventory-link-button"
                          onClick={() => patchUi({ viewItem: item })}
                        >
                          View
                        </button>
                        {canUpdate && (
                          <button
                            type="button"
                            className="inventory-link-button"
                            onClick={() => openEdit(item)}
                          >
                            Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="inventory-link-button is-danger"
                            onClick={() => patchUi({ deletingItem: item })}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-3 pb-3">
          <Pagination
            pageNumber={pageNumber}
            pageSize={pageSize}
            totalCount={totalCount}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={changePageSize}
            isLoading={isLoading}
          />
        </div>
      </div>

      {ui.formOpen && (
        <InventoryItemModal
          key={ui.editingItem?.id ?? `new-${itemType}`}
          isOpen
          itemType={itemType}
          item={ui.editingItem}
          stores={stores}
          onClose={closeForm}
        />
      )}

      {ui.adjustmentOpen && (
        <StockMovementModal
          isOpen
          mode="adjust"
          onClose={() => patchUi({ adjustmentOpen: false })}
        />
      )}
      {ui.transferOpen && (
        <StockMovementModal
          isOpen
          mode="transfer"
          onClose={() => patchUi({ transferOpen: false })}
        />
      )}
      {ui.historyOpen && (
        <MovementHistoryModal isOpen onClose={() => patchUi({ historyOpen: false })} />
      )}

      <ConfirmationModal
        isOpen={Boolean(ui.deletingItem)}
        onClose={() => patchUi({ deletingItem: null })}
        onConfirm={handleConfirmDelete}
        title={`Delete ${singularLabel}`}
        description={
          ui.deletingItem
            ? `Are you sure you want to delete "${ui.deletingItem.name}" (${ui.deletingItem.code})? Items with stock on hand cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Item"
        variant="destructive"
        isLoading={isDeleting}
      />

      <Modal
        isOpen={Boolean(ui.viewItem)}
        onClose={() => patchUi({ viewItem: null })}
        title={`${singularLabel} Details`}
        description={ui.viewItem ? `${ui.viewItem.name} · ${ui.viewItem.code}` : undefined}
        size="md"
        showCloseButton
        footer={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => patchUi({ viewItem: null })}
          >
            Close
          </Button>
        }
      >
        {ui.viewItem && (
          <dl className="inventory-detail-list">
            <dt>Code</dt>
            <dd>{ui.viewItem.code}</dd>
            <dt>Name</dt>
            <dd>{ui.viewItem.name}</dd>
            <dt>Category</dt>
            <dd>{ui.viewItem.category || '—'}</dd>
            <dt>Status</dt>
            <dd>{ui.viewItem.isActive ? 'Active' : 'Inactive'}</dd>
            <dt>Unit</dt>
            <dd>{ui.viewItem.unit}</dd>
            <dt>On hand</dt>
            <dd>
              {formatInventoryQuantity(ui.viewItem.quantityOnHand)} {ui.viewItem.unit}
            </dd>
            <dt>Unit value</dt>
            <dd>{formatIndianCurrency(ui.viewItem.unitPrice)}</dd>
            <dt>Stock value</dt>
            <dd>{formatIndianCurrency(ui.viewItem.stockValue)}</dd>
            <dt>Low-stock limit</dt>
            <dd>
              {formatInventoryQuantity(ui.viewItem.lowStockThreshold)} {ui.viewItem.unit}
            </dd>
            <dt>Godown stock</dt>
            <dd>
              {ui.viewItem.stocks.length === 0
                ? '—'
                : ui.viewItem.stocks
                    .map(
                      (stock) =>
                        `${stock.storeName}: ${formatInventoryQuantity(stock.quantityOnHand)} ${ui.viewItem?.unit ?? ''}`
                    )
                    .join(' · ')}
            </dd>
            <dt>Last updated</dt>
            <dd>
              {formatInventoryDateTime(ui.viewItem.lastModifiedAtUtc ?? ui.viewItem.createdAtUtc)}
            </dd>
          </dl>
        )}
      </Modal>

      {!canView && (
        <p className="inventory-empty-state">You do not have permission to view inventory.</p>
      )}
    </div>
  );
};

export default InventoryItemsPage;
