import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse, delay } from 'msw';
import { setupServer } from 'msw/node';
import { rootReducer } from '../../../../../app/store/rootReducer';
import { baseApi } from '../../../../../app/api/baseApi';
import { rtkQueryErrorMiddleware } from '../../../../../app/api/errorMiddleware';
import { geocodingApi } from '../../../../../features/onboarding/api/geocodingApi';
import { ifscApi } from '../../../../../features/onboarding/api/ifscApi';
import { NotificationProvider } from '../../../../../shared/notifications';
import { GlobalLoadingProvider } from '../../../../../shared/loading';
import { FpcSelfRegistrationPage } from './FpcSelfRegistrationPage';

const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

beforeEach(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const FPC_ID = '01a296ef-5c2b-7634-93ea-6f1953934851';

function makeFpcDetails(overrides: Record<string, unknown> = {}) {
  return {
    success: true,
    data: {
      id: FPC_ID,
      code: 'FPC-ODI-001',
      name: 'Testing FPC Ltd.',
      cin: null,
      pan: null,
      tan: null,
      gstin: null,
      registrationDate: null,
      state: 'Odisha',
      district: 'Cuttack',
      pincode: null,
      addressLine1: null,
      addressLine2: null,
      primaryEmail: 'admin@fpc.in',
      primaryMobile: '9876543210',
      status: 'Onboarding',
      statusLabel: 'Draft',
      isActive: true,
      createdAtUtc: '2026-04-01T10:00:00Z',
      lastModifiedAtUtc: '2026-04-01T10:00:00Z',
      completedStepsCount: 0,
      registrationDataJson: null,
      documents: [],
      ...overrides,
    },
  };
}

function createTestStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }).concat(
        baseApi.middleware,
        geocodingApi.middleware,
        ifscApi.middleware,
        rtkQueryErrorMiddleware
      ),
    preloadedState: {
      auth: {
        isAuthenticated: true,
        currentUser: {
          userId: 'user-1',
          email: 'admin@fpc.in',
          fullName: 'FPC Admin',
          isTwoFactorEnabled: false,
          activeFpcId: FPC_ID,
          activeFpcName: 'Testing FPC Ltd.',
          activeRoleCode: 'FPC_ADMIN',
          permissions: [],
          memberships: [],
        },
        activeFpcId: FPC_ID,
        activeRole: 'FPC_ADMIN',
        activeFpcLogoUrl: null,
        availableMemberships: [],
        isInitialized: true,
        pendingTwoFactor: null,
      },
    },
  });
}

function renderPage(initialEntry = '/fpc/register') {
  const store = createTestStore();
  return render(
    <Provider store={store}>
      <NotificationProvider>
        <GlobalLoadingProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/fpc/register" element={<FpcSelfRegistrationPage />} />
              <Route path="/fpc/dashboard" element={<div>Dashboard Route</div>} />
            </Routes>
          </MemoryRouter>
        </GlobalLoadingProvider>
      </NotificationProvider>
    </Provider>
  );
}

