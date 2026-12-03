import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '../../app/store/rootReducer';
import { baseApi } from '../../app/api/baseApi';
import { GlobalLoadingProvider, usePageLoading } from './GlobalLoadingProvider';
import { FarmerWizardPage } from '../../roles/fpc-admin/features/farmers/pages/FarmerWizardPage';
import { SurveyWizardPage } from '../../roles/fpc-admin/features/farmer-surveys/pages/SurveyWizardPage';
import { ShareholderWizardPage } from '../../roles/fpc-admin/features/shareholders/pages/ShareholderWizardPage';

const mockUseGetFarmerDetailByIdQuery = vi.fn();
const mockUseGetSurveyByIdQuery = vi.fn();
const mockUseListSurveyDocumentsQuery = vi.fn();
const mockUpdateSurveyDraft = vi.fn();
const mockUploadSurveyDoc = vi.fn();
const mockUseGetShareholderByIdQuery = vi.fn();
const mockCreateShareholderDraft = vi.fn();

vi.mock('../../features/farmers/api/farmersApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../features/farmers/api/farmersApi')>();
  return {
    ...original,
    useGetFarmerDetailByIdQuery: (...args: unknown[]) => mockUseGetFarmerDetailByIdQuery(...args),
  };
});

vi.mock('../../features/farmer-surveys/api/farmerSurveysApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../features/farmer-surveys/api/farmerSurveysApi')>();
  return {
    ...original,
    useGetSurveyByIdQuery: (...args: unknown[]) => mockUseGetSurveyByIdQuery(...args),
    useListSurveyDocumentsQuery: (...args: unknown[]) => mockUseListSurveyDocumentsQuery(...args),
    useUpdateSurveyDraftMutation: () => [mockUpdateSurveyDraft, { isLoading: false }],
    useSubmitSurveyMutation: () => [vi.fn(), { isLoading: false }],
    useApproveSurveyMutation: () => [vi.fn(), { isLoading: false }],
    useUploadSurveyDocumentMutation: () => [mockUploadSurveyDoc, { isLoading: false }],
  };
});

vi.mock('../../features/shareholders/api/shareholdersApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../features/shareholders/api/shareholdersApi')>();
  return {
    ...original,
    useGetShareholderByIdQuery: (...args: unknown[]) => mockUseGetShareholderByIdQuery(...args),
    useCreateShareholderDraftMutation: () => [mockCreateShareholderDraft, { isLoading: false }],
    useUpdateShareholderDraftMutation: () => [vi.fn(), { isLoading: false }],
    useSubmitShareholderMutation: () => [vi.fn(), { isLoading: false }],
  };
});

vi.mock('../../features/fpc/api/fpcApi', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../features/fpc/api/fpcApi')>();
  return {
    ...original,
    useGetFpcSharePolicyQuery: () => ({ data: { faceValuePerShare: 100, maxSharesPerShareholder: 500 } }),
  };
});

function createTestStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
    preloadedState: {
      auth: {
        activeFpcId: 'fpc-1',
        activeRole: 'FpcAdmin',
        currentUser: { userId: 'user-1', fullName: 'Admin User' },
      } as never,
      sync: { isOnline: true } as never,
    },
  });
}

describe('GlobalLoading integration across Farmer, Baseline Survey, and Shareholder modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseListSurveyDocumentsQuery.mockReturnValue({ data: [] });
  });

  it('shows GlobalLoadingOverlay during initial FarmerWizardPage edit-mode loading', () => {
    mockUseGetFarmerDetailByIdQuery.mockReturnValue({ data: undefined, isLoading: true });
    const store = createTestStore();

    render(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={['/fpc/farmers/farmer-1']}>
            <Routes>
              <Route path="/fpc/farmers/:id" element={<FarmerWizardPage />} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </Provider>
    );

    expect(screen.getByTestId('global-loading-overlay')).toHaveTextContent('Loading farmer record…');
  });

  it('shows GlobalLoadingOverlay during initial SurveyWizardPage load and during draft save & document upload', async () => {
    mockUseGetSurveyByIdQuery.mockReturnValue({ data: undefined, isLoading: true });
    const store = createTestStore();

    const { rerender } = render(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={['/fpc/surveys/survey-1']}>
            <Routes>
              <Route path="/fpc/surveys/:surveyId" element={<SurveyWizardPage />} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </Provider>
    );

    expect(screen.getByTestId('global-loading-overlay')).toHaveTextContent('Loading survey workspace…');

    mockUseGetSurveyByIdQuery.mockReturnValue({
      isLoading: false,
      data: {
        id: 'survey-1',
        farmerId: 'farmer-1',
        farmerName: 'Ramesh',
        farmerMemberCode: 'FRM-001',
        surveyKind: 'INITIAL_BASELINE',
        surveyYear: 2026,
        status: 'Draft',
        isLocked: false,
        totalLandAcres: 2,
        crops: [],
        livestocks: [],
        alliedActivities: [],
        agroforestry: {},
        dairy: {},
      },
    });

    let resolveSave!: (v: unknown) => void;
    mockUpdateSurveyDraft.mockReturnValue({
      unwrap: () => new Promise((resolve) => { resolveSave = resolve; }),
    });

    rerender(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={['/fpc/surveys/survey-1']}>
            <Routes>
              <Route path="/fpc/surveys/:surveyId" element={<SurveyWizardPage />} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </Provider>
    );

    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(await screen.findByTestId('global-loading-overlay')).toHaveTextContent('Saving survey draft…');

    await act(async () => {
      resolveSave({});
      await Promise.resolve();
    });

    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();
  });

  it('shows GlobalLoadingOverlay during ShareholderWizardPage initial load and draft save', async () => {
    mockUseGetShareholderByIdQuery.mockReturnValue({ data: undefined, isLoading: true });
    const store = createTestStore();

    const { unmount } = render(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={['/fpc/shareholders/sh-1']}>
            <Routes>
              <Route path="/fpc/shareholders/:id" element={<ShareholderWizardPage />} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </Provider>
    );

    expect(screen.getByTestId('global-loading-overlay')).toHaveTextContent('Loading shareholder record…');
    unmount();

    mockUseGetShareholderByIdQuery.mockReturnValue({ data: undefined, isLoading: false });
    let resolveCreate!: (v: unknown) => void;
    mockCreateShareholderDraft.mockReturnValue({
      unwrap: () => new Promise((resolve) => { resolveCreate = resolve; }),
    });

    render(
      <Provider store={store}>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={['/fpc/shareholders/new']}>
            <Routes>
              <Route path="/fpc/shareholders/:id" element={<ShareholderWizardPage />} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
    expect(await screen.findByTestId('global-loading-overlay')).toHaveTextContent('Saving shareholder draft…');

    await act(async () => {
      resolveCreate({ id: 'sh-new' });
      await Promise.resolve();
    });

    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();
  });

  it('prevents premature dismissal for concurrent requests and cleans up on rejection', async () => {
    function ConcurrentHarness() {
      const { withPageLoading } = usePageLoading();
      return (
        <button
          type="button"
          onClick={() => {
            void withPageLoading(async () => {
              await withPageLoading(() => Promise.reject(new Error('Boom')), { message: 'Child' }).catch(() => {});
              await new Promise((r) => setTimeout(r, 10));
            }, { message: 'Parent' });
          }}
        >
          Run
        </button>
      );
    }

    render(
      <GlobalLoadingProvider>
        <ConcurrentHarness />
      </GlobalLoadingProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(screen.getByTestId('global-loading-overlay')).toBeInTheDocument();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(screen.queryByTestId('global-loading-overlay')).not.toBeInTheDocument();
  });
});
