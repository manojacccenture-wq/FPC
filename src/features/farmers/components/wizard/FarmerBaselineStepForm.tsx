import { forwardRef, useImperativeHandle, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useStepValidationTarget } from '../../../../shared/forms/wizard/useStepValidationTarget';
import type { WizardStepFormHandle, WizardValidationError, WizardValidationTarget } from '../../../../shared/forms/wizard/types';
import type { SurveyFormValues } from '../../../farmer-surveys/schemas/surveyForm.schema';
import {
  DEFAULT_SURVEY_SECTION_ID,
  type SurveySectionId,
} from '../../../farmer-surveys/constants/surveySections';
import { SurveySectionWorkspace } from '../../../farmer-surveys/components/SurveySectionWorkspace';

export interface FarmerBaselineStepFormProps {
  form: UseFormReturn<SurveyFormValues>;
  readOnly?: boolean;
  stepErrors?: WizardValidationError[];
  validationTarget?: WizardValidationTarget | null;
}

export const FarmerBaselineStepForm = forwardRef<
  WizardStepFormHandle<SurveyFormValues>,
  FarmerBaselineStepFormProps
>(({ form, readOnly = false, stepErrors, validationTarget }, ref) => {
  const [activeSectionId, setActiveSectionId] = useState<string>(DEFAULT_SURVEY_SECTION_ID);

  useStepValidationTarget(2, form.setError, stepErrors, validationTarget, {
    onSubSectionFocus: (subSectionId) => {
      setActiveSectionId(subSectionId as SurveySectionId);
    },
  });

  useImperativeHandle(ref, () => ({
    getDraftValues: () => form.getValues(),
  }), [form]);

  return (
    <div id="survey-workspace" className="space-y-4">
      <SurveySectionWorkspace
        control={form.control}
        activeSectionId={activeSectionId}
        onSelectSection={setActiveSectionId}
        readOnly={readOnly}
      />
    </div>
  );
});

FarmerBaselineStepForm.displayName = 'FarmerBaselineStepForm';