describe('FpcSelfRegistrationPage API error & navigation guards', () => {
  it('stays on Step 1 on HTTP 409 CIN conflict, shows friendly message + correlation ID, highlights CIN, preserves input, and does not refetch /details', async () => {
    const user = userEvent.setup();
    let detailsCalls = 0;
    let draftCalls = 0;

    server.use(
      http.get(/\/api\/v1\/fpcs\/.*\/details/, () => {
        detailsCalls += 1;
        return HttpResponse.json(makeFpcDetails({ completedStepsCount: 0 }));
      }),
      http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () => {
        draftCalls += 1;
        return HttpResponse.json(
          {
            title: 'Conflict',
            status: 409,
            detail: 'CIN is already registered to another FPC.',
            instance: `/api/v1/fpcs/${FPC_ID}/draft`,
            correlationId: '01a29804201e74d091d28f5fa38d32dd',
            errorCode: 'CONFLICT_ERROR',
          },
          { status: 409 }
        );
      })
    );

    renderPage('/fpc/register');

    const cinInput = await screen.findByRole('textbox', { name: /^CIN/i });
    await user.type(cinInput, 'U01100OD2026PTC000001');
    await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

    expect((await screen.findAllByText('Registration Conflict')).length).toBeGreaterThan(0);
    expect(
      (
        await screen.findAllByText(
          'The CIN entered is already registered to another FPC. Please verify the CIN or contact the administrator if you believe this is incorrect.'
        )
      ).length
    ).toBeGreaterThan(0);

    // Correlation ID is exposed inside Technical details disclosure
    expect(screen.getByText('01a29804201e74d091d28f5fa38d32dd')).toBeInTheDocument();
    // Field-level error highlights CIN input
    expect(document.getElementById('fpc-cin-error')).toHaveTextContent(/already registered to another FPC/i);
    // User stays on Step 1 with entered CIN preserved
    expect(screen.getByRole('heading', { name: /Basic company details/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Legal & registration/i })).not.toBeInTheDocument();
    expect(cinInput).toHaveValue('U01100OD2026PTC000001');
    expect(draftCalls).toBe(1);
    // Wait briefly to confirm RTK Query did NOT refetch /details after 409
    await delay(80);
    expect(detailsCalls).toBe(1);
  }, 15000);

  it('stays on Step 1 for HTTP 400, 401, 403, 500 (stack trace sanitized), and network failure', async () => {
    const scenarios: Array<{
      name: string;
      handler: () => ReturnType<typeof http.patch>;
      expectedTitle: RegExp;
      forbiddenText?: RegExp;
    }> = [
      {
        name: '400 validation',
        handler: () =>
          http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () =>
            HttpResponse.json(
              {
                title: 'Validation Failed',
                status: 400,
                detail: 'One or more validation errors occurred.',
                errors: { 'step1.cin': ['CIN format is invalid.'] },
                correlationId: 'corr-400',
              },
              { status: 400 }
            )
          ),
        expectedTitle: /Validation Failed/i,
      },
      {
        name: '401 unauthorized',
        handler: () =>
          http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () =>
            HttpResponse.json({ title: 'Unauthorized', status: 401, detail: 'Token expired.' }, { status: 401 })
          ),
        expectedTitle: /Authentication Required/i,
      },
      {
        name: '403 forbidden',
        handler: () =>
          http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () =>
            HttpResponse.json({ title: 'Forbidden', status: 403, detail: 'Access denied.' }, { status: 403 })
          ),
        expectedTitle: /Permission Denied/i,
      },
      {
        name: '500 server error',
        handler: () =>
          http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () =>
            HttpResponse.json(
              {
                title: 'Internal Server Error',
                status: 500,
                detail: 'System.Exception: Secret crash\n   at Fpc.Api.SaveDraft()',
                correlationId: 'corr-500',
              },
              { status: 500 }
            )
          ),
        expectedTitle: /Server Error/i,
        forbiddenText: /Secret crash|Fpc\.Api\.SaveDraft/i,
      },
      {
        name: 'network error',
        handler: () => http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () => HttpResponse.error()),
        expectedTitle: /Connection Error/i,
      },
    ];

    for (const scenario of scenarios) {
      const user = userEvent.setup();
      server.resetHandlers();
      server.use(
        http.get(/\/api\/v1\/fpcs\/.*\/details/, () => HttpResponse.json(makeFpcDetails())),
        http.post(/\/api\/v1\/auth\/refresh/, () =>
          HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 })
        ),
        scenario.handler()
      );

      const { unmount } = renderPage('/fpc/register?step=1');
      await screen.findByText(/Basic company details/i);
      await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

      expect((await screen.findAllByText(scenario.expectedTitle)).length, scenario.name).toBeGreaterThan(0);
      if (scenario.forbiddenText) {
        expect(screen.queryByText(scenario.forbiddenText), scenario.name).not.toBeInTheDocument();
      }
      expect(screen.getByRole('heading', { name: /Basic company details/i }), scenario.name).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: /Legal & registration/i }), scenario.name).not.toBeInTheDocument();
      unmount();
    }
  }, 30000);

  it('prevents navigation on HTTP 200 with success: false', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(/\/api\/v1\/fpcs\/.*\/details/, () => HttpResponse.json(makeFpcDetails())),
      http.patch(/\/api\/v1\/fpcs\/.*\/draft/, () =>
        HttpResponse.json({
          success: false,
          data: null,
          message: 'Draft could not be persisted.',
        })
      )
    );

    renderPage('/fpc/register?step=1');
    await screen.findByText(/Basic company details/i);
    await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

    expect((await screen.findAllByText(/Draft could not be persisted\./i)).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /Basic company details/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Legal & registration/i })).not.toBeInTheDocument();
  }, 15000);

  it('shows loading state, blocks duplicate submits while pending, allows retry after 409, and advances to Step 2 on 200/201', async () => {
    const user = userEvent.setup();
    let draftCalls = 0;
    let releaseSecondCall: () => void = () => {};

    server.use(
      http.get(/\/api\/v1\/fpcs\/.*\/details/, () => HttpResponse.json(makeFpcDetails())),
      http.patch(/\/api\/v1\/fpcs\/.*\/draft/, async () => {
        draftCalls += 1;
        if (draftCalls === 1) {
          return HttpResponse.json(
            {
              title: 'Conflict',
              status: 409,
              detail: 'CIN is already registered to another FPC.',
              correlationId: 'corr-first',
              errorCode: 'CONFLICT_ERROR',
            },
            { status: 409 }
          );
        }
        await new Promise<void>((resolve) => {
          releaseSecondCall = resolve;
        });
        return HttpResponse.json(
          {
            success: true,
            data: { id: FPC_ID, lastModifiedAtUtc: '2026-04-01T10:05:00Z' },
          },
          { status: 201 }
        );
      })
    );

    renderPage('/fpc/register?step=1');
    const cinInput = await screen.findByRole('textbox', { name: /^CIN/i });
    await user.type(cinInput, 'U01100OD2026PTC000001');
    await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

    expect((await screen.findAllByText('Registration Conflict')).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /Basic company details/i })).toBeInTheDocument();

    // User fixes CIN and retries
    await user.clear(cinInput);
    await user.type(cinInput, 'U01100OD2026PTC999999');
    const saveButton = screen.getByRole('button', { name: /Save and Continue/i });
    await user.click(saveButton);

    // Loading state disables the submit button and prevents duplicate requests
    const pendingButton = await screen.findByRole('button', { name: /Saving details/i });
    expect(pendingButton).toBeDisabled();
    await user.click(pendingButton);
    expect(draftCalls).toBe(2);

    // Resolve the second request (201 Created) -> advances to Step 2
    releaseSecondCall();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Legal & registration/i })).toBeInTheDocument();
    });
  }, 15000);
});
