import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { baseApi } from '../../../../../app/api/baseApi';
import { rtkQueryErrorMiddleware } from '../../../../../app/api/errorMiddleware';
import { rootReducer } from '../../../../../app/store/rootReducer';
import { NotificationProvider } from '../../../../../shared/notifications';
import { OnboardNewFpcPage } from './OnboardNewFpcPage';

const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const sampleItems = [
  {
    id: 'FPC-001',
    recordType: 'fpc',
    fpcId: 'fpc-uuid-1',
    invitationId: null,
    token: null,
    cin: 'U01100OD2025PTC000101',
    name: 'Green Valley FPC',
    location: 'Jajpur, Odisha',
    state: 'Odisha',
    district: 'Jajpur',
    farmers: 120,
    shareholders: 45,
    status: 'Active',
    statusLabel: 'Active',
    createdAtUtc: '2026-04-01T10:00:00Z',
  },
  {
    id: 'INV-002',
    recordType: 'invitation',
    fpcId: null,
    invitationId: 'inv-uuid-2',
    token: 'tok-inv-2',
    cin: null,
    name: 'Sunrise Producer Co.',
    location: 'Cuttack, Odisha',
    state: 'Odisha',
    district: 'Cuttack',
    farmers: 0,
    shareholders: 0,
    status: 'Pending',
    statusLabel: 'Invited',
    createdAtUtc: '2026-04-02T10:00:00Z',
  },
];

function createTestStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }).concat(
        baseApi.middleware,
        rtkQueryErrorMiddleware
      ),
    preloadedState: {
      auth: {
        isAuthenticated: true,
        currentUser: {
          userId: 'tsf-1',
          email: 'tsf@tatasteel.org',
          fullName: 'TSF Admin',
          isTwoFactorEnabled: false,
          activeFpcId: null,
          activeFpcName: 'Tata Steel Foundation',
          activeRoleCode: 'TSF_ADMIN',
          permissions: [],
          memberships: [],
        },
        activeFpcId: null,
        activeRole: 'TSF_ADMIN',
        activeFpcLogoUrl: null,
        availableMemberships: [],
        isInitialized: true,
        pendingTwoFactor: null,
      },
    },
  });
}

function renderPage() {
  const store = createTestStore();
  return render(
    <Provider store={store}>
      <NotificationProvider>
        <MemoryRouter initialEntries={['/admin/onboard']}>
          <Routes>
            <Route path="/admin/onboard" element={<OnboardNewFpcPage />} />
            <Route path="/admin/onboard/:id" element={<div>Detail View</div>} />
          </Routes>
        </MemoryRouter>
      </NotificationProvider>
    </Provider>
  );
}

