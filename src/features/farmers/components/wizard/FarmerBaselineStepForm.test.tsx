import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { FarmerBaselineStepForm } from './FarmerBaselineStepForm';
import type { SurveyFormValues } from '../../../farmer-surveys/schemas/surveyForm.schema';
import { createEmptySurveyFormValues } from '../../../farmer-surveys/services/surveyFormMapper';
import type { WizardValidationTarget } from '../../../../shared/forms/wizard/types';

function Harness({
  activeSectionId,
  onSelectSection,
  validationTarget,
}: {
  activeSectionId: string;
  onSelectSection: (id: string) => void;
  validationTarget?: WizardValidationTarget | null;
}) {
  const form = useForm<SurveyFormValues>({
    defaultValues: createEmptySurveyFormValues(),
  });

  return (
    <FarmerBaselineStepForm
      form={form}
      activeSectionId={activeSectionId}
      onSelectSection={onSelectSection}
      validationTarget={validationTarget}
    />
  );
}

describe('FarmerBaselineStepForm', () => {
  it('renders the controlled active section and switches on validation Go-to-field target', () => {
    const onSelectSection = vi.fn();

    const { rerender } = render(
      <Harness activeSectionId="sec-2" onSelectSection={onSelectSection} />
    );

    expect(screen.getByText('02 · Land Holding & Irrigation')).toBeInTheDocument();

    rerender(
      <Harness
        activeSectionId="sec-2"
        onSelectSection={onSelectSection}
        validationTarget={{
          error: {
            step: 2,
            stepTitle: 'Baseline survey',
            field: 'hasPlantation',
            subSectionId: 'sec-5',
            message: 'Required',
          },
          nonce: 1,
        }}
      />
    );

    expect(onSelectSection).toHaveBeenCalledWith('sec-5');
  });
});
