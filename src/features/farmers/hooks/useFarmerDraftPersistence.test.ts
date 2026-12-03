import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { useFarmerDraftPersistence } from './useFarmerDraftPersistence';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import { createEmptySurveyFormValues } from '../../farmer-surveys/services/surveyFormMapper';
import {
  saveSafeOfflineFormDraft,
  loadSafeOfflineFormDraft,
  clearSafeOfflineFormDraft,
} from '../services/farmerOfflineDrafts';

vi.mock('../services/farmerOfflineDrafts', () => ({
  saveSafeOfflineFormDraft: vi.fn(async () => undefined),
  loadSafeOfflineFormDraft: vi.fn(async () => null),
  clearSafeOfflineFormDraft: vi.fn(async () => undefined),
}));

const stepOneDefaults: FarmerStepOneFormValues = {
  fullName: '',
  gender: '',
  socialCategory: '',
  mobileNumber: '',
  aadhaarNumber: '',
  dateOfBirth: '',
  fatherOrSpouseName: '',
  occupation: '',
  accounts: [],
  consentAccepted: false,
};

const renderPersistence = (
  overrides: Partial<Parameters<typeof useFarmerDraftPersistence>[0]> = {}
) =>
  renderHook(() => {
    const stepOneForm = useForm<FarmerStepOneFormValues>({ defaultValues: stepOneDefaults });
    const surveyForm = useForm<SurveyFormValues>({
      defaultValues: createEmptySurveyFormValues(),
    });
    const persistence = useFarmerDraftPersistence({
      isEditMode: false,
      activeFpcId: 'fpc-1',
      userId: 'user-1',
      farmerId: null,
      resolvedBaselineSurveyId: null,
      isOnline: false,
      stepOneForm,
      surveyForm,
      setAssignedMemberCode: vi.fn(),
      ...overrides,
    });
    return { stepOneForm, surveyForm, persistence };
  });

describe('useFarmerDraftPersistence', () => {
  beforeEach(() => {
    vi.mocked(loadSafeOfflineFormDraft).mockResolvedValue(null);
  });

  it('restores every stored field, the consent and the survey after a refresh', async () => {
    vi.mocked(loadSafeOfflineFormDraft).mockResolvedValue({
      version: 1,
      farmerId: null,
      step1: {
        fullName: 'Sita Devi',
        mobileNumber: '9123456780',
        gender: 'Female',
        socialCategory: 'OBC',
        dateOfBirth: '10-05-1990',
        fatherOrSpouseName: 'Ramesh Devi',
        occupation: 'Farmer',
        accounts: [],
        consentAccepted: true,
      },
      step2: {
        state: 'Odisha',
        district: 'Jajpur',
        village: 'Danagadi',
        farmerType: 'Small',
        totalLandAcres: '3.5',
        crops: [
          {
            season: 'Kharif',
            cropName: 'Paddy',
            variety: 'IR64',
            areaAcres: '2',
            estimatedYieldQuintals: '40',
            marketableSurplusQuintals: '20',
            remarks: '',
          },
        ],
        consentAccepted: true,
      },
      consentAccepted: true,
      consentCapturedAtUtc: '2026-12-01T10:00:00.000Z',
      savedAtUtc: '2026-12-01T10:00:00.000Z',
    });

    const { result } = renderPersistence();

    await waitFor(() => {
      expect(result.current.stepOneForm.getValues('consentAccepted')).toBe(true);
    });

    expect(result.current.stepOneForm.getValues('fullName')).toBe('Sita Devi');
    expect(result.current.stepOneForm.getValues('mobileNumber')).toBe('9123456780');
    expect(result.current.stepOneForm.getValues('dateOfBirth')).toBe('10-05-1990');
    expect(result.current.surveyForm.getValues('village')).toBe('Danagadi');
    expect(result.current.surveyForm.getValues('totalLandAcres')).toBe('3.5');
    expect(result.current.surveyForm.getValues('crops')).toHaveLength(1);
    expect(result.current.persistence.draftSaveState).toBe('sync_pending');
  });

  it('persists both complete forms plus the consent and its capture time', async () => {
    const { result } = renderPersistence();

    act(() => {
      result.current.stepOneForm.setValue('fullName', 'Sita Devi');
      result.current.stepOneForm.setValue('mobileNumber', '9123456780');
      result.current.stepOneForm.setValue('consentAccepted', true);
      result.current.surveyForm.setValue('state', 'Odisha');
      result.current.surveyForm.setValue('district', 'Jajpur');
    });

    await act(async () => {
      await result.current.persistence.saveOfflineDraft();
    });

    expect(saveSafeOfflineFormDraft).toHaveBeenCalledTimes(1);
    const [, , formKey, snapshot] = vi.mocked(saveSafeOfflineFormDraft).mock.calls[0];
    expect(formKey).toBe('farmer_registration:new');

    const stored = snapshot as {
      step1: Record<string, unknown>;
      step2: Record<string, unknown>;
      consentAccepted: boolean;
      consentCapturedAtUtc: string | null;
    };
    expect(stored.step1.fullName).toBe('Sita Devi');
    expect(stored.step1.mobileNumber).toBe('9123456780');
    expect(stored.step2.state).toBe('Odisha');
    expect(stored.step2.district).toBe('Jajpur');
    expect(stored.consentAccepted).toBe(true);
    expect(stored.consentCapturedAtUtc).toEqual(expect.any(String));
  });

  it('only clears the local snapshot when asked to', async () => {
    const { result } = renderPersistence();

    await act(async () => {
      await result.current.persistence.clearOfflineDraft();
    });

    expect(clearSafeOfflineFormDraft).toHaveBeenCalledWith(
      'fpc-1',
      'user-1',
      'farmer_registration:new'
    );
  });

  it('does not restore stale local data over the server copy of an existing farmer', async () => {
    const { result } = renderPersistence({ isEditMode: true, isOnline: true, farmerId: 'farmer-9' });

    await act(async () => {
      await Promise.resolve();
    });

    expect(loadSafeOfflineFormDraft).not.toHaveBeenCalled();
    expect(result.current.stepOneForm.getValues('fullName')).toBe('');
  });
});
