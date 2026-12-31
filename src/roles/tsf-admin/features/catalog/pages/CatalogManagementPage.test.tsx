import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockCatalog = {
  sectors: [{ id: 'sec-1', name: 'Agriculture' }],
  activities: [
    {
      id: 'act-1',
      code: 'PROCUREMENT',
      name: 'Produce Procurement',
      categoryGroup: 'Core',
      defaultSectorId: 'sec-1',
      defaultSectorName: 'Agriculture',
      canBePrimary: true,
      canBeOther: true,
      isServiceActivity: false,
      legacyAliases: [],
      recommendedCommodityIds: [],
      displayOrder: 1,
      isActive: true,
    },
  ],
  commodities: [
    {
      id: 'com-1',
      code: 'WHEAT',
      exactName: 'Wheat',
      displayName: 'Whole Wheat',
      primarySectorId: 'sec-1',
      primarySectorName: 'Agriculture',
      sectorIds: ['sec-1'],
      businessActivityIds: ['act-1'],
      itemKind: 'PRODUCE',
      legacyAliases: ['gehu'],
      displayOrder: 1,
      isActive: true,
    },
  ],
};

vi.mock('../../../../../features/onboarding/api/businessCatalogApi', () => ({
  useGetBusinessCatalogQuery: () => ({ data: mockCatalog }),
  useGetCommoditiesPagedQuery: () => ({
    data: { items: mockCatalog.commodities, totalCount: 1, totalPages: 1 },
    isLoading: false,
    isFetching: false,
    error: undefined,
  }),
  useGetActivitiesPagedQuery: () => ({
    data: { items: mockCatalog.activities, totalCount: 1, totalPages: 1 },
    isLoading: false,
    isFetching: false,
    error: undefined,
  }),
  useCreateCommodityMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateCommodityMutation: () => [vi.fn(), { isLoading: false }],
  useCreateActivityMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateActivityMutation: () => [vi.fn(), { isLoading: false }],
}));

vi.mock('../components/TaxConfigsTab', () => ({
  TaxConfigsTab: () => <div data-testid="tax-configs-tab">Tax Configs Tab</div>,
}));

import { CatalogManagementPage } from './CatalogManagementPage';

describe('CatalogManagementPage', () => {
  it('renders commodities table, switches tabs, and opens Add Commodity modal', async () => {
    const user = userEvent.setup();
    render(<CatalogManagementPage />);

    expect(screen.getByText('Whole Wheat')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Commodity' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add Commodity' }));
    expect(screen.getByText('Add Master Commodity')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: /Business Activities/i }));
    expect(screen.getByText('Produce Procurement')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Business Activity' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /GST \/ Tax Rates/i }));
    expect(screen.getByTestId('tax-configs-tab')).toBeInTheDocument();
  });
});
