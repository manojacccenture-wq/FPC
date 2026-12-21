# Centralized Home Tour & Complete Feature-Level Interactive Walkthrough — Implementation Plan

- **Document Path:** `D:\Manoj_Space\projects\FPC\docs\implementation-plans\centralized-home-tour-and-feature-tour-implementation-plan.md`
- **Status:** Planning Only — Awaiting Explicit Approval (NO code, API, or DB changes made in this task)
- **Date:** 2026-12-19
- **Baseline:** Extends the already-implemented Level 1 Centralized Home Tour ([centralized-home-tour-implementation-plan.md](file:///D:/Manoj_Space/projects/FPC/docs/implementation-plans/centralized-home-tour-implementation-plan.md)). **Do NOT build a second tour engine.**
- **Scope:** Frontend (`D:\Manoj_Space\projects\FPC`), Backend (`D:\Manoj_Space\projects\FPC Backend`), Local PostgreSQL (`fpc_management_dev` — 98 tables). Zero production DB access.

---

## 1. Executive Summary

The FPC application already has a working **Level 1 Application Home Tour** built on a zero-dependency React 19 portal engine (`src/features/home-tour/`), backed by PostgreSQL (`user_tour_states`), 5 authenticated endpoints (`api/v1/user-tours`), and a `Header → Help` dropdown containing **Home Tour** and **Help & Support Desk**.

However, Level 1 only introduces the sidebar, navigation entries, and high-level modules. It does **not** teach non-technical or technical users how to actually use individual pages, tabs, forms, search/filter bars, pagination, modals, drawers, approvals, uploads, receipts, or cross-page business workflows.

This plan extends the **same single centralized tour engine** into a two-level, permission-aware training system:
1. **Level 1 — Application Home Tour:** First-login auto-start walkthrough covering shell, branding, sidebar search, navigation groups, active modules, workspace context, and Help menu.
2. **Level 2 — Feature Tours, Inner-Step Tours & Multi-Page Workflow Tours:** On-demand interactive guides launched from `Header → Help → Feature Tours` covering every **implemented** module, its pages, tabs, forms, sections, fields, modals, row actions, validations, and end-to-end business flows.

Key architectural principles:
- **One centralized engine**, extended cleanly with nested definitions, interaction modes, safe prerequisites, and permission filtering at **module, feature, action, and individual step** levels.
- **No duplicate tour engines** and **no floating tour launcher button** — everything launches from `Header → Help` (plus optional contextual replay links only if later approved).
- **100% grounded in verified code and DB state** — unfinished/planned modules (e.g., Supplier Profile extra tabs from Flow 05, Post-Registration Profile Editing, commented-out TSF pages) are explicitly marked as *Not Yet Implemented* and excluded from active tours until built.
- **Zero destructive side effects** — tours never auto-submit real registrations, orders, payments, reversals, or approvals.

---

## 2. Existing Centralized Home Tour Analysis

### 2.1 What Is Already Implemented (Verified)
| Layer | Artifact | Current Capability |
|---|---|---|
| **DB** | `public.user_tour_states` (`20261219052917_AddUserTourStates`, 0 rows) | Stores per-`(user_id, tour_id, fpc_scope_key)` state, `status` (`NotStarted`, `Completed`, `Skipped`), `tour_version`, `completed_version`, `skipped_version`, timestamps, `replay_count`, `last_step_id`, `xmin` concurrency token. |
| **Backend Domain** | `src/Fpc.Domain/Entities/UserTourState.cs` | Enum `UserTourStatus { NotStarted, Completed, Skipped }`, helper `BuildScopeKey(Guid? fpcId)` returning `"platform"` or `"fpc:{fpcId:D}"`. |
| **Backend Service** | `src/Fpc.Infrastructure/Features/UserTours/UserTourService.cs` | `GetAllForCurrentUserAsync`, `GetStatusAsync`, `MarkCompletedAsync`, `MarkSkippedAsync`, `RecordReplayAsync`. Enforces `_currentUserService.UserId` and active FPC membership check. Preserves original timestamps on replay; never downgrades completed same-version to skipped. |
| **Backend API** | `src/Fpc.Api/Controllers/V1/UserToursController.cs` | 5 endpoints under `api/v1/user-tours` decorated with `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`. Covered by `AuthorizationIntentAuditTests` (`Total=230, Permission=203, AuthOnly=10, Anonymous=17, Undeclared=0`). |
| **Frontend State/API** | `src/features/home-tour/api/userToursApi.ts`, `slices/tourSlice.ts`, `src/app/api/tagTypes.ts` (`TAG_TYPES.UserTour`), `src/shared/api/endpoints/userTours.endpoints.ts` | RTK Query CRUD for status/complete/skip/replay; Redux slice tracks `isOpen`, `tourId`, `tourVersion`, `currentStepIndex`, `mode`, `autoStartedKeys`, `replayRequestId`. |
| **Frontend Engine** | `src/features/home-tour/components/HomeTourController.tsx`, `TourOverlay.tsx` | Portal spotlight + viewport-clamped popover, progress bar, `Previous` / `Next` / `Finish Tour` / `Skip Tour` / `Close`, keyboard (`Esc`/`ArrowLeft`/`ArrowRight`), cross-route navigation, sidebar auto-expand, 2.5s target locator fallback, graceful API error handling. |
| **Frontend Configs** | `configs/fpcAdminHomeTour.ts` (17 steps), `configs/tsfAdminHomeTour.ts` (11 steps), `constants/tourCatalog.ts` | Role-based tour selection and step-level `anyPermissions` filtering. |
| **UI Integration** | `AppHeader.tsx`, `AppSidebar.tsx`, `AppLayout.tsx`, `src/styles/components/tour.css` | `Header → Help` dropdown (`Home Tour` + existing `Help & Support Desk` modal preserved); `data-tour` selectors on sidebar search, nav, footer, and nav links; `<HomeTourController />` mounted once in `AppLayout`. |
| **Tests** | `UserTourServiceTests.cs` (7 tests), `HomeTour.test.tsx` (7 tests) | Verified passing in Release/Vitest; ESLint clean; production frontend build passing. |

### 2.2 Gaps Between Existing Level 1 and Required Level 2
1. **Flat Catalog:** `TourCatalog` only holds `Record<'FpcAdmin' | 'TsfAdmin', TourDefinition>` — no registry for feature tours, nested sections, inner-step tours, or workflow tours.
2. **No `InProgress` State / Resume:** `UserTourStatus` and `ck_user_tour_states_status` only allow `NotStarted`, `Completed`, `Skipped`. Long multi-step feature tours cannot save mid-progress (`last_step_id` is saved only on skip/complete).
3. **No Bulk/Registry API:** Frontend queries one `tourId` at a time (`GET /api/v1/user-tours/{tourId}`). A `Help → Feature Tours` launcher needs all tour states for the active scope in a single call (`GET /api/v1/user-tours?fpcId=...` already exists as `GetMyTourStates` without `fpcId` scoping filter!).
4. **No Interactive / Pre-Action Step Hooks:** `HomeTourController` can navigate to a `route` and expand the sidebar, but cannot automatically switch tabs (`ProfileTabs`/`TabNav`), open an accordion/section, open a modal/drawer (or wait for the user to open it), or highlight dynamic table rows safely.
5. **No Prerequisite / Empty-State Strategy:** Parameterized routes (`/fpc/farmers/:id`, `/fpc/buyers/:buyerId`, `/fpc/procurement/purchase-orders/:poId`) require an existing record ID; the current engine has no prerequisite resolver or explanatory message when zero records exist.
6. **No Help Menu Sub-Hierarchy:** `AppHeader.tsx` only lists **Home Tour** and **Help & Support Desk**. No permission-filtered **Feature Tours** launcher exists.
7. **No Field-Level / Modal-Level `data-tour` Coverage:** Only `AppSidebar` and `AppHeader` currently have `data-tour` attributes. Feature pages, forms, tabs, modals, tables, and filters have none yet.
8. **Tour ID Validation / Naming:** `UserTourService` accepts alphanumeric/`-`/`_` up to 64 chars — already ready for structured IDs like `feat-farmers-add`, `wf-supplier-po-to-grn`, `inner-farmer-survey-sec-2`.
9. **Running Debug Server Note:** Visual Studio process `Fpc.Api (10112)` held the previous Debug DLLs during Level 1 verification; it must be restarted before live manual UI testing.

---

## 3. Complete Frontend Analysis

- **Framework & Tooling:** React 19.3.1, TypeScript, Vite 8.3.6, Tailwind CSS 4, Redux Toolkit 2.14.0, RTK Query, React Router 7.18.5, React Hook Form + Zod, Lucide Icons, Vitest 5.1.2, MSW 3.0.8.
- **Role-Based Layout Shells:**
  - `src/roles/fpc-admin/layout/FpcAdminLayout.tsx` → wraps `AppLayout`
  - `src/roles/tsf-admin/layout/TsfAdminLayout.tsx` → wraps `AppLayout`
  - `src/roles/farmer/layout/FarmerLayout.tsx` → minimal stub (no routes configured yet)
- **Feature Modules (16 folders under `src/features/`):** `auth`, `business-partners`, `farmer-purchases`, `farmer-surveys`, `farmers`, `fpc`, `home-tour`, `identity`, `locations`, `onboarding`, `procurement`, `sales`, `shareholders`, `stores`, `supplier-procurement`, `user`.
- **Reusable Shared UI (`src/shared/components/` — 56+ components):** `Button`, `Input`, `Select`, `Textarea`, `DatePicker`, `MultiSelect`, `Checkbox`, `Radio`, `Switch`, `FormField`, `Modal`, `ConfirmationModal`, `Table`, `RowActionsMenu`, `Pagination`, `TabNav`, `ProfileTabs`, `FilterPills`, `Card`, `StatCard`, `PageHeader`, `Badge`, `StatusBadge`, `Alert`, `ProgressBar`, `FileUpload`, `UploadQueueList`, `MoneyValue`, `AmountInWords`, `QuantityStepper`, `QuantityUnitField`, `StockAvailabilityLabel`, `ProductCard`, `CartPanel`, `SupplierSummaryCard`, `StoreSummaryCard`, `NumberedSectionCard`, `InfoStrip`, `TotalsCard`, `ReadOnlyLineTable`, `ReceiveQuantityTable`, `EntitySelect`, `WalletDeltaCards`, `BalanceSourceNote`, `OrganizationSwitcher`, `NetworkStatusBadge`, `PrintPortal`, `WizardStepper`.
- **Implication for Tour Anchors:** Adding an optional `dataTour?: string` prop on shared primitives (`TabNav`, `ProfileTabs`, `Pagination`, `FilterPills`, `ConfirmationModal`, `Modal`, `WizardStepper`) enables uniform tour targeting across dozens of screens with minimal per-page edits!
- **Guards (`src/shared/guards/`):**
  - `AuthGuard.tsx` — checks authentication.
  - `RoleGuard.tsx` — checks `state.auth.activeRole`.
  - `PermissionGuard.tsx` + `permissions.ts` (`hasAnyPermission`, `useHasPermission`) — checks `currentUser.permissions`.
  - **Gap:** In `src/roles/fpc-admin/routing/index.tsx`, only `supplier_procurement` and `farmer_sale` routes use `PermissionGuard`; all other FPC routes (`farmers`, `surveys`, `stores`, `buyers`, `suppliers`, `procurement`, `sales/orders/*`) use `<RoleGuard allowedRoles={['FpcAdmin']}>`.

---

## 4. Complete Backend Analysis

- **Stack:** ASP.NET Core .NET 10, C# 14, EF Core 10, Npgsql/PostgreSQL 18, HybridCache (Valkey/L1).
- **Controllers (25 total under `src/Fpc.Api/Controllers/V1/`):**
  `AuthController`, `BaseApiController`, `BusinessPartnersController`, `BuyersController`, `CatalogController`, `EmailVerificationController`, `FarmerDocumentsController`, `FarmerFinanceController`, `FarmerPurchasesController`, `FarmersController`, `FarmerSurveysController`, `FpcInvitationsController`, `FpcsController`, `IdentityController`, `LocationsController`, `MemberBankAccountsController`, `PersonsController`, `ProcurementController`, `SalesOrdersController`, `SalesProductSkusController`, `ShareholdersController`, `StoresController`, `SupplierProcurementController`, `SuppliersController`, `UserToursController`.
- **Security & Authorization Infrastructure:**
  - `PolicyNames.AuthenticatedOnly` (`"AuthenticatedOnly"`).
  - `RequirePermissionAttribute` + `PermissionAuthorizationPolicyProvider` + `PermissionAuthorizationHandler`.
  - `AuthorizationIntentAudit` enforces zero undeclared endpoints across all **230** endpoints (`203` Permission, `10` AuthenticatedOnly, `17` Anonymous, `0` Undeclared).
  - `PermissionAuthorizationHandler` verifies:
    1. Only `FpcAdmin` and `TsfAdmin` are enabled (`Permissions.IsAllowedRole`).
    2. `TsfAdmin` is explicitly **denied** (`403`) on all `IsFpcAdminOnlyPermission(...)` endpoints even when holding `tsf:all`.
    3. Claims are cross-checked against live PostgreSQL membership & canonical permissions when `IServiceScopeFactory` is available.
- **Reusability:** `UserTourService` and `UserToursController` already validate `UserId`, normalize `tourId`, authorize `fpcId` against `UserFpcMemberships`, and track `tourVersion` + `lastStepId`. Extending them avoids creating any duplicate persistence service.

---

## 5. Database Analysis (`fpc_management_dev`)

- **Total Tables:** `98` in `public` schema (including newly added `user_tour_states`, currently `0` rows).
- **Roles Table (`public.roles`) — 7 Rows (Actual DB State):**
  | Role Code | Name | `permissions_json` Count | Effective Access |
  |---|---|---|---|
  | `FpcAdmin` | FPC Administrator | **65** | Full tenant-scoped FPC permissions (incl. `pii:reveal`, mutations, approvals) |
  | `TsfAdmin` | Platform Administrator | **13** | `tsf:all`, `tsf:cross_tenant_read`, `tsf:manage_fpc`, + 10 read-only `*:view` permissions (`shareholder:view`, `store:view`, `partner:view`, `buyer:view`, `supplier:view`, `procurement:view`, `farmer_finance:view`, `sales:view`, `supplier_procurement:view`, `farmer_sale:view`) |
  | `Accountant` | Accountant | **0** | Denied (`403`) by `PermissionAuthorizationHandler` |
  | `BodMember` | Board of Directors Member | **0** | Denied (`403`) |
  | `Ceo` | Chief Executive Officer | **0** | Denied (`403`) |
  | `FarmerMember` | Farmer Shareholder | **0** | Denied (`403`) |
  | `FieldOfficer` | Field Officer | **0** | Denied (`403`) |
- **RLS Status (Verified via `pg_tables`):**
  - **RLS Enabled (`true`):** `stores`, `buyers`, `suppliers`, `farmers`, `sales_orders`, `farmer_purchases`, `purchase_orders` (tenant-scoped business tables).
  - **RLS Disabled (`false`):** `users`, `user_fpc_memberships`, `roles`, `fpcs`, `user_tour_states` (platform / cross-tenant or user-scoped tables isolated in service layer by `UserId` + membership checks).
- **Schema Notes on `user_tour_states`:**
  - Columns already present: `id`, `user_id`, `tour_id`, `fpc_id`, `fpc_scope_key`, `status`, `tour_version`, `completed_version`, `skipped_version`, `completed_at_utc`, `skipped_at_utc`, `last_replayed_at_utc`, `replay_count`, `last_step_id`, audit fields, `is_deleted`.
  - Unique filtered index: `ux_user_tour_states_user_tour_scope (user_id, tour_id, fpc_scope_key) WHERE is_deleted = false`.
  - Check constraint currently: `status IN ('NotStarted', 'Completed', 'Skipped')` → additive migration needed only if we add `'InProgress'` (and optionally `tour_kind` / `last_completed_step_index` if resume is approved).

---

## 6. Complete Route Inventory

### 6.1 Public / Auth / External Onboarding Routes (`src/app/router/index.tsx`)
| Route | Page | Tour Applicability |
|---|---|---|
| `/`, `/login` | `TsfAdminLoginPage` | Exclude (unauthenticated) |
| `/verify-2fa`, `/login/2fa` | `TwoFactorVerificationPage` | Exclude (pre-auth challenge) |
| `/forgot-password`, `/reset-password` | `ForgotPasswordPage`, `ResetPasswordPage` | Exclude (recovery flow) |
| `/onboard/register`, `/invite/register` | `FpcRegistrationPage` (public token wizard) | Optional standalone unauthenticated guide (out of scope for authenticated Home Tour) |

### 6.2 FPC Admin Routes (`src/roles/fpc-admin/routing/index.tsx`)
| Route | Component | Current Guard | Status |
|---|---|---|---|
| `/fpc/dashboard` | `FpcAdminDashboardPage` | `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active |
| `/fpc/register` | `FpcSelfRegistrationPage` | `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active |
| `/fpc/farmers` | `FarmersPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/farmers/:id` | `FarmerWizardPage` | `RoleGuard(['FpcAdmin'])` | Active (dynamic ID) |
| `/fpc/farmers/:id/acknowledgement` | `FarmerAcknowledgementPage` | `RoleGuard(['FpcAdmin'])` | Active (dynamic ID) |
| `/fpc/farmers/:farmerId/finance` | `FarmerFinancePage` | `RoleGuard(['FpcAdmin'])` | Active (5 tabs, dynamic ID) |
| `/fpc/surveys` | `SurveysPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/surveys/:surveyId` | `SurveyWizardPage` | `RoleGuard(['FpcAdmin'])` | Active (9 sections, dynamic ID) |
| `/fpc/shareholders` | `ShareholdersPage` | Layout `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active (TSF read-only) |
| `/fpc/shareholders/:id` | `ShareholderWizardPage` | Layout `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active (dynamic ID) |
| `/fpc/shareholders/:id/receipt` | `ShareholderReceiptPage` | Layout `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active (print doc) |
| `/fpc/shareholders/:id/certificate` | `ShareholderCertificatePage` | Layout `RoleGuard(['FpcAdmin','TsfAdmin'])` | Active (print doc) |
| `/fpc/stores` | `StoreManagementPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/stores/new`, `/fpc/stores/:storeId/edit` | `CreateStorePage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/stores/:storeId` | `StoreDetailsPage` | `RoleGuard(['FpcAdmin'])` | Active (dynamic ID) |
| `/fpc/buyers` | `BuyersPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/buyers/new`, `/fpc/buyers/:buyerId/edit` | `BuyerFormPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/buyers/:buyerId` | `BuyerProfilePage` | `RoleGuard(['FpcAdmin'])` | Active (5 tabs, dynamic ID) |
| `/fpc/suppliers` | `SuppliersPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/suppliers/new`, `/fpc/suppliers/:supplierId/edit` | `SupplierFormPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/suppliers/:supplierId` | `SupplierProfilePage` | `RoleGuard(['FpcAdmin'])` | Active (**Overview tab only**; Flow 05 extra tabs NOT built yet) |
| `/fpc/procurement` | `ProcurementApprovalsPage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/procurement/new` | `ProducePurchasePage` | `RoleGuard(['FpcAdmin'])` | Active (entry + review) |
| `/fpc/sales/orders/new` | `EnterProduceSalePage` | `RoleGuard(['FpcAdmin'])` | Active |
| `/fpc/sales/orders/:orderId/review` | `ReviewBuyerOrderPage` | `RoleGuard(['FpcAdmin'])` | Active (dynamic ID) |
| `/fpc/sales/orders/:orderId/document` | `SalesOrderDocumentPage` | `RoleGuard(['FpcAdmin'])` | Active (print doc) |
| `/fpc/procurement/input-catalogue` | `PurchaseCataloguePage` | `PermissionGuard(['supplier_procurement:view'])` | Active |
| `/fpc/procurement/input-catalogue/manage` | `ManageInputCataloguePage` | `PermissionGuard(['supplier_procurement:create'])` | Active |
| `/fpc/procurement/input-catalogue/checkout` | `PurchaseOrderCheckoutPage` | `PermissionGuard(['supplier_procurement:create'])` | Active |
| `/fpc/procurement/purchase-orders` | `PurchaseOrdersPage` | `PermissionGuard(['supplier_procurement:view'])` | Active |
| `/fpc/procurement/purchase-orders/:poId` | `PurchaseOrderDocumentPage` | `PermissionGuard(['supplier_procurement:view'])` | Active (dynamic ID) |
| `/fpc/procurement/farmer-orders` | `FarmerCataloguePage` | `PermissionGuard(['farmer_sale:view'])` | Active |
| `/fpc/procurement/farmer-orders/review` | `FarmerPurchaseReviewPage` | `PermissionGuard(['farmer_sale:create'])` | Active |
| `/fpc/procurement/farmer-orders/history` | `FarmerPurchaseHistoryPage` | `PermissionGuard(['farmer_sale:view'])` | Active |
| `/fpc/procurement/farmer-orders/manage` | `FarmerPricingAndApprovalsPage` | `PermissionGuard(['farmer_sale:view'])` | Active (3 tabs) |
| `/fpc/procurement/farmer-orders/reversals/:reversalId` | `FarmerReversalVoucherPage` | `PermissionGuard(['farmer_sale:view'])` | Active (dynamic ID) |
| `/fpc/procurement/farmer-orders/:id/confirmation` | `FarmerPurchaseConfirmationPage` | `PermissionGuard(['farmer_sale:view'])` | Active (dynamic ID) |

### 6.3 TSF Admin Routes (`src/roles/tsf-admin/routing/index.tsx`)
| Route | Component | Sidebar Active? | Tour Status |
|---|---|---|---|
| `/admin/onboard` | `OnboardNewFpcPage` | Yes | Active |
| `/admin/onboard/:id` | `FpcInviteDetailsPage` | Linked from Onboard | Active (dynamic ID) |
| `/admin/all-fpcs` | `AllFpcsPage` | Yes | Active |
| `/admin/pending-approvals` | `PendingApprovalsPage` | Yes | Active |
| `/admin/catalog` | `CatalogManagementPage` | Yes | Active (3 tabs: Commodities, Activities, Tax Configs) |
| `/admin/stores`, `/admin/stores/:storeId` | `StoreManagementPage` / `StoreDetailsPage` (`readOnly`) | Yes | Active (read-only) |
| `/admin/buyers`, `/admin/buyers/:buyerId` | `BuyersPage` / `BuyerProfilePage` (`readOnly`) | Yes | Active (read-only) |
| `/admin/suppliers`, `/admin/suppliers/:supplierId` | `SuppliersPage` / `SupplierProfilePage` (`readOnly`) | Yes | Active (read-only) |
| `/admin/dashboard`, `/admin/monitoring`, `/admin/network-data`, `/admin/analytics`, `/admin/gallery`, `/admin/administration` | Placeholder pages | **NO (commented out in `navigation.config.ts`)** | **Exclude from tours** |

---

## 7. Complete Feature Inventory (Actual UI Discovered)

### 7.1 Organization & Onboarding (`onboarding`, `fpc`, `dashboard`)
- **Dashboard (`FpcAdminDashboardPage`):** Enterprise header, approval status badge, conditional Deferred Registration progress banner (when not active), KPI cards (status, farmers, docs, bank), Company Statutory Overview, Onboarding Checklist (8 steps), `Edit Details` / `Open Registration Form`.
- **Self-Registration & Invitation Wizard (`FpcRegistrationForm` + `OnboardingStepper`):**
  1. `BASIC DETAILS` (`FpcBasicDetailsForm`)
  2. `LEGAL & REGISTRATION` (`FpcLegalRegistrationForm`)
  3. `FINANCIAL INFORMATION` (`FpcFinancialInformationForm`)
  4. `BOARD & DIRECTORS` (`FpcBoardOfDirectorsForm` + `DirectorIdentityDocuments`)
  5. `LOGO & DOCUMENTS` (`FpcLogoDocumentsForm` + `DocumentVersionHistoryModal`)
  6. `ADDRESS & LOCATION` (`FpcAddressLocationForm` + `CoordinateLocationControl`)
  7. `BUSINESS ACTIVITIES` (`FpcBusinessActivitiesForm`)
  8. `FINAL REVIEW` (`FpcFinalReviewForm` + `ValidationErrorSummary`)
- **Important Status Check:** Post-registration *direct profile maintenance* (separate edit workflow per `OQ-FPC-01`–`10`) is **still in planning** and NOT yet built. Current editing navigates into the existing `/fpc/register` wizard.

### 7.2 Farmers (`farmers`) & Baseline Surveys (`farmer-surveys`)
- **Farmers Listing (`FarmersPage` / `FarmersTableCard`):** Search, filters, pagination, row actions (view/edit/finance/delete), `FarmerDeletionModals`, Add Farmer CTA.
- **Farmer Registration Wizard (`FarmerWizardPage` / `FarmerRegistrationForm`):**
  - Step 1: `PROFILE & CONTACT` (`FarmerProfileStepForm`, `FarmerPhotoUpload`, inline `FarmerBankKycStep` — *note: Bank & KYC lives inside Step 1, NOT as a separate step*)
  - Step 2: `BASELINE SURVEY` (`FarmerBaselineStepForm` reusing the 9-section survey engine!)
  - Step 3: `REVIEW & SUBMIT` (`FarmerReviewStep`, `FarmerWizardFooter`)
  - Submission output: `FarmerAcknowledgementPage` (`FarmerAcknowledgmentSheet`, `FarmerRegistrationDocument`, `PrintPortal`).
- **Farmer Financial Profile (`FarmerFinancePage` — 5 Tabs):**
  - `Profile` (`FarmerProfileOverviewTab`)
  - `Transactions` (`FarmerTransactionsTab`)
  - `Account ledger` (`FarmerLedgerTab`)
  - `Withdrawals` (`FarmerWithdrawalsTab`, `FarmerWithdrawalModals` — new request, reject, mark paid with UTR)
  - `Bank accounts` (`FarmerBankAccountsTab`, `MemberBankAccountsSection`)
- **Standalone Baseline Surveys (`SurveysPage` / `SurveyWizardPage`):**
  - `SurveysTableCard`, `CreateSurveyDraftModal`, `SurveyComparisonCard`.
  - 9 inner sections (`SURVEY_SECTIONS`): `sec-1` Profile & Geography (uses `LgdStateDistrictFields` & `VillageInfiniteSelect`), `sec-2` Land Holding & Irrigation, `sec-3` Crop Cultivation, `sec-4` Livestock & Poultry, `sec-5` Plantation & Horticulture, `sec-6` Pond & Fish Farming, `sec-7` Allied Activities, `sec-8` Agroforestry & Forest Produce NTFP, `sec-9` Dairy & Milk Production.

### 7.3 Shareholders (`shareholders`)
- **Listing (`ShareholdersPage` / `ShareholdersTableCard`):** Search, filters, pagination, `ShareholderPolicyModal`, `ShareholderActionModals`, row actions (edit, receipt, certificate).
- **Wizard (`ShareholderWizardPage` / `ShareholderRegistrationForm`):** `ShareholderPersonalStepForm`, `ShareholderAddressStepForm`, `ShareholderBankStepForm`, `ShareholderCapitalStepForm`, `ShareholderReviewStep`.
- **Documents:** `ShareholderReceiptPage` (`ShareholderReceiptDocument` / `ShareholderReceiptSheet`), `ShareholderCertificatePage` (`ShareholderCertificateDocument`).

### 7.4 Store Management (`stores`)
- **Listing (`StoreManagementPage`):** `StoreStatsCards`, `StoresFilterBar`, `StoresTableCard`, `StoreAnalyticsRow`, pagination.
- **Create / Edit (`CreateStorePage` / `StoreForm`):** Store metadata, address/location, manager, capacity.
- **Details (`StoreDetailsPage`):** `StoreDetailsCards`, `StoreAcknowledgementDocument`.

### 7.5 Buyers & Suppliers (`business-partners`)
- **Shared Form Components:** `PartnerExistingLookupBanner`, `PartnerIdentityFields`, `PartnerBankFields`, `PartnerListingTable`, `PartnerProfileLayout`, `PartnerRevealModal` (PII reveal requiring `pii:reveal`).
- **Buyers (`BuyersPage`, `BuyerFormPage`, `BuyerProfilePage`):**
  - 5 implemented tabs: `Overview` (`BuyerOverviewTab`), `Transactions` (`BuyerTransactionsTab`), `Account ledger` (`BuyerLedgerTab` + `BuyerLedgerFilterBar` + `BuyerLedgerTable`), `Outstanding dues` (`BuyerOutstandingDuesTab`), `Account statement` (`BuyerAccountStatementTab`), plus `BuyerPaymentModal`.
- **Suppliers (`SuppliersPage`, `SupplierFormPage`, `SupplierProfilePage`):**
  - Currently **only `SupplierOverviewTab`** + `SupplierQuickViewModal` are implemented (Flow 05 tabs — Transactions, Ledger, Bank Account, Account Statement — are *not yet implemented*).

### 7.6 Produce Purchase — Flow 01 (`procurement`)
- **Approvals / Vouchers Hub (`ProcurementApprovalsPage`):** Filter bar, voucher table, `VoucherDetailsPanel`, `RejectVoucherModal`, `SettleVoucherModal`, receipt view (`PurchaseReceiptCard`).
- **New Purchase (`ProducePurchasePage`):** `ProcurementStepTabs` (`ProducePurchaseEntryStep` with `PurchaseLineModal`, `ProducePurchaseReviewStep`), submission & receipt preview.
- **Connected Farmer Finance:** Links directly to `/fpc/farmers/:farmerId/finance` (already inventoried in §7.2).

### 7.7 Buyer Buy Commodity — Flow 02 (`sales`)
- **Entry (`EnterProduceSalePage`):** `SalesOrderDetailsCard`, `SalesOrderItemsCard` (line add/edit/delete, qty/unit, GST preview), `SalesOrderTotalsCard`. (Buyer Order Reference is backend auto-generated — NO manual input field!)
- **Review (`ReviewBuyerOrderPage`):** `BuyerOrderDetailsCard`, `ReviewOrderItemsCard`, `ReviewOrderWarnings` (credit limit / stock reservation warnings).
- **Document (`SalesOrderDocumentPage`):** `SalesOrderDocument` (print/view).

### 7.8 Order Stock from Supplier — Flow 03 (`supplier-procurement`)
- **Product Catalogue & Cart (`PurchaseCataloguePage`):** `CatalogueFilters` (search + category pills), `CatalogueGrid`, cart sidebar (`CartPanel`), checkout CTA.
- **Manage Input Catalogue (`ManageInputCataloguePage`):** `InputProductFormModal` (linked to Global Commodity ID; auto-generated SKU `INP-YYYY-NNNN` read-only; tracking flags `IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked`), `LinkSupplierModal` (supplier-specific price/availability).
- **Checkout (`PurchaseOrderCheckoutPage`):** `CheckoutProductsTable`, supplier/store selection, centralized GST breakdown (CGST/SGST vs IGST or 0% unconfigured warning), PO submit.
- **Purchase Orders Hub (`PurchaseOrdersPage`):** Workspace tabs, `PurchaseOrderSummaryCards`, `FilterPills`, search, `PurchaseOrderTable`, `ConfirmationModal` (cancel), **`ReceiveGoodsModal` + `BatchReceiptLineCard`** (actual received/accepted/rejected/damaged quantities + supplier batch number/expiry/mfg date capture at GRN time!).
- **PO Document (`PurchaseOrderDocumentPage`):** `PurchaseOrderDocument` (printable PO + GRN info).

### 7.9 Farmer Order Products — Flow 04 (`farmer-purchases`)
- **Catalogue & Cart (`FarmerCataloguePage`):** `CatalogueFilters`, `FarmerCatalogueGrid`, `FarmerCartPanel` (store stock, batch-aware availability, farmer pricing).
- **Review (`FarmerPurchaseReviewPage`):** `IssueDetailsCard`, `ReviewItemsTable`, `PaymentMethodCard`.
- **Confirmation (`FarmerPurchaseConfirmationPage`):** `FarmerPurchaseDocument`.
- **History & Reversals (`FarmerPurchaseHistoryPage`, `FarmerReversalVoucherPage`):** `FarmerPurchaseTable`, `CancelFarmerPurchaseModal`, `ConfirmRefundModal`, `FarmerReversalVoucherDocument`.
- **Pricing, Approvals & Batches (`FarmerPricingAndApprovalsPage` — 3 tabs):**
  - `pricing` (`FarmerPricingModal`)
  - `approvals` (`ProductApprovalModal`, `ApprovalHistoryModal`)
  - `batches` (`StoreBatchIntakeModal`)

### 7.10 TSF Admin Active Modules (`src/roles/tsf-admin/features/`)
- **Onboard New FPC (`OnboardNewFpcPage`, `FpcInviteDetailsPage`):** `InviteFpcModal`, invitation tracking, resend/revoke actions.
- **All FPCs (`AllFpcsPage`):** Listing, search/filter, `FpcStatusBadge`, `registrationProgress`, enter workspace.
- **Pending Approvals (`PendingApprovalsPage`):** Review queue, dossier inspection, approve/reject.
- **Master Catalog (`CatalogManagementPage` — 3 tabs):** `Commodities` tab (sector filter, add/edit modal), `Business Activities` tab, `Tax Configs` tab (`TaxConfigsTab` + `TaxConfigModal` for separate CGST/SGST/IGST rates).
- **Read-Only Oversight:** `/admin/stores`, `/admin/buyers`, `/admin/suppliers` (reusing FPC listing/profile pages with `readOnly={true}`).

### 7.11 Authentication & Shared Utilities (`auth`, `user`, `identity`, `locations`)
- `ChangePasswordModal` (forced password change blocks auto-start tour until completed).
- `OrganizationSwitcher` in sidebar header (switching active FPC changes `fpc_scope_key` and tour eligibility!).
- `NetworkStatusBadge` (offline/online status in header).

---

## 8. User Role and Permission Inventory

- **Canonical Backend Permissions (`Permissions.cs` — 68 constants across 16 groups):**
  - `tsf:*`: `tsf:all`, `tsf:cross_tenant_read`, `tsf:manage_fpc`
  - `fpc:*`: `fpc:read`, `fpc:update`, `fpc:manage_users`
  - `farmer:*`: `view`, `create`, `update`, `delete`, `approve`
  - `survey:*`: `view`, `create`, `update`, `delete`, `approve`
  - `shareholder:*`: `view`, `create`, `update`, `delete`, `approve`, `verify_payment`
  - `pii:reveal`, `bank_account:*` (`view`, `manage`), `farmer_document:*` (`view`, `upload`, `delete`), `identity:*` (`resolve`, `confirm`), `sync:*` (`offline_upload`, `offline_download`)
  - `store:*` (`view`, `create`, `update`, `delete`)
  - `partner:*` (`view`, `create`, `update`, `delete`)
  - `buyer:*` (`view`, `create`, `update`, `delete`, `payment:record`)
  - `supplier:*` (`view`, `create`, `update`, `delete`)
  - `procurement:*` (`view`, `create`, `update`, `submit`, `approve`, `settle`)
  - `farmer_finance:*` (`view`, `withdraw`, `approve_withdrawal`)
  - `sales:*` (`view`, `create`, `submit`, `sku:manage`)
  - `supplier_procurement:*` (`view`, `create`, `receive`)
  - `farmer_sale:*` (`view`, `create`, `cancel`, `manage_pricing`, `approve_product`)
- **Live Membership Evaluation:**
  - `TsfAdmin` holds `13` permissions (read-only across operational views; **explicitly blocked** from `IsFpcAdminOnlyPermission` even with `tsf:all`).
  - `FpcAdmin` holds `65` permissions within the active `fpcId`.
  - Future roles (`Accountant`, `Ceo`, `BodMember`, `FieldOfficer`, `FarmerMember`) currently hold `0` permissions; because the tour system evaluates **permission codes** (not just role names), any future role granted permissions will automatically see exactly the matching tours and steps!

---

## 9. Home Tour Architecture (Level 1 — Keep & Refine)

- Retain `fpc-admin-home` (v1) and `tsf-admin-home` (v1) as the **Level 1 Application Home Tours**.
- Keep first-login auto-start strictly gated on:
  `isAuthenticated && isInitialized && currentUser?.userId && !mustChangePassword && homeTour.shouldAutoStart && !sessionAutoStarted`.
- Refine the final step of both Home Tours to mention **Help → Feature Tours** so users immediately know where to launch step-by-step feature training anytime.
- Completing or skipping the Home Tour **never** marks any Feature Tour or Workflow Tour as completed/skipped.

---

## 10. Feature Tour Architecture (Level 2)

Extend `src/features/home-tour/types/tour.types.ts` with a **unified `TourDefinition`** registered in a centralized `tourRegistry.ts`:

```ts
export type TourKind = 'home' | 'module' | 'feature' | 'inner' | 'workflow';

export type TourInteractionMode =
  | 'info'              // Read explanation & click Next
  | 'navigate'          // Engine navigates to route automatically
  | 'auto-open-tab'     // Engine triggers tab selector click before highlighting
  | 'wait-for-click'    // Highlights control & waits for user click OR Next
  | 'wait-for-modal'    // Waits until modal/drawer selector mounts (with fallback)
  | 'safe-demo';        // Explains form/submit action without submitting real data

export interface TourPrerequisite {
  kind: 'existing-record';
  entity: 'farmer' | 'survey' | 'shareholder' | 'store' | 'buyer' | 'supplier' | 'purchase-order' | 'sales-order' | 'farmer-purchase';
  emptyStateMessage: string;
  createTourId?: string;
}

export interface TourDefinition {
  id: string;                       // e.g. 'feat-buyers-profile'
  kind: TourKind;                   // 'home' | 'module' | 'feature' | 'inner' | 'workflow'
  moduleId: string;                 // e.g. 'buyers', 'farmers', 'supplier-procurement'
  moduleLabel: string;              // Display group under Help -> Feature Tours
  title: string;
  summary: string;                  // 1-line description in Help menu
  version: number;                  // Bump to re-surface updates
  order: number;                    // Sort order within module
  allowedRoles?: Array<'FpcAdmin' | 'TsfAdmin'>;
  anyPermissions?: string[];        // Tour-level gate (OR)
  allPermissions?: string[];        // Tour-level gate (AND)
  readOnlyVariant?: boolean;        // True for TSF read-only oversight tours
  parentTourId?: string;            // Links feature/inner tour to parent module tour
  prerequisite?: TourPrerequisite;
  defaultRoute: string;
  steps: TourStep[];
  estimatedMinutes?: number;
}
```

Each feature folder exports its strongly typed tour module file under `src/features/home-tour/configs/features/*.tours.ts` (e.g., `farmers.tours.ts`, `supplierProcurement.tours.ts`) and registers in `tourRegistry.ts`. Zero giant monolith component!

---

## 11. Inner-Step Tour Architecture

### 11.1 Conceptual Hierarchy Mapped to Engine
```text
Home Tour (Level 1: fpc-admin-home / tsf-admin-home)
└── Module Tour (e.g., mod-farmers: listing, search, filters, pagination, actions)
    ├── Feature Tour (e.g., feat-farmers-add: open Add Farmer → Step 1 → Step 2 → Step 3 → Ack)
    │   └── Inner-Step Tour (e.g., inner-farmer-profile-step: personal → contact → address → bank/KYC)
    │       └── Inner-Step Tour (e.g., inner-survey-sections: sec-1 .. sec-9)
    └── Feature Tour (e.g., feat-farmer-finance: 5 tabs + withdrawal request modal)
```

### 11.2 How Inner-Step Chaining Works
- Every `TourStep` may optionally declare:
  - `childTourId?: string` — renders a secondary button **"Explore this section"** inside the popover so users can dive into a nested inner-step tour and return cleanly to the parent step when finished/exited!
  - `groupLabel?: string` — displays compact breadcrumb inside the popover (e.g., `Farmers › Add Farmer › Bank & KYC`).
  - `actionType?: 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'upload' | 'reveal-pii' | 'submit'` — powers action-level permission filtering AND read-only explanations!
  - `tabSelector?: string` / `accordionSelector?: string` — engine activates the tab/accordion before polling for `targetSelector`.
  - `when?: (ctx: TourEvaluationContext) => boolean` — conditional visibility (e.g., show Deferred Registration banner step only when FPC status is not `Active`; show Batch Number step only when `isBatchTracked === true`).
  - `optional?: boolean` — silently skips when element doesn't apply instead of showing a "not found" fallback.
  - `isSafeMutationBoundary?: boolean` — displays a clear green/amber safety note: *"Tour stops before submitting real data. Click Finish or close the tour to submit when you're ready."*

---

## 12. Permission-Based Tour Visibility (3-Level Enforcement)

A single centralized evaluator `evaluateToursForUser(tours, context)` runs whenever `currentUser`, `activeRole`, `activeFpcId`, or `currentUser.permissions` changes:

1. **Module / Tour Level:** A tour appears in `Header → Help → Feature Tours` ONLY if:
   - `allowedRoles` matches `activeRole` (when specified), AND
   - User satisfies `anyPermissions` / `allPermissions`, AND
   - After step filtering, at least **1 visible step** remains.
2. **Action Level:** Each step declares its `requiredPermissions` (e.g., `farmer:create`, `buyer:payment:record`, `supplier_procurement:receive`, `farmer_sale:manage_pricing`, `farmer_sale:approve_product`, `pii:reveal`).
   - Example: A **view-only** user (`buyer:view` without `buyer:create` or `buyer:payment:record`) sees `Buyers` listing, search, filters, and Buyer Profile tabs, **but NOT** the `Add Buyer`, `Edit Buyer`, or `Record Payment` steps!
3. **Individual Step Level + `TsfAdmin` Hard Block:** Mirror backend `Permissions.IsFpcAdminOnlyPermission` in `tourPermissions.ts` so `TsfAdmin` **never** sees Farmer, Survey, Bank Account, Document Upload, PII Reveal, or Shareholder mutation steps—even if `tsf:all` is present in claims.
4. **Dynamic Changes:** Because visibility is derived purely from `state.auth.currentUser.permissions` (zero persisted "allowed tours" cache), gaining a permission instantly unlocks the tour in `Help → Feature Tours`, and losing a permission instantly hides it and closes any active step if permissions change on token refresh/workspace switch.
5. **Alignment Recommendation (No Code Yet):** Consider replacing `<RoleGuard allowedRoles={['FpcAdmin']}>` on FPC routes (`farmers`, `surveys`, `stores`, `buyers`, `suppliers`, `procurement`, `sales/orders/*`) with `<PermissionGuard>` in a separate approved task so frontend route guards match backend permissions 1-to-1.

---

## 13. FPC Admin Tour Structure

Grouped under `Header → Help → Feature Tours` in exact sidebar order:
1. **Organization:** `mod-org-overview`, `feat-org-registration` (8 inner steps: `basic`, `legal`, `financial`, `board`, `documents`, `address`, `business`, `review`).
2. **Farmers:** `mod-farmers`, `feat-farmers-add` (chains `inner-farmer-step-1`, `inner-survey-9-sections`, `inner-farmer-review`), `feat-farmer-finance` (5 tabs + withdrawal request).
3. **Baseline Surveys:** `mod-surveys`, `feat-survey-workspace` (`sec-1`–`sec-9`, comparison card).
4. **Shareholders:** `mod-shareholders`, `feat-shareholders-add` (personal, address, bank, capital, review, receipt/certificate).
5. **Store Management:** `mod-stores`, `feat-stores-create`, `feat-store-details`.
6. **Buyers:** `mod-buyers`, `feat-buyers-add`, `feat-buyer-profile` (5 tabs + payment modal).
7. **Suppliers:** `mod-suppliers`, `feat-suppliers-add`, `feat-supplier-profile` (Overview + Quick View only; mark extra tabs *planned*).
8. **Produce Purchase (Flow 01):** `mod-procurement`, `feat-procurement-entry`, `feat-procurement-approval-settle`, `wf-farmer-produce-to-payout`.
9. **Buyer Buy Commodity (Flow 02):** `feat-sales-order-entry`, `feat-sales-order-review`, `wf-buyer-sale-lifecycle`.
10. **Order Stock from Supplier (Flow 03):** `mod-supplier-procurement`, `feat-input-catalogue-manage`, `feat-supplier-po-create`, `feat-goods-receipt-batches`, `wf-supplier-po-to-grn`.
11. **Farmer Order Products (Flow 04):** `mod-farmer-orders`, `feat-farmer-pricing-approvals`, `feat-farmer-order-checkout`, `feat-farmer-order-reversal`, `wf-farmer-input-order`.

---

## 14. TSF Admin Tour Structure

Dedicated `TsfAdmin` experience using read-only/oversight tours only (zero commented-out routes, zero FPC-only mutations):
1. **Home Tour:** `tsf-admin-home` (already active; 11 steps).
2. **FPC Management:** `mod-tsf-all-fpcs`, `feat-tsf-onboard-fpc` (invite modal, resend/revoke), `feat-tsf-pending-approvals` (dossier inspection & approve/reject safety boundary).
3. **Master Catalog & GST:** `mod-tsf-catalog`, `feat-tsf-commodities-activities`, `feat-tsf-gst-tax-config` (CGST/SGST/IGST effective dates & overlap rules).
4. **Network Oversight (Read-Only):** `feat-tsf-stores-readonly`, `feat-tsf-buyers-readonly`, `feat-tsf-suppliers-readonly`.

---

## 15. Feature-by-Feature Tour Coverage Matrix

| Module | Page Tour | Inner-Step Tour | Workflow Tour | Permission Verified | Current Support |
|---|---|---|---|---|---|
| **Organization & Dashboard** | `mod-org-overview` (Dashboard) | `feat-org-registration` (8 wizard steps + Director Docs + Doc Version History) | Onboarding to Active Approval | `fpc:read`, `fpc:update` (Note: route uses `RoleGuard`) | Level 1 only (Post-reg edit **not built**) |
| **Farmers** | `mod-farmers` (listing/search/filters/pagination/delete) | `feat-farmers-add` (3 steps + inline Bank/KYC + Photo) + `feat-farmer-finance` (5 tabs + withdrawal modals) | `wf-farmer-registration-to-ack` | `farmer:*`, `farmer_finance:*`, `bank_account:*`, `farmer_document:*`, `pii:reveal` | Level 1 nav step only |
| **Baseline Surveys** | `mod-surveys` (listing/create draft/comparison) | `feat-survey-workspace` (`sec-1`–`sec-9` LGD/land/crops/livestock/orchard/pond/allied/NTFP/dairy) | Linked from Farmer Step 2 | `survey:*` | Level 1 nav step only |
| **Shareholders** | `mod-shareholders` (listing/policy/modals) | `feat-shareholders-add` (personal, address, bank, capital, review, receipt, certificate) | Registration to Certificate | `shareholder:*` (TSF read-only `shareholder:view`) | Level 1 nav step only |
| **Store Management** | `mod-stores` (stats/filters/analytics/table) | `feat-stores-create`, `feat-store-details` (acknowledgement doc) | Connected to PO/GRN/Sales/Farmer Orders | `store:*` (TSF read-only `store:view`) | Level 1 nav step only |
| **Buyers** | `mod-buyers` (listing/search/filters/pagination) | `feat-buyers-add` (identity/bank/lookup) + `feat-buyer-profile` (5 tabs + payment modal + PII reveal) | Connected to Sales Orders | `buyer:*`, `buyer:payment:record`, `pii:reveal` | Level 1 nav step only |
| **Suppliers** | `mod-suppliers` (listing/search/filters/pagination) | `feat-suppliers-add` + `feat-supplier-profile` (Overview + Quick View **only**) | Connected to PO/GRN | `supplier:*`, `pii:reveal` | Level 1 nav step only (**Flow 05 extra tabs not built**) |
| **Produce Purchase (Flow 01)** | `mod-procurement` (approvals/voucher details/filters) | `feat-procurement-entry` (line modal + review + receipt) + `feat-procurement-approval-settle` (reject/settle modals) | `wf-farmer-produce-to-payout` (Entry → Approval → Settlement → Farmer Ledger/Withdrawal) | `procurement:*`, `farmer_finance:*` | Level 1 nav step only |
| **Buyer Buy Commodity (Flow 02)** | `feat-sales-order-entry` (details/items/totals cards) | `feat-sales-order-review` (warnings/credit/stock reservation) + `SalesOrderDocument` | `wf-buyer-sale-lifecycle` (Order → Review → Auto SO/BOR → Document → Buyer Profile) | `sales:*` | Level 1 nav step only |
| **Order Stock from Supplier (Flow 03)** | `mod-supplier-procurement` (catalogue/cart/PO hub) | `feat-input-catalogue-manage` (auto SKU + tracking flags + link supplier), `feat-supplier-po-create` (GST preview), `feat-goods-receipt-batches` (accepted/rejected/damaged + batch/expiry/mfg) | `wf-supplier-po-to-grn` (Catalogue → Link Supplier → PO → GST → Submit → Receive Goods & Batches → Stock) | `supplier_procurement:*` | Level 1 nav step only |
| **Farmer Order Products (Flow 04)** | `mod-farmer-orders` (catalogue/filters/cart/history) | `feat-farmer-pricing-approvals` (3 tabs + 4 modals), `feat-farmer-order-review`, `feat-farmer-order-reversal` (cancel/refund) | `wf-farmer-input-order` (Batch Stock → Price → Approve → Farmer Order → Confirmation / Reversal) | `farmer_sale:*` | Level 1 nav step only |
| **TSF FPC Management** | `mod-tsf-all-fpcs`, `feat-tsf-onboard-fpc` | `InviteFpcModal`, `FpcInviteDetailsPage`, `PendingApprovalsPage` | `wf-tsf-onboard-to-approval` | `tsf:manage_fpc`, `tsf:cross_tenant_read` | Level 1 nav step only |
| **TSF Master Catalog & GST** | `mod-tsf-catalog` (3 tabs) | `feat-tsf-commodities-activities`, `feat-tsf-gst-tax-config` (`TaxConfigModal` CGST/SGST/IGST) | Connects to Flow 02 & Flow 03 GST resolution | `tsf:all` | Level 1 nav step only |
| **TSF Read-Only Oversight** | `/admin/stores`, `/admin/buyers`, `/admin/suppliers` | Read-only profile inspection | Cross-tenant oversight | `store:view`, `buyer:view`, `supplier:view` | Level 1 nav step only |
| **TSF Inactive Modules** | `/admin/dashboard`, `monitoring`, `network-data`, `analytics`, `gallery`, `administration` | None | None | N/A (commented out in sidebar) | **Excluded (not active)** |

---

## 16. Form-Level and Section-Level Walkthrough Details

Every form inner-step tour MUST follow these non-technical content standards (no "Click here to continue"):
- **What & Why:** Plain-language purpose (e.g., *"Enter the supplier's 15-character GSTIN so the system automatically determines intra-state CGST+SGST vs inter-state IGST."*).
- **Mandatory vs Optional & Format:** Explicit badge/hint (e.g., *Mandatory · 10-digit mobile number*, *Optional · PDF/JPG up to file limit*).
- **Dependent Fields:** Call out cascading logic (e.g., *Selecting State loads matching Districts in LGD fields; selecting a Global Commodity links centralized GST rates*).
- **Validation & Error Recovery:** Explain inline Zod/API errors and `ValidationErrorSummary` behavior.
- **Upload Requirements:** Explain `DocumentVersionHistoryModal`, accepted types, and version history retention.
- **Safe Stop Before Submission:** Highlight `Save Draft` vs `Submit` clearly and mark final submit steps `isSafeMutationBoundary: true`.

Table inner-step tours explain: **column meanings**, **search bar**, **status/filter pills**, **default descending sort order** (latest updated first), **pagination controls**, **row action menu**, and **status badge colors**.

Modal/drawer inner-step tours explain: **why it opened**, **each input field**, **confirm vs cancel buttons**, **impact on stock/ledger/status**, and **how to close safely without changes**.

---

## 17. Workflow-Level Tours (Cross-Page Business Processes)

| Workflow ID | Pages Traversed | Key Business Connection Explained | Safety Rule |
|---|---|---|---|
| `wf-tsf-onboard-to-approval` | `/admin/onboard` → `/admin/onboard/:id` → `/admin/pending-approvals` → `/admin/all-fpcs` | Invite FPC Admin → track email invite → review submitted 8-step dossier → approve to activate | Stops before clicking Approve/Reject/Revoke |
| `wf-farmer-registration-to-ack` | `/fpc/farmers` → `/fpc/farmers/:id` (Steps 1–3) → `/fpc/farmers/:id/acknowledgement` | Profile & Bank/KYC + 9-section Baseline Survey → Review → Acknowledgement & Print | Never submits real farmer |
| `wf-farmer-produce-to-payout` | `/fpc/procurement/new` → `/fpc/procurement` → `/fpc/farmers/:farmerId/finance` | Enter produce voucher → review & submit → approve → settle → Farmer Ledger & Withdrawal | Stops before Submit/Approve/Settle/Pay |
| `wf-buyer-sale-lifecycle` | `/fpc/sales/orders/new` → `/fpc/sales/orders/:orderId/review` → `/document` → `/fpc/buyers/:buyerId` | Auto-generated `BOR`/`SO`, stock reservation, GST, credit warning → Buyer Ledger/Dues | Uses existing order or explains prerequisite |
| `wf-supplier-po-to-grn` | `/fpc/procurement/input-catalogue/manage` → `/input-catalogue` → `/checkout` → `/purchase-orders` → `ReceiveGoodsModal` → `/purchase-orders/:poId` | Global Commodity + auto SKU + link supplier → cart → PO w/ GST → GRN accepted/rejected/damaged + **supplier batch/expiry/mfg capture** → inventory inward | Stops before PO Submit & Confirm GRN |
| `wf-farmer-input-order` | `/fpc/procurement/farmer-orders/manage` (batches/pricing/approvals) → `/farmer-orders` → `/review` → `/confirmation` → `/history` | Store batch intake → farmer price → product approval → farmer checkout → document / reversal | Stops before Confirm Order/Cancel/Refund |

---

## 18. Cross-Route Navigation & Target Orchestration

Extend `HomeTourController.tsx` with a deterministic **step transition pipeline**:
1. **Permission check** — skip step automatically if user lacks permission.
2. **Condition check** — skip if `when(ctx)` returns `false` or `optional` target doesn't exist.
3. **Prerequisite check** — for parameterized routes (`:id`, `:buyerId`, `:poId`), resolve first accessible record ID from RTK cache/lightweight lookup; if **none exists**, display centered prerequisite card with message (e.g., *"No supplier purchase orders exist yet. Start 'Create Purchase Order' first."*) and optional button to jump to `createTourId`.
4. **Sidebar auto-expand** — expand desktop sidebar & matching accordion if `requiresExpandedSidebar`.
5. **Route navigation** — `navigate(resolvedRoute)` if different from `location.pathname`.
6. **Tab/Accordion activation** — click `tabSelector` if provided and not already selected.
7. **Target locator** — poll `document.querySelector(selector)` up to `2500ms` (4000ms for lazy-loaded routes or modals); `scrollIntoView({ block: 'center', inline: 'nearest' })`.
8. **Graceful fallback** — if still missing, center popover with helpful `fallbackMessage`; never freeze, loop, or block app interaction.

---

## 19. Help Button Integration (No Floating Button)

Preserve existing `Header → Help` button and existing `Help & Support Desk` modal inside `AppHeader.tsx`. Extend the dropdown menu cleanly:

```text
Help (existing header button)
├── Home Tour                        (replays Level 1 Home Tour)
├── Feature Tours  ▸                 (expandable/nested panel — dynamically permission-filtered!)
│   ├── Organization                 (shows status pill: Completed / In Progress / Skipped / New)
│   ├── Farmers
│   ├── Baseline Surveys
│   ├── Shareholders
│   ├── Store Management
│   ├── Buyers
│   ├── Suppliers
│   ├── Produce Purchase
│   ├── Buyer Buy Commodity
│   ├── Order Stock from Supplier
│   └── Farmer Order Products
│   (For TSF Admin: FPC Management, Master Catalog & GST, Network Oversight)
└── Help & Support Desk              (existing modal preserved 100% unchanged)
```

- Users can start **any** authorized Feature Tour or Workflow Tour immediately without finishing the Home Tour first.
- Clicking a module group shows its individual Feature / Inner-Step / Workflow tours with small status badges (`Completed`, `In Progress`, `Skipped`, or none for `Not Started`) and estimated minutes.
- Accessible via keyboard (`ArrowUp`/`ArrowDown`/`Enter`/`Esc`), proper `role="menu"` / `role="menuitem"`, and outside-click close.

---

## 20. Progress Persistence, Scope & 21. Skip / Completion / Replay Behavior

- **Persistence Scope:** Reuse existing `user_tour_states` key: `(user_id, tour_id, fpc_scope_key)` where `fpc_scope_key` is `"platform"` (`TsfAdmin` root) or `"fpc:{fpcId:D}"` (per FPC workspace).
  - Isolates different users in the same FPC.
  - Isolates the same user across multiple FPC memberships.
  - Isolates `TsfAdmin` platform root vs active FPC workspace.
- **Independent Tracking:** Each tour (`fpc-admin-home`, `mod-farmers`, `feat-farmers-add`, `wf-supplier-po-to-grn`, etc.) has its own row. Skipping or completing one tour **never** affects another tour.
- **Status Lifecycle:**
  - `NotStarted` → auto-starts ONLY for Level 1 Home Tour (`kind === 'home'`); Feature/Workflow tours are on-demand.
  - `InProgress` (proposed additive enum value!) → saved when user clicks `Next` (throttled / on exit) so long wizards or workflows can offer **"Resume from Step X"** or **"Restart"**.
  - `Completed` → recorded on `Finish Tour`; preserves first `completed_at_utc`.
  - `Skipped` → recorded on `Skip Tour`; never downgrades an already-completed same-version tour.
  - **Replay:** Always available from `Help`; increments `replay_count`, sets `last_replayed_at_utc`, preserves original completion/skip history.
  - **Version Bump:** When `tour.version > completed_version` (and `> skipped_version`), Level 1 Home Tour re-prompts once; Feature Tours show a subtle `"Updated"` badge in Help.

---

## 22. Proposed APIs (Extending `UserToursController`)

All endpoints remain under `[Route("api/v1/user-tours")]` with `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`:

| Method & Route | Status | Purpose |
|---|---|---|
| `GET /api/v1/user-tours?fpcId={guid?}` | **Extend existing** | Filter returned rows to the caller's authorized active `fpc_scope_key` (prevents mixing multi-FPC rows on launcher load). |
| `GET /api/v1/user-tours/{tourId}?version=&fpcId=` | Existing | Single tour status lookup (used for Home Tour auto-start). |
| `POST /api/v1/user-tours/{tourId}/progress` | **New (optional if `InProgress` approved)** | Saves `status='InProgress'`, `last_step_id`, `tour_version` without overwriting `Completed` or `Skipped` history. |
| `POST /api/v1/user-tours/{tourId}/complete` | Existing | Marks `Completed` for `(user, tourId, scope)`. |
| `POST /api/v1/user-tours/{tourId}/skip` | Existing | Marks `Skipped` (never downgrades `Completed` same-version). |
| `POST /api/v1/user-tours/{tourId}/replay` | Existing | Increments `replay_count` and sets `last_replayed_at_utc`. |

*Note on Server-Side Catalog:* Keep tour step text/selectors in strongly typed frontend config modules (no DB bloat of UI copy). Optionally enforce an allowlist/pattern validator on `tourId` (`^[a-z0-9][a-z0-9_-]{1,63}$`) in `UserTourService`.

---

## 23. Proposed Database Design (Minimal Additive Change Only)

Reuse `public.user_tour_states` — **no new tables required**!
If `InProgress` resume is approved:
1. Update `UserTourStatus` enum to add `InProgress`.
2. Add **one tiny additive migration** updating CHECK constraint:
   `ck_user_tour_states_status CHECK (status IN ('NotStarted', 'InProgress', 'Completed', 'Skipped'))`
   *(Optional: add nullable `tour_kind varchar(20)` purely for analytics/filtering — not required for functionality.)*
3. Do NOT store per-step completion rows for every user/step (would bloat the DB unnecessarily). Storing `status` + `last_step_id` per `(user_id, tour_id, fpc_scope_key)` satisfies resume, skip, completion, replay, and versioning cleanly.

---

## 24. Authorization and Tenant Isolation

- All endpoints use `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` — zero anonymous endpoints, preserving `DefaultPolicy`, `FallbackPolicy`, and `AuthorizationIntentAuditTests`.
- Service strictly scopes queries and writes to `_currentUserService.UserId`; users can **never** read or modify another user's tour state.
- Every `fpcId` parameter is validated against `UserFpcMemberships` (or `IsTsfAdmin`); unauthorized FPC IDs throw `ForbiddenException`.
- Existing PostgreSQL RLS on all business tables (`farmers`, `buyers`, `suppliers`, `stores`, `purchase_orders`, `sales_orders`, `farmer_purchases`) remains untouched.
- No tour ever calls mutating business APIs automatically.

---

## 25. Accessibility & Responsive Behavior

- **Keyboard:** `Tab` focus trapped inside active popover; `Esc` closes/exits (saves `InProgress` or `Skipped` per mode); `ArrowLeft`/`ArrowRight` move between steps when focus isn't inside a text input; visible focus ring on all buttons.
- **Screen Readers:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, `aria-live="polite"` step announcements when route/tab changes or target is located.
- **Focus Management:** Return focus to the Help button / previously focused element when tour closes.
- **Responsive / Mobile / Tablet:** Bottom-sheet popover on `<640px` (already styled in `tour.css`); edge-clamped placement on desktop/tablet; auto-scroll inside `main` scrollable container; auto-expand collapsed sidebar on desktop (open mobile drawer if needed on mobile!).
- **Modals & Drawers:** Higher z-index than standard app `Modal` (`z-index: 1000+` verified against `Modal.tsx` backdrop stacking) so tour highlights inside `ReceiveGoodsModal`, `BuyerPaymentModal`, `TaxConfigModal`, etc. stay clearly readable and clickable.
- **Browser Zoom:** Uses `getBoundingClientRect()` recalculated on `resize`/`scroll` and `ResizeObserver` so spotlight stays aligned at 125%/150%/200% zoom.

---

## 26. Performance

- **Lazy-Loaded Tour Configs:** Keep `fpcAdminHomeTour.ts` and `tsfAdminHomeTour.ts` tiny for initial load; dynamically `import()` heavy feature-tour config modules (`configs/features/*.tours.ts`) only when the user opens `Help → Feature Tours` or launches a tour — zero bloat to the initial bundle!
- **Single Bulk Status Fetch:** One `GET /api/v1/user-tours?fpcId=...` call hydrates status pills for the entire `Help → Feature Tours` menu (cached via RTK Query `TAG_TYPES.UserTour`).
- **Debounced/Event-Driven Reposition:** Use `requestAnimationFrame` throttling for scroll/resize spotlight updates and clean up `ResizeObserver`/timers on step change or unmount.
- **Zero Extra Polling:** Never poll backend during tours; save `progress` only on step transitions (optional debounce) or exit/skip/complete.

---

## 27. Testing Strategy

- **Backend Unit/Integration (`Fpc.Tests`):**
  - `InProgress` status transitions (never downgrades `Completed`), `GET /api/v1/user-tours?fpcId=` scope filtering, user isolation, unauthorized `fpcId` rejection, `AuthorizationIntentAuditTests` updated count if `/progress` endpoint is added.
- **Frontend Unit/Integration (Vitest):**
  - `evaluateToursForUser` tests covering: full `FpcAdmin`, view-only user (no create/edit/approve steps), `TsfAdmin` (blocked from FPC-only steps even with `tsf:all`), dynamic permission grant/revocation.
  - Nested inner-step launch & return to parent step.
  - Conditional step & empty-prerequisite handling (no crash/hang when zero records exist).
  - `Help → Feature Tours` launcher rendering filtered groups + status badges + preserving `Help & Support Desk`.
  - Safe mutation boundary notice appears and tour never invokes mutating business APIs.
  - Progress persistence & independent skip/complete per tour.

---

## 28. Manual UI Testing Scenarios

1. **First-login FPC Admin:** Home Tour auto-starts once; Finish/Skip persists and does not re-open on refresh; Feature Tours remain `NotStarted`.
2. **First-login TSF Admin:** Sees TSF Home Tour only (no inactive/commented-out routes, no Farmer/Survey/PII steps).
3. **Help → Feature Tours Launcher:** Opens grouped list, shows accurate status pills, launches any feature tour directly without completing Home Tour.
4. **View-Only Permissions:** Remove `buyer:create` / `buyer:payment:record` → verify Add Buyer / Record Payment steps disappear while View/Search/Filter steps remain.
5. **Multi-Step Wizard Tour (Farmers / Onboarding / Shareholders):** Step highlighting tracks correctly across wizard steps, tabs, and inner sections (`sec-1`–`sec-9`).
6. **Modal & Drawer Target (ReceiveGoodsModal / TaxConfigModal / BuyerPaymentModal):** Spotlight renders cleanly above modal backdrop without blocking scroll or Cancel.
7. **Missing Record Prerequisite:** Run Buyer Profile / PO Document tour in an FPC with 0 records → shows clear prerequisite guidance and optional link to Create tour.
8. **Supplier PO-to-GRN Workflow Tour:** Walks cleanly across Manage Catalogue → Catalogue → Checkout → Purchase Orders → Receive Goods modal (batch/expiry/mfg) → Document without submitting real data.
9. **Independent Persistence:** Skip `mod-farmers` → verify `mod-buyers` and `fpc-admin-home` are unaffected; replay `mod-farmers` anytime.
10. **Mobile / Tablet / Collapsed Sidebar / 150% Zoom:** Popover stays visible inside viewport, sidebar expands automatically when needed, keyboard `Esc`/`Arrow` works properly.
11. **Multi-FPC Workspace Switch:** Complete a tour in FPC A → switch to FPC B via `OrganizationSwitcher` → verify FPC B maintains its own independent tour state.
12. **Graceful Offline/API Error:** Simulate 500 on `/user-tours` → app remains fully usable and Help replay still launches.

---

## 29. Implementation Phases (Recommended Rollout)

1. **Phase A — Core Engine & Backend Extension:** Add `InProgress` enum/constraint (if approved), `fpcId` filter on `GET /api/v1/user-tours`, optional `POST .../progress`, extend `tour.types.ts`, `tourRegistry.ts`, `evaluateToursForUser`, nested child-tour stack, tab/accordion activation, prerequisite resolver, `safe-demo` boundary banner, `ResizeObserver`, z-index audit.
2. **Phase B — Shared Component `data-tour` & `Help → Feature Tours` Menu:** Add optional `dataTour?: string` prop on shared primitives (`TabNav`, `ProfileTabs`, `Pagination`, `FilterPills`, `Modal`, `WizardStepper`); build dynamic `FeatureToursMenu` inside `AppHeader.tsx` (preserving `Help & Support Desk`).
3. **Phase C — Pilot High-Value Modules & Workflows:** Farmers (+ Surveys + Finance), Buyers (5 tabs), Produce Purchase (Flow 01), Order Stock from Supplier (Flow 03 incl. GRN batches). Verify UX & `data-tour` patterns end-to-end.
4. **Phase D — Remaining Implemented FPC & TSF Modules:** Organization (8-step wizard), Shareholders, Store Management, Suppliers (current Overview only), Buyer Buy Commodity (Flow 02), Farmer Order Products (Flow 04), TSF Admin (Onboard, All FPCs, Pending Approvals, Master Catalog & GST, Read-Only Oversight).
5. **Phase E — Verification & Tests:** Backend xUnit + auth baseline, frontend Vitest, ESLint, production build, and live manual UI walkthrough (Tests 1–12) after restarting `Fpc.Api`.

---

## 30. Risks and Unresolved Decisions

| ID | Risk / Decision Needed | Impact | Recommended Option |
|---|---|---|---|
| **OQ-TOUR-01** | Add `InProgress` status + `POST .../progress` for resuming long tours? | Small additive migration updating `ck_user_tour_states_status` + 1 endpoint (`AuthOnly` baseline 230 → 231). | **Recommended: Yes** — improves UX on 8-step/9-section/workflow tours. |
| **OQ-TOUR-02** | How should parameterized tours handle empty databases (0 farmers, 0 POs, etc.)? | Without a fallback, dynamic-route tours fail on fresh FPCs. | **Recommended:** Show prerequisite card + optional button to launch the corresponding Create tour (never auto-create business records). |
| **OQ-TOUR-03** | Interactive mode for form/modal steps: strictly click-Next passive explanation vs wait-for-real-click? | Wait-for-click risks users accidentally triggering real mutations or getting stuck. | **Recommended:** Hybrid — `info`/`auto-open-tab`/`navigate` for seamless flow, `wait-for-click` only for safe navigation/modal-open controls, `safe-demo` stop notice before any Save/Submit/Approve/Pay action. |
| **OQ-TOUR-04** | Convert remaining `<RoleGuard allowedRoles={['FpcAdmin']}>` routes to `<PermissionGuard>`? | Today frontend route guards aren't as granular as backend permissions (`Accountant`/`FieldOfficer` are still disabled with 0 perms). | **Recommended:** Defer route-guard refactor to its own security task; evaluate tour visibility by permissions right now so tours are already future-proof. |
| **OQ-TOUR-05** | Scope of **Supplier Profile** & **Post-Registration Profile Editing** tours? | Those features are currently *planning-only* (Flow 05 & `OQ-FPC-01`–`10`). | **Recommended:** Cover only implemented UI today (`SupplierOverviewTab`, `/fpc/register`); register new inner-step tours after those features ship. |
| **OQ-TOUR-06** | Should `TourOverlay` use `z-index` higher than `Modal` and allow clicking highlighted modal inputs? | Risk of overlay clipping behind modal backdrop or blocking scrolling. | **Recommended:** Audit `Modal.tsx` stacking context in Phase A and use non-blocking spotlight (`pointer-events: none` on cutout). |

---

## 31. Acceptance Criteria

- One centralized tour engine (zero duplicate tour libraries/engines, zero floating button).
- Level 1 Home Tour auto-starts once per user/scope/version on first login after auth & permissions resolve; `Skip`/`Complete` stops auto-start; anytime replay via `Header → Help`.
- Level 2 Feature Tours, Inner-Step Tours, and Cross-Page Workflow Tours launch directly from `Header → Help → Feature Tours` without completing the Home Tour first.
- Every implemented module listed in §15 is registered via strongly typed, lazy-loaded config files; unimplemented/inactive modules are excluded.
- Permissions are evaluated dynamically at **module/tour, action, and individual step** levels (with `TsfAdmin` explicitly blocked from FPC-only steps).
- Each tour maintains independent persistence per `(user_id, tour_id, fpc_scope_key)` — skipping/completing one never affects others.
- Tours never submit real business records, approvals, payments, or stock mutations.
- Full keyboard, screen-reader, mobile/tablet, collapsed-sidebar, modal, and zoom support.
- All backend endpoints explicitly declare authorization and pass `AuthorizationIntentAuditTests`; existing RLS and tenant isolation remain intact.
- Documented tests (backend xUnit, frontend Vitest, ESLint, builds, and manual UI scenarios 1–12) pass before release.
