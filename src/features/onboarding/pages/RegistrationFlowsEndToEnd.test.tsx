import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://localhost/api/v1');
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { rootReducer } from '../../../app/store/rootReducer';
import { baseApi } from '../../../app/api/baseApi';
import { geocodingApi } from '../api/geocodingApi';
import { ifscApi } from '../api/ifscApi';
import { GlobalLoadingProvider } from '../../../shared/loading';
import { FpcSelfRegistrationPage } from '../../../roles/fpc-admin/features/registration/pages/FpcSelfRegistrationPage';
import { FpcRegistrationPage } from './FpcRegistrationPage';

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
  if (typeof URL.createObjectURL !== 'function') {
    URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
  }
  if (typeof URL.revokeObjectURL !== 'function') {
    URL.revokeObjectURL = vi.fn();
  }
});

function createTestStore(preloadedAuth = false) {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ serializableCheck: false }).concat(
        baseApi.middleware,
        geocodingApi.middleware,
        ifscApi.middleware
      ),
    preloadedState: preloadedAuth
      ? {
        auth: {
          isAuthenticated: true,
          currentUser: {
            userId: 'user-1',
            email: 'admin@fpc.in',
            fullName: 'FPC Admin',
            isTwoFactorEnabled: false,
            activeFpcId: 'fpc-123',
            activeFpcName: 'Testing FPC Ltd.',
            activeRoleCode: 'FPC_ADMIN',
            permissions: [],
            memberships: [],
          },
          activeFpcId: 'fpc-123',
          activeRole: 'FPC_ADMIN',
          activeFpcLogoUrl: null,
          availableMemberships: [],
          isInitialized: true,
          pendingTwoFactor: null,
        },
      }
      : undefined,
  });
}

