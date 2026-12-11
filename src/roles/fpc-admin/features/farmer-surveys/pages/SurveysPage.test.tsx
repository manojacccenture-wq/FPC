import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '../../../../../app/store/rootReducer';
import { baseApi } from '../../../../../app/api/baseApi';
import { GlobalLoadingProvider } from '../../../../../shared/loading';
import { SurveysPage } from './SurveysPage';
import type { FarmerSurveySummaryDto } from '../../../../../features/farmer-surveys/api/farmerSurveysApi';

const mockUseGetSurveysPagedQuery = vi.fn();
const mockCreateSurveyDraft = vi.fn();
const mockCreateAmendmentDraft = vi.fn();
const mockDeleteDraftSurvey = vi.fn();
const mockTriggerCompare = vi.fn();

vi.mock('../../../../../features/farmers/api/farmersApi', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../../../features/farmers/api/farmersApi')>();
  return {
    ...original,
    useGetFarmersPagedQuery: () => ({
      data: {
        items: [
          {
            id: 'f-1',
            memberCode: 'FRM-000010',
            fullName: 'Ramesh Patel',
            fatherOrSpouseName: 'Suresh Patel',
            village: 'Halebeedu',
            maskedAadhaar: 'XXXX XXXX 2346',
            aadhaarLastFour: '2346',
            maskedMobileNumber: 'XXXXXX3210',
            totalLandAcres: 3.5,
            shareCount: 5,
            status: 'Approved',
            syncVersion: 1,
            createdAtUtc: '2026-12-03T09:00:00Z',
          },
        ],
      },
    }),
  };
});

vi.mock('../../../../../features/farmer-surveys/api/farmerSurveysApi', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../../../features/farmer-surveys/api/farmerSurveysApi')>();
  return {
    ...original,
    useGetSurveysPagedQuery: (...args: unknown[]) => mockUseGetSurveysPagedQuery(...args),
    useCreateSurveyDraftMutation: () => [mockCreateSurveyDraft, { isLoading: false }],
    useCreateSurveyAmendmentDraftMutation: () => [mockCreateAmendmentDraft, { isLoading: false }],
    useDeleteDraftSurveyMutation: () => [mockDeleteDraftSurvey, { isLoading: false }],
    useLazyGetPrefillPreviewQuery: () => [vi.fn(), { data: undefined }],
    useLazyCompareSurveysQuery: () => [mockTriggerCompare, { data: undefined, isFetching: false }],
  };
});

const SAMPLE_SURVEYS: FarmerSurveySummaryDto[] = [
  {
    id: 'srv-1',
    fpcId: 'fpc-1',
    farmerId: 'f-1',
    farmerFullName: 'Ramesh Patel',
    farmerMemberCode: 'FRM-000010',
    surveyKind: 'INITIAL_BASELINE',
    surveyYear: 2026,
    versionNumber: 1,
    totalLandAcres: 3.5,
    status: 'Approved',
    isLocked: true,
    isLatestApproved: true,
  },
  {
    id: 'srv-2',
    fpcId: 'fpc-1',
    farmerId: 'f-2',
    farmerFullName: 'Sita Devi',
    farmerMemberCode: 'FRM-000011',
    surveyKind: 'ANNUAL_SURVEY',
    surveyYear: 2026,
    versionNumber: 2,
    totalLandAcres: 2.0,
    status: 'Draft',
    isLocked: false,
    isLatestApproved: false,
  },
];

function renderPage(initialEntry = '/fpc/surveys') {
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false, immutableCheck: false }).concat(
        baseApi.middleware
      ),
  });

  return render(
    <Provider store={store}>
      <GlobalLoadingProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route path="/fpc/surveys" element={<SurveysPage />} />
            <Route path="/fpc/surveys/:surveyId" element={<div>Survey Workspace</div>} />
          </Routes>
        </MemoryRouter>
      </GlobalLoadingProvider>
    </Provider>
  );
}

