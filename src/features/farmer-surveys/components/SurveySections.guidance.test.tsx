import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { SurveySectionBodySwitch } from './SurveySections';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';
import {
  createEmptyAlliedRow,
  createEmptyCropRow,
  createEmptyLivestockRow,
  createEmptySurveyFormValues,
} from '../services/surveyFormMapper';

function SectionHarness({ sectionId }: { sectionId: string }) {
  const form = useForm<SurveyFormValues>({
    defaultValues: {
      ...createEmptySurveyFormValues(),
      crops: [createEmptyCropRow()],
      livestocks: [createEmptyLivestockRow()],
      alliedActivities: [createEmptyAlliedRow()],
      hasPlantation: true,
      hasAquaculture: true,
    },
  });

  return <SurveySectionBodySwitch sectionId={sectionId} control={form.control} />;
}

describe('SurveySections InfoTooltip guidance', () => {
  it.each([
    ['sec-1', /Field information: Serial Number/i],
    ['sec-2', /Field information: Total Land Holding/i],
    ['sec-3', /Field information: Crop Name/i],
    ['sec-4', /Field information: Animal Type/i],
    ['sec-5', /Field information: Plantation Area/i],
    ['sec-6', /Field information: Pond Count/i],
    ['sec-7', /Field information: Activity Name/i],
    ['sec-8', /Field information: Agroforestry Tree Species/i],
    ['sec-9', /Field information: Dairy Details/i],
  ])('renders reusable InfoTooltip buttons in %s', (sectionId, buttonLabel) => {
    render(<SectionHarness sectionId={sectionId} />);
    expect(screen.getByRole('button', { name: buttonLabel })).toBeInTheDocument();
  });

  it('opens the InfoTooltip guidance popover when clicked', () => {
    render(<SectionHarness sectionId="sec-1" />);

    const infoBtn = screen.getByRole('button', { name: /Field information: PIN Code/i });
    expect(infoBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(infoBtn);

    expect(infoBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByText(/6-digit Indian postal index number/i).length).toBeGreaterThanOrEqual(1);
  });
});
