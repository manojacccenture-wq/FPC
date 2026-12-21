# FPC Admin — Complete Bug-Hunting & Evidence-Based QA Audit Report

**Audit Date:** 2026-12-20 (IST)  
**Repositories Inspected:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`
- Database: Local PostgreSQL (`fpc_management_dev`, `localhost:5432`)

> **Read-Only Audit Confirmation:** Zero frontend code, backend code, database schema, migration history, or business records were modified during this audit. All existing uncommitted developer changes were preserved intact. Temporary local dev servers (`Fpc.Api` on `:5000`, Vite on `:5173`, and Mailpit on `:1025` / `:8025`) were started solely for live QA verification and stopped cleanly afterward. **All credentials, emails, passwords, and OTP codes are strictly redacted from this report.**

---

## 1. Executive Summary

| Classification | Count | Breakdown |
|---|---:|---|
| **Confirmed Bugs** | **16** | 0 Critical, **3 High**, **4 Medium**, **9 Low** — every bug backed by live browser, HTTP, automated test, code, or PostgreSQL evidence |
| **Potential Risks / Hygiene** | **5** | Strictly separated from confirmed bugs |
| **Frontend Vitest Suite** | **303 / 304 Passed** | 62/63 files passed; **1 real failure** (`FarmersPage.test.tsx`) |
| **Safe Backend Test Suite** | **289 / 290 Passed** | 1 mocked test-host failure (`HealthAndCatalogSecurityTests`; live API returns `200 OK`) |
| **Authenticated FPC Admin Pass** | **Completed (Read-Only)** | Signed in via real 2FA email flow (Mailpit) and explored **16 major modules/flows** with **0** post-auth 4xx/5xx API errors and **0** console errors |
| **Unauthenticated & Public Routes** | **11 / 11 Tested** | All auth redirects, validation, error states, and responsive checks verified live |

### Major Wins Verified Live
- **Forced PostgreSQL RLS works in practice:** Direct read-only `psql` as `fpc_app_user` without `app.current_fpc_id` returned **`0` rows** across all tenant tables, whereas the authenticated FPC Admin UI loaded the tenant's real farmers (`1`), surveys (`3`), shareholders (`1`), stores (`4`), buyers (`4`), suppliers (`3`), and input products! *(Correcting our earlier unauthenticated report note: those tables were **not** empty — RLS correctly hid them!)*
- **Wave 3 Backend-Authoritative GST (`DEF-PP-07`) verified live:** On `/fpc/procurement/new`, `PurchaseLineModal` performs zero client GST math and adding `1.005` qty `Paddy` triggered `POST /api/v1/procurement/vouchers/tax-preview -> 200 OK` (`Subtotal ₹25.13 + GST ₹0.75 = ₹25.88`).
- **Home Tour `/me` 429 regression fixed:** Replaying Home Tour and stepping through `Navigation` → `Organization Profile & Overview` fired **1** `GET /api/v1/auth/me` (`200 OK`) and **0** HTTP 429s.
- **Sidebar reorganization & `Ctrl+K` verified live:** All 4 sections present, `Buying`/`Selling` accordions toggle cleanly, legacy search keywords (`"Farmer Order Products"`, `"Buyer Buy Commodity"`, `"Profile"`) resolve properly, and `Escape` clears search / closes mobile drawer (`375×812`).
- **Zero post-auth 4xx/5xx errors & zero console errors** across the entire authenticated exploration.

---

## 2. Environment & Test Setup

- **OS / Runtime:** Windows (PowerShell 5.1), .NET 10 (Release build), React 19 + Vite 8.3.6.
- **Services during live pass (all temp daemons stopped afterward):**
  - PostgreSQL (`:5432`, `fpc_management_dev`, 47 migrations applied)
  - Valkey (`:6379`)
  - `Fpc.Api` (`http://localhost:5000`)
  - Vite (`http://localhost:5173`)
  - Mailpit (`D:\Manoj_Space\tools\mailpit.exe` — SMTP `:1025`, Web UI `:8025`)
- **Authenticated Account:** Authorized local FPC Admin test account (redacted; 2FA OTP verified via Mailpit).

---

## 3. Complete Route Inventory & Live Status

