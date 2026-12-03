import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createElement, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { GlobalLoadingProvider } from '../../../shared/loading';
import { useFarmerSubmission } from './useFarmerSubmission';
import { SURVEY_SECTIONS } from '../../farmer-surveys/constants/surveySections';
import type { FarmerStepOneFormValues } from '../schemas/farmerProfile.schema';
import type { SurveyFormValues } from '../../farmer-surveys/schemas/surveyForm.schema';
import { createEmptySurveyFormValues } from '../../farmer-surveys/services/surveyFormMapper';

const mockUpdateDraft = vi.fn();
const mockCreateDraft = vi.fn();
const mockSubmitFarmer = vi.fn();
const mockSubmitSurvey = vi.fn();
const mockSaveBaselineDraft = vi.fn();

vi.mock('../api/farmersApi', () => ({
  useCreateFarmerDraftMutation: () => [mockCreateDraft, { isLoading: false }],
  useUpdateFarmerDraftMutation: () => [mockUpdateDraft, { isLoading: false }],
  useSubmitFarmerMutation: () => [mockSubmitFarmer, { isLoading: false }],
  useAmendApprovedFarmerMutation: () => [vi.fn(), { isLoading: false }],
}));

vi.mock('../../identity/api/identityApi', () => ({
  useCreateMemberBankAccountMutation: () => [vi.fn(), { isLoading: false }],
}));

vi.mock('../../farmer-surveys/api/farmerSurveysApi', () => ({
  useSubmitSurveyMutation: () => [mockSubmitSurvey, { isLoading: false }],
}));

vi.mock('../../farmer-surveys/hooks/useSurveyDraftSaver', () => ({
  useSurveyDraftSaver: () => ({
    saveDraft: mockSaveBaselineDraft,
  }),
}));

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(MemoryRouter, null, createElement(GlobalLoadingProvider, null, children));

const DEFAULT_STEP_ONE: FarmerStepOneFormValues = {
  fullName: 'Ramesh Patel',
  fatherOrSpouseName: 'Suresh Patel',
  mobileNumber: '9876543210',
  aadhaarNumber: '',
  dateOfBirth: '15-08-1985',
  gender: '',
  socialCategory: '',
  occupation: 'Agriculture',
  accounts: [],
  consentAccepted: true,
};

describe('useFarmerSubmission — 9-section Baseline Survey navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDraft.mockReturnValue({
      unwrap: () =>
        Promise.resolve({
          id: 'farmer-1',
          personId: 'person-1',
          memberCode: 'FRM-001',
          maskedAadhaar: 'XXXX-XXXX-3210',
        }),
    });
    mockSaveBaselineDraft.mockResolvedValue({ id: 'survey-1' });
    mockSubmitSurvey.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockSubmitFarmer.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  const setup = (activeSectionId: string) => {
    const goToStep = vi.fn();
    const onSelectSection = vi.fn();
    const setStatusBanner = vi.fn();
    const clearActiveTarget = vi.fn();

    const { result } = renderHook(
      () => {
        const stepOneForm = useForm<FarmerStepOneFormValues>({ defaultValues: DEFAULT_STEP_ONE });
        const surveyForm = useForm<SurveyFormValues>({
          defaultValues: {
            ...createEmptySurveyFormValues(),
            state: 'Odisha',
            district: 'Jajpur',
            village: 'Danagadi',
            farmerType: 'Small',
            totalLandAcres: '2.5',
            consentAccepted: true,
          },
        });
        const submission = useFarmerSubmission({
          farmerId: 'farmer-1',
          setFarmerId: vi.fn(),
          personId: 'person-1',
          setPersonId: vi.fn(),
          assignedMemberCode: 'FRM-001',
          setAssignedMemberCode: vi.fn(),
          setMaskedAadhaarDisplay: vi.fn(),
          primaryBankAccountId: 'bank-1',
          setPrimaryBankAccountId: vi.fn(),
          stepOneForm,
          surveyForm,
          identityDecision: null,
          isApproved: false,
          isEditMode: true,
          baselineSurveyId: 'survey-1',
          setBaselineSurveyId: vi.fn(),
          resolvedBaselineSurveyId: 'survey-1',
          isOnline: true,
          saveOfflineDraft: vi.fn().mockResolvedValue(true),
          clearOfflineDraft: vi.fn().mockResolvedValue(undefined),
          setDraftSaveState: vi.fn(),
          setDraftSavedAt: vi.fn(),
          setStatusBanner,
          goToStep,
          clearActiveTarget,
          navigateToError: vi.fn(),
          activeSectionId,
          onSelectSection,
        });
        return { submission, surveyForm };
      },
      { wrapper }
    );

    return { result, goToStep, onSelectSection, setStatusBanner };
  };

  it('advances sequentially from sec-1 through sec-9 without jumping to Review & Submit', async () => {
    for (let i = 0; i < SURVEY_SECTIONS.length - 1; i += 1) {
      const current = SURVEY_SECTIONS[i].id;
      const expectedNext = SURVEY_SECTIONS[i + 1].id;
      const { result, goToStep, onSelectSection } = setup(current);

      await act(async () => {
        await result.current.submission.handleWizardNext(2);
      });

      expect(onSelectSection).toHaveBeenCalledWith(expectedNext);
      expect(goToStep).not.toHaveBeenCalled();
    }
  });

  it('navigates to Step 3 (Review & Submit) only after saving Section 09 (sec-9)', async () => {
    const { result, goToStep, onSelectSection } = setup('sec-9');

    await act(async () => {
      await result.current.submission.handleWizardNext(2);
    });

    expect(onSelectSection).not.toHaveBeenCalled();
    expect(goToStep).toHaveBeenCalledWith(3);
  });

  it('preserves entered values and current section when draft save fails', async () => {
    mockUpdateDraft.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Network error')),
    });

    const { result, goToStep, onSelectSection, setStatusBanner } = setup('sec-2');

    act(() => {
      result.current.surveyForm.setValue('totalLandAcres', '7.25');
    });

    await act(async () => {
      await result.current.submission.handleWizardNext(2);
    });

    expect(onSelectSection).not.toHaveBeenCalled();
    expect(goToStep).not.toHaveBeenCalled();
    expect(result.current.surveyForm.getValues('totalLandAcres')).toBe('7.25');
    expect(setStatusBanner).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'danger' })
    );
    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();
  });

  it('shows GlobalLoadingOverlay during draft save and keeps it open across concurrent final submission steps', async () => {
    let resolveDraft!: (val: unknown) => void;
    let resolveSubmitFarmer!: (val: unknown) => void;

    mockUpdateDraft.mockReturnValue({
      unwrap: () => new Promise((resolve) => { resolveDraft = resolve; }),
    });
    mockSubmitFarmer.mockReturnValue({
      unwrap: () => new Promise((resolve) => { resolveSubmitFarmer = resolve; }),
    });

    const { result } = setup('sec-9');

    let submitPromise!: Promise<void>;
    await act(async () => {
      submitPromise = result.current.submission.handleSubmitOrAmend();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId('global-loading-overlay')).toBeInTheDocument();

    await act(async () => {
      resolveDraft?.({
        id: 'farmer-1',
        personId: 'person-1',
        memberCode: 'FRM-001',
        maskedAadhaar: 'XXXX-XXXX-3210',
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    // Nested saveDraft finished, but submitFarmer is still running — overlay must stay visible
    expect(screen.getByTestId('global-loading-overlay')).toBeInTheDocument();

    await act(async () => {
      resolveSubmitFarmer?.({});
      await submitPromise;
    });

    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();
  });
});
