# AGENTS.md — FPC Frontend Architecture & Engineering Standards

> **Mandatory Pre-Read:** Every AI coding agent working in `D:\Manoj_Space\projects\FPC` **must read and follow this file** before planning or implementing any frontend change. This is the single centralized source of truth for the entire FPC frontend (do not create per-feature `AGENTS.md` files).

---

## Core Engineering Mandates (Non-Negotiable)

1. **Preserve existing UI/UX, functionality, and behavior.** Make minimal, scoped changes; do not redesign, refactor unrelated modules, or alter behavior outside the explicit request.
2. **Avoid unnecessary `useEffect`.** Use `useEffect` only for genuine external synchronization, subscriptions, DOM/event listeners, or timer/preview cleanup — never for derived state, data transformation, or event responses.
3. **Follow modular, feature-based architecture.** Place domain logic in `src/features/`, role shells/routes/pages in `src/roles/`, and cross-cutting primitives in `src/shared/`.
4. **Centralize reusable styles and follow the existing styling architecture.** Use Tailwind CSS v4 utilities and layered design tokens (`src/styles/tokens/`, `src/styles/semantic/`). Do not dump new feature-specific styles into global `src/styles/components/`.
5. **Consolidate related filter and form state.** Do not scatter unnecessary individual `useState` declarations for related fields, filters, or modal forms. Use `react-hook-form` + `zod` for forms and grouped state objects or reducers for tightly coupled UI state.
6. **Reuse existing shared UI components before creating new ones.** Always check `src/shared/components/` (catalogue in Section 4) before writing any custom button, input, select, table, modal, card, badge, header, or empty/error state.
7. **Preserve existing API integration, RTK Query caching, authentication, routing, and security behavior.** Route all backend calls through `baseApi`, preserve HttpOnly cookie/CSRF/tenant headers and guards, and keep backend authorization authoritative.

---

## 1. Purpose & Scope

- **Repository root:** `D:\Manoj_Space\projects\FPC`
- **Scope:** Entire FPC React/TypeScript frontend (`src/app/`, `src/features/`, `src/roles/`, `src/pages/`, `src/shared/`, `src/styles/`, `src/test/`).
- **Goal:** Keep code consistent, maintainable, secure, performant, and aligned with existing architecture across all features and roles.

---

## 2. Tech Stack & Tooling

From `package.json`:

| Area | Stack / Version |
|---|---|
| Core | React `^19.3.1`, React DOM `^19.3.1`, TypeScript `~6.0.3`, Vite `^8.3.6` |
| State & Data | Redux Toolkit `^2.14.0`, React Redux `^9.3.1` |
| Routing | React Router DOM `^7.18.5` |
| Styling & Icons | Tailwind CSS `^4.3.4` (`@tailwindcss/vite`), `clsx ^2.1.1`, `tailwind-merge ^3.7.0`, `lucide-react ^1.70.0` |
| Forms & Validation | `react-hook-form ^7.91.0`, `@hookform/resolvers ^7.0.3`, `zod ^4.6.7` |
| Offline Storage | `dexie ^4.4.7` |
| Testing & Lint | Vitest `^5.1.2`, `@vitest/coverage-v8 ^5.1.2`, React Testing Library, `jsdom ^31.0.1`, `msw ^3.0.8`, ESLint `^10.14.0`, `typescript-eslint ^8.72.1`, `eslint-plugin-react-hooks ^7.1.1` |

**TypeScript compiler constraints (`tsconfig.app.json`):** `target: es2023`, `moduleResolution: bundler`, `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true`, `noFallthroughCasesInSwitch: true`, `noEmit: true`.

**Vite (`vite.config.ts`):** Proxies `/api` to `VITE_API_PROXY_TARGET || 'http://localhost:5000'`. Production builds disable sourcemaps (`sourcemap: mode === 'production' ? false : 'hidden'`).

**NPM Scripts:**

- `npm run dev` — local Vite dev server
- `npm run lint` — ESLint (`eslint .`, flat config in `eslint.config.js`)
- `npm test` — `vitest run`
- `npm run test:watch` — interactive Vitest
- `npm run test:coverage` — `vitest run --coverage`
- `npm run build` / `build:dev` / `build:qa` / `build:prod` — `tsc -b && vite build --mode <env>`

---

## 3. Directory Architecture & Layering Rules

```text
src/
├── app/              # App.tsx, providers.tsx, api/ (baseApi, baseQueryWithReauth, errorMiddleware, tagTypes),
│                     # router/ (index.tsx, AppInitGate.tsx), store/ (index.ts, hooks.ts, rootReducer.ts)
├── features/         # 17 domain modules:
│                     # auth, business-partners, farmer-purchases, farmer-surveys, farmers, fpc,
│                     # home-tour, identity, inventory, locations, onboarding, procurement,
│                     # sales, shareholders, stores, supplier-procurement, user
├── roles/            # 3 role shells (layout/, routing/, pages/): farmer, fpc-admin, tsf-admin
├── pages/            # Public/auth pages (TsfAdminLoginPage, TwoFactorVerificationPage,
│                     # ForgotPasswordPage, ResetPasswordPage)
├── shared/           # api/, components/, config/, forms/, guards/, hooks/, layout/, loading/,
│                     # notifications/, offline/, services/, slices/, types/, utils/, validation/
├── styles/           # Layered CSS: index.css -> globals.css -> tokens/, semantic/, base/, components/
└── test/             # Vitest setup (src/test/setup.ts)
```

**Allowed import direction:**

- `shared` → imports only from `shared` (and external packages). Do not import feature or role code into `shared` (note: keep existing `AuthGuard` coupling noted in Section 14 isolated).
- `features/<domain>` → imports from `shared` and `app/api`/`app/store/hooks` (avoid circular cross-feature imports; share common code via `shared/`).
- `roles/<role>` and `pages/` → compose `features/` and `shared/` into role layouts, routes, and thin pages.
- `app/` → wires together `store`, `router`, `providers`, `baseApi`, and top-level role routes.

**Rule:** Keep business logic, API slices, validation schemas, and domain types inside `src/features/<domain>/`. Keep role route pages thin.

