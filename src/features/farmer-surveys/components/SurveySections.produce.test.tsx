import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { SurveySectionBodySwitch } from './SurveySections';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';
import {
  createEmptyProduceRow,
  createEmptySurveyFormValues,
} from '../services/surveyFormMapper';

function ProduceHarness({ readOnly = false }: { readOnly?: boolean }) {
  const form = useForm<SurveyFormValues>({
    defaultValues: {
      ...createEmptySurveyFormValues(),
      produceDetails: [createEmptyProduceRow(), createEmptyProduceRow()],
    },
  });

  return (
    <SurveySectionBodySwitch sectionId="sec-8" control={form.control} readOnly={readOnly} />
  );
}

describe('Section 08 — multiple product / produce details', () => {
  it('keeps the original two Section 08 fields and lists every produce row', () => {
    render(<ProduceHarness />);

    expect(screen.getByPlaceholderText(/e.g. Teak, Bamboo, Neem/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e.g. Mahua flower/i)).toBeInTheDocument();

    expect(screen.getByText('Produce Record #1')).toBeInTheDocument();
    expect(screen.getByText('Produce Record #2')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Product \/ Produce Name$/i)).toHaveLength(2);
    expect(screen.getAllByLabelText(/^Quantity Unit$/i)).toHaveLength(2);
  });

  it('appends a row and renumbers serials after removing the first one', () => {
    render(<ProduceHarness />);

    fireEvent.click(screen.getByRole('button', { name: /Add Produce Record/i }));
    expect(screen.getByText('Produce Record #3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remove Produce Record 1/i }));

    expect(screen.queryByText('Produce Record #3')).not.toBeInTheDocument();
    expect(screen.getByText('Produce Record #1')).toBeInTheDocument();
    expect(screen.getByText('Produce Record #2')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Product \/ Produce Name$/i)).toHaveLength(2);
  });

  it('hides add/remove controls for a locked survey', () => {
    render(<ProduceHarness readOnly />);

    expect(screen.queryByRole('button', { name: /Add Produce Record/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove Produce Record/i })).not.toBeInTheDocument();
    expect(screen.getByText('Produce Record #1')).toBeInTheDocument();
  });
});
