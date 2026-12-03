import { describe, it, expect } from 'vitest';
import { surveyInfoSubmitSchema, surveySubmitSchema } from './surveyForm.schema';
import { createEmptySurveyFormValues } from '../services/surveyFormMapper';

const filledSurvey = {
  ...createEmptySurveyFormValues({
    state: 'Odisha',
    district: 'Jajpur',
    village: 'Danagadi',
  }),
  consentAccepted: false,
};

describe('survey submit schemas', () => {
  it('validates survey information without requiring consent', () => {
    const result = surveyInfoSubmitSchema.safeParse(filledSurvey);

    expect(result.success).toBe(true);
  });

  it('still requires consent for the standalone survey workflow', () => {
    const result = surveySubmitSchema.safeParse(filledSurvey);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.join('.') === 'consentAccepted')).toBe(
        true
      );
    }
  });

  it('accepts the standalone workflow once consent is given', () => {
    const result = surveySubmitSchema.safeParse({ ...filledSurvey, consentAccepted: true });

    expect(result.success).toBe(true);
  });
});