---

## 4. Component Reuse & Shared UI Catalogue

Always check `src/shared/components/index.ts` and subdirectories **before creating a new component**.

| Category | Existing Shared Exports (`src/shared/components/`) |
|---|---|
| Buttons & Actions | `Button`, `RowActionsMenu`, `SegmentedChoice`, `FilterPills`, `TabNav` |
| Form Controls | `Input`, `Textarea`, `Select`, `MultiSelect`, `EntitySelect`, `EntityLookupSelect`, `DatePicker`, `Checkbox`, `Radio`, `Switch`, `FileUpload`, `FormField`, `QuantityStepper`, `QuantityUnitField`, `ValidationModeToggle` |
| Tables & Lists | `Table`, `ReadOnlyLineTable`, `ReceiveQuantityTable`, `Pagination`, `UploadQueueList` |
| Layout & Containers | `Card`, `StatCard`, `TotalsCard`, `StoreSummaryCard`, `SupplierSummaryCard`, `NumberedSectionCard`, `CartPanel`, `ProductCard`, `PageHeader`, `LoginHeader`, `InfoStrip`, `WalletDeltaCards`, `BalanceSourceNote` |
| Overlays & Feedback | `Modal`, `ConfirmationModal`, `Alert`, `Badge`, `StatusBadge`, `InfoTooltip`, `ProgressBar`, `NetworkStatusBadge`, `PageLoadingFallback`, `RouteErrorBoundary`, `StockAvailabilityLabel`, `MoneyValue`, `AmountInWords`, `OrganizationSwitcher` |
| `identity/` | `IdentityLookupBanner` |
| `print/` | `PrintPortal` |
| `profile/` | `ProfilePageLayout`, `ProfileHeader`, `ProfileDetailsGrid`, `ProfileSectionCard`, `ProfileTabs` |
| `receipt/` | `TransactionReceipt`, `ReceiptHeader`, `ReceiptPartyGrid`, `ReceiptItemsTable`, `ReceiptTotals`, `ReceiptFooter`, `receipt.types` |
| `security/` | `RevealablePiiField` |
| `wizard/` | `WizardHeaderBar`, `WizardStepper`, `WizardSubSectionRail`, `WizardSectionCard`, `WizardStepFooter`, `WizardValidationErrorSummary`, `AutoSaveStatusBadge`, `RepeatableRecordList` |

**Reuse rules:**

- Prefer `Button`, `Input`, `Textarea`, `Select`, `MultiSelect`, `EntityLookupSelect`, `Checkbox`, `Radio`, `Modal`, `ConfirmationModal`, and `Table`/`ReadOnlyLineTable` over raw HTML `<button>`, `<input>`, `<select>`, `<textarea>`, and `<table>` elements in feature/role/page code.
- **Exception:** Native HTML `<table>` is allowed in semantic print/receipt templates (e.g., `FarmerRegistrationDocument.tsx`, `ShareholderReceiptDocument.tsx`).
- When touching a legacy file with raw HTML controls, migrate only the controls directly involved in your task unless asked to refactor the entire file.
- Reuse `src/shared/hooks/` (e.g., `useDebouncedValue`, `useEntityLookup`, `useInfiniteSelectOptions`, `useFilePreviews`, `useMemberDocumentPreview`, `useUploadQueue`) before writing new generic hooks.

---

## 5. Large File & Modularization Guidelines

Size thresholds (~500 / 800 / 1,000 lines) are **investigation triggers**, not mechanical split quotas. Never split a cohesive file purely to lower line count.

**When modifying or creating a file, extract a cohesive submodule when a file mixes multiple responsibilities:**

- **Multi-tab pages:** Extract each tab panel and CRUD modal into sibling components under the feature/page folder.
- **Multi-step wizards:** Separate step orchestration hooks, validation services, payload mappers, and individual step form components (reuse `src/shared/components/wizard/`).
- **Modals with heavy async logic:** Extract action/upload hooks and sub-panels so the modal shell stays readable.
- **Large API or type files:** Group by subdomain and re-export from the feature barrel only if the single file becomes difficult to navigate.
- **Route files:** Split large role route trees into domain route arrays and compose them in `routing/index.tsx`.

---

## 6. Forms, Validation & State Management

- **Server state:** Always use **RTK Query** (`baseApi` / `injectEndpoints`). Never mirror API responses into Redux slices or local `useState` unless the user is actively editing a detached draft.
- **Global client state (`src/app/store/rootReducer.ts`):** Existing slices are `auth`, `ui`, `sync`, `demoValidation`, `supplierProcurementCart`, `farmerPurchaseCart`, `homeTour`, `homeTourDemo`. Add a new Redux slice only for genuine cross-component/persisted client state.
- **Typed store hooks:** Use `useAppDispatch` and `useAppSelector` from `src/app/store/hooks.ts`.
- **Forms & validation:** Use `react-hook-form` + `zod` + `zodResolver` (`@hookform/resolvers/zod`). Share validation schemas under the feature's validation folder or `src/shared/validation/`.
- **Consolidating `useState`:** Group related filters (e.g., `{ search, sector, status }`), modal states (e.g., `{ open, mode, editingId }`), or draft form fields into a single typed state object or `useReducer` / `react-hook-form` rather than declaring 5–15 separate `useState` hooks.
- **`useEffect` discipline:** The codebase currently maintains **29 `useEffect` calls across 616 non-test `.ts`/`.tsx` files** — keep it low. Before adding `useEffect`, verify you cannot instead:
  - Derive the value during render (or via `useMemo` if expensive).
  - Run the action inside the event handler or mutation `.unwrap()`.
  - Use RTK Query lifecycle/tags/polling options (`refetchOnMountOrArgChange`, invalidation tags).
  - Always clean up subscriptions, object URLs, timers, and event listeners inside the effect return function.

---

## 7. API Integration & RTK Query Standards

