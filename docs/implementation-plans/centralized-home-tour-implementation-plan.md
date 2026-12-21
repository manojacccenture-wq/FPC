# Centralized Application Home Tour — Implementation Plan

**Status:** Approved for immediate local implementation.
**Created:** `2026-12-19`
**Scope:** Local development (`D:\Manoj_Space\projects\FPC`, `D:\Manoj_Space\projects\FPC Backend`, PostgreSQL `fpc_management_dev`). Zero production changes or deployments.

---

## 1. Executive Summary

Implements a **single centralized, reusable, zero-dependency Home Tour engine** across the FPC application with:
- Automatic first-login launch once authentication, active role, permissions, and tour state resolve.
- **Skip Tour**, **Complete Tour**, and anytime **Replay Tour** from **`Header → Help → Home Tour`**.
- Separate, strongly typed, permission-aware tour configurations for **`FpcAdmin`** (`fpc-admin-home`, v1) and **`TsfAdmin`** (`tsf-admin-home`, v1).
- Per-user, per-tour, per-workspace PostgreSQL persistence (`user_tour_states`) so one user completing/skipping never affects other users, dual-FPC users track each FPC workspace accurately, and replay never destroys historical completion/skip timestamps.
- Cross-route navigation with target-element waiting, auto-expand collapsed sidebar support, keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`), and safe centered fallback if a target selector is unavailable.

---

## 2. Frontend Architecture Analysis

- **Entry & Auth Bootstrap:** `src/app/router/AppInitGate.tsx` loads `useGetCurrentUserQuery()` (`/api/v1/auth/me`) before authenticated layout paints. `src/features/auth/slices/authSlice.ts` holds `isAuthenticated`, `isInitialized`, `currentUser`, `activeFpcId`, `activeRole`, `availableMemberships`, and `permissions`.
- **Authenticated Shell:** `src/shared/layout/AppLayout.tsx` wraps `AppSidebar.tsx`, `AppHeader.tsx`, and `<Outlet />`.
- **Existing Help Button:** `src/shared/layout/AppHeader.tsx` (L152–246) renders the `Help` outline button opening a `Modal` (`Help & Support Desk`). No dropdown exists yet; we upgrade `Help` cleanly to a lightweight popover menu with **`Home Tour`** + **`Help & Support Desk`** (preserving existing modal 100%).
- **Existing Tour Libraries:** None installed in `package.json` (React 19.3.1, RTK 2.14, React Router 7.18.5, Lucide, Tailwind 4). Zero-dependency portal engine matches repository conventions.
- **Styles:** Centralized under `src/styles/components/index.css`; new styles belong in `src/styles/components/tour.css`.
- **Redux Store:** `src/app/store/rootReducer.ts` holds `auth`, `ui`, `sync`, `demoValidation`, carts, and RTK Query APIs. We add `tour` slice (`src/features/home-tour/slices/tourSlice.ts`) and inject `userToursApi` into `baseApi` with `TAG_TYPES.UserTour`.

---

## 3. Backend Architecture Analysis

- **Auth & Identity:** `AuthController.cs` exposes `/login`, `/verify-2fa`, `/refresh`, `/switch-fpc`, `/logout`, `/me`. `ICurrentUserService` exposes `UserId`, `ActiveFpcId`, `IsTsfAdmin`.
- **Authorization:** `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `AuthorizationIntentAuditTests` (currently `225` total / `203` permission / `5` auth-only / `17` anonymous / `0` undeclared).
- **Preferences / Onboarding:** **No** existing user-preferences or tour-state API/table exists (`users`, `roles`, `user_fpc_memberships` only).
- **Reuse:** `BaseEntity` (UUIDv7 `Id`, `IsDeleted`, `xmin`), `IAuditableEntity`, `IFpcDbContext`, `FpcDbContext`, `ApiResponse<T>`, `PolicyNames.AuthenticatedOnly`, `CorrelationId`.

---

## 4. PostgreSQL Schema Analysis

- Verified `users`, `roles` (`Accountant`, `BodMember`, `Ceo`, `FarmerMember`, `FieldOfficer`, `FpcAdmin`, `TsfAdmin`), and `user_fpc_memberships`.
- Zero `*pref*`, `*tour*`, `*setting*`, or `*onboard*` preference tables exist.
- **Scope Decision:** Persist tour state in **`user_tour_states`** keyed uniquely by **`(user_id, tour_id, fpc_scope_key)`** where `fpc_scope_key = 'platform'` for `TsfAdmin` (`fpc_id = NULL`) and `fpc_scope_key = 'fpc:{fpcId:D}'` for FPC-scoped tours. This guarantees:
  - Per-user isolation inside the same FPC.
  - Separate states for `TsfAdmin` vs `FpcAdmin` experiences.
  - Separate states per FPC when one user belongs to multiple FPCs.
  - Zero pollution of unrelated user preferences.

---