### Public & Auth Routes (`src/app/router/index.tsx`)
| Route | Live Status |
|---|---|
| `/`, `/login` | **Tested** (unauth + full login + responsive `375×812` & `1280×720`) |
| `/verify-2fa` | **Tested** (Resend + OTP verification via Mailpit) |
| `/forgot-password` | **Tested** (empty & invalid email validation, anti-enumeration API) |
| `/reset-password` (no token) | **Tested** (missing token error state) |
| `/onboard/register` & `/invite/register` (no token) | **Tested** (invalid/missing token state) |
| `*` (`/nonexistent-route-xyz`) | **Tested** (redirects to `/`) |

### FPC Admin Routes (`src/roles/fpc-admin/routing/index.tsx` — 37 routes)
| Module | Routes Tested Live (Read-Only) | Status |
|---|---|---|
| **Dashboard** | `/fpc/dashboard` | **Tested** (KPIs, overview, checklist, refresh, Tour replay) |
| **Statutory Registration** | `/fpc/register` (`?step=1`..`4` & Step 8 Review) | **Tested** (read-only on approved FPC) |
| **Farmers** | `/fpc/farmers`, `/fpc/farmers/new` | **Tested** (search, village/status filters, cancel); profile/edit/write **Not mutated** |
| **Baseline Surveys** | `/fpc/surveys` | **Tested** (list, filters, New Draft modal open/cancel) |
| **Shareholders** | `/fpc/shareholders`, `/fpc/shareholders/new` | **Tested** (list, filters, open/back) |
| **Stores** | `/fpc/stores`, `/fpc/stores/new` | **Tested** (list, empty submit validation, cancel) |
| **Buyers** | `/fpc/buyers`, `/fpc/buyers/new` | **Tested** (list, empty submit validation, cancel) |
| **Suppliers** | `/fpc/suppliers`, `/fpc/suppliers/new` | **Tested** (list, empty submit validation, cancel) |
| **Produce Purchase (Flow 01)** | `/fpc/procurement`, `/fpc/procurement/new` | **Tested** (tabs, search, Add item modal, live `tax-preview` POST); full submit/approve/settle **Not mutated** |
| **Supplier Procurement (Flow 03)** | `/fpc/procurement/purchase-orders`, `/input-catalogue`, `/input-catalogue/manage` | **Tested** (tabs, filters, empty states); PO create/GRN **Not mutated** |
| **Farmer Input Orders (Flow 04)** | `/fpc/procurement/farmer-orders`, `/history`, `/manage` | **Tested** (store filter, cards, tabs, hard reload, back/forward); order/cancel **Not mutated** |
| **Buyer Commodity Sales (Flow 02)** | `/fpc/sales/orders/new` | **Tested** (lookup calls, godown select, empty submit validation); order submit **Not mutated** |
| **Not yet visited (detail/doc routes)** | `/fpc/farmers/:id`, `/acknowledgement`, `/finance`, `/surveys/:id`, `/shareholders/:id/*`, `/stores/:id/*`, `/buyers/:id/*`, `/suppliers/:id/*`, `/purchase-orders/:poId`, `/checkout`, `/farmer-orders/review`, `/:id/confirmation`, `/reversals/:id`, `/sales/orders/:id/*` | Require selecting/creating records (read-only pass avoided creating/mutating business data) |

---

## 4. Confirmed Bug Register (16 Bugs — Evidence-Backed)

### High Severity (3)

#### `BUG-AUTH-001` — Resending 2FA OTP invalidates the old code and silently drops the new email
- **Feature:** Authentication / 2FA Email Outbox
- **Page / Endpoint:** `/verify-2fa` → `POST /api/v1/auth/2fa/resend`
- **Reproduction Steps:** Log in to reach `/verify-2fa`; click `RESEND CODE` (while initial `email_outbox` row exists for that challenge).
- **Expected Result:** A new `email_outbox` row is queued with the new OTP and delivered immediately.
- **Actual Result:** `POST /api/v1/auth/2fa/resend` returned **`200 OK`** (`"A new 6-digit verification code has been dispatched."`), **yet**:
  - `email_outbox` stayed at `1` row (`01a29441-762c-7ced-89c1-858f05a74454`), `next_attempt_at_utc` stayed unchanged (`21:56:01`), and Mailpit received **`0`** new emails.