- **Single root API (`src/app/api/baseApi.ts`):** Inject all FPC backend endpoints via `baseApi.injectEndpoints(...)`. Do **not** create new `createApi` instances for FPC backend routes.
- **Centralized cache tags (`src/app/api/tagTypes.ts`):** Use existing `TAG_TYPES` entries (`Auth`, `Tenant`, `Farmer`, `FarmerLedger`, `Withdrawal`, `FarmerSurvey`, `Shareholder`, `PersonIdentity`, `BankAccount`, `MemberDocument`, `Voucher`, `Stock`, `Compliance`, `Audit`, `Sync`, `FpcInvitation`, `Fpc`, `Catalog`, `Store`, `BusinessPartner`, `Buyer`, `Supplier`, `SalesOrder`, `SalesProductSku`, `PurchaseOrder`, `PurchaseReceipt`, `FarmerSale`, `UserTour`). Add new tags here only when introducing a distinct server entity.
- **Auth, CSRF, tenant & error pipeline (`src/app/api/baseQueryWithReauth.ts`, `src/app/api/endpointHeaderPolicy.ts`):**
  - Sends `credentials: 'include'` (HttpOnly cookies).
  - Attaches `X-XSRF-TOKEN` from the `XSRF-TOKEN` cookie.
  - Centralizes header/tenant-scope policy in `src/app/api/endpointHeaderPolicy.ts` (`PLATFORM_OR_INVITATION_ENDPOINTS`, `MULTIPART_UPLOAD_ENDPOINTS`, `shouldAttachActiveFpcHeader`, `isMultipartRequest`, `isPlatformOrAuthUrl`, `isDemoBypassUrl`).
  - Attaches `X-Active-Fpc-Id` for tenant-scoped endpoints. **New platform-level or invitation endpoints should pass `extraOptions: { skipActiveFpcHeader: true }` (or be added to `PLATFORM_OR_INVITATION_ENDPOINTS`).**
  - New multipart uploads should pass `extraOptions: { isFormData: true }` (or send a `FormData` body).
  - Handles single-flight 401 token refresh, skips refresh on unauthenticated `/auth/me` when `XSRF-TOKEN` is absent, surfaces 403 without logging out, guards against in-flight workspace/tenant drift, and delegates Demo Mode to lazy `handleDemoApiRequestLazy`.
- **Global error handling (`src/app/api/errorMiddleware.ts`):** Deduplicates 5xx/network notifications over a 4-second window via `NotificationProvider`. Handle 4xx validation/conflict errors in forms/pages using `normalizeApiError` (`src/shared/forms/apiErrors`).
- **Isolated external APIs (only valid exception to single `baseApi`):** Third-party origins that must not receive FPC cookies/auth headers:
  - `src/features/onboarding/api/geocodingApi.ts`
  - `src/shared/api/external/ifscApi.ts` (re-exported via `src/features/onboarding/api/ifscApi.ts`)
- **No Web Storage inside API files:** Keep `localStorage`/`sessionStorage` draft adapters separate from RTK Query API modules.

---

## 8. Styling & Design Token Rules

- **Entry & layer order (`src/styles/index.css`, `src/styles/globals.css`):**
  - `@layer tokens, semantic, base, components, utilities;`
  - Tokens (`src/styles/tokens/`): `borders.css`, `colors.css`, `layout.css`, `motion.css`, `radius.css`, `shadows.css`, `spacing.css`, `typography.css`.
  - Semantic (`src/styles/semantic/`): `accessibility.css`, `colors.css`, `layout.css`, `typography.css`.
  - Base (`src/styles/base/`): `reset.css`, `typography-base.css`.
  - Components (`src/styles/components/`): imported globally via `components/index.css`.
  - Print sheets: `print.css`, `print-document.css`, `print-certificate.css`, `print-receipt.css`.
- **Rules:**
  - Prefer Tailwind v4 utility classes backed by existing `tokens/` and `semantic/` CSS variables.
  - Preserve intentional semantic and business/status colors; do **not** collapse distinct domain colors purely to reduce token count.
  - Do **not** add new large feature-specific stylesheets to `src/styles/components/` (it is imported globally across every route).
  - Avoid inline `style={{ ... }}` for static design values (reserve inline styles for truly dynamic runtime geometry/values).

---

## 9. Routing, Guards & Security

- **Guards (`src/shared/guards/`):**
  - `AuthGuard.tsx` — waits for `isInitialized`, enforces Redux auth state populated from HttpOnly cookies, and renders mandatory `ChangePasswordModal` when `mustChangePassword` is true.
  - `RoleGuard.tsx` — enforces `allowedRoles` against `activeRole` with declarative `fallbackUrl`.
  - `PermissionGuard.tsx` — enforces `currentUser.permissions` (`hasAnyPermission`, supports `matchAll` and read-only cross-role access).
- **Route lazy loading & resilience:** Wrap lazy route imports with `lazyWithRetry` (`src/shared/utils/lazyWithRetry`) and assign `errorElement: <RouteErrorBoundary />`.
- **Security rules:**
  - Never store access tokens, refresh tokens, or sensitive PII in `localStorage` or `sessionStorage`. (`authSlice.ts` stores only `PENDING_2FA_STORAGE_KEY` in `sessionStorage`.)
  - Never use `dangerouslySetInnerHTML` without an explicitly approved sanitization strategy (currently **0 occurrences** in `src/`).
  - Never rely solely on frontend guards for authorization or tenant isolation; treat backend checks as authoritative.
  - When clearing/switching workspaces or logging out, ensure stale drafts/caches are invalidated cleanly.

---

## 10. Performance Optimization Standards

- **Route splitting:** Use `lazyWithRetry` for all route-level pages (currently 66 usages). Keep heavy demo/tour bundles lazy-loaded.
- **Progressive loading:** Avoid blocking whole pages behind combined waterfalls (`Promise.all` is currently 0 across `src/`). Let independent RTK Query sections render skeletons/fallbacks independently.
- **RTK Query caching:** Use appropriate `keepUnusedDataFor`, `refetchOnMountOrArgChange`, and targeted tag invalidation instead of aggressive global refetching.
- **Profile before optimizing:** Measure with React DevTools Profiler, Vite build output, or network traces before adding memoization. Apply `React.memo` selectively to expensive list/table/card rows rendered inside frequently updating parents (currently only `InfoTooltip.tsx` uses `React.memo`).
- **Avoid global CSS growth:** Do not import route-exclusive styles globally into `src/styles/components/index.css`.