describe('OnboardNewFpcPage workflows', () => {
  it('renders onboarding records, handles search/status filtering, and resets empty filters', async () => {
    const user = userEvent.setup();
    const statusParams: string[] = [];
    const searchParamsSeen: string[] = [];

    server.use(
      http.get(/\/api\/v1\/fpc-invitations\/onboard-records/, ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get('status') ?? 'All';
        const search = url.searchParams.get('search') ?? '';
        statusParams.push(status);
        searchParamsSeen.push(search);

        const filtered = sampleItems.filter(
          (item) =>
            (status === 'All' ||
              (status === 'Active' && item.status === 'Active') ||
              (status === 'Onboarding' && item.recordType === 'invitation')) &&
            (!search || item.name.toLowerCase().includes(search.toLowerCase()))
        );

        return HttpResponse.json({
          success: true,
          data: {
            items: filtered,
            totalCount: filtered.length,
            totalPages: 1,
            pageNumber: 1,
            pageSize: 10,
          },
        });
      })
    );

    renderPage();

    expect(await screen.findByText('Green Valley FPC')).toBeInTheDocument();
    expect(screen.getByText('Sunrise Producer Co.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Active$/i }));
    await waitFor(() => expect(statusParams).toContain('Active'));
    expect(screen.queryByText('Sunrise Producer Co.')).not.toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Search records'), 'NonExistentFpc');
    expect(await screen.findByText(/No FPC records found/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reset Filters/i }));
    await waitFor(() => expect(screen.getByText('Sunrise Producer Co.')).toBeInTheDocument());
    expect(searchParamsSeen).toContain('NonExistentFpc');
  });

  it('dispatches invitation, renders success banner with copy link, revokes invitation without row navigation, deletes FPC via modal, and downloads CSV', async () => {
    const user = userEvent.setup();
    let revokedId: string | null = null;
    let deletedId: string | null = null;

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    server.use(
      http.get(/\/api\/v1\/fpc-invitations\/onboard-records/, () =>
        HttpResponse.json({
          success: true,
          data: {
            items: sampleItems,
            totalCount: sampleItems.length,
            totalPages: 1,
            pageNumber: 1,
            pageSize: 10,
          },
        })
      ),
      http.post(/\/api\/v1\/fpc-invitations$/, () =>
        HttpResponse.json({
          success: true,
          data: {
            id: 'inv-new-3',
            token: 'tok-new-3',
            companyName: 'Kalinga Producer Co.',
            nominatedAdmin: 'Manoj Kumar',
            email: 'manoj@kalinga.in',
            phoneNumber: '9876543210',
            status: 'Pending',
            expiresAtUtc: '2027-01-01T00:00:00Z',
            registrationUrl: '/register?token=tok-new-3',
            createdAtUtc: '2026-04-03T10:00:00Z',
          },
        })
      ),
      http.delete(/\/api\/v1\/fpc-invitations\/inv-uuid-2/, () => {
        revokedId = 'inv-uuid-2';
        return HttpResponse.json({ success: true, data: null });
      }),
      http.delete(/\/api\/v1\/fpcs\/fpc-uuid-1/, () => {
        deletedId = 'fpc-uuid-1';
        return HttpResponse.json({ success: true, data: null });
      })
    );

    renderPage();
    expect(await screen.findByText('Green Valley FPC')).toBeInTheDocument();

    // 1. Invite FPC workflow
    await user.click(screen.getByRole('button', { name: /Invite fpc/i }));
    await user.type(screen.getByRole('textbox', { name: /Company name/i }), 'Kalinga Producer Co.');
    await user.type(screen.getByRole('textbox', { name: /Nominated admin/i }), 'Manoj Kumar');
    await user.type(screen.getByRole('textbox', { name: /Email address/i }), 'manoj@kalinga.in');
    await user.type(screen.getByRole('textbox', { name: /Phone number/i }), '9876543210');
    await user.click(screen.getByRole('button', { name: /Send invitation/i }));

    const dispatchedMatches = await screen.findAllByText(
      /Invitation dispatched to Manoj Kumar \(manoj@kalinga\.in\)/i
    );
    expect(dispatchedMatches.length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: /Copy Link/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/register?token=tok-new-3'));

    // 2. CSV download
    await user.click(screen.getByRole('button', { name: /^Download$/i }));
    await waitFor(() => expect(createObjectUrlSpy).toHaveBeenCalled());
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-csv');

    // 3. Inline Revoke stays on directory page and calls revoke endpoint
    await user.click(screen.getByRole('button', { name: /^Revoke$/i }));
    await waitFor(() => expect(revokedId).toBe('inv-uuid-2'));
    expect(screen.queryByText('Detail View')).not.toBeInTheDocument();

    // 4. Delete FPC confirmation modal via RowActionsMenu
    await user.click(screen.getByRole('button', { name: /More options for Green Valley FPC/i }));
    await user.click(await screen.findByText('Delete FPC'));
    expect(await screen.findByText(/soft-delete the FPC record/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Delete FPC$/i }));
    await waitFor(() => expect(deletedId).toBe('fpc-uuid-1'));
  }, 15000);
});