describe('End-to-End Registration Flows (Self-Registration & Invitation)', () => {
  it(
    'Self-Registration: preserves unsaved values & pending File objects across free navigation without premature uploads, validates all errors at Step 8, and uploads once on Save & Exit',
    async () => {
      const user = userEvent.setup();
      let draftSaves = 0;
      let documentUploads = 0;
      let finalSubmissions = 0;
      let lastSavedDraftPayload: Record<string, unknown> = {};

      server.use(
        http.get(/\/api\/v1\/fpcs\/fpc-123\/details/, () =>
          HttpResponse.json({
            success: true,
            data: {
              id: 'fpc-123',
              code: 'FPC-ODI-001',
              name: 'Existing Draft FPC',
              cin: '',
              pan: '',
              state: 'Odisha',
              district: 'Jajpur',
              pincode: '',
              addressLine1: '',
              primaryEmail: 'admin@fpc.in',
              primaryMobile: '9876543210',
              status: 'Draft',
              statusLabel: 'Draft',
              completedStepsCount: 0,
              lastModifiedAtUtc: '2026-11-26T00:00:00Z',
              registrationDataJson: JSON.stringify({
                step1: { legalName: 'Existing Draft FPC' },
              }),
              documents: [],
            },
          })
        ),
        http.post(/\/api\/v1\/fpcs\/fpc-123\/documents/, () => {
          documentUploads += 1;
          return HttpResponse.json({
            success: true,
            data: {
              documentId: 'uploaded-coi-1',
              fileName: 'coi-staged.pdf',
            },
          });
        }),
        http.patch(/\/api\/v1\/fpcs\/fpc-123\/draft/, async ({ request }) => {
          draftSaves += 1;
          lastSavedDraftPayload = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({
            success: true,
            data: {
              id: 'fpc-123',
              lastModifiedAtUtc: '2026-11-26T00:05:00Z',
            },
          });
        }),
        http.post(/\/api\/v1\/fpcs\/fpc-123\/submit-registration/, () => {
          finalSubmissions += 1;
          return HttpResponse.json({ success: true, data: { id: 'fpc-123' } });
        })
      );

      const store = createTestStore(true);
      render(
        <Provider store={store}>
          <GlobalLoadingProvider>
            <MemoryRouter initialEntries={['/fpc/register?step=1']}>
              <Routes>
                <Route path="/fpc/register" element={<FpcSelfRegistrationPage />} />
                <Route path="/fpc/dashboard" element={<div>Dashboard Route</div>} />
              </Routes>
            </MemoryRouter>
          </GlobalLoadingProvider>
        </Provider>
      );

      // Wait for initial Step 1 load
      const legalNameInput = await screen.findByRole('textbox', { name: /FPC legal name/i });
      expect(legalNameInput).toHaveValue('Existing Draft FPC');

      // Edit Step 1 without saving
      await user.clear(legalNameInput);
      await user.type(legalNameInput, 'Unsaved Updated FPC Ltd.');

      // Jump straight to Step 5 via stepper (no upload, no draft API call!)
      await user.click(screen.getByRole('button', { name: /LOGO & DOCUMENTS/i }));
      await screen.findByText(/Statutory Document Attachments/i);

      // Stage a pending File in Step 5
      const coiInput = document.querySelector('#file-incorporationCertName input[type="file"]') as HTMLInputElement;
      expect(coiInput).toBeTruthy();
      const coiFile = new File(['%PDF-1.4'], 'coi-staged.pdf', { type: 'application/pdf' });
      await user.upload(coiInput, coiFile);
      expect(screen.getByText('coi-staged.pdf')).toBeInTheDocument();

      // Jump to Step 8 Final Review via stepper
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await screen.findByText(/Final review & submission/i);

      // Zero network mutations occurred during pure navigation!
      expect(documentUploads).toBe(0);
      expect(draftSaves).toBe(0);

      // Return to Step 1 and verify unsaved legalName edit was NOT overwritten by server draft
      await user.click(screen.getByRole('button', { name: /BASIC DETAILS/i }));
      expect(await screen.findByRole('textbox', { name: /FPC legal name/i })).toHaveValue(
        'Unsaved Updated FPC Ltd.'
      );

      // Return to Step 5 and verify pending file name AND staged File state ("Replace File") remain intact
      await user.click(screen.getByRole('button', { name: /LOGO & DOCUMENTS/i }));
      expect(await screen.findByText('coi-staged.pdf')).toBeInTheDocument();
      expect(screen.getByText('Replace File')).toBeInTheDocument();
      expect(documentUploads).toBe(0);

      // Jump to Step 8 and attempt Submit Onboarding -> should collect all errors & auto-navigate to first error (Step 1)
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await user.click(await screen.findByRole('button', { name: /Submit Onboarding/i }));

      expect(finalSubmissions).toBe(0);
      // Multi-error summary banner rendered + navigated back to Step 1 (first invalid step)
      expect(await screen.findByText(/required items across/i)).toBeInTheDocument();
      expect(await screen.findByRole('textbox', { name: /FPC legal name/i })).toBeInTheDocument();

      // Jump directly to a remaining error on Step 6 from ValidationErrorSummary
      const gpsErrorJump = screen.getByRole('button', { name: /Latitude is required/i });
      await user.click(gpsErrorJump);
      expect(await screen.findByRole('textbox', { name: /Latitude/i })).toBeInTheDocument();

      // Click Save & Exit -> uploads staged COI once and saves partial draft without full validation blocking
      await user.click(screen.getByRole('button', { name: /Save & Exit/i }));
      await waitFor(() => expect(screen.getByText('Dashboard Route')).toBeInTheDocument());
      expect(documentUploads).toBe(1);
      expect(draftSaves).toBe(1);
      expect(String(lastSavedDraftPayload?.registrationDataJson)).toContain('Unsaved Updated FPC Ltd.');
    },
    15000
  );

  it(
    'Self-Registration: completes valid submission, maps server 400 ProblemDetails back to the offending step, and deduplicates staged uploads on retry',
    async () => {
      const user = userEvent.setup();
      let documentUploads = 0;
      let submitAttempts = 0;

      const completeServerDraft = {
        step1: {
          legalName: 'Kalinganagar Farmer Producer Company Ltd.',
          cin: 'U01100OD2026PTC000001',
          registrationNumber: 'FPC-ODI-001',
          rocOffice: 'ROC Cuttack',
          dateOfIncorporation: '01-04-2026',
          companyCategory: 'Producer Company under Section 378A of CA 2013',
          farmers: '250',
          employees: '10',
          contactEmail: 'admin@kalinganagarfpc.in',
          contactMobile: '9876543210',
          website: '',
        },
        step2: {
          companyPan: 'AABCK6954F',
          companyTan: 'BBSK01234A',
          gstin: '21AABCK6954F1Z5',
          fssaiLicense: '12026021000123',
          seedLicense: 'SEED-ODI-001',
          fertilizerLicense: 'FERT-ODI-001',
          additionalLicenses: [],
        },
        step3: {
          authorizedCapital: '1000000',
          paidUpCapital: '500000',
          faceValuePerShare: '10',
          shareholders: '250',
          totalEquitySharesAllotted: '50000',
          bankAccounts: [
            {
              id: 'bank-1',
              bankName: 'State Bank of India',
              accountNumber: '12345678901',
              ifscCode: 'SBIN0001234',
              branchName: 'Jajpur Road',
              bankAddress: 'Jajpur, Odisha',
              accountType: 'Current',
            },
          ],
          otherIncomeSources: [],
        },
        step4: {
          directors: [
            {
              id: 'director-1',
              directorKey: 'director-1',
              fullName: 'Ramesh Patel',
              din: '12345678',
              designation: 'Managing Director',
              gender: 'Male',
              appointmentDate: '01-04-2026',
              dateOfBirth: '15-05-1985',
              mobileNumber: '9876543210',
              email: 'ramesh@fpc.in',
              pan: 'AABCP1234F',
              activeStatus: 'Active',
              aadhaarDocName: 'aadhaar.pdf',
              aadhaarDocumentId: 'doc-aadhaar-1',
              panDocName: 'pan.pdf',
              panDocumentId: 'doc-pan-1',
              voterIdDocName: 'voter.pdf',
              voterIdDocumentId: 'doc-voter-1',
            },
          ],
        },
        step5: {
          panCertName: 'company_pan.pdf',
          documentIds: {
            panCertName: 'doc-pan-1',
          },
        },
        step6: {
          streetAddress: 'Plot 42, Industrial Estate',
          state: 'Odisha',
          district: 'Jajpur',
          stateCode: 21,
          districtCode: 344,
          villageCode: 405275,
          block: 'Jajpur Sadar',
          gramPanchayat: 'Kalinganagar',
          village: 'Gobardhanpur',
          pinCode: '755001',
          officeMobile: '9876543210',
          officialEmail: 'office@kalinganagarfpc.in',
          latitude: '20.951700',
          longitude: '86.028500',
          coordinateSource: 'manual',
          coordinatesConfirmed: true,
        },
        step7: {
          sectorIds: [],
          primaryActivityIds: ['11111111-1111-4111-8111-111111111111'],
          otherActivityIds: [],
          commodityIds: ['22222222-2222-4222-8222-222222222222'],
          focusedCommodityIds: [],
          primaryActivity: ['Produce Procurement'],
          commencementDate: '01-05-2026',
          commoditiesHandled: ['Paddy'],
          targetFarmers: '300',
          villagesCovered: '12',
          activityScope: 'Procurement and collective marketing.',
        },
      };

      server.use(
        http.get(/\/api\/v1\/fpcs\/fpc-123\/details/, () =>
          HttpResponse.json({
            success: true,
            data: {
              id: 'fpc-123',
              code: 'FPC-ODI-001',
              name: completeServerDraft.step1.legalName,
              cin: completeServerDraft.step1.cin,
              pan: completeServerDraft.step2.companyPan,
              state: 'Odisha',
              district: 'Jajpur',
              pincode: '755001',
              addressLine1: completeServerDraft.step6.streetAddress,
              primaryEmail: completeServerDraft.step1.contactEmail,
              primaryMobile: completeServerDraft.step1.contactMobile,
              status: 'Draft',
              statusLabel: 'Draft',
              completedStepsCount: 6,
              lastModifiedAtUtc: '2026-11-26T00:00:00Z',
              registrationDataJson: JSON.stringify(completeServerDraft),
              documents: [
                {
                  id: 'doc-pan-1',
                  documentType: 'PanCard',
                  fileName: 'company_pan.pdf',
                  isLatest: true,
                },
              ],
            },
          })
        ),
        http.post(/\/api\/v1\/fpcs\/fpc-123\/documents/, () => {
          documentUploads += 1;
          return HttpResponse.json({
            success: true,
            data: {
              documentId: 'uploaded-coi-valid',
              fileName: 'coi-valid.pdf',
            },
          });
        }),
        http.patch(/\/api\/v1\/fpcs\/fpc-123\/draft/, () =>
          HttpResponse.json({
            success: true,
            data: {
              id: 'fpc-123',
              lastModifiedAtUtc: '2026-11-26T00:05:00Z',
            },
          })
        ),
        http.post(/\/api\/v1\/fpcs\/fpc-123\/submit-registration/, () => {
          submitAttempts += 1;
          if (submitAttempts === 1) {
            return HttpResponse.json(
              {
                title: 'Validation Failed',
                status: 400,
                detail: 'Submission failed backend validation.',
                errors: {
                  'step1.cin': ['CIN could not be verified with MCA records.'],
                },
              },
              { status: 400 }
            );
          }
          return HttpResponse.json({ success: true, data: { id: 'fpc-123' } });
        })
      );

      const store = createTestStore(true);
      render(
        <Provider store={store}>
          <GlobalLoadingProvider>
            <MemoryRouter initialEntries={['/fpc/register?step=5']}>
              <Routes>
                <Route path="/fpc/register" element={<FpcSelfRegistrationPage />} />
                <Route path="/fpc/dashboard" element={<div>Dashboard Route</div>} />
              </Routes>
            </MemoryRouter>
          </GlobalLoadingProvider>
        </Provider>
      );

      // Stage the missing COI file in Step 5
      await screen.findByText(/Statutory Document Attachments/i);
      const coiInput = document.querySelector('#file-incorporationCertName input[type="file"]') as HTMLInputElement;
      const coiFile = new File(['%PDF-1.4'], 'coi-valid.pdf', { type: 'application/pdf' });
      await user.upload(coiInput, coiFile);
      expect(screen.getByText('coi-valid.pdf')).toBeInTheDocument();

      // Jump to Step 8 -> submit passes client validation, uploads COI once, hits server 400 -> jumps to Step 1
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await user.click(await screen.findByRole('button', { name: /Submit Onboarding/i }));

      const matches = await screen.findAllByText(/CIN could not be verified with MCA records\./i);
      expect(matches.length).toBeGreaterThan(0);
      expect(document.getElementById('fpc-cin-error')).toHaveTextContent(
        /CIN could not be verified with MCA records\./i
      );
      expect(await screen.findByRole('textbox', { name: /^CIN/i })).toBeInTheDocument();
      expect(documentUploads).toBe(1);
      expect(submitAttempts).toBe(1);

      // Navigate back to Step 8 and retry Submit Onboarding -> succeeds without duplicating the COI upload
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await user.click(await screen.findByRole('button', { name: /Submit Onboarding/i }));

      await waitFor(() => expect(screen.getByText('Dashboard Route')).toBeInTheDocument());
      expect(documentUploads).toBe(1);
      expect(submitAttempts).toBe(2);
    },
    15000
  );

  it(
    'Invitation Onboarding: allows free navigation across steps, blocks incomplete Final Submit with error navigation, and rejects incomplete API call cleanly',
    async () => {
      const user = userEvent.setup();
      let completeCalls = 0;
      let docUploadCalls = 0;

      server.use(
        http.get(/\/api\/v1\/fpc-invitations\/validate/, () =>
          HttpResponse.json({
            success: true,
            data: {
              isValid: true,
              companyName: 'Green Valley Producer Co.',
              nominatedAdmin: 'Manoj',
              email: 'manoj@fpc.in',
              phoneNumber: '9876543210',
              expiresAtUtc: '2027-01-01T00:00:00Z',
            },
          })
        ),
        http.post(/\/api\/v1\/fpc-invitations\/inv-token-1\/documents/, () => {
          docUploadCalls += 1;
          return HttpResponse.json({
            success: true,
            data: { documentId: `inv-doc-${docUploadCalls}`, fileName: 'uploaded.pdf' },
          });
        }),
        http.post(/\/api\/v1\/fpc-invitations\/complete/, () => {
          completeCalls += 1;
          return HttpResponse.json({ success: true, message: 'Submitted' });
        })
      );

      const store = createTestStore(false);
      render(
        <Provider store={store}>
          <GlobalLoadingProvider>
            <MemoryRouter initialEntries={['/register?token=inv-token-1']}>
              <Routes>
                <Route path="/register" element={<FpcRegistrationPage />} />
              </Routes>
            </MemoryRouter>
          </GlobalLoadingProvider>
        </Provider>
      );

      // Wait for Step 1 to mount with empty CIN & ROC
      const cinInput = await screen.findByRole('textbox', { name: /^CIN/i });
      expect(cinInput).toHaveValue('');

      // Save & Continue on incomplete Step 1 succeeds and advances to Step 2
      await user.click(screen.getByRole('button', { name: /Save and Continue/i }));
      expect(await screen.findByRole('textbox', { name: /Company PAN/i })).toBeInTheDocument();

      // Click straight to Step 8 Final Review via Stepper
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await screen.findByText(/Final review & submission/i);
      expect(docUploadCalls).toBe(0);

      // Final Submit rejects incomplete dossier, renders error summary, and navigates to Step 1 CIN
      await user.click(screen.getByRole('button', { name: /Submit Onboarding/i }));
      expect(completeCalls).toBe(0);
      expect(await screen.findByText(/required items across/i)).toBeInTheDocument();
      expect(await screen.findByRole('textbox', { name: /^CIN/i })).toBeInTheDocument();
    },
    15000
  );

  it(
    'Invitation Onboarding: completes valid submission, maps server 400 ProblemDetails back to the offending step, and deduplicates staged uploads on retry',
    async () => {
      const user = userEvent.setup();
      let docUploadCalls = 0;
      let completeCalls = 0;

      const token = 'inv-token-valid';
      localStorage.setItem(
        `fpc_step1_${token}`,
        JSON.stringify({
          legalName: 'Kalinganagar Farmer Producer Company Ltd.',
          cin: 'U01100OD2026PTC000001',
          registrationNumber: 'FPC-ODI-001',
          rocOffice: 'ROC Cuttack',
          dateOfIncorporation: '01-04-2026',
          companyCategory: 'Producer Company under Section 378A of CA 2013',
          farmers: '250',
          employees: '10',
          contactEmail: 'admin@kalinganagarfpc.in',
          contactMobile: '9876543210',
          website: '',
        })
      );
      localStorage.setItem(
        `fpc_step2_${token}`,
        JSON.stringify({
          companyPan: 'AABCK6954F',
          companyTan: 'BBSK01234A',
          gstin: '21AABCK6954F1Z5',
          fssaiLicense: '12026021000123',
          seedLicense: 'SEED-ODI-001',
          fertilizerLicense: 'FERT-ODI-001',
          additionalLicenses: [],
        })
      );
      localStorage.setItem(
        `fpc_step3_${token}`,
        JSON.stringify({
          authorizedCapital: '1000000',
          paidUpCapital: '500000',
          faceValuePerShare: '10',
          shareholders: '250',
          totalEquitySharesAllotted: '50000',
          bankAccounts: [
            {
              id: 'bank-1',
              bankName: 'State Bank of India',
              accountNumber: '12345678901',
              ifscCode: 'SBIN0001234',
              branchName: 'Jajpur Road',
              bankAddress: 'Jajpur, Odisha',
              accountType: 'Current',
            },
          ],
          otherIncomeSources: [],
        })
      );
      localStorage.setItem(
        `fpc_step4_${token}`,
        JSON.stringify({
          directors: [
            {
              id: 'director-1',
              directorKey: 'director-1',
              fullName: 'Ramesh Patel',
              din: '12345678',
              designation: 'Managing Director',
              gender: 'Male',
              appointmentDate: '01-04-2026',
              dateOfBirth: '15-05-1985',
              mobileNumber: '9876543210',
              email: 'ramesh@fpc.in',
              pan: 'AABCP1234F',
              activeStatus: 'Active',
              aadhaarDocName: 'aadhaar.pdf',
              aadhaarDocumentId: 'doc-aadhaar-1',
              panDocName: 'pan.pdf',
              panDocumentId: 'doc-pan-1',
              voterIdDocName: 'voter.pdf',
              voterIdDocumentId: 'doc-voter-1',
            },
          ],
        })
      );
      localStorage.setItem(
        `fpc_step5_${token}`,
        JSON.stringify({
          panCertName: 'company_pan.pdf',
          documentIds: { panCertName: 'doc-pan-1' },
        })
      );
      localStorage.setItem(
        `fpc_step6_${token}`,
        JSON.stringify({
          streetAddress: 'Plot 42, Industrial Estate',
          state: 'Odisha',
          district: 'Jajpur',
          stateCode: 21,
          districtCode: 344,
          villageCode: 405275,
          block: 'Jajpur Sadar',
          gramPanchayat: 'Kalinganagar',
          village: 'Gobardhanpur',
          pinCode: '755001',
          officeMobile: '9876543210',
          officialEmail: 'office@kalinganagarfpc.in',
          latitude: '20.951700',
          longitude: '86.028500',
          coordinateSource: 'manual',
          coordinatesConfirmed: true,
        })
      );
      localStorage.setItem(
        `fpc_step7_${token}`,
        JSON.stringify({
          sectorIds: [],
          primaryActivityIds: ['11111111-1111-4111-8111-111111111111'],
          otherActivityIds: [],
          commodityIds: ['22222222-2222-4222-8222-222222222222'],
          focusedCommodityIds: [],
          primaryActivity: ['Produce Procurement'],
          commencementDate: '01-05-2026',
          commoditiesHandled: ['Paddy'],
          targetFarmers: '300',
          villagesCovered: '12',
          activityScope: 'Procurement and collective marketing.',
        })
      );

      server.use(
        http.get(/\/api\/v1\/fpc-invitations\/validate/, () =>
          HttpResponse.json({
            success: true,
            data: {
              isValid: true,
              companyName: 'Kalinganagar Farmer Producer Company Ltd.',
              nominatedAdmin: 'Manoj',
              email: 'admin@kalinganagarfpc.in',
              phoneNumber: '9876543210',
              expiresAtUtc: '2027-01-01T00:00:00Z',
            },
          })
        ),
        http.post(/\/api\/v1\/fpc-invitations\/inv-token-valid\/documents/, () => {
          docUploadCalls += 1;
          return HttpResponse.json({
            success: true,
            data: { documentId: `inv-doc-${docUploadCalls}`, fileName: 'coi-inv.pdf' },
          });
        }),
        http.post(/\/api\/v1\/fpc-invitations\/complete/, () => {
          completeCalls += 1;
          if (completeCalls === 1) {
            return HttpResponse.json(
              {
                title: 'Validation Failed',
                status: 400,
                detail: 'Submission failed backend validation.',
                errors: {
                  'step1.cin': ['CIN already exists for another FPC.'],
                },
              },
              { status: 400 }
            );
          }
          return HttpResponse.json({ success: true, message: 'Submitted' });
        })
      );

      const store = createTestStore(false);
      render(
        <Provider store={store}>
          <GlobalLoadingProvider>
            <MemoryRouter initialEntries={[`/register?token=${token}&step=5`]}>
              <Routes>
                <Route path="/register" element={<FpcRegistrationPage />} />
              </Routes>
            </MemoryRouter>
          </GlobalLoadingProvider>
        </Provider>
      );

      // Stage the missing COI file in Step 5
      await screen.findByText(/Statutory Document Attachments/i);
      const coiInput = document.querySelector('#file-incorporationCertName input[type="file"]') as HTMLInputElement;
      const coiFile = new File(['%PDF-1.4'], 'coi-inv.pdf', { type: 'application/pdf' });
      await user.upload(coiInput, coiFile);
      expect(screen.getByText('coi-inv.pdf')).toBeInTheDocument();

      // Jump to Step 8 -> submit uploads COI once, hits server 400 -> navigates to Step 1
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await user.click(await screen.findByRole('button', { name: /Submit Onboarding/i }));

      const matches = await screen.findAllByText(/CIN already exists for another FPC\./i);
      expect(matches.length).toBeGreaterThan(0);
      expect(document.getElementById('fpc-cin-error')).toHaveTextContent(
        /CIN already exists for another FPC\./i
      );
      expect(await screen.findByRole('textbox', { name: /^CIN/i })).toBeInTheDocument();
      expect(docUploadCalls).toBe(1);
      expect(completeCalls).toBe(1);

      // Navigate back to Step 8 and retry Submit Onboarding -> completes cleanly without duplicating upload
      await user.click(screen.getByRole('button', { name: /FINAL REVIEW/i }));
      await user.click(await screen.findByRole('button', { name: /Submit Onboarding/i }));

      await waitFor(() => expect(completeCalls).toBe(2));
      expect(docUploadCalls).toBe(1);
    },
    15000
  );

  it(
    'Self-Registration: displays backend RFC 7807 ProblemDetails detail message when draft save returns 409 UNIQUE_VIOLATION',
    async () => {
      const user = userEvent.setup();

      server.use(
        http.get(/\/api\/v1\/fpcs\/fpc-123\/details/, () =>
          HttpResponse.json({
            success: true,
            data: {
              id: 'fpc-123',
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
              lastModifiedAtUtc: null,
              completedStepsCount: 0,
              registrationDataJson: null,
              documents: [],
            },
          })
        ),
        http.patch(/\/api\/v1\/fpcs\/fpc-123\/draft/, () =>
          HttpResponse.json(
            {
              type: 'https://tools.ietf.org/html/rfc7231#section-6.5.8',
              title: 'Duplicate Record Conflict',
              status: 409,
              detail: 'CIN is already registered to another FPC.',
              errorCode: 'UNIQUE_VIOLATION',
            },
            { status: 409 }
          )
        )
      );

      const store = createTestStore(true);
      render(
        <Provider store={store}>
          <GlobalLoadingProvider>
            <MemoryRouter initialEntries={['/fpc/registration?step=1']}>
              <Routes>
                <Route path="/fpc/registration" element={<FpcSelfRegistrationPage />} />
              </Routes>
            </MemoryRouter>
          </GlobalLoadingProvider>
        </Provider>
      );

      await screen.findByText(/Basic company details/i);
      await user.type(screen.getByRole('textbox', { name: /^CIN/i }), 'U01100OD2026PTC000001');
      await user.click(screen.getByRole('button', { name: /Save and Continue/i }));

      expect(await screen.findByText(/Registration Conflict/i)).toBeInTheDocument();
      const conflictMatches = await screen.findAllByText(
        /The CIN entered is already registered to another FPC\. Please verify the CIN or contact the administrator if you believe this is incorrect\./i
      );
      expect(conflictMatches.length).toBeGreaterThan(0);
      expect(screen.getByText(/Basic company details/i)).toBeInTheDocument();
      expect(screen.queryByText(/Failed to save progress to server\./i)).not.toBeInTheDocument();
    },
    15000
  );
});
