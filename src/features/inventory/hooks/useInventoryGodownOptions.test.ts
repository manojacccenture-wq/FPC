import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const queryState = vi.hoisted(() => ({
  data: {
    summary: { totalGodowns: 3, activeGodowns: 2, inactiveGodowns: 1 },
    godowns: [
      {
        storeId: 'g-1',
        fpcId: 'fpc-1',
        storeName: 'Central Godown',
        storeCode: 'GD-01',
        storeType: 'Warehouse',
        managerName: 'Manager One',
        status: 'Active',
        isQuarantineLocation: false,
        commodityQuantityKg: 100,
        farmerProductsByUnit: [],
        itemCount: 1,
        lowStockAlertCount: 0,
        reorderConfiguredItemCount: 0,
        lastMovementAtUtc: null,
      },
      {
        storeId: 'g-2',
        fpcId: 'fpc-1',
        storeName: 'Retired Godown',
        storeCode: 'GD-02',
        storeType: 'Warehouse',
        managerName: 'Manager Two',
        status: 'Inactive',
        isQuarantineLocation: false,
        commodityQuantityKg: 0,
        farmerProductsByUnit: [],
        itemCount: 0,
        lowStockAlertCount: 0,
        reorderConfiguredItemCount: 0,
        lastMovementAtUtc: null,
      },
      {
        storeId: 'g-3',
        fpcId: 'fpc-1',
        storeName: 'Quarantine Store',
        storeCode: 'GD-03',
        storeType: 'CollectionCentre',
        managerName: 'Manager Three',
        status: 'Active',
        isQuarantineLocation: true,
        commodityQuantityKg: 25,
        farmerProductsByUnit: [],
        itemCount: 1,
        lowStockAlertCount: 0,
        reorderConfiguredItemCount: 0,
        lastMovementAtUtc: null,
      },
    ],
  },
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('../api/inventoryApi', () => ({
  useGetInventoryGodownsQuery: () => queryState,
}));

import { useInventoryGodownOptions } from './useInventoryGodownOptions';

describe('useInventoryGodownOptions', () => {
  it('preserves all active, inactive, and quarantine godowns with existing labels', () => {
    const { result } = renderHook(() =>
      useInventoryGodownOptions({ includeCode: true, allLabel: 'All godowns' })
    );

    expect(result.current.godowns.map((godown) => godown.storeId)).toEqual(['g-1', 'g-2', 'g-3']);
    expect(result.current.options).toEqual([
      { value: '', label: 'All godowns' },
      { value: 'g-1', label: 'Central Godown · GD-01' },
      { value: 'g-2', label: 'Retired Godown · GD-02' },
      { value: 'g-3', label: 'Quarantine Store · GD-03' },
    ]);
    expect(result.current.godowns.find((godown) => godown.storeId === 'g-3')?.isQuarantineLocation).toBe(true);
  });

  it('returns only active godowns when activeOnly is true, including active quarantine locations', () => {
    const { result } = renderHook(() => useInventoryGodownOptions({ activeOnly: true }));

    expect(result.current.godowns.map((godown) => godown.storeId)).toEqual(['g-1', 'g-3']);
    expect(result.current.options).toEqual([
      { value: 'g-1', label: 'Central Godown' },
      { value: 'g-3', label: 'Quarantine Store' },
    ]);
  });

  it('forwards loading, error, and retry state from the godowns query', () => {
    queryState.isLoading = true;
    queryState.isError = true;

    const { result } = renderHook(() => useInventoryGodownOptions());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isError).toBe(true);
    expect(result.current.refetch).toBe(queryState.refetch);

    queryState.isLoading = false;
    queryState.isError = false;
  });
});
