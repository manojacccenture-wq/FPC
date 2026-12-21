import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FarmerDto } from '../../../../shared/api/endpoints/farmers.endpoints';
import {
  FarmersTableCard,
  type FarmersTableCardProps,
} from './FarmersTableCard';
import { canOpenFarmerProfile } from '../../utils/farmerProfileAccess';

function makeFarmer(overrides: Partial<FarmerDto> & { id: string; fullName: string; status: string }): FarmerDto {
  return {
    memberCode: `FM-${overrides.id}`,
    fatherOrSpouseName: 'Test Parent',
    maskedMobileNumber: 'XXXXXX1234',
    maskedAadhaar: 'XXXX-XXXX-9999',
    aadhaarLastFour: '9999',
    village: 'Test Village',
    totalLandAcres: 2.5,
    shareCount: 10,
    syncVersion: 1,
    createdAtUtc: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function renderTable(items: FarmerDto[], overrides: Partial<FarmersTableCardProps> = {}) {
  const onRowClick = vi.fn();
  const onEditOrView = vi.fn();
  const onOpenSurveys = vi.fn();
  const onDeleteDraft = vi.fn();
  const onDeleteApproved = vi.fn();

  const utils = render(
    <FarmersTableCard
      filters={{ search: '', statusFilter: 'All', villageFilter: '' }}
      onSearchChange={vi.fn()}
      onStatusFilterChange={vi.fn()}
      onVillageFilterChange={vi.fn()}
      items={items}
      isLoading={false}
      isFetching={false}
      pageNumber={1}
      pageSize={10}
      totalCount={items.length}
      totalPages={1}
      onPageChange={vi.fn()}
      onPageSizeChange={vi.fn()}
      onEditOrView={onEditOrView}
      onRowClick={onRowClick}
      onOpenSurveys={onOpenSurveys}
      onDeleteDraft={onDeleteDraft}
      onDeleteApproved={onDeleteApproved}
      {...overrides}
    />
  );

  return {
    ...utils,
    onRowClick,
    onEditOrView,
    onOpenSurveys,
    onDeleteDraft,
    onDeleteApproved,
  };
}

describe('canOpenFarmerProfile', () => {
  it('allows only Approved and Active statuses (case-insensitive)', () => {
    expect(canOpenFarmerProfile({ status: 'Approved' })).toBe(true);
    expect(canOpenFarmerProfile({ status: 'Active' })).toBe(true);
    expect(canOpenFarmerProfile({ status: ' approved ' })).toBe(true);
    expect(canOpenFarmerProfile({ status: 'active' })).toBe(true);

    expect(canOpenFarmerProfile({ status: 'Draft' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'Submitted' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'Pending' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'Rejected' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'OnHold' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'Revoked' })).toBe(false);
    expect(canOpenFarmerProfile({ status: 'Inactive' })).toBe(false);
    expect(canOpenFarmerProfile({ status: '' })).toBe(false);
  });
});

describe('FarmersTableCard row click and three-dot action menu behavior', () => {
  it('opens profile on row click only for Approved and Active farmers', () => {
    const farmers = [
      makeFarmer({ id: 'f-approved', fullName: 'Asha Devi', status: 'Approved' }),
      makeFarmer({ id: 'f-active', fullName: 'Bina Kumari', status: 'Active' }),
      makeFarmer({ id: 'f-draft', fullName: 'Chanda Roy', status: 'Draft' }),
      makeFarmer({ id: 'f-submitted', fullName: 'Deepa Das', status: 'Submitted' }),
      makeFarmer({ id: 'f-pending', fullName: 'Esha Rani', status: 'Pending' }),
      makeFarmer({ id: 'f-rejected', fullName: 'Farha Begum', status: 'Rejected' }),
      makeFarmer({ id: 'f-onhold', fullName: 'Gita Verma', status: 'OnHold' }),
      makeFarmer({ id: 'f-revoked', fullName: 'Hema Nair', status: 'Revoked' }),
    ];

    const { onRowClick } = renderTable(farmers);

    const rowFor = (name: string) => screen.getByText(name).closest('tr')!;

    expect(rowFor('Asha Devi')).toHaveClass('cursor-pointer');
    expect(rowFor('Bina Kumari')).toHaveClass('cursor-pointer');
    expect(rowFor('Chanda Roy')).not.toHaveClass('cursor-pointer');
    expect(rowFor('Deepa Das')).not.toHaveClass('cursor-pointer');
    expect(rowFor('Esha Rani')).not.toHaveClass('cursor-pointer');
    expect(rowFor('Farha Begum')).not.toHaveClass('cursor-pointer');
    expect(rowFor('Gita Verma')).not.toHaveClass('cursor-pointer');
    expect(rowFor('Hema Nair')).not.toHaveClass('cursor-pointer');

    fireEvent.click(screen.getByText('Asha Devi'));
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenLastCalledWith('f-approved');

    fireEvent.click(screen.getByText('Bina Kumari'));
    expect(onRowClick).toHaveBeenCalledTimes(2);
    expect(onRowClick).toHaveBeenLastCalledWith('f-active');

    for (const nonClickableName of [
      'Chanda Roy',
      'Deepa Das',
      'Esha Rani',
      'Farha Begum',
      'Gita Verma',
      'Hema Nair',
    ]) {
      fireEvent.click(screen.getByText(nonClickableName));
    }
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('opens the three-dot menu for Approved and non-Approved rows without triggering row navigation', () => {
    const approved = makeFarmer({ id: 'f-1', fullName: 'Ramesh Oraon', status: 'Approved' });
    const draft = makeFarmer({ id: 'f-2', fullName: 'Sita Devi', status: 'Draft' });
    const { onRowClick } = renderTable([approved, draft]);

    const approvedTrigger = screen.getByRole('button', { name: 'Actions for Ramesh Oraon' });
    expect(approvedTrigger).toBeEnabled();
    const approvedIcon = approvedTrigger.querySelector('svg');
    expect(approvedIcon).not.toBeNull();

    // Clicking SVG icon inside the button opens menu without row click
    fireEvent.click(approvedIcon!);
    expect(screen.getByRole('menu', { name: 'Actions for Ramesh Oraon' })).toBeInTheDocument();
    expect(onRowClick).not.toHaveBeenCalled();

    // Clicking padding/whitespace inside the portal menu container does not trigger row click
    fireEvent.click(screen.getByRole('menu', { name: 'Actions for Ramesh Oraon' }));
    expect(onRowClick).not.toHaveBeenCalled();

    // Clicking the Actions td cell padding around the button does not trigger row click
    const actionsCell = approvedTrigger.closest('td')!;
    fireEvent.click(actionsCell);
    expect(onRowClick).not.toHaveBeenCalled();

    // Opening Draft row's menu closes the first menu and does not trigger row click
    const draftTrigger = screen.getByRole('button', { name: 'Actions for Sita Devi' });
    expect(draftTrigger).toBeEnabled();
    fireEvent.click(draftTrigger);
    expect(screen.queryByRole('menu', { name: 'Actions for Ramesh Oraon' })).not.toBeInTheDocument();
    expect(screen.getByRole('menu', { name: 'Actions for Sita Devi' })).toBeInTheDocument();
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('executes menu actions without triggering row navigation', () => {
    const approved = makeFarmer({ id: 'f-1', fullName: 'Ramesh Oraon', status: 'Approved' });
    const draft = makeFarmer({ id: 'f-2', fullName: 'Sita Devi', status: 'Draft' });
    const { onRowClick, onEditOrView, onOpenSurveys, onDeleteDraft, onDeleteApproved } =
      renderTable([approved, draft]);

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Oraon' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'View / Amend' }));
    expect(onEditOrView).toHaveBeenCalledWith('f-1');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Oraon' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Baseline & Annual Surveys' }));
    expect(onOpenSurveys).toHaveBeenCalledWith('f-1');

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Oraon' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDeleteApproved).toHaveBeenCalledWith(approved);

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Sita Devi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit Draft' }));
    expect(onEditOrView).toHaveBeenCalledWith('f-2');

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Sita Devi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Draft' }));
    expect(onDeleteDraft).toHaveBeenCalledWith(draft);

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('closes the open menu on outside pointerdown and Escape with focus restoration', () => {
    const approved = makeFarmer({ id: 'f-1', fullName: 'Ramesh Oraon', status: 'Approved' });
    const { onRowClick } = renderTable([approved]);

    const trigger = screen.getByRole('button', { name: 'Actions for Ramesh Oraon' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    // Outside click closes menu
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Reopen and close with Escape; focus returns to trigger
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    // Keyboard Enter/Space on trigger does not bubble through React to parent row handlers
    const keyDownListener = vi.fn();
    render(
      <div onKeyDown={keyDownListener}>
        <FarmersTableCard
          filters={{ search: '', statusFilter: 'All', villageFilter: '' }}
          onSearchChange={vi.fn()}
          onStatusFilterChange={vi.fn()}
          onVillageFilterChange={vi.fn()}
          items={[approved]}
          isLoading={false}
          isFetching={false}
          pageNumber={1}
          pageSize={10}
          totalCount={1}
          totalPages={1}
          onPageChange={vi.fn()}
          onPageSizeChange={vi.fn()}
          onEditOrView={vi.fn()}
          onRowClick={onRowClick}
          onOpenSurveys={vi.fn()}
          onDeleteDraft={vi.fn()}
          onDeleteApproved={vi.fn()}
        />
      </div>
    );
    const triggers = screen.getAllByRole('button', { name: 'Actions for Ramesh Oraon' });
    const scopedTrigger = triggers[triggers.length - 1];
    fireEvent.keyDown(scopedTrigger, { key: 'Enter' });
    fireEvent.keyDown(scopedTrigger, { key: ' ' });
    expect(keyDownListener).not.toHaveBeenCalled();
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