---

## 11. Offline, Loading & Error Handling

- **Offline sync:** Use existing Dexie utilities under `src/shared/offline/` and `syncSlice`; do not add parallel IndexedDB layers.
- **Loading feedback:** Reuse `PageLoadingFallback`, `src/shared/loading/` (`GlobalLoadingOverlay`), and shared skeleton/spinner patterns rather than ad-hoc overlays.
- **Notifications & errors:** Use `NotificationProvider` (`emitGlobalNotification`) for global 5xx/network errors via `errorMiddleware.ts`, `Alert` for inline/contextual errors, and `RouteErrorBoundary` for route crashes.

---

## 12. Testing & Verification Standards

- **Stack:** Vitest (`jsdom`), React Testing Library, `@testing-library/jest-dom`, `@testing-library/user-event`, MSW (`msw`). Test setup lives at `src/test/setup.ts`; `restoreMocks: true` is enabled globally.
- **Test naming:** Place `*.test.ts` / `*.test.tsx` (or `*.spec.*`) next to the module under test.
- **Required verification before completing code changes:**
  1. `npm run lint`
  2. `npm test` (or targeted Vitest run for scoped changes, plus full suite when changing shared code)
  3. `npm run build`
- **Documentation-only changes:** Verify file formatting, accuracy of referenced paths, and confirm via `git status` that no application files were altered.
- **Coverage note:** `vitest.config.ts` covers `src/{app,features,roles,pages,shared}/**/*.{ts,tsx}` (excluding test files, `.types.ts`, `.d.ts`, `index.ts` barrels, `src/features/home-tour/demo/**`, `src/features/home-tour/data/**`, and `src/test/**`).
- **Baseline coverage status (as of 2026-12-30):** All 17 `features/`, all 3 `roles/`, `app/api`, `shared/guards`, and `src/pages/` now have at least baseline test coverage. Expand integration tests for `features/identity`, `features/user`, `roles/farmer`, and `src/pages/` as those modules evolve.

---

## 13. Git, Scoping & Regression Rules

- Keep diffs minimal and strictly scoped to the approved task.
- Do not modify unrelated features, styles, routes, APIs, tests, or dependencies.
- Never silently delete existing functionality or bypass TypeScript/ESLint errors (avoid `as any`, `@ts-ignore`, or disabling `react-hooks` rules without explicit justification).
- When modifying shared components, guards, slices, or `baseQueryWithReauth`, verify backward compatibility across all consuming roles (`farmer`, `fpc-admin`, `tsf-admin`).

---

## 14. Known Architectural Debt & Active Exceptions

Do **not** copy these legacy patterns into new code; address them only in dedicated, approved refactoring tasks:

| Area | Path(s) | Current State / Debt | Rule for New Code |
|---|---|---|---|
| Raw HTML controls | `src/features/`, `src/roles/`, `src/pages/` | Non-onboarding/non-demo data `<table>` elements (0 remaining) and Inventory/Survey/Onboard raw buttons/tabs migrated to `Table`, `Button`, `TabNav`, `RowActionsMenu`, `Alert`; remaining raw controls are in excluded `onboarding/` & `demo/` modules, print templates (`FarmerRegistrationDocument`, `ShareholderReceiptDocument`), hidden file inputs, and specialized nav/step cards | Reuse shared components (print templates & hidden file inputs excepted) |
| Oversized pages/forms | No remaining multi-responsibility target file from the 2026-12-31 audit; remaining >500-line files are static data (`fieldGuidance.ts`, `fpcFeatureTours.ts`, `demoFixtures.ts`), type maps (`supplierProcurement.types.ts`, `farmerPurchase.types.ts`), `fpcFormMapper.ts`, or cohesive wizards/hooks | `FpcBusinessActivitiesForm.tsx` was split on 2026-12-31 (logic in `utils/businessActivitiesFormUtils.ts`, catalog banner in `BusinessActivitiesCatalogBanner.tsx`); earlier splits resolved the other large pages/forms | Extract cohesive hooks/tabs/modals only; do not split static data |
| Global shared-component CSS | `src/styles/components/supplier-procurement.css` (954 lines) | Imported globally because 11 `src/shared/components/*` files directly use `.sp-*` classes (`inventory.css` moved to `src/features/inventory/inventory.css`) | Use Tailwind v4 + tokens; avoid adding large global CSS files |
| Legacy endpoint name sets | `src/app/api/endpointHeaderPolicy.ts` | Centralized `ReadonlySet` preserves 23 legacy excluded endpoint names and 2 upload names | New platform/upload endpoints should pass `extraOptions` (`skipActiveFpcHeader`, `isFormData`) |
| Demo / fixture bulk | `src/features/home-tour/demo/demoApiBackend.ts` is now a 52-line orchestrator over `demo/api/` domain handler modules (`demoSupplierProcurementHandlers.ts` 666, `demoPartnerHandlers.ts` 637, `demoFarmerPurchaseHandlers.ts` 630, `demoShareholderHandlers.ts` 442, etc.); `Flow03DemoWorkspace.tsx` is now a 236-line shell over `flow03/views/` tab panels (`ManageCatalogueView`, `CatalogueCartView`, `CheckoutPreviewView`, `OrdersView`, `DemoSummaryView`); `demoFixtures.ts` (1,754 lines) remains cohesive static fixture data | Demo-only modules, still lazy-loaded via `demoApiLoader.ts` (built as separate `demoApiBackend-*.js` chunk) | Keep demo logic isolated and lazy-loaded; keep fixtures in `demoFixtures.ts` |
| `AuthGuard` -> feature import | `src/shared/guards/AuthGuard.tsx` | Imports `ChangePasswordModal` from `features/auth` | Do not introduce new `shared -> features` imports |

---

## 15. Architecture Evolution & Change History

**Permanent maintenance rule for AI agents:**