## 5. Route & Module Inventory

### FPC Admin (`src/roles/fpc-admin/routing/index.tsx` & `navigation.config.ts`)
- `/fpc/dashboard` — Organization Profile Dashboard (status, statutory overview, onboarding checklist)
- `/fpc/register` — Statutory Registration (8-step wizard)
- `/fpc/farmers` — Farmers directory, registration wizard, acknowledgement
- `/fpc/shareholders` — Shareholders directory, wizard, receipt, certificate
- `/fpc/surveys` — Baseline Surveys directory & wizard
- `/fpc/stores` — Store Management, details, inventory
- `/fpc/buyers` — Buyers directory, form, 5-tab profile & payments
- `/fpc/suppliers` — Suppliers directory, form, profile
- `/fpc/procurement` — Produce Purchases & approval queue
- `/fpc/sales/orders/new` — Buyer Buy Commodity (`sales:view`)
- `/fpc/procurement/purchase-orders` — Purchase Orders & Input Catalogue (`supplier_procurement:view`)
- `/fpc/procurement/farmer-orders` — Farmer Order Products (`farmer_sale:view`)

### TSF Admin (`src/roles/tsf-admin/routing/index.tsx` & `navigation.config.ts`)
- `/admin/all-fpcs` — All FPCs Directory
- `/admin/onboard` — Onboard New FPC & Invitations
- `/admin/pending-approvals` — Approvals Queue
- `/admin/catalog` — Master Catalog (Commodities, Business Activities, GST/Tax Rates)
- `/admin/stores` — Cross-Tenant Stores (read-only)
- `/admin/buyers` — Cross-Tenant Buyers (read-only)
- `/admin/suppliers` — Cross-Tenant Suppliers (read-only)

*(Note: Commented-out `/admin/dashboard`, `/admin/monitoring`, `/admin/network-data`, `/admin/analytics`, `/admin/gallery`, `/admin/administration` are excluded from the tour so users are never shown hidden/inaccessible modules.)*

---

## 6. User-Role Inventory

Seeded roles: `TsfAdmin`, `FpcAdmin`, `Ceo`, `Accountant`, `FieldOfficer`, `BodMember`, `FarmerMember`. Active authenticated portal tours ship for **`FpcAdmin`** (`fpc-admin-home`) and **`TsfAdmin`** (`tsf-admin-home`); other FPC roles cleanly resolve only steps matching their `requiredPermissions`.

---

## 7. Existing Help Button & 8. Onboarding Analysis

- `AppHeader.tsx` hosts a single `Help` button (visible on all authenticated pages) opening `Help & Support Desk` modal. Upgrading to a compact dropdown menu (`Home Tour` + `Help & Support Desk`) preserves existing UX with zero floating widgets.
- Existing `src/features/onboarding/` is strictly for **FPC company registration** (8 steps), NOT user product walkthroughs — kept 100% separate.

---

## 9. Central Tour Engine Architecture & 10. Configuration Design

- `src/features/home-tour/types/tour.types.ts` — `TourId`, `TourStep`, `TourDefinition`, `TourStatus`, `UserTourStateDto`.
- `src/features/home-tour/constants/tourCatalog.ts` — Central registry & `filterStepsForUser(def, role, permissions)`.
- `src/features/home-tour/configs/fpcAdminHomeTour.ts` — 17-step FPC Admin tour (v1).
- `src/features/home-tour/configs/tsfAdminHomeTour.ts` — 11-step TSF Admin tour (v1).
- `src/features/home-tour/slices/tourSlice.ts` — Session tour runtime state (never duplicates backend persistence).
- `src/features/home-tour/api/userToursApi.ts` — RTK Query endpoints (`TAG_TYPES.UserTour`).
- `src/features/home-tour/components/HomeTourController.tsx` — Mounted once inside `AppLayout.tsx`; handles first-login auto-start, cross-route navigation, sidebar auto-expand, target waiting with safe fallback.
- `src/features/home-tour/components/TourOverlay.tsx` — Portal spotlight + accessible popover with `Previous`, `Next`/`Finish Tour`, `Skip Tour`, close `X`, progress bar, keyboard shortcuts.

---

## 11–14. Lifecycle: First Login, Skip, Complete, Replay & Versioning

- **First Login:** Starts ONLY when `isAuthenticated && isInitialized && activeRole && !mustChangePassword && statusData` resolves and `statusData.shouldAutoStart === true` (guarded by `autoAttemptedKeys` in Redux so it never double-fires or fights OTP/login).
- **Skip:** Closes overlay immediately, restores interaction, calls `POST .../skip`, persists `Skipped` state + `SkippedAtUtc`. Never auto-starts again for same version.
- **Complete:** Displays brief completion step/feedback, calls `POST .../complete`, persists `Completed` + `CompletedAtUtc` + `CompletedVersion`.
- **Replay (`Header → Help → Home Tour`):** Starts from step 1 (navigating to entry route), calls `POST .../replay` (increments `ReplayCount`, updates `LastReplayedAtUtc`, **never erases** original `CompletedAtUtc` / `SkippedAtUtc`).
- **Versioning:** Backend stores `CompletedVersion` / `SkippedVersion`. `shouldAutoStart` is `true` only when `Status == NotStarted` OR (`tourVersion > persistedVersion` when `requireReplayOnMajorVersion` is enabled — currently minor text edits stay on version `1` so users are not annoyed).

