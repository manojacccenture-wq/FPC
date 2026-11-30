import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  AutoSaveStatusBadge,
  RepeatableRecordList,
  WizardSectionCard,
  WizardStepFooter,
  WizardStepper,
  WizardSubSectionRail,
} from './index';

describe('Shared wizard components', () => {
  it('renders WizardStepper progress and fires step clicks', async () => {
    const user = userEvent.setup();
    const onStepClick = vi.fn();

    render(
      <WizardStepper
        currentStep={2}
        steps={[
          { number: 1, id: 'personal', label: 'PERSONAL DATA' },
          { number: 2, id: 'address', label: 'ADDRESS & GEOGRAPHY' },
          { number: 3, id: 'review', label: 'REVIEW' },
        ]}
        stepStatuses={{ 1: 'completed', 2: 'incomplete', 3: 'incomplete' }}
        onStepClick={onStepClick}
      />
    );

    expect(screen.getByText(/STEP 2 OF 3 • ADDRESS & GEOGRAPHY • 1\/3 SECTIONS COMPLETE/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /REVIEW/i }));
    expect(onStepClick).toHaveBeenCalledWith(3);
  });

  it('navigates sub-sections via WizardSubSectionRail', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <WizardSubSectionRail
        activeSubSectionId="geo"
        onSelect={onSelect}
        subSections={[
          { number: 1, id: 'geo', title: 'Geographic & Farmer Identification', subtitle: '7 fields' },
          { number: 2, id: 'land', title: 'Landholding & Irrigation', subtitle: '6 fields', status: 'completed' },
        ]}
      />
    );

    const activeBtn = screen.getByRole('button', { name: /Geographic & Farmer Identification/i });
    expect(activeBtn).toHaveAttribute('aria-current', 'step');

    await user.click(screen.getByRole('button', { name: /Landholding & Irrigation/i }));
    expect(onSelect).toHaveBeenCalledWith('land');
  });

  it('manages items and min/max bounds in RepeatableRecordList', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onRemove = vi.fn();

    const { rerender } = render(
      <RepeatableRecordList
        items={[]}
        onAdd={onAdd}
        onRemove={onRemove}
        itemLabel="Crop"
        addLabel="Add crop"
        emptyTitle="No seasonal crops added"
        renderItem={(item: { name: string }) => <span>{item.name}</span>}
      />
    );

    expect(screen.getByText('No seasonal crops added')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add crop/i }));
    expect(onAdd).toHaveBeenCalledTimes(1);

    rerender(
      <RepeatableRecordList
        items={[{ name: 'Paddy' }, { name: 'Maize' }]}
        onAdd={onAdd}
        onRemove={onRemove}
        itemLabel="Crop"
        addLabel="Add crop"
        minItems={1}
        maxItems={2}
        renderItem={(item: { name: string }) => <span>{item.name}</span>}
      />
    );

    expect(screen.getByText('2 / 2 added')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add crop/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Remove Crop 2' }));
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('renders AutoSaveStatusBadge, WizardSectionCard, and WizardStepFooter actions', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onSaveDraft = vi.fn();
    const onBack = vi.fn();
    const onNext = vi.fn();

    render(
      <WizardSectionCard
        title="Baseline & Surveys"
        badgeText="Assigned FPC · Locked"
        statusSlot={
          <AutoSaveStatusBadge saveState="error" errorMessage="Network timeout" onRetry={onRetry} />
        }
      >
        <WizardStepFooter
          onSaveDraft={onSaveDraft}
          onBack={onBack}
          onNext={onNext}
          nextLabel="Submit Verified Survey"
        />
      </WizardSectionCard>
    );

    await user.click(screen.getByRole('button', { name: /Retry/i }));
    await user.click(screen.getByRole('button', { name: /Save as Draft/i }));
    await user.click(screen.getByRole('button', { name: /Back/i }));
    await user.click(screen.getByRole('button', { name: /Submit Verified Survey/i }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onSaveDraft).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
