import React from 'react';
import type { Control, FieldErrors, UseFormSetValue } from 'react-hook-form';
import { WizardSubSectionRail } from '../../../shared/components/wizard';
import { SURVEY_SECTIONS } from '../constants/surveySections';
import type { SurveyFormValues } from '../schemas/surveyForm.schema';
import { SurveySectionBodySwitch } from './SurveySections';

export interface SurveySectionWorkspaceProps {
  control: Control<SurveyFormValues>;
  setValue: UseFormSetValue<SurveyFormValues>;
  errors?: FieldErrors<SurveyFormValues>;
  activeSectionId: string;
  onSelectSection: (sectionId: string) => void;
  readOnly?: boolean;
  /** Sign-off content (documents + declaration) rendered inside section 09. */
  sectionNineSlot?: React.ReactNode;
}

/**
 * The shared nine-section survey workspace.
 *
 * Hosts own the React Hook Form instance (and therefore the payload they need) and pass the
 * `control` in; this component renders the rail plus the active section body. Farmer
 * registration Step 2 and `/fpc/surveys/:surveyId` therefore render identical definitions.
 */
export const SurveySectionWorkspace: React.FC<SurveySectionWorkspaceProps> = ({
  control,
  setValue,
  errors,
  activeSectionId,
  onSelectSection,
  readOnly = false,
  sectionNineSlot,
}) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
    <div className="lg:col-span-4">
      <WizardSubSectionRail
        subSections={SURVEY_SECTIONS}
        activeSubSectionId={activeSectionId}
        onSelect={onSelectSection}
      />
    </div>
    <div className="lg:col-span-8 space-y-6" data-tour="survey-section-body">
      <SurveySectionBodySwitch
        sectionId={activeSectionId}
        control={control}
        setValue={setValue}
        errors={errors}
        readOnly={readOnly}
        sectionNineSlot={sectionNineSlot}
      />
    </div>
  </div>
);
