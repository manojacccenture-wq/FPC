import { useMemo, useCallback } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { FarmerDetailDto } from '../../../shared/api/endpoints/farmers.endpoints';
import type { FarmerSurveyDetailDto } from '../../farmer-surveys/api/farmerSurveysApi';
import {
  createFarmerStepOneSchema,
  type FarmerStepOneFormValues,
} from '../schemas/farmerProfile.schema';
import {
  surveyFormSchema,
  type SurveyFormValues,
} from '../../farmer-surveys/schemas/surveyForm.schema';
import {
  createEmptySurveyFormValues,
  toSurveyFormValues,
} from '../../farmer-surveys/services/surveyFormMapper';
import { formatDateToDMY } from '../../../shared/utils/date';
import { useFpcForm } from '../../../shared/forms';
import type { FarmerRegistrationDrafts } from '../types/farmerWizard.types';

export interface UseFarmerWizardFormOptions {
  existingFarmer?: FarmerDetailDto;
  baselineSurvey?: FarmerSurveyDetailDto | null;
  personId?: string | null;
}

export interface UseFarmerWizardFormReturn {
  stepOneForm: UseFormReturn<FarmerStepOneFormValues>;
  surveyForm: UseFormReturn<SurveyFormValues>;
  getDrafts: () => FarmerRegistrationDrafts;
}

export function useFarmerWizardForm({
  existingFarmer,
  baselineSurvey,
  personId,
}: UseFarmerWizardFormOptions): UseFarmerWizardFormReturn {
  // Consent is accepted once and is never revoked by loading older records: if either
  // the farmer record or its baseline survey already carries it, the wizard keeps it.
  const consentAccepted = Boolean(existingFarmer?.consentAccepted || baselineSurvey?.consentAccepted);

  const stepOneInitialValues = useMemo<FarmerStepOneFormValues>(
    () => ({
      fullName: existingFarmer?.fullName ?? '',
      gender: existingFarmer?.gender ?? '',
      socialCategory: existingFarmer?.socialCategory ?? '',
      mobileNumber: existingFarmer?.mobileNumber ?? '',
      aadhaarNumber: '',
      dateOfBirth: formatDateToDMY(existingFarmer?.dateOfBirth) ?? '',
      fatherOrSpouseName: existingFarmer?.fatherOrSpouseName ?? '',
      occupation: existingFarmer?.occupation ?? '',
      accounts: [],
      consentAccepted,
    }),
    [existingFarmer, consentAccepted]
  );

  const stepOneSchema = useMemo(
    () => createFarmerStepOneSchema(!personId),
    [personId]
  );

  const stepOneForm = useFpcForm<FarmerStepOneFormValues>({
    schema: stepOneSchema,
    defaultValues: stepOneInitialValues,
    values: stepOneInitialValues,
    resetOptions: { keepDirtyValues: true },
  });

  const baselineInitialValues = useMemo<SurveyFormValues>(() => {
    if (baselineSurvey) return toSurveyFormValues(baselineSurvey);
    return createEmptySurveyFormValues({
      serialNo: existingFarmer?.serialNo ?? '',
      state: existingFarmer?.state ?? '',
      district: existingFarmer?.district ?? '',
      stateCode: existingFarmer?.stateCode ?? null,
      districtCode: existingFarmer?.districtCode ?? null,
      unitName: existingFarmer?.unitName ?? '',
      blockName: existingFarmer?.blockName ?? '',
      gramPanchayat: existingFarmer?.gramPanchayat ?? '',
      village: existingFarmer?.village ?? '',
      pinCode: existingFarmer?.pinCode ?? '',
      farmerType: existingFarmer?.typeOfFarmer ?? '',
      totalLandAcres:
        existingFarmer?.totalLandAcres !== undefined && existingFarmer?.totalLandAcres !== null
          ? String(existingFarmer.totalLandAcres)
          : '',
    });
  }, [baselineSurvey, existingFarmer]);

  const surveyForm = useFpcForm<SurveyFormValues>({
    schema: surveyFormSchema,
    defaultValues: baselineInitialValues,
    values: baselineInitialValues,
    resetOptions: { keepDirtyValues: true },
  });

  const getDrafts = useCallback((): FarmerRegistrationDrafts => ({
    step1: stepOneForm.getValues(),
    step2: surveyForm.getValues(),
  }), [stepOneForm, surveyForm]);

  return {
    stepOneForm,
    surveyForm,
    getDrafts,
  };
}