- **Root Cause:** [AuthService.Workflows.cs](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Features/Auth/AuthService.Workflows.cs#L161-L170) overwrites `challenge.CodeHash` with a **new** OTP, then line [`:729`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Features/Auth/AuthService.Workflows.cs#L729) calls `SendTwoFactorOtpEmailAsync` with the **exact same `IdempotencyKey = $"two-factor:{challenge.Id:N}"`**, causing `email_outbox` to silently deduplicate and drop the resend!
- **Business Impact:** Any user clicking **Resend Code** is permanently locked out of that 2FA login challenge (old OTP invalidated, new OTP never sent).
- **Recommended Fix:** Include a monotonically increasing resend sequence/nonce or timestamp bucket in `IdempotencyKey` (e.g., `two-factor:{challenge.Id:N}:{challenge.ResendCount}` or `{Guid.NewGuid():N}`) and keep `Resend` rate-limited by existing cooldown.
- **Reproducibility:** Confirmed live (HTTP + API log + SQL + Mailpit + source).

#### `BUG-EMAIL-001` — Historical `TwoFactorOtp` email failed permanently (`TEMPLATE_RENDER_FAILED`)
- **Feature:** Background Email Worker / 2FA Template Rendering
- **Database Evidence:** `email_outbox` row `01a253e0-8653-7d16-89b0-943fbc6606dc` (`created_at_utc = 2026-12-08 09:49:13+05:30`, `failed_at_utc = 2026-12-08 09:50:08+05:30`, `template_key = 'TwoFactorOtp'`, `status = 5`, `attempt_count = 2/5`, `last_error_code = 'TEMPLATE_RENDER_FAILED'`, `last_error_message = "Template 'TwoFactorOtp' is missing required sensitive data: OtpCode."`).
- **Business Impact:** Affected user could not receive 2FA OTP during that failure.
- **Recommended Fix:** Ensure `protected_payload` always retains `OtpCode` across retries/serialization and monitor `status = 5` dead-letter rows.
- **Reproducibility:** Confirmed in PostgreSQL (`email_outbox`). *(Note: fresh login on 2026-12-20 rendered & delivered cleanly into Mailpit.)*

#### `BUG-TAX-001` — Incomplete/asymmetric GST configs, leaked test row, and `InterState` misclassification
- **Feature:** Shared GST Engine & Global Commodity Tax Master (Flows 01, 03, 04)
- **Live + Database Evidence:**
  - `commodity_tax_configs`: `COCONUT` (`9/9/0`), `PESTICIDES` (`8/8/0`), `PULSE_SEED` (`9/9/0`) have **`igst_rate_percent = 0.00`**; `PADDY` has asymmetric `cgst=1.00, sgst=2.00, igst=3.00`; global test row `CONC_SEED_01a288fcaae273` (`Concurrency Test Seed`) sits `is_active = true`; `130/136` active commodities have no tax config.
  - `fpcs`: `10/14` active (`status = 2`) FPCs have `state_code IS NULL` (5 also lack `gstin`).
  - **Live UI confirmation:** Adding `1.005` qty `Paddy` @ `₹25` on `/fpc/procurement/new` called `POST /api/v1/procurement/vouchers/tax-preview -> 200 OK` and returned **`InterState`**, `Subtotal ₹25.13 + GST ₹0.75 = ₹25.88` (3% IGST).
- **Root Cause:** [TaxCalculationHelper.cs](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Application/Features/SharedEngines/TaxCalculationHelper.cs#L369-L390) (`ExtractStateKey`) compares raw `"GST:XX"`, `"LGD:XX"`, and `"NAME:..."` prefixed strings instead of canonical numeric GST state codes (and skips AP `28→37`), plus missing/invalid master tax data.
- **Business Impact:** Wrong GST type (`IGST` vs `CGST+SGST`) on mixed-representation intra-state vouchers and `0%` IGST revenue loss on inter-state supplies for `COCONUT`, `PESTICIDES`, and `PULSE_SEED`.
- **Recommended Fix:** Reuse `ResolveProcurementSupplyType`-style canonical state-code comparison in `ResolveSupplyType`, delete leaked `CONC_SEED_*` row, fix `igst`/`cgst`/`sgst` configs, and backfill `fpcs.state_code`.
- **Reproducibility:** Confirmed (live UI + HTTP + PostgreSQL + source).

---

### Medium Severity (4)

#### `BUG-UI-002` — Desktop (`1280×800`) horizontal table overflow clipping `Status` & `Actions` columns
- **Feature:** Data Listing Tables
- **Routes:** `/fpc/farmers`, `/fpc/shareholders`, `/fpc/stores`, `/fpc/buyers`, `/fpc/suppliers`, `/fpc/procurement`
- **Reproduction Steps:** Open each page at `1280×800` desktop viewport.
- **Expected Result:** Primary columns (especially `Status`, `Amount`, and `Actions`) fit cleanly without horizontal scrolling/clipping at `1280px`.
- **Actual Result:** Tables overflow their card scroll containers, clipping `Status` mid-text (`Approv`) and pushing `Actions` offscreen on `/fpc/farmers`; similarly clipping right-most columns on Shareholders, Stores, Buyers, Suppliers, and the left split-pane table on `/fpc/procurement` (`Amount` & `Status` clipped).
- **Business Impact:** Users on standard 1280px laptops must scroll tables horizontally to see statuses or click row actions.
- **Recommended Fix:** Tighten horizontal cell padding/min-widths, allow secondary metadata to wrap cleanly, and widen/stack the `/fpc/procurement` split pane below `1440px`.
- **Reproducibility:** Confirmed live.

#### `BUG-UI-003` — Product card text/GST badge clipping & fractional-stock stepper mismatch
- **Feature:** Farmer Input Orders Catalogue
- **Route:** `/fpc/procurement/farmer-orders` (`1280×800`, `All stores / FPC default price`)
- **Actual Result:**
  1. `Coconut V1` and `Neemo Pesticide` cards clip stock text (`120 bag...`, `0.986 litre avai...`) and GST pills (`CGST 9% + SGST 9`, `CGST 8% + SGST 8`) on the right edge.
  2. `Neemo Pesticide` (`0.986 litre available`) disables the `+` stepper button at qty `0` (because `ProductCard.tsx` uses `Math.floor(availableQuantity)` = `0`), while `+ Add` remains enabled!
- **Business Impact:** Truncated pricing/tax info and confusing/inconsistent add-to-cart controls for `< 1` fractional-unit products.
- **Recommended Fix:** Allow wrapping/smaller badge font or concise pill layout on 3-col cards, and align `isOutOfStock` / `+ Add` disabled logic with `maxQuantity` (or support fractional quantities when unit allows).
- **Reproducibility:** Confirmed live.

#### `BUG-FE-001` — `FarmersPage` village filter lacks debounce (fails Vitest suite)
- **Feature:** Farmers Directory
- **Route:** `/fpc/farmers`
- **Evidence:** `npx vitest run` fails `FarmersPage.test.tsx > updates search and village filters independently and passes exact query params` (`search: undefined` instead of `"Ramesh"`).
- **Root Cause:** [FarmersPage.tsx](file:///D:/Manoj_Space/projects/FPC/src/roles/fpc-admin/features/farmers/pages/FarmersPage.tsx#L33-L40) debounces `filters.search` (`300ms`) but passes `filters.villageFilter` directly undebounced into `useGetFarmersPagedQuery`. *(Note: typing via `.fill()` in browser sends 1 request, while keystroke-by-keystroke typing sends per-keystroke requests.)*
- **Recommended Fix:** Debounce `filters.villageFilter` consistently with `search` and update `FarmersPage.test.tsx` to advance timers / `waitFor`.
- **Reproducibility:** Confirmed (`npx vitest run` + source).

#### `BUG-TEST-001` — `HealthAndCatalogSecurityTests` mock host fails with `500` (test-only)
- **Endpoint:** `GET /api/v1/catalog/fpc-business-activities` inside `StartCatalogHostAsync()`
- **Evidence:** `dotnet test` failed with `500 InternalServerError` (line 202), whereas live `Fpc.Api` on `:5000` returns **`200 OK`** (`575ms` cold / `11.7ms` warm).
- **Root Cause:** [HealthAndCatalogSecurityTests.cs](file:///D:/Manoj_Space/projects/FPC%20Backend/tests/Fpc.Tests/Security/HealthAndCatalogSecurityTests.cs#L74-L130) omits service/cache DI dependencies now expected by `CatalogController`.
- **Recommended Fix:** Register the missing dependencies in `StartCatalogHostAsync()`.
- **Reproducibility:** Confirmed (`dotnet test`).

---

### Low Severity (9)

1. **`BUG-FE-003` — `mode: 'onBlur'` layout shift swallows first click on secondary buttons (`/verify-2fa` & `/login`):**
   - **Confirmed on `/verify-2fa`:** Focusing empty OTP input then clicking `RESEND CODE` blurred the input, inserted `"Verification code is required"`, shifted the button down, and swallowed the click (required second click).
   - **Also observed once on `/login`:** Clicking `FORGOT PASSWORD?` immediately after clearing validation-errored fields focused without navigating until clicked again.
   - **Fix:** Reserve fixed error-line height or switch `mode` / trigger resend/forgot links on `onMouseDown` / separate non-shifting layout.
2. **`BUG-UI-004` — Low-contrast active step badge & clipped tab strip on `/fpc/register`:** Active step pill number (`01`..`04`) renders white text on very light mint green (nearly illegible); tab strip clips `LOGO & DO...` at `1280×800` without scroll indicator.
3. **`BUG-UI-005` — Raw UUID flash in Section 07 (Business activities) on `/fpc/register` Final Review:** Before `GET /api/v1/catalog/fpc-business-activities` resolves, Section 07 temporarily renders raw UUIDs instead of a skeleton/loading placeholder.
4. **`BUG-FE-004` — `PurchaseLineModal` silent native HTML5 `step="0.001"` block:** Entering `1.1234` in Quantity on `/fpc/procurement/new` is silently blocked by native browser step validation instead of rendering our custom inline Zod message (while preview reads `Normalized weight 1.123 kg`). Fix: add `noValidate` on `<form>` in `PurchaseLineModal.tsx`.
5. **`BUG-PERF-002` — Redundant API fetches & trailing `?`:**
   - FPC logo (`GET /api/v1/fpcs/{id}/documents/{docId}/content`) re-fetched repeatedly across SPA navigations (and twice on `/fpc/sales/orders/new`, sometimes aborted with `status: 0` on fast navigation).
   - `/fpc/procurement/farmer-orders/manage` calls `GET /api/v1/farmer-purchases/products/approvals` twice (`pageSize=10` and `pageSize=100&sortBy=name&sortDirection=asc`).
   - `GET /api/v1/auth/me` fires twice on initial post-2FA `/fpc/dashboard` mount.
   - `GET /api/v1/supplier-procurement/purchase-orders/summary?` appends an empty trailing `?`.
6. **`BUG-API-001` — Unnecessary `GET /api/v1/auth/me -> 401` on public auth pages:** `AppInitGate.tsx:27` runs `useGetCurrentUserQuery()` unconditionally on `/login`, `/forgot-password`, and `/reset-password`.
7. **`BUG-PERF-001` — Uncompressed 104 KB catalog response:** `GET /api/v1/catalog/fpc-business-activities` returns `104,246` bytes with `Content-Encoding: []` even when client sends `Accept-Encoding: gzip, br` (`575ms` cold / `11.7ms` warm).
8. **`BUG-API-002` — Empty `404` body on unknown `/api/v1/*` route:** `GET /api/v1/does-not-exist` returns `404` with empty body instead of RFC ProblemDetails JSON.
9. **`BUG-UI-001` — Mobile (`375×812`) overflow on DEV-only `/login` credentials pill + fallback redirect inconsistency:** First row overflows right edge of yellow pill at `375px` (gated behind `import.meta.env.DEV` in `TsfAdminLoginPage.tsx:260` — zero prod exposure); `*` fallback redirects to `/` instead of `/login` (`index.tsx:136-138`).

---

## 5. Potential Risks & Hygiene Observations *(Strictly Separated from Confirmed Bugs)*

1. **`RISK-DB-001` (`refresh_tokens` retention):** `570` rows across `19` users (`438` revoked, `459` expired, `23` active) — verify scheduled cleanup job.
2. **`RISK-DB-002` (5 `fpc_id`-bearing tables without RLS):** `email_outbox`, `idempotent_job_executions`, `pii_rate_limit_events`, `user_fpc_memberships`, `user_tour_states` — confirm all are strictly auth-bootstrap/worker/user-scoped.
3. **`RISK-SEC-001` (Hardcoded dev credentials in source):** `HealthAndCatalogSecurityTests.cs:33-34` (local DB connection string) and `TsfAdminLoginPage.tsx:38-39` (properly `DEV`-gated).
4. **`RISK-DATA-001` (Expired pending records):** `2` expired pending `fpc_invitations` and `3` expired unused `two_factor_tokens`.
5. **`RISK-STATIC-001` (Static-only purchase audit items not yet live-reproduced):** `DEF-PP-01` (tax options date), `DEF-PP-05` (UTC vs IST purchase/settlement date), `DEF-PP-08` (settlement proof skips `FileUploadPolicy` magic-byte check).

---

## 6. Security, Auth & Performance Summary

- **Auth & Security Passed:** Full Login → 2FA (Mailpit) → Dashboard flow works cleanly; all 10 probed protected API routes return RFC 7235 `401`; all protected FE routes redirect cleanly without content flash; CORS rejects `https://evil.example.com`; `forgot-password` prevents account enumeration; security headers (`X-Correlation-ID`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) present; **forced PostgreSQL RLS verified live** (unscoped `fpc_app_user` saw 0 rows while authenticated FPC Admin saw real tenant data); `AuthorizationIntentAuditTests` confirmed `237` endpoints, `0` undeclared auth intents.
- **Note on Live Performance:** Zero blocking slow requests (`>1s`) observed post-auth; `/api/v1/auth/me` server-timing on login was `358.1ms`; `/api/v1/catalog/fpc-business-activities` was `11.7ms` warm (`0` DB cmds), `575ms` cold.

---

## 7. Prioritized Remediation Plan

1. **Immediate (High):**
   - Fix **`BUG-AUTH-001`** (`ResendTwoFactorAsync` unique `IdempotencyKey` per resend).
   - Fix **`BUG-TAX-001`** (`TaxCalculationHelper.ResolveSupplyType` canonical state codes + clean `CONC_SEED_*` + fix `igst=0` / `PADDY` + backfill `fpcs.state_code`).
   - Audit **`BUG-EMAIL-001`** (`TwoFactorOtp` `protected_payload` resilience).
2. **Next Sprint (Medium):**
   - Fix **`BUG-UI-002`** (desktop `1280px` table overflow & `/fpc/procurement` split pane).
   - Fix **`BUG-UI-003`** (Farmer Orders card clipping + fractional stock stepper/Add mismatch).
   - Fix **`BUG-FE-001`** (`FarmersPage` village filter debounce + passing Vitest `304/304`).
   - Fix **`BUG-TEST-001`** (`HealthAndCatalogSecurityTests` mock host DI).
3. **Polish (Low):**
   - Fix **`BUG-FE-003`** (`onBlur` layout-shift click swallow on `/verify-2fa` & `/login`), **`BUG-FE-004`** (`noValidate` on `PurchaseLineModal`), **`BUG-UI-004` / `BUG-UI-005`** (`/fpc/register` badge contrast, tab clipping, UUID flash), **`BUG-PERF-002`** (logo caching, duplicate approvals fetch, trailing `?`, double post-2FA `/me`), **`BUG-PERF-001`**, **`BUG-API-001`**, **`BUG-API-002`**, **`BUG-UI-001`**.
   - Optional follow-up: run **mutating E2E write tests** (create → approve → settle → GRN → farmer sale → cancel/write-off) and **two-tenant cross-FPC IDOR check** with explicit approval to create & clean up test records.

---

## 8. Overall FPC Admin Quality Assessment

The FPC Admin application has a **strong security, RLS, routing, and API architecture** — zero post-auth 4xx/5xx errors and zero console errors occurred across all 16 live-explored modules, and both our **Wave 3 backend-authoritative GST preview** and **Home Tour `/me` fix** verified cleanly live. Fixing the **3 High** (`BUG-AUTH-001`, `BUG-EMAIL-001`, `BUG-TAX-001`) and **4 Medium** (`BUG-UI-002`, `BUG-UI-003`, `BUG-FE-001`, `BUG-TEST-001`) defects will bring the application to a clean release candidate ready for a final mutating E2E write pass.

*Waiting for your approval before making any code or database fixes.*
