# Feature Tour Demo Work — Continuation Handover

Date: 2026-12-19
Workspace: `D:/Manoj_Space/projects/FPC` (Git Bash on Windows)

## Resolution update

Both `RegistrationFlowsEndToEnd.test.tsx` failures are fixed:

- Updated the outdated Step 7 test fixtures to the current master-catalog schema (added UUID arrays `primaryActivityIds` and `commodityIds` alongside the display-label mirrors).
- Restored an immediate local step override in `FpcSelfRegistrationPage` while still following external URL `?step=` changes. This keeps the validation error and Step 1 mount in the same render.
- Fixed the `TourOverlay.tsx` exhaustive-deps warning.
- Final checks: full test suite 56 files / 272 tests passed; home-tour suite 7 files / 23 tests passed; production build passed. Full lint still reports 5 pre-existing errors in untouched files (`PrintPortal.tsx`, `ProducePurchaseEntryStep.tsx`, `useInfiniteSelectOptions.ts`).

## Goal

Make every FPC Admin and TSF Admin Feature Tour run on the real feature routes and real pages, using only fictional in-memory sample data and simulated operations. Keep arrow-based feature tours and deep inner tours, verify responsive ranges, and create a feature-level responsive verification matrix.

## Completed in this continuation

### Real-route inner tours and selectors

- Rewrote `src/features/home-tour/configs/features/innerFeatureTours.ts` to use real routes and real selectors instead of `sb-*` sandbox selectors:
  - Organization: `/fpc/register?step=1..8` targeting `[data-tour="fpc-step-N"]` (Step 4 now targets `fpc-step-4`).
  - Farmers: `/fpc/farmers`, `/fpc/farmers/demo-farmer-1?step=1`, `/fpc/farmers/demo-farmer-1/finance`.
  - Surveys: `/fpc/surveys/demo-survey-1` with `sub-sec-1`, `sub-sec-4`, `sub-sec-7` tab selectors and `survey-section-body` target.
  - Shareholders: `/fpc/shareholders`, `/fpc/shareholders/new?step=4`.
  - Buyer profile: `/fpc/buyers/demo-buyer-1?tab=overview|ledger` with `buyer-record-payment` and `buyer-ledger-content` targets.
  - Farmer order products: `/fpc/procurement/farmer-orders/manage` with real tab selectors (`tab-pricing`, `tab-approvals`, `tab-batches`) and (`fo-configure-price`, `fo-approval-status`, `fo-add-batch`) targets.

### Real page/component `data-tour` additions

- `src/shared/components/wizard/WizardStepper.tsx`: step buttons now have `data-tour="wizard-step-N"` and `aria-current="step"` when active.
- `src/shared/components/wizard/WizardSubSectionRail.tsx`: rail has `data-tour="survey-section-rail"`; each button has `data-tour="sub-<id>"` and `aria-selected`.
- `src/features/farmer-surveys/components/SurveySectionWorkspace.tsx`: body column has `data-tour="survey-section-body"`.
- `src/roles/fpc-admin/features/registration/pages/FpcSelfRegistrationPage.tsx`:
  - Added `data-tour="fpc-registration-header"`, `fpc-save-exit`, and dynamic card `data-tour="fpc-step-${currentStep}"`.
  - Changed step handling: removed `activeStepOverride` state and its sync effect. `currentStep` now comes from the URL `?step=N` param when valid, else `completedStepsCount + 1`, else 1. `goToStep` updates search params. This made URL-driven tour navigation work and passed focused lint.
- `src/features/onboarding/components/FpcBoardOfDirectorsForm.tsx`: Add Director button has `data-tour="fpc-add-director"`.
- `src/roles/fpc-admin/features/farmers/pages/FarmerWizardPage.tsx`: wrapped form content with `data-tour="farmer-wizard-content"`.
- `src/roles/fpc-admin/features/shareholders/pages/ShareholderWizardPage.tsx`: wrapped active step form with `data-tour="shareholder-wizard-content"`.
- `src/features/procurement/pages/FarmerFinancePage.tsx`: tabs use `dataTourPrefix="farmer-finance"`; New withdrawal request button has `data-tour="farmer-new-withdrawal"`.
- `src/roles/fpc-admin/features/business-partners/pages/BuyerProfilePage.tsx`: tabs use `dataTourPrefix="buyer-profile"`; Record payment button has `data-tour="buyer-record-payment"`; ledger tab wrapped with `data-tour="buyer-ledger-content"`.

### Bug fix found by full test run