describe('SurveysPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseGetSurveysPagedQuery.mockReturnValue({
      isLoading: false,
      isFetching: false,
      data: {
        items: SAMPLE_SURVEYS,
        totalCount: 2,
        totalPages: 1,
        pageNumber: 1,
        pageSize: 10,
      },
    });
    mockCreateSurveyDraft.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'srv-new' }) });
    mockCreateAmendmentDraft.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'srv-3' }) });
    mockDeleteDraftSurvey.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('displays only a single three-dot menu button per row and opens status-appropriate actions', () => {
    renderPage();

    expect(screen.queryByRole('button', { name: /^inspect$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^open$/i })).not.toBeInTheDocument();

    const trigger1 = screen.getByRole('button', { name: 'Actions for Ramesh Patel' });
    fireEvent.click(trigger1);

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Inspect' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Create Amendment (v+1)' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Compare (Set Left)' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete Draft' })).not.toBeInTheDocument();

    const trigger2 = screen.getByRole('button', { name: 'Actions for Sita Devi' });
    fireEvent.click(trigger2);

    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Delete Draft' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Inspect' })).not.toBeInTheDocument();
  });

  it('closes RowActionsMenu on Escape and outside click, and handles Draft deletion & error banner', async () => {
    renderPage();

    const trigger2 = screen.getByRole('button', { name: 'Actions for Sita Devi' });
    fireEvent.click(trigger2);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger2);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger2);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Draft' }));
    expect(screen.getByText('Delete Draft Survey')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^delete draft$/i }));

    await waitFor(() => {
      expect(mockDeleteDraftSurvey).toHaveBeenCalledWith('srv-2');
    });

    mockDeleteDraftSurvey.mockReturnValue({
      unwrap: () => Promise.reject(new Error('Delete failed')),
    });
    fireEvent.click(trigger2);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Draft' }));
    fireEvent.click(screen.getByRole('button', { name: /^delete draft$/i }));

    expect(await screen.findByText(/Unable to delete draft survey|Delete failed/i)).toBeInTheDocument();
  });

  it('updates search and year filters independently and passes exact query params', () => {
    renderPage();

    fireEvent.change(screen.getByPlaceholderText(/search farmer, code, unit, village/i), {
      target: { value: 'Ramesh' },
    });
    fireEvent.change(screen.getByPlaceholderText(/year \(unrestricted/i), {
      target: { value: '2026' },
    });

    expect(mockUseGetSurveysPagedQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({
        pageNumber: 1,
        pageSize: 10,
        search: 'Ramesh',
        surveyYear: 2026,
        surveyKind: undefined,
        status: undefined,
      })
    );
  });

  it('auto-opens Create Survey Draft modal when farmerId query param is present and submits draft', async () => {
    renderPage('/fpc/surveys?farmerId=f-1');

    expect(screen.getByText('Start Baseline or Annual Survey Draft')).toBeInTheDocument();
    expect(mockUseGetSurveysPagedQuery).toHaveBeenCalledWith(
      expect.objectContaining({ farmerId: 'f-1' })
    );

    fireEvent.click(screen.getByRole('button', { name: /create survey draft/i }));

    await waitFor(() => {
      expect(mockCreateSurveyDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          farmerId: 'f-1',
          surveyKind: 'ANNUAL_SURVEY',
        })
      );
    });
  });

  it('selects Left and Right surveys and triggers Run /compare', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Ramesh Patel' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Compare (Set Left)' }));

    fireEvent.click(screen.getByRole('button', { name: 'Actions for Sita Devi' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Compare (Set Right)' }));

    fireEvent.click(screen.getByRole('button', { name: /run \/compare/i }));

    expect(mockTriggerCompare).toHaveBeenCalledWith({
      leftSurveyId: 'srv-1',
      rightSurveyId: 'srv-2',
    });
  });
});