---

## 15–16. Tour Coverage Summary

- **FPC Admin (`fpc-admin-home`, v1 — 17 steps):** Intro → Sidebar & Search → Help → Header Controls → Dashboard → Organization Profile → Statutory Registration → Farmers → Shareholders → Baseline Surveys → Store Management → Buyers → Suppliers → Produce Purchases → Buyer Buy Commodity → Purchase Orders → Farmer Order Products → Account Footer.
- **TSF Admin (`tsf-admin-home`, v1 — 11 steps):** Intro → Sidebar & Search → Help → Header Controls → All FPCs → Onboard New FPC → Approvals → Master Catalog (Commodities / Activities / GST) → Cross-Tenant Stores → Cross-Tenant Buyers → Cross-Tenant Suppliers → Account Footer.

---

## 17. Cross-Route Navigation

When a step specifies `route` different from `location.pathname`:
1. Engine sets `status = 'navigating'` and invokes `navigate(step.route)`.
2. Expands sidebar (`setSidebarCollapsed(false)`) when a target selector targets a sidebar item (`isSidebarTarget`).
3. Polls/observes for `document.querySelector(step.selector)` up to 2.5s.
4. Scrolls target smoothly into view (`scrollIntoView({ block: 'center', behavior: 'smooth' })`) and measures `getBoundingClientRect()`.
5. If missing after timeout: renders centered fallback popover (or skips optional step automatically) — **never hangs**.

---

## 18–20. API Design, Database Schema & Authorization

- **Table `user_tour_states`:** `id uuid PK`, `user_id uuid NOT NULL FK -> users (Cascade)`, `tour_id varchar(64) NOT NULL`, `fpc_id uuid NULL FK -> fpcs (SetNull)`, `fpc_scope_key varchar(80) NOT NULL`, `status varchar(20) NOT NULL` (`NotStarted|Completed|Skipped`), `tour_version int NOT NULL`, `completed_at_utc timestamptz NULL`, `skipped_at_utc timestamptz NULL`, `last_replayed_at_utc timestamptz NULL`, `replay_count int NOT NULL DEFAULT 0`, `last_step_id varchar(100) NULL`, `created_at_utc`, `last_modified_at_utc`, `is_deleted`, `xmin`. UQ `(user_id, tour_id, fpc_scope_key) WHERE is_deleted = false`.
- **Controller `UserToursController.cs` (`[Route("api/v1/user-tours")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`):**
  - `GET /api/v1/user-tours` — user's own tour states
  - `GET /api/v1/user-tours/{tourId}?version=1&fpcId=` — state + `shouldAutoStart`
  - `POST /api/v1/user-tours/{tourId}/complete`
  - `POST /api/v1/user-tours/{tourId}/skip`
  - `POST /api/v1/user-tours/{tourId}/replay`
- **Security:** User identity always derived from `_currentUserService.UserId` (never accepted in body/route). `fpcId` verified against `_currentUserService.ActiveFpcId` or user memberships. `AuthorizationIntentAuditTests` updated from `225 / 203 / 5 / 17 / 0` to `230 / 203 / 10 / 17 / 0`.

---

## 21–22. Performance & Accessibility

- Zero DOM mutation observers/listeners attached when tour is inactive.
- Single status query cached via RTK Query (`keepUnusedDataFor: 300`); zero per-step API calls.
- API failure degrades gracefully: normal app stays usable and `Help → Home Tour` still launches locally.
- Accessibility: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, keyboard navigation (`Escape`, `ArrowLeft`, `ArrowRight`), focus return on close, high-contrast brand tokens.

---

## 23–27. Testing, Manual Scenarios, Phases, Risks & Acceptance Criteria

- **Phases:** P1 Backend entity/migration/service/controller/auth audit → P2 Frontend engine/types/configs/styles/store/API → P3 Header Help menu + sidebar `data-tour` tags + `AppLayout` mount → P4 Unit/integration/build verification → P5 Manual UI verification (`Test 1`–`Test 11`).
- **Risks:** Uncommitted Flow 03 changes in working tree (do not touch unrelated files); dynamic header/sidebar layout on narrow screens (responsive viewport clamping implemented in `TourOverlay`).
- **Acceptance Criteria:** All 10 main requirements, all 11 manual test scenarios, clean backend/frontend builds, passing `AuthorizationIntentAuditTests`, unit/component tests, and zero regressions on existing Help modal or auth flows.