- `src/shared/components/RowActionsMenu.tsx`: added `event.stopPropagation()` to trigger and menu-item clicks. Before this, clicking a row action in a clickable table row bubbled to the row's `navigate(...)` handler and left the page. This fixed the 2 failing `FarmersPage.test.tsx` tests.

### New regression tests

- `src/features/home-tour/demo/DemoRouteSmoke.test.tsx`:
  - Renders every active FPC Admin and TSF Admin demo route with demo mode active.
  - Checks: demo banner present, no route error boundary, zero unhandled demo requests, zero real business network calls, zero localStorage/sessionStorage writes.
  - Current FPC route list includes: dashboard, registration steps, farmers/acknowledgement/finance, surveys, shareholders/receipt/certificate, stores/new/edit/details, buyers/new/edit/profile tabs, suppliers/new/edit/profile, procurement, input catalogue/manage/checkout, POs, farmer orders (catalogue/manage/history/review/confirmation/reversal), sales entry/review/document.
  - TSF routes include onboard/invitation/pending dossier, all FPCs, pending approvals, catalog, stores/buyers/suppliers.
- `src/features/home-tour/demo/DemoFeatureTargets.test.tsx`:
  - Renders each step route for all FPC feature tours, all 6 inner tours, and all TSF feature tours.
  - Verifies every `targetSelector` resolves on the real demo page, including tab/accordion activation.
- `src/features/home-tour/TourResponsive.test.tsx`:
  - Verifies overlay placement math, arrow clamping, and controls for 13 viewports covering 320–374, 375–767, 768–1023, 1024–1279, 1280–1535, 1536+, plus 700×360 landscape.
- Rewrote `src/features/home-tour/NestedInnerTours.test.tsx` for real-route behavior:
  - Registers all 23 tours (including 6 inner tours).
  - Drills from `feat-organization` into `inner-organization-wizard`, steps through real `/fpc/register?step=1..4`, checks route `?step=4`, returns to parent, closes tour, checks demo mode cleanup, zero real business fetch/storage writes during demo.
  - Safe interaction test: starts farmer finance inner tour, opens New withdrawal request, selects demo bank account, submits ₹500, verifies success alert and in-memory `demo-farmer-1` withdrawal added.

### Documentation

- Created `docs/feature-responsive-verification-matrix.md` with required columns `Module | Feature | Desktop | Tablet | Mobile | Visual Parity`, covering all active FPC Admin and TSF Admin modules/features, all 6 breakpoint ranges, and verification method notes. It states that automated DOM checks passed and manual screenshot review was not run.
- Existing hidden TSF placeholder routes remain excluded (`/admin/dashboard`, `/admin/monitoring`, `/admin/network-data`, `/admin/analytics`, `/admin/gallery`, `/admin/administration`) per existing navigation config and tour tests.

### Earlier completed work (already in tree before this continuation)

- In-memory demo backend: `src/features/home-tour/demo/demoMode.ts`, `demoFixtures.ts`, `demoApiBackend.ts`.
- Demo interception in `src/app/api/baseQueryWithReauth.ts` for all business requests while demo mode is active; auth and `/user-tours` remain real; unhandled requests return 404 and are recorded.
- `HomeTourController.tsx`: activates route demo mode for feature/inner tours, resets demo backend, resets RTK cache, clears on close, supports route + query navigation; Flow03 keeps dedicated workspace.
- `AppLayout.tsx`: `DEMO MODE · SAMPLE DATA` banner with sample/not-posted text.
- `TourOverlay.tsx` + `tour.css`: measured tooltip height, placement fallback, arrow clamping, mobile width handling, short-height scroll + hidden arrow.
- Storage/fetch guards in farmer offline drafts, farmer purchase cart persistence, supplier cart persistence/idempotency, invitation onboarding drafts/localStorage token map, member document fetch, IFSC API, geocoding API.

## Verification status

### Passing

- `npx tsc -b --pretty false` — passes with 0 errors (after fixing test membership type fields).
- `npx vitest run src/features/home-tour --reporter=dot` — 7 files, 23 tests passed (run before the latest `RowActionsMenu` fix; focused `NestedInnerTours` and `TourResponsive` passed after that too).
- Focused ESLint on changed files: 0 errors, 1 warning:
  - `src/features/home-tour/components/TourOverlay.tsx` line 200: `react-hooks/exhaustive-deps` missing dependency `step` in `useLayoutEffect`.
- `npx vitest run src/roles/fpc-admin/features/farmers/pages/FarmersPage.test.tsx` — 4 tests passed after `RowActionsMenu` fix.