- Update this section **only** when making an approved architectural change (new shared pattern, new top-level module, guard/auth/API pipeline change, styling layer change, or major debt resolution).
- Record the **actual implementation date** (`YYYY-MM-DD`), concise scope, affected paths, and verification result.
- Do **not** log routine bug fixes or minor UI tweaks here.
- Never overwrite historical entries — append newest entries at the top.

| Date | Change Summary | Key Paths | Verification |
|---|---|---|---|
| 2026-12-31 | Deliverable modularization of remaining large frontend files from the audit: (1) `demoApiBackend.ts` (5,306 → 52) split into `src/features/home-tour/demo/api/`: `demoApiTypes.ts`, `demoRequest.ts`, `demoResponse.ts`, `demoConstants.ts`, `demoState.ts`, `demoInventoryState.ts`, and 14 domain handler modules (`demoFpcHandlers`, `demoInvitationHandlers`, `demoFarmerHandlers`, `demoSurveyHandlers`, `demoShareholderHandlers`, `demoStoreHandlers`, `demoPartnerHandlers`, `demoProcurementHandlers`, `demoSalesHandlers`, `demoSupplierProcurementHandlers`, `demoFarmerPurchaseHandlers`, `demoCatalogHandlers`, `demoIdentityHandlers`, `demoLocationHandlers`, `demoInventoryHandlers`); route order, responses, reset/get helpers, and lazy loading through `demoApiLoader.ts` preserved. (2) `FpcBusinessActivitiesForm.tsx` (705 → 512) now uses pure `utils/businessActivitiesFormUtils.ts` (initial values, catalog maps, option buckets, commodity pruning, display mirrors) and `components/BusinessActivitiesCatalogBanner.tsx`; added `businessActivitiesFormUtils.test.ts`. (3) `Flow03DemoWorkspace.tsx` (872 → 236) split into `flow03/views/` tab panels (`ManageCatalogueView`, `CatalogueCartView`, `CheckoutPreviewView`, `OrdersView`, `DemoSummaryView`). (4) Reviewed `fieldGuidance.ts`, `fpcFeatureTours.ts`, `demoFixtures.ts`, `allModulesDemoData.ts` and intentionally did not split static/cohesive data. Production build confirmed the demo API backend is emitted as a separate lazy chunk (`demoApiBackend-*.js`, 165 kB / 38 kB gzip); the demo workspace shell remains in the main app chunk because `AppLayout` renders `HomeTourController`. | `src/features/home-tour/demo/demoApiBackend.ts`, `src/features/home-tour/demo/api/**`, `src/features/home-tour/demo/flow03/Flow03DemoWorkspace.tsx`, `src/features/home-tour/demo/flow03/views/**`, `src/features/onboarding/components/FpcBusinessActivitiesForm.tsx`, `src/features/onboarding/components/BusinessActivitiesCatalogBanner.tsx`, `src/features/onboarding/utils/businessActivitiesFormUtils.ts`, `src/features/onboarding/utils/businessActivitiesFormUtils.test.ts` | `npx tsc -b`: **exit 0**; `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build`: **exit 0** (Vite 10.33s); focused suites passed: `Flow03Demo` 6/6, `DemoStoreCode` 4/4, `DemoFeatureTargets` 1/1, `businessActivitiesFormUtils` 7/7; `home-tour` demo suite 8/9 files passed with only the pre-existing excluded `DemoRouteSmoke.test.tsx` failure (3 unimplemented demo inventory routes). |
| 2026-12-31 | Modularized the 12 remaining priority files from the large-file audit (the other 9 were already split on 2026-12-30). (1) `inventory.types.ts` (815 → 6-line barrel) split into `inventoryCommon`, `inventoryCommodity`, `inventoryFarmerProduct`, `inventoryGodown`, `inventoryOverview`, and `inventoryTransfer` type files. (2) `inventoryApi.ts` (529 → 53) split into `inventoryApiTags.ts` plus `inventoryStockApi`, `inventoryFarmerProductApi`, `inventoryGodownApi`, and `inventoryTransferApi`, keeping the `inventoryApi.endpoints` facade and all cache-tag behavior. (3) `useFarmerSubmission.ts` (737 → 410) now composes `useFarmerDraftSaver` and `useFarmerBankStepContinue`; public hook API unchanged. (4) `AppSidebar.tsx` (517 → 133) split into `layout/sidebar/` (`useSidebarIdentity`, `useSidebarNavigationState`, `SidebarHeader`, `SidebarSearch`, `SidebarNav`, `SidebarUserFooter`, `AppSidebarMobileBackdrop`). (5) `FpcAddressLocationForm.tsx` (783 → 217), `FpcLogoDocumentsForm.tsx` (755 → 254), and `FpcBoardOfDirectorsForm.tsx` (752 → 245) split into sibling `*-form/` folders (hooks + section/card components + constants), keeping exported types (`StoredFpcDocument`, `LogoDocumentsFileMap`) re-exported from the original modules. (6) `FarmerPricingAndApprovalsPage.tsx` (709 → 115) → `useFarmerPricingApprovals` + `PricingTab`/`ApprovalsTab`/`BatchesTab`. (7) `PurchaseOrderCheckoutPage.tsx` (602 → 66) → `usePurchaseOrderCheckout` + 4 checkout section components. (8) Shared controls: `Select.tsx` (712 → 315) → `select/{select.types,useSelectDropdown,SelectDropdownPanel}`; `MultiSelect.tsx` (745 → 292) → `multi-select/{multiSelect.types,useMultiSelectDropdown,MultiSelectDropdownPanel}`; `DatePicker.tsx` (696 → 188) → `date-picker/{datePickerUtils,useDatePickerCalendar,DatePickerCalendarPopup}`. All component APIs, class names, ARIA attributes, and cache behavior preserved. | `src/features/inventory/{types,api}/**`, `src/features/farmers/hooks/{useFarmerSubmission,useFarmerDraftSaver,useFarmerBankStepContinue}.ts`, `src/shared/layout/{AppSidebar.tsx,sidebar/**}`, `src/features/onboarding/components/{FpcAddressLocationForm,FpcLogoDocumentsForm,FpcBoardOfDirectorsForm}.tsx`, `src/features/onboarding/components/{address-location-form,logo-documents-form,board-of-directors-form}/**`, `src/roles/fpc-admin/features/farmer-purchases/{pages,hooks,components}/**`, `src/roles/fpc-admin/features/supplier-procurement/{pages,hooks,components}/**`, `src/shared/components/{Select,MultiSelect,DatePicker}.tsx`, `src/shared/components/{select,multi-select,date-picker}/**` | `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 4.74s): **exit 0**; targeted suites passed (`inventory` 6/6 files 32/32 tests, `farmers` 10/10 files 51/51 tests, `onboarding` 16/16 files 69/69 tests, `shared/layout` 2/2 files 10/10 tests); full `npx vitest run --maxWorkers=2`: **98/100 files passed (451/453 tests)** with only the pre-existing excluded `DemoRouteSmoke.test.tsx` failure (3 unimplemented demo inventory routes) and a `TourResponsive.test.tsx` 5s timeout under CPU contention that passed solo (1/1 in 2.29s). |
| 2026-12-30 | Modularized `OnboardNewFpcPage.tsx` (654 → 176 lines) and centralized shared CSV export helpers: (1) Extracted pure `downloadCsvFile`/`quoteCsvCell`/`toCsvContent` into `src/shared/utils/csv.ts` (re-exported by `inventoryCsv.ts`). (2) Extracted `FpcRecord`, `ONBOARD_STATUS_FILTERS`, `mapOnboardDtoToFpcRecord`, `resolveRegistrationUrl`, `extractTokenFromRegistrationUrl`, and `buildOnboardRecordsCsv` into `onboardFpcRecords.ts`. (3) Consolidated 7 scattered states and all directory/invite/revoke/delete/CSV/navigation workflows into `useOnboardFpcManagement.ts`. (4) Extracted `InvitationSuccessBanner.tsx`, `OnboardRecordsColumns.tsx`, and `DeleteFpcConfirmModal.tsx`, and added unit + MSW integration tests (`onboardFpcRecords.test.ts`, `OnboardNewFpcPage.test.tsx`). | `src/shared/utils/csv.ts`, `src/features/inventory/utils/inventoryCsv.ts`, `src/roles/tsf-admin/features/fpc-management/pages/{OnboardNewFpcPage.tsx,OnboardNewFpcPage.test.tsx}`, `src/roles/tsf-admin/features/fpc-management/hooks/useOnboardFpcManagement.ts`, `src/roles/tsf-admin/features/fpc-management/utils/{onboardFpcRecords.ts,onboardFpcRecords.test.ts}`, `src/roles/tsf-admin/features/fpc-management/components/{InvitationSuccessBanner,OnboardRecordsColumns,DeleteFpcConfirmModal}.tsx` | Targeted `tsf-admin` + `inventory` suites: **10/10 files passed (41/41 tests)**; `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 1.77s): **exit 0**; full suite (`npx vitest run --maxWorkers=2`): **99/100 files passed (452/453 tests)** leaving only pre-existing excluded `DemoRouteSmoke.test.tsx` (3 unimplemented demo inventory routes). |
| 2026-12-30 | Modularized `registrationValidationService.ts` (840 → 169 lines) into focused units under `services/validation/` with preserved public exports: (1) Extracted shared types and `REGISTRATION_STEP_TITLES` into `validation.types.ts`. (2) Unified Zod issue collection (`collectZodStepIssues`), `pushUniqueError`, and step/array DOM selector lookup into `stepSelectorMapper.ts`. (3) Extracted Step 4 director identity parity checks into `step4DirectorValidation.ts` and Step 5 mandatory document + expiry/renewal checks (`findMatchingStoredDoc`) into `step5DocumentValidation.ts`. (4) Extracted RFC 7807 structured & legacy server error mapping into `serverErrorMapper.ts` reusing exported `CIN_CONFLICT_MESSAGE` and `PAN_CONFLICT_MESSAGE` from `registrationErrors.ts`. (5) Added `registrationValidationService.test.ts` and removed `registrationValidationService.ts` from §14 debt. | `src/features/onboarding/services/registrationValidationService.ts`, `src/features/onboarding/services/validation/{validation.types,stepSelectorMapper,step4DirectorValidation,step5DocumentValidation,serverErrorMapper}.ts`, `src/features/onboarding/utils/registrationErrors.ts`, `src/features/onboarding/services/registrationValidationService.test.ts` | Validation regression tests (`registrationValidationService.test.ts`, `FpcLegalRegistrationForm.test.tsx`): **2/2 files passed (9/9 tests)**; `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 6.92s): **exit 0**; `npx vitest run --maxWorkers=2`: **96/98 files passed (446/448 tests)** leaving only pre-existing `DemoRouteSmoke.test.tsx` (3 unimplemented demo inventory routes) and `TourResponsive.test.tsx` 5s timeout which passed solo (`1/1` in 2.37s). |
| 2026-12-30 | Modularized `FpcFinancialInformationForm.tsx` (879 → 192 lines) using responsibility-based separation: (1) Extracted pure `calculateEquityShares`, `buildFinancialInitialValues`, `enrichFinancialSubmissionValues`, bank/account option constants, and IFSC string helpers into `financialFormUtils.ts`. (2) Extracted `useLazyLookupIfscQuery` race-guarded auto-fill logic into `useBankIfscLookup.ts`. (3) Extracted `CapitalEquitySection.tsx`, `BankAccountsSection.tsx`, and `OtherIncomeSourcesSection.tsx` under `components/financial-form/`, reusing `AnnualTurnoverSection.tsx`. (4) Added unit/integration regression tests in `financialFormUtils.test.ts` and `FpcFinancialInformationForm.test.tsx`, and removed `FpcFinancialInformationForm.tsx` from §14 debt. | `src/features/onboarding/components/FpcFinancialInformationForm.tsx`, `src/features/onboarding/components/financial-form/{CapitalEquitySection,BankAccountsSection,OtherIncomeSourcesSection}.tsx`, `src/features/onboarding/hooks/useBankIfscLookup.ts`, `src/features/onboarding/utils/financialFormUtils.ts`, `src/features/onboarding/utils/financialFormUtils.test.ts`, `src/features/onboarding/components/FpcFinancialInformationForm.test.tsx` | Targeted suites (`financialFormUtils.test.ts`, `AnnualTurnoverSection.test.tsx`, `FpcFinancialInformationForm.test.tsx`): **3/3 files passed (17/17 tests)**; `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 4.00s): **exit 0**; full `npm test`: **91/97 files passed (437/443 tests)** with 1 pre-existing excluded failure (`DemoRouteSmoke.test.tsx`) and 5 contention/timeout failures that all passed on focused re-runs (`ShareholdersPage`: 4/4, `FpcAddressLocationForm.lgd`: 2/2, `Flow03Demo`: 6/6, `RegistrationFlowsEndToEnd`: 5/5, `TourResponsive`: 1/1 solo in 4.82s). |
| 2026-12-30 | Modularized `FpcSelfRegistrationPage.tsx` (942 → 147 lines): (1) Extracted pure draft-overlay, active-step capture, server error merge, and lock-status helpers into `selfRegistrationDraftUtils.ts`. (2) Extracted Steps 4–6 upload queue, WeakMap deduplication, Step 5 idempotency, and batch `uploadPendingFilesIntoDrafts` into `useSelfRegistrationUploads.ts` (reusing `buildFpcDocumentFormData`). (3) Extracted URL step override, draft persistence, step handlers, Save & Exit, and final submit into `useFpcSelfRegistrationWizard.ts`. (4) Extracted `SelfRegistrationHeaderBar.tsx` and removed `FpcSelfRegistrationPage.tsx` from §14 oversized-pages debt. | `src/roles/fpc-admin/features/registration/pages/FpcSelfRegistrationPage.tsx`, `src/roles/fpc-admin/features/registration/hooks/{useFpcSelfRegistrationWizard,useSelfRegistrationUploads}.ts`, `src/roles/fpc-admin/features/registration/utils/selfRegistrationDraftUtils.ts`, `src/roles/fpc-admin/features/registration/components/SelfRegistrationHeaderBar.tsx`, `src/roles/fpc-admin/features/registration/utils/selfRegistrationDraftUtils.test.ts`, `src/roles/fpc-admin/features/registration/components/SelfRegistrationHeaderBar.test.tsx` | `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 3.66s): **exit 0**; `npx vitest run src/roles/fpc-admin/features/registration src/features/onboarding`: **17/17 files passed (64/64 tests)** including all 4 tests in `FpcSelfRegistrationErrorHandling.test.tsx`, all 5 in `RegistrationFlowsEndToEnd.test.tsx`, and 6 new unit tests. |
| 2026-12-30 | Modularized `FpcRegistrationPage.tsx` (1,082 → 191 lines) via responsibility-based extraction: (1) Extracted declarative Step 5/6/director document collection, Step 1 invitation defaulting, invitation summary mapping, and completion payload assembly into pure `invitationSubmissionMapper.ts`. (2) Extracted WeakMap-deduplicated Step 4–6 file uploads and `UploadQueue` coordination into `useInvitationDocumentUploads.ts`. (3) Extracted Dexie hydration, wizard state, step submissions, and final submission orchestration into `useFpcRegistrationWizard.ts`. (4) Extracted `RegistrationHeaderBar`, `InvalidInvitationView`, and `RegistrationSubmittedCard` under `components/registration-page/` and removed `FpcRegistrationPage.tsx` from §14 oversized-pages debt. | `src/features/onboarding/pages/FpcRegistrationPage.tsx`, `src/features/onboarding/hooks/useFpcRegistrationWizard.ts`, `src/features/onboarding/hooks/useInvitationDocumentUploads.ts`, `src/features/onboarding/utils/invitationSubmissionMapper.ts`, `src/features/onboarding/components/registration-page/{RegistrationHeaderBar,InvalidInvitationView,RegistrationSubmittedCard}.tsx`, `src/features/onboarding/utils/invitationSubmissionMapper.test.ts`, `src/features/onboarding/components/registration-page/RegistrationPageViews.test.tsx` | `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 4.26s): **exit 0**; `npx vitest run src/features/onboarding`: **14/14 files passed (54/54 tests)** including all 5 end-to-end integration tests and 6 new mapper/view unit tests. |
| 2026-12-30 | Standardized duplicated UI components & eliminated hardcoded cross-feature implementations: (1) Extended `TabNav` with `catalogue`, `inventory`, and `godown-detail` variants and migrated `PurchaseOrdersPage`, `PurchaseCataloguePage`, `FarmerCataloguePage`, `InventoryPageTabs`, `CommodityInventoryPage`, and `GodownDetailPage` (added `TabNav.test.tsx`). (2) Migrated 21 non-print data `<table>` elements (16 Inventory tables, `SurveyComparisonCard`, `ShareholderReviewStep`, `FarmerReversalVoucherPage`, `CancelFarmerPurchaseModal`) to `Table` and converted Inventory/Survey/Shareholder/ReceiveGoods raw action/retry buttons and `ShareholderPersonalStepForm` toast to `Button` / `Alert`. (3) Replaced custom portal menu & raw `localStorage` key scans in `OnboardNewFpcPage` and `registrationProgress` with `RowActionsMenu` and `registrationDraftStorage` (`saveTokenMapping`, `countCompletedLocalSteps`). (4) Centralized `AUTH_ROLES` (`appConfig.ts`), `formatIndianNumber` (`money.ts`), and `formatIndianDateTime` (`date.ts`), and reused `normalizeApiError` cleanly inside `inventoryFormat.ts`. | `src/shared/components/TabNav.tsx`, `TabNav.test.tsx`, `src/shared/config/appConfig.ts`, `src/shared/utils/{money,units,date}.ts`, `src/features/onboarding/api/registrationDraftStorage.ts`, `src/roles/tsf-admin/features/fpc-management/{pages/OnboardNewFpcPage.tsx,utils/registrationProgress.ts}`, `src/features/inventory/**`, `src/roles/fpc-admin/routing/*.tsx`, `src/roles/tsf-admin/routing/index.tsx`, `src/app/router/index.tsx`, `src/shared/layout/{AppHeader,AppSidebar}.tsx` | `npm run lint`: **0 errors** (12 pre-existing warnings); `npm run build` (`tsc -b` + Vite 3.88s): **exit 0**; Vitest full run: **89/92 files passed** (418/421 tests) with 1 pre-existing excluded failure (`DemoRouteSmoke.test.tsx`) and 2 parallel 5s CPU-contention timeouts (`Flow03Demo.test.tsx`, `TourResponsive.test.tsx`) that both passed solo (`Flow03Demo`: 6/6 in 2.86s, `TourResponsive`: 1/1 in 4.64s); all 25 new/updated & refactored Inventory/TabNav/Utility/DraftStorage assertions passed. |
| 2026-12-30 | Resolved all 4 pre-existing ESLint errors (`PrintPortal` named re-export, `useInfiniteSelectOptions` ref/effect compliance), fixed 3 pre-existing test harness failures (`StoreCodeGeneration`, `StoreManagement`, `FarmersPage` debounce wait), added baseline tests for remaining 0-test modules (`features/identity`, `features/user`, `roles/farmer`, `src/pages/`, plus `useInfiniteSelectOptions`), extracted pure payload mappers from `useFarmerSubmission.ts` into `farmerSubmissionMappers.ts`, and extracted shared director document upload helpers (`directorUploadHelpers.ts`) used by both `FpcRegistrationPage.tsx` and `FpcSelfRegistrationPage.tsx`. Documented exact `.sp-*` dependency map across 11 shared components (keeping `supplier-procurement.css` global is required until shared component styles are decoupled). | `src/features/farmers/components/print/PrintPortal.tsx`, `src/shared/hooks/useInfiniteSelectOptions.ts`, `src/features/farmers/utils/farmerSubmissionMappers.ts`, `src/features/farmers/hooks/useFarmerSubmission.ts`, `src/features/onboarding/utils/directorUploadHelpers.ts`, `src/features/onboarding/pages/FpcRegistrationPage.tsx`, `src/roles/fpc-admin/features/registration/pages/FpcSelfRegistrationPage.tsx`, `src/features/identity/api/identityApi.test.ts`, `src/features/user/store/userStore.test.ts`, `src/roles/farmer/routing/farmerRoutes.test.ts`, `src/pages/ForgotPasswordPage.test.tsx`, `src/features/stores/StoreCodeGeneration.test.tsx`, `src/features/stores/StoreManagement.test.tsx`, `src/roles/fpc-admin/features/farmers/pages/FarmersPage.test.tsx` | `npm run lint`: **0 errors** (12 pre-existing warnings, exit 0); `npm run build`: **exit 0** (3.24s, global CSS `145.22 kB`); Vitest: **90/91 files passing** (416/417 tests; only `DemoRouteSmoke.test.tsx` remains failing due to 3 unimplemented demo inventory routes in `demoApiBackend.ts`). |
| 2026-12-30 | Executed Architecture Improvement Plan (Phases 0–6): (1) Extracted centralized endpoint header/tenant policy from inline checks in `baseQueryWithReauth.ts` into `endpointHeaderPolicy.ts` with `skipActiveFpcHeader` support and regression tests. (2) Extracted all `localStorage`/Dexie onboarding draft persistence from `invitation.api.ts` (686 → 165 lines, 0 `localStorage` refs) into `registrationDraftStorage.ts`. (3) Expanded `vitest.config.ts` coverage `include` to all app/feature/role/page/shared production files and added unit/integration tests for `app/api`, `features/auth`, `features/fpc`, `shared/guards`, `roles/tsf-admin`, and `roles/fpc-admin/routing`. (4) Modularized `CatalogManagementPage.tsx` (870 → 108 lines; 14 → 2 `useState`; migrated raw `<table>`/checkboxes to shared `Table`/`Checkbox`) and `DocumentVersionHistoryModal.tsx` (796 → 317 lines; extracted `useDocumentVersionActions`, `DocumentVersionUploadForm`, `DocumentVersionTimeline` using shared `Textarea`/`Input`/`Button`). (5) Split `roles/fpc-admin/routing/index.tsx` (632 → 48 lines) into `memberRoutes`, `inventoryRoutes`, `partnerRoutes`, and `commercialRoutes`. (6) Moved inventory-only `inventory.css` (1,280 lines, 0 external consumers) from global CSS to `src/features/inventory/inventory.css` imported by the 8 inventory pages; kept `supplier-procurement.css` global because 11 shared components use `.sp-*`. | `src/app/api/endpointHeaderPolicy.ts`, `src/app/api/baseQueryWithReauth.ts`, `src/features/onboarding/api/registrationDraftStorage.ts`, `src/features/onboarding/api/invitation.api.ts`, `vitest.config.ts`, `src/roles/tsf-admin/features/catalog/**`, `src/features/onboarding/components/DocumentVersionHistoryModal.tsx`, `src/features/onboarding/hooks/useDocumentVersionActions.ts`, `src/features/onboarding/components/document-history/**`, `src/roles/fpc-admin/routing/**`, `src/features/inventory/inventory.css`, `src/styles/components/index.css` | `npm run build` passed (`tsc -b` + Vite 2.25s); global CSS chunk `164.29 kB → 145.22 kB` (−19.07 kB / −11.6%; gzip `28.86 → 26.13 kB`); `npm run lint` unchanged (4 pre-existing errors, 12 warnings; 0 new issues); `npm test` improved from 360 passed / 5 failed to 398 passed / 4 pre-existing failures (+10 new passing test files, +38 tests). |
| 2026-12-30 | Created single centralized `AGENTS.md` from full frontend architecture audit (documentation only; no source, CSS, config, route, API, or test files modified). Documented hybrid `features/` + `roles/` + `shared/` architecture, shared UI catalogue, RTK Query/security pipeline, Tailwind v4 layers, testing gaps, and known debt. | `AGENTS.md` | Verified exact paths, package versions, tag types, store reducers, shared exports, and clean `git status` (only `AGENTS.md` added). |
