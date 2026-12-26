import React, { useMemo } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Alert, Button, Input, Select } from '../../../../shared/components';
import {
  STOCK_DOMAIN_OPTIONS,
  TRANSFER_STATUS_OPTIONS,
} from '../../constants/stockTransferOptions';
import type {
  InventoryGodownCardDto,
  StockDomain,
  StockTransferFiltersState,
  StockTransferStatus,
} from '../../types/inventory.types';

interface StockTransferFiltersBarProps {
  filters: StockTransferFiltersState;
  godowns: InventoryGodownCardDto[];
  godownsLoading: boolean;
  godownsError: boolean;
  onRetryGodowns: () => void;
  onChange: (patch: Partial<StockTransferFiltersState>) => void;
  onReset: () => void;
}

export const StockTransferFiltersBar: React.FC<StockTransferFiltersBarProps> = ({
  filters,
  godowns,
  godownsLoading,
  godownsError,
  onRetryGodowns,
  onChange,
  onReset,
}) => {
  const sourceOptions = useMemo(
    () => [
      { value: '', label: 'All sources' },
      ...godowns.map((godown) => ({ value: godown.storeId, label: godown.storeName })),
    ],
    [godowns]
  );

  const destinationOptions = useMemo(
    () => [
      { value: '', label: 'All destinations' },
      ...godowns.map((godown) => ({ value: godown.storeId, label: godown.storeName })),
    ],
    [godowns]
  );

  const loadError = godownsError ? 'Could not load godown options.' : null;

  return (
    <section
      className="rounded-card border border-default bg-surface p-4 shadow-xs"
      role="search"
      aria-label="Filter transfers"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-7 xl:items-end">
        <div className="sm:col-span-2 xl:col-span-1">
          <Input
            id="transfer-search"
            type="search"
            size="sm"
            label="Search reference / item"
            leadingIcon={<Search className="h-3.5 w-3.5" aria-hidden="true" />}
            placeholder="TRF-2026-0001 · Paddy..."
            value={filters.search}
            onChange={(event) => onChange({ search: event.target.value })}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2 xl:col-span-1">
          <span className="block text-xs font-semibold text-secondary">Date range</span>
          <div className="flex items-center gap-1.5">
            <Input
              id="transfer-date-from"
              type="date"
              size="sm"
              aria-label="Date range from"
              value={filters.dateFrom}
              onChange={(event) => onChange({ dateFrom: event.target.value })}
            />
            <span className="text-xs text-secondary">to</span>
            <Input
              id="transfer-date-to"
              type="date"
              size="sm"
              aria-label="Date range to"
              value={filters.dateTo}
              onChange={(event) => onChange({ dateTo: event.target.value })}
            />
          </div>
        </div>

        <Select
          id="transfer-domain"
          size="sm"
          label="Inventory type"
          value={filters.stockDomain}
          onChange={(event) =>
            onChange({ stockDomain: event.target.value as '' | StockDomain })
          }
          options={[...STOCK_DOMAIN_OPTIONS]}
        />

        <Select
          id="transfer-source"
          size="sm"
          label="Source"
          value={filters.fromStoreId}
          onChange={(event) => onChange({ fromStoreId: String(event.target.value) })}
          options={sourceOptions}
          searchable
          isLoading={godownsLoading}
          loadError={loadError}
          onRetry={onRetryGodowns}
          emptyMessage="No godowns found"
        />

        <Select
          id="transfer-dest"
          size="sm"
          label="Destination"
          value={filters.toStoreId}
          onChange={(event) => onChange({ toStoreId: String(event.target.value) })}
          options={destinationOptions}
          searchable
          isLoading={godownsLoading}
          loadError={loadError}
          onRetry={onRetryGodowns}
          emptyMessage="No godowns found"
        />

        <div className="flex items-end gap-2 xl:col-span-2">
          <Select
            id="transfer-status"
            size="sm"
            label="Status"
            value={filters.status}
            onChange={(event) =>
              onChange({ status: event.target.value as '' | StockTransferStatus })
            }
            options={[...TRANSFER_STATUS_OPTIONS]}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            leadingIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Reset
          </Button>
        </div>
      </div>

      {godownsError && (
        <div className="mt-3">
          <Alert tone="warning" variant="soft" size="sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Godown filters could not load. You can still search and load transfers.</span>
              <Button type="button" variant="ghost" size="xs" onClick={onRetryGodowns}>
                Retry godowns
              </Button>
            </div>
          </Alert>
        </div>
      )}
    </section>
  );
};