### Current blocker: 2 failing existing tests

Command: `npm test -- --reporter=dot`
Result: 55 test files passed, 1 failed; 270 tests passed, 2 failed.

Both failures are in `src/features/onboarding/pages/RegistrationFlowsEndToEnd.test.tsx`:

1. `Self-Registration: completes valid submission, maps server 400 ProblemDetails back to the offending step, and deduplicates staged uploads on retry`
   - Fails at line ~421: cannot find text `/CIN could not be verified with MCA records./i`.
   - Likely connected to the `FpcSelfRegistrationPage` change removing local `activeStepOverride` / relying on `setSearchParams` for step navigation. Investigate whether `goToStep` from async error path updates step reliably in the test. Keep URL-driven tour sync working.
2. `Invitation Onboarding: completes valid submission, maps server 400 ProblemDetails back to the offending step, and deduplicates staged uploads on retry`
   - Fails at line ~699: cannot find text `/CIN already exists for another FPC./i`.
   - Captured DOM shows page still on `STEP 7 OF 8 • BUSINESS ACTIVITIES`, not Step 1 CIN.
   - This test renders `FpcRegistrationPage` (not `FpcSelfRegistrationPage`), so verify whether this is a pre-existing failure or caused by shared wizard/stepper/test changes. `FpcRegistrationPage` uses `useWizardNavigation` and `useWizardValidation`.

Other tests in that file pass:
- `Self-Registration: preserves unsaved values & pending File objects...`
- `Invitation Onboarding: allows free navigation...`
- `Self-Registration: displays backend RFC 7807 ProblemDetails detail message...`

### Not yet run

- Full `npm run lint` (project-wide).
- `npm run build` (`tsc -b && vite build --mode production`).
- Final full `npm test` after fixing the 2 failing tests.
- Manual browser visual/responsive spot-check (no screenshots taken).

## Next steps for the next AI

1. Reproduce only the failing tests:
   `npx vitest run src/features/onboarding/pages/RegistrationFlowsEndToEnd.test.tsx --reporter=verbose`
2. Fix the two step-navigation failures without weakening assertions.
   - For `FpcSelfRegistrationPage`: if `setSearchParams` in the error path is delayed or stale, add a local step override in a way that avoids the `react-hooks/set-state-in-effect` lint error (for example, derive/update state during navigation handlers or combine a local override with URL param without effect-setState). Keep URL `?step=` changes from tour navigation working.
   - For `FpcRegistrationPage`: inspect why current step stays at 7 after server 400 error mapping. Check whether `mapServerErrorsToStepErrors` output and `navigateToValidationError`/`goToStep` execute as expected. Do not change test expectations unless the test itself is wrong.
3. Run `npm test -- --reporter=dot` and expect all tests to pass.
4. Optionally fix the `TourOverlay.tsx` `useLegacyEffect` exhaustive-deps warning (it is a warning only).
5. Run `npm run lint` and `npm run build`; fix any errors.
6. Final report should state only observed checks:
   - What changed.
   - `tsc`, full tests, lint, build results actually seen.
   - Note that manual browser visual review was not performed; responsive matrix automation covers overlay containment and route rendering.

## Key file map

- Tour configs: `src/features/home-tour/configs/features/{fpcFeatureTours,innerFeatureTours,tsfFeatureTours}.ts`
- Demo backend: `src/features/home-tour/demo/{demoMode,demoFixtures,demoApiBackend}.ts`
- Tour controller/overlay: `src/features/home-tour/components/{HomeTourController,TourOverlay}.tsx`
- Styles: `src/styles/components/tour.css`
- Banner: `src/shared/layout/AppLayout.tsx`
- Tests: `src/features/home-tour/{NestedInnerTours,ArrowTour,HomeTour,TourResponsive}.test.tsx`, `src/features/home-tour/demo/{DemoRouteSmoke,DemoFeatureTargets,Flow03Demo}.test.tsx`
- Matrix: `docs/feature-responsive-verification-matrix.md`
- Failing test file: `src/features/onboarding/pages/RegistrationFlowsEndToEnd.test.tsx`
- Files touched for demo selectors: `WizardStepper.tsx`, `WizardSubSectionRail.tsx`, `SurveySectionWorkspace.tsx`, `FpcSelfRegistrationPage.tsx`, `FpcBoardOfDirectorsForm.tsx`, `FarmerWizardPage.tsx`, `ShareholderWizardPage.tsx`, `FarmerFinancePage.tsx`, `BuyerProfilePage.tsx`, `RowActionsMenu.tsx`.
