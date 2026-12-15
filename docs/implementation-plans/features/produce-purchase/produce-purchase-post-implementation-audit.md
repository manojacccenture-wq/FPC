# Produce Purchase – Post-Implementation Integration Audit

**Audit date:** 2026-12-15  
**Audit scope:** Frontend `D:\Manoj_Space\projects\FPC`, backend `D:\Manoj_Space\projects\FPC Backend`, database migration/model, shared components, and the Produce Purchase documentation.  
**Audit result:** **Not integrated end-to-end in a shippable state.** The backend builds and its migration is consistent, but the frontend production build fails, core audit/idempotency/verified-bank requirements are missing, several workflows are only partially connected, and the checklist contains unverified completion claims.

> **Scope confirmation:** No frontend source code, backend source code, API contract, database schema/data, migration, package, or unrelated feature was modified during this audit. Only this audit report and the Produce Purchase checklist were written/updated. No migration was executed. No database write was performed.

---

## 1. All Markdown Documents Reviewed

### Produce Purchase documents (4)

| # | File | Status |
|---|---|---|
| 1 | `docs/implementation-plans/features/produce-purchase/21 Question Answer.md` | Reviewed completely; OQ-01–OQ-21 treated as mandatory business requirements |
| 2 | `docs/implementation-plans/features/produce-purchase/produce-purchase-implementation-plan.md` | Reviewed completely |
| 3 | `docs/implementation-plans/features/produce-purchase/produce-purchase-checklist.md` | Reviewed completely; updated after this audit |
| 4 | `docs/implementation-plans/features/produce-purchase/produce-purchase-receipt-ui-implementation-plan.md` | Reviewed completely; explicitly marked **Plan Only – Awaiting Approval**. It is not an approved implemented requirement, and its proposed receipt sub-components/styles were not created. |

### Master documents (9)

| # | File | Status |
|---|---|---|
| 5 | `docs/implementation-plans/00-overall-feature-architecture.md` | Reviewed |
| 6 | `docs/implementation-plans/01-reusable-forms-and-components.md` | Reviewed |
| 7 | `docs/implementation-plans/02-cross-feature-architecture-audit.md` | Reviewed |
| 8 | `docs/implementation-plans/03-cross-feature-reusable-components-matrix.md` | Reviewed |
| 9 | `docs/implementation-plans/04-implementation-plan-audit-report.md` | Reviewed |
| 10 | `docs/implementation-plans/05-master-feature-integration-and-implementation-blueprint.md` | Reviewed |
| 11 | `docs/implementation-plans/06-five-feature-analysis-and-dependency-report.md` | Reviewed |
| 12 | `docs/implementation-plans/07-five-feature-future-integration-strategy.md` | Reviewed |
| 13 | `docs/implementation-plans/08-uncommitted-code-architecture-refactoring-plan.md` | Reviewed |

**Missing documents:** None. All 13 expected Markdown documents exist.  
**Total documents reviewed:** 13.

---

## 2. All Produce Purchase Requirements

The mandatory business requirements are the 21 decisions in `21 Question Answer.md`:

- **OQ-01:** Payment-method-specific payment summary (Farmer Wallet, Cash, Bank Transfer).
- **OQ-02:** Separate Cash/Bank Transfer settlement, mandatory bank proof, settlement and audit history, no duplicate settlement.
- **OQ-03:** Farmer eligibility (`Approved` + `IsActive`) in selection and backend submission.
- **OQ-04:** Approval-only workflow; no GRN/Pending Delivery; stock and wallet posting only after approval.
- **OQ-05:** Commodity tax configuration, 0% flagged fallback, tax-rate snapshot, line-level rounding, server-authoritative totals.
- **OQ-06:** Only `FpcAdmin` approves/rejects; `Accountant` blocked; `TsfAdmin` read-only.
- **OQ-07:** Mandatory rejection reason (5–500 chars), rejecting admin and timestamp saved; no stock/ledger/settlement on rejection.
- **OQ-08:** `kg` and `qtl` support with mixed units, `1 qtl = 100 kg`, original and normalized quantity stored.
- **OQ-09:** Godown = active `Store(Warehouse)` of the current FPC; per-line godown; stock posted to the line's Store.
- **OQ-10:** Wallet auto-credit on approval; Cash/Bank Transfer remain pending until separately settled; no duplicate stock/wallet posting.
- **OQ-11:** Exactly three UI stages: Enter Produce, Review, Receipt.
- **OQ-12:** Remove action per line, disabled at one remaining line, immediate total recalculation, frontend/backend non-empty validation.
- **OQ-13:** `PUR-RCP-<FY>-<seq>`, concurrency-safe and unique per FPC/FY, same reference across screens and records.
- **OQ-14:** No future dates; backdating only within the current FY; use FPC applicable FY configuration, not browser date/year.
- **OQ-15:** No Payment Mode field in withdrawal; registered **verified** bank account; backend ownership and verification checks.
- **OQ-16:** Functional `Settle now` action from Settlement Progress card; separate settlement workflow, audit history, no duplicate settlement, no extra voucher/stock.
- **OQ-17:** No submission remarks/notes field anywhere.
- **OQ-18:** Negative stock prevention with transactional validation and DB constraint.
- **OQ-19:** Duplicate commodities allowed as separate independent lines; no auto-merge; separate stock postings.
- **OQ-20:** Reuse the existing FPC application layout/navigation; minimal shared-layout changes.
- **OQ-21:** `New Purchase` shortcut from Farmer Transactions with farmer preselected/context retained and backend validation unchanged.

Cross-cutting technical requirements checked in addition to OQ-01–OQ-21:

1. T-01 Frontend TypeScript/production build.
2. T-02 Backend solution build.
3. T-03 Backend/frontend automated test coverage for procurement/finance workflows.
4. T-04 EF Core migration/model consistency and applied state.
5. T-05 RLS on new tenant tables and live tenant isolation verification.
6. T-06 Shared component matrix compliance.
7. T-07 State management, cache invalidation and filter-state structure.
8. T-08 Audit history and idempotency for money/stock mutations.
9. T-09 Compatibility with the remaining four features.
10. T-10 Documentation/checklist accuracy.
11. T-11 Rate precision as documented (`numeric(18,4)` / up to 4 decimals).

**Total requirements verified:** 32 (21 OQ + 11 cross-cutting).

---

## 3. Requirement-to-Implementation Traceability Matrix

### 3.1 Mandatory OQ requirements

| Requirement | Status | Implementation evidence | Audit finding |
|---|---|---|---|
| OQ-01 Payment summary | **Partially implemented** | `src/features/procurement/pages/ProducePurchasePage.tsx` (lines 458–463, 495–496, 518–523) | Wallet shows "Amount to credit"; Cash/Bank Transfer only show hint text, not the payment amount. Review screen shows method/hint, not method-specific amount. Receipt shows method and totals but not a method-specific settlement summary. |
| OQ-02 Separate settlement + proof + audit | **Partially implemented** | `ProcurementService.SettleVoucherAsync`; `ProcurementController.UploadSettlementProof`; `ProcurementApprovalsPage.tsx` settle modal | Settlement is separate from approval, amount must match total, duplicate settlement is blocked, proof is mandatory for Bank Transfer. Missing: verified-account check, settlement/approval audit history, proof upload is only checked for voucher existence (not approved status/method), and no idempotency key. |
| OQ-03 Farmer eligibility | **Partially implemented** | `ProcurementService.GetEligibleFarmersAsync`, `SaveDraftAsync`, `SubmitVoucherAsync`; `SharedEngineServices.EnsureEligibleForPurchaseAsync`; `File: src/features/procurement/pages/ProducePurchasePage.tsx` | Picker/draft/submit enforce Approved + active. `ApproveVoucherAsync` does not re-check eligibility, so a farmer who becomes inactive after submission can still be approved and credited. Plan requires the policy to be reused at approval as well. |
| OQ-04 Approval-only flow | **Implemented but not fully verified** | `ProcurementService.SubmitVoucherAsync`, `ApproveVoucherAsync`; `ProcurementEnums.cs`; `ProducePurchasePage` steps | No GRN/Pending Delivery entities; stock/wallet posting occurs in approve; only Draft/Submitted/Approved/Rejected statuses exist. Not runtime-verified because frontend build fails. Submitted is shown as "Submitted" rather than "Pending Approval" in places. |
| OQ-05 GST + snapshot + rounding | **Implemented but not fully verified** | `ProcurementService.SaveDraftAsync` lines 235–291; `ProcurementConfigurations.cs`; `CommodityTaxConfig` | Uses global `commodity_tax_configs`, snapshots rate/amount per line, 0% fallback flagged via `HasUnconfiguredTax`, line-level rounding. No integration test proves the full calculation; `commodity_tax_configs` is global and not tenant-scoped/RLS. |
| OQ-06 Approval permissions / Tsf read-only | **Partially implemented** | `ProcurementController` `[RequirePermission]`; `FarmerFinanceController`; `Permissions.IsFpcAdminOnlyPermission`; `PermissionAuthorizationHandler`; `AuthHelpers.ResolveActiveAccess`; `AuthService.Workflows.cs`; `routing/index.tsx` | Backend contract blocks non-FpcAdmin mutations and TsfAdmin mutation permissions; handler allows TsfAdmin reads via `tsf:all` + live DB role JSON. However `AuthHelpers`/`AuthService` hardcoded Tsf permission lists omit `procurement:view` and `farmer_finance:view`, and all three frontend procurement routes are `RoleGuard(['FpcAdmin'])`, so TsfAdmin cannot use the read-only UI. |
| OQ-07 Rejection reason | **Implemented but not fully verified** | `ProcurementService.RejectVoucherAsync` lines 441–470; `ProcurementApprovalsPage.tsx` lines 154–161, 378–386 | Backend enforces 5–500 chars, saves reason/approver/timestamp, sets Rejected/NotApplicable; frontend enforces min 5 and maxLength 500. No stock/ledger writes. No live UI verification due build failure. |
| OQ-08 Units and conversion | **Implemented but not fully verified** | `src/shared/utils/units.ts`; backend `QuantityConverter`; `PurchaseVoucherLine` entity | kg/qtl mixed units, quintal→100 kg normalization, original/normalized quantities stored. Unit helper tests pass. No end-to-end voucher test. |
| OQ-09 Godown = Store(Warehouse) | **Implemented but not fully verified** | `ProcurementService.GetEligibleWarehousesAsync`, `SaveDraftAsync` store query; `PurchaseLineModal.tsx` | Filters `StoreType.Warehouse`, active, current FPC; per-line storeId; stock posts to line Store. No dedicated godown master created. Not runtime-verified. |
| OQ-10 Settlement timing | **Partially implemented** | `ApproveVoucherAsync`; `SettleVoucherAsync`; `StockPostingService`; `PartyLedgerService` | Wallet credit and status happen on approval; Cash/Bank remain Pending and require separate settle. Unique constraints/advisory locks reduce duplicate posting. Missing audit history, verified bank check, and idempotency keys; no concurrency test. |
| OQ-11 Three UI stages | **Implemented but not fully verified** | `ProcurementStepTabs.tsx`; `ProducePurchasePage.tsx` local `step` state | Exactly entry/review/receipt labels. Stage is local state with no deep-link route; refresh loses the stage. Build currently fails in this page. |
| OQ-12 Remove line rules | **Partially implemented** | `ProducePurchasePage.tsx` lines 129–131, 190–193, 254–256, 289 | Remove always deletes the line, including the last line; there is no disabled state at one row. Empty list is blocked only on Review/Confirm. Totals recompute from list state. |
| OQ-13 Voucher reference | **Implemented but not fully verified** | `SharedEngineServices.NextFormattedNumberAsync`; `SubmitVoucherAsync` lines 337–348; unique index `uq_purchase_vouchers_number`; `FpcDocumentSequence` | Generates `PUR-RCP-<FY>-<seq>` inside submit transaction with sequence service and DB uniqueness. Number is used in list/detail/receipt/approval screens. Audit references are absent because audit history is missing. |
| OQ-14 Purchase date / FPC FY | **Incorrect implementation** | `ProcurementService.ValidatePurchaseDate`; `FinancialYearHelper`; `ProducePurchasePage` date bounds | Uses server UTC `DateOnly.FromDateTime(DateTime.UtcNow)` and a hardcoded Indian Apr–Mar FY helper; frontend uses browser local date/FY helper. No FPC-specific financial-year configuration is read, contrary to OQ-14. |
| OQ-15 Withdrawal account rules | **Partially implemented** | `FarmerFinanceService.GetFarmerBankAccountsAsync`, `CreateWithdrawalRequestAsync`; `FarmerFinancePage.tsx` new withdrawal modal | Payment Mode was removed; backend checks account ownership and available balance; frontend uses registered accounts. `FarmerBankAccount` has no verified flag/source field, DTO exposes no verified state, and no verification check exists for withdrawal or settlement. |
| OQ-16 Settle now | **Partially implemented** | `ProcurementApprovalsPage.tsx` lines 228–230, 353–355, 403–462; `FarmerFinancePage.tsx` lines 486–539 | `Settle now` exists on the **approval details** action bar, not on the Settlement Progress card in Farmer Finance. Settlement modal covers cash/bank fields. Missing audit history, verified account, proof status check, idempotency; Settlement Progress card has no action. |
| OQ-17 No submission remarks | **Implemented and verified (inspection)** | `SavePurchaseVoucherDraftRequestDto`; `PurchaseVoucher`; `ProducePurchasePage`; `PurchaseReceiptCard` | No `notes` field or submission remarks UI/DTO/entity found; rejection reason remains separate. |
| OQ-18 Negative stock prevention | **Implemented but not fully verified** | `StockPostingService.PostOutwardAsync` lines 152–211; `SharedFoundationConfigurations.cs` line 90 check constraint `on_hand_quantity >= 0` | Backend checks available stock before outward posting, uses stock lock, and DB constraint exists. No integration test run; opening-stock module remains a separate dependency. |
| OQ-19 Duplicate commodities | **Implemented but not fully verified** | `ProducePurchasePage` line list; `SaveDraftAsync` line loop; `ApproveVoucherAsync` per-line stock posting | Duplicate commodity lines are permitted, not merged; each line keeps own qty/unit/rate/godown/GST/total; stock posts per line. No integration test. |
| OQ-20 Existing layout | **Implemented but not fully verified** | `src/roles/fpc-admin/routing/index.tsx`; `src/shared/layout/navigation.config.ts`; `ProducePurchasePage` | Routes are nested under existing `FpcAdminLayout`; one navigation item added. Layout was not visually verified and the app does not currently build. |
| OQ-21 New Purchase shortcut | **Implemented but not fully verified** | `FarmerFinancePage.tsx` line 393 link to `/fpc/procurement/new?farmerId=...`; `ProducePurchasePage.tsx` lines 65–68; draft/submit validation | Query param preselects farmer; farmer context stays in local state through entry/review; backend re-validates on draft/submit. No E2E run; build fails. |

### 3.2 Cross-cutting technical requirements

| Requirement | Status | Evidence | Finding |
|---|---|---|---|
| T-01 Frontend build | **Incorrect implementation** | `npm run build` output | `tsc -b` fails with 10 TypeScript errors; `vite build` does not run. |
| T-02 Backend solution build | **Implemented and verified** | `dotnet build FpcBackend.slnx --no-restore` | Succeeded: 0 errors, 1 warning (EF Relational version conflict in test project). |
| T-03 Automated workflow tests | **Missing** | `tests/Fpc.Tests/Features/Procurement/ProcurementFoundationTests.cs`; 42 frontend test files | Only helper-level procurement tests (AmountInWords/units/FY); no procurement/finance service, API, concurrency, or frontend tests. Existing full frontend suite has 2 unrelated failures. |
| T-04 EF migration consistency | **Implemented and verified** | `dotnet ef migrations has-pending-model-changes`; `dotnet ef migrations list` | No pending model changes. Migration `20261214112153_AddProduceProcurementAndFarmerFinance` is listed as applied in local dev DB. |
| T-05 RLS + live tenant isolation | **Implemented but not fully verified** | Migration `20261214112153...` lines 494–524; existing `PostgresRlsLiveTests` not run | RLS enabled/forced with tenant policy on 9 tenant tables. No live RLS query was executed during this audit. `commodity_tax_configs` is global and has no RLS. |
| T-06 Shared component reuse | **Partially implemented** | `src/shared/components`; `src/features/procurement` | Several shared components reused, but matrix components (`EntitySelect`, `DynamicRowTable`, `CurrencyInput`, `StageStepper`, `FilterPills`, `DocumentPreviewModal`, `DocumentLetterhead`, `BankAccountSummary`, `QuantityUnitField`) are missing; raw `<input type=file>` and 10 hardcoded hex colors remain in procurement files. |
| T-07 State/cache/filter manageability | **Partially implemented** | `procurementApi.ts`; `FarmerFinancePage.tsx`; `tagTypes.ts` | No feature Redux slice (local state only); Finance page has many separate `useState` values; vouchers fetched with `pageSize: 100` then client-filtered; `FarmerLedger`/`Withdrawal` tag types not added; invalidation matrix incomplete. |
| T-08 Audit history + idempotency | **Missing** | Grep over new Procurement/FarmerFinance services/controllers: zero references to `ApprovalHistory`, `AuditLog`, `IdempotencyRecord`, `Idempotency` | No approval/audit rows written for submit/approve/reject/settle/withdrawal; no `Idempotency-Key` request header or server helper; duplicate prevention relies only on status checks and DB unique constraints. |
| T-09 Future four-feature compatibility | **Partially implemented** | `ProcurementEnums.cs` (`StockDomain.Produce/Input`, `PartyType.Farmer/Supplier/Buyer`, `PaymentMethod`); shared stock/ledger services | Good shared foundations and no duplicate Partner/Buyer/Supplier entities introduced. Gaps: missing verified bank status, audit/idempotency, FPC-specific FY config, and weak shared validation/DTO contracts. |
| T-10 Documentation/checklist accuracy | **Incorrect implementation** | `produce-purchase-checklist.md` before audit | Checklist marked many screens and backend items `[x]` with "live E2E verified" despite no procurement E2E tests, failing build, missing routes, and missing backend sections. |
| T-11 Rate precision | **Incorrect implementation** | `ProcurementConfigurations.cs` line 71 (`HasPrecision(18, 2)`); `PurchaseLineModal` step 0.01 | Plan requires up to 4 decimal rate precision (`numeric(18,4)`); entity/config/migration use 2 decimals and frontend restrict step to 0.01. |

### 3.3 Classification totals

| Classification | Count | Items |
|---|---:|---|
| Implemented and verified | **3** | OQ-17, T-02, T-04 |
| Implemented but not fully verified | **12** | OQ-04, OQ-05, OQ-07, OQ-08, OQ-09, OQ-11, OQ-13, OQ-18, OQ-19, OQ-20, OQ-21, T-05 |
| Partially implemented | **11** | OQ-01, OQ-02, OQ-03, OQ-06, OQ-10, OQ-12, OQ-15, OQ-16, T-06, T-07, T-09 |
| Missing | **2** | T-03, T-08 |
| Incorrect implementation | **4** | OQ-14, T-01, T-10, T-11 |

---

## 4. Frontend Implementation Findings

### FR-01 — Frontend production build fails (Critical)

`npm run build` fails at `tsc -b` with 10 errors:

- `PurchaseLineModal.tsx(118,26)`: `variant="danger"` is invalid; `Alert` expects `tone`.
- `FarmerFinancePage.tsx(405,24)`, `(406,26)`, `(623,18)`: `variant` values `"danger"`, `"success"`, `"info"` used instead of `tone`.
- `FarmerFinancePage.tsx(495,30)`: `ProgressBar` receives `value`; its prop is `percent`.
- `ProcurementApprovalsPage.tsx(253,30)`, `(254,32)`, `(337,24)`: invalid `Alert` `variant` values.
- `ProducePurchasePage.tsx(364,24)`, `(522,18)`: invalid `Alert` `variant` values.

Impact: the application cannot produce a production bundle; no feature flow can be considered runtime-verified.

### FR-02 — Only 3 procurement routes exist; documented screens are consolidated or missing

`src/roles/fpc-admin/routing/index.tsx` registers only:

- `/fpc/procurement` → `ProcurementApprovalsPage`
- `/fpc/procurement/new` → `ProducePurchasePage`
- `/fpc/farmers/:farmerId/finance` → `FarmerFinancePage`

There are no dedicated routes for review, receipt, farmer overview, transactions, ledger, withdrawals, new withdrawal, or bank accounts as separate screens. `FarmerFinancePage` renders all finance tabs in one component. All three routes use `RoleGuard(['FpcAdmin'])`, blocking `TsfAdmin` read-only UI access.

### FR-03 — Draft is not persisted at Review

`ProducePurchasePage.handleProceedToReview` only validates local state and sets `step = 'review'`. `saveDraft` is called only in `handleConfirmPurchase`. Refreshing or navigating away from Review loses all entered data. The plan requires draft persistence/hydration.

### FR-04 — Remove line rule fails

`handleRemoveLine` unconditionally filters the line; Remove is not disabled when one line remains. The one-line minimum is enforced only at Review/Confirm, so the UI allows an invalid zero-line state after removal.

### FR-05 — Payment summary incomplete

For Farmer Wallet, the entry page shows `Amount to credit`. For Cash and Bank Transfer it shows only a static hint, not the cash or bank transfer amount. The Review page shows the method and hint, not method-specific amount details. OQ-01 requires the amount to be displayed for all methods consistently across entry, review, and document.

### FR-06 — Commodity picker is not restricted to produce

`PurchaseLineModal` receives commodities from `useGetBusinessCatalogQuery` (via `ProducePurchasePage`) and lists them without filtering `itemKind === 'PRODUCE'` or active state. The backend `SaveDraftAsync` also accepts any commodity id without checking item kind/active. Input Supply or other catalog items can be purchased as produce.

### FR-07 — Farmer Finance page has data/UX gaps

- Fetches vouchers with `pageSize: 100`, then client-filters `status === 'Approved'`; no pagination/search/date/commodity filters on transactions.
- Settlement Progress card has no `Settle now` action; settlement action is only on approval details.
- Monthly summary uses voucher amount, not quantity (kg), and approved-only filtering is done client-side.
- Many independent `useState` declarations for filters/modals instead of one typed state object / shared hook.
- New-withdrawal modal uses all bank accounts and has no verified-account concept; available balance is shown as a notice but client-side validation is limited (backend does enforce).
- No separate route/component for “Farmer Overview” or bank accounts; they are tabs in one page.

### FR-08 — Receipt UI plan not implemented

`PurchaseReceiptCard.tsx` remains a single 6-column table card with a top Print button. It does not implement the 4th document's 8-column layout, FPC letterhead, two-column party box, payment callout, footer/signature, or bottom action bar. The 4th document is explicitly plan-only/awaiting approval, so this is a pending planned enhancement rather than an approved defect; it is still a gap against the plan file.

Other frontend observations:

- Only 3 shared files created for new primitives; no `producePurchase.schema.ts`, `withdrawal.schema.ts`, hooks, or Redux slice under `src/features/procurement`.
- `procurementApi.ts` consolidates procurement + finance APIs and lacks idempotency headers.
- Cache invalidation is limited to `Voucher`, `Farmer` (`FINANCE`/`ELIGIBLE_LIST`), `Store`, `Catalog`; `FarmerLedger`/`Withdrawal` tag types were not added to `tagTypes.ts`.

---

## 5. Backend Implementation Findings

### BE-01 — Audit history and idempotency are absent (Critical)

Grep over `src/Fpc.Infrastructure/Features/Procurement`, `src/Fpc.Infrastructure/Features/FarmerFinance`, their application contracts, and the two controllers returns **no references** to `ApprovalHistory`, `AuditLog`, `IdempotencyRecord`, or `Idempotency`.

Impact:

- No approval/rejection/settlement/withdrawal audit trail (violates OQ-02, OQ-07, OQ-10, OQ-13, OQ-16 and overall rule 11).
- No idempotency-key storage/enforcement on submit/approve/reject/settle/withdraw mutations.
- Duplicate requests rely only on status checks and unique indexes; retry/replay semantics are not defined.

### BE-02 — Verified bank account requirement is missing

`FarmerBankAccount` has no verified flag. `FarmerFinanceService.GetFarmerBankAccountsAsync` returns all non-deleted accounts, `FarmerBankAccountSummaryDto` has no verified field, `CreateWithdrawalRequestAsync` checks ownership only, and `SettleVoucherAsync` checks bank ownership only. OQ-02/OQ-15 require the account to be verified and eligible.

### BE-03 — Approve does not re-check farmer eligibility

`GetEligibleFarmersAsync`, `SaveDraftAsync`, and `SubmitVoucherAsync` call `EnsureEligibleForPurchaseAsync`. `ApproveVoucherAsync` does not call the policy before posting stock/wallet credit. A farmer can become inactive after submission and still be approved and credited.

### BE-04 — Commodity validation is incomplete

`SaveDraftAsync` loads commodities by id only; it does not validate `ItemKind == PRODUCE`, active state, or catalog scope. Combined with the frontend picker and unrestricted catalog endpoint, non-produce items can enter the purchase workflow.

### BE-05 — Rate precision mismatch

Plan requires up to 4 decimal places for unit rate (`numeric(18,4)`). `ProcurementConfigurations.cs` configures `UnitRate` as `HasPrecision(18, 2)` and the migration creates `numeric(18,2)`. Frontend input step is 0.01.

### BE-06 — TsfAdmin read-only permission lists are inconsistent

`DbInitializer.GetCanonicalSystemRoles` seeds `Procurement.View` and `FarmerFinance.View` for TsfAdmin. `PermissionAuthorizationHandler` can allow TsfAdmin reads through `tsf:all` + live DB role JSON. However `AuthHelpers.ResolveActiveAccess` and `AuthService.Workflows.cs` hardcoded TsfAdmin permission lists omit those read permissions, so the login/session permission payload is incomplete. Frontend routes also block TsfAdmin entirely.

### BE-07 — Date/FY policy is hardcoded

`ValidatePurchaseDate` uses UTC date and `FinancialYearHelper.IsWithinCurrentFinancialYear` with a fixed Indian FY convention. Withdrawal numbering also uses UTC/hardcoded FY. No FPC-specific FY configuration is read.

### BE-08 — Settlement proof upload validation is too weak

`ProcurementController.UploadSettlementProof` only verifies that the voucher exists. It does not enforce approved status, Cash/Bank Transfer method, or pending settlement state before accepting a proof upload. Actual settlement still requires proof fields and checks approved/method at settle time, so proof can be uploaded for ineligible vouchers but cannot by itself mark settled.

### BE-09 — Concurrency/status behavior

- `ApproveVoucherAsync` returns existing detail if already Approved (idempotent success), but concurrent Submitted approvals can race without an explicit row lock; DB stock/ledger unique guards may cause one request to fail with a DB conflict instead of a clean idempotent response.
- `SubmitVoucherAsync` and `RejectVoucherAsync` have no row locks/idempotency keys.
- `SettleVoucherAsync` prevents duplicate settlement by status and unique index but has no row lock/idempotency key.
- `CreateWithdrawalRequestAsync` uses a per-farmer advisory lock and available balance check; good baseline, but no idempotency key.

### BE-10 — Build and migration

- `dotnet build FpcBackend.slnx --no-restore` succeeds (0 errors, 1 EF Relational version warning in test project).
- `dotnet ef migrations has-pending-model-changes` reports no pending model changes.
- `dotnet ef migrations list` shows `20261214112153_AddProduceProcurementAndFarmerFinance` in `__EFMigrationsHistory` (applied to local dev DB).

---

## 6. Database Implementation Findings

### DB-01 — Tables, constraints and RLS present

Migration `src/Fpc.Infrastructure/Migrations/20261214112153_AddProduceProcurementAndFarmerFinance.cs` creates:

- `commodity_tax_configs`
- `farmer_wallet_holds`
- `fpc_document_sequences`
- `inventory_stock_balances`
- `inventory_stock_ledger`
- `party_ledger_entries`
- `purchase_vouchers`
- `purchase_voucher_lines`
- `purchase_settlements`
- `withdrawal_requests`

Check constraints exist for positive quantities/rates/amounts, non-negative totals, and `inventory_stock_balances.on_hand_quantity >= 0` / `reserved_quantity >= 0`. Unique constraints/indexes exist for voucher number per FPC, document sequence, inventory balance key, ledger reference, settlement per voucher, and withdrawal request number. `Down()` reverses tables and policies.

### DB-02 — RLS coverage

RLS is enabled/forced with `fpc_tenant_isolation_policy` on 9 tenant tables: `fpc_document_sequences`, `inventory_stock_ledger`, `inventory_stock_balances`, `party_ledger_entries`, `purchase_vouchers`, `purchase_voucher_lines`, `purchase_settlements`, `farmer_wallet_holds`, `withdrawal_requests`.

`commodity_tax_configs` is a global table with no `fpc_id` and no RLS. This may be intentional for shared commodity tax configuration, but it is not documented as global/governance-controlled and differs from tenant-scoped assumptions in the plan/checklist. Requires clarification.

### DB-03 — Live DB verification limitation

The local PostgreSQL database was reachable through `dotnet ef migrations list`, confirming the migration is applied. However, no `psql` client is installed and the existing live RLS test writes transient rows (rolled back). To honor the strict no-DB-write audit constraint, live RLS policy/row-isolation SQL was **not** executed. RLS is verified from migration source only.

### DB-04 — Entities vs documentation

- `purchase_vouchers` has no notes/remarks column (matches OQ-17).
- No approval history/audit table relationship exists for these operations in the new entities/services.
- `FarmerBankAccount` has no verified column (OQ-15 gap).
- `UnitRate` is `numeric(18,2)` (precision mismatch).
- `CommodityTaxConfig` is global with no tenant key.

---

## 7. Frontend-to-Backend Integration Findings

### Working contract mappings (by inspection)

- `PROCUREMENT_ENDPOINTS` match `[Route("api/v1/procurement")]` actions: list, detail, draft, submit, approve, reject, settle, settlement-proof, eligible farmers, eligible warehouses, tax configs.
- `FARMER_FINANCE_ENDPOINTS` match `FarmerFinanceController` routes: balance, ledger, withdrawals, bank accounts, create/approve/reject/mark-paid.
- Frontend request types match backend DTO shapes for draft, submit, reject, settle, and withdrawal creation (field names align: `voucherId`, `farmerId`, `purchaseDate`, `paymentMethod`, `lines`, `enteredQuantity`, `enteredUnit`, `unitRate`, `farmerBankAccountId`, `utrReferenceNumber`, `proofStoragePublicId`, etc.).
- Response DTO fields consumed by `PurchaseReceiptCard`/`ProcurementApprovalsPage` match `PurchaseVoucherDetailDto`/list DTOs.
- Errors are read from `data.message` in pages; backend `ProblemDetails`/ValidationException mapping was not live-tested.

### Integration gaps

1. **Build blocker:** type errors in `Alert`/`ProgressBar` usage prevent the frontend from compiling, so no end-to-end call can run.
2. **No idempotency header:** frontend mutations send no `Idempotency-Key`; backend ignores it.
3. **Draft at Review:** UI does not call `saveDraft` until final Confirm; review refresh loses data.
4. **Receipt data:** `PurchaseVoucherDetailDto` lacks farmer address/phone/masked bank/IFSC and commodity category required by the receipt UI plan; current receipt uses available snapshots only.
5. **Finance transactions:** no dedicated transactions/monthly series API; frontend calls voucher list and filters client-side.
6. **Proof upload:** endpoint accepts only `file` and checks voucher existence; frontend modal allows upload before settlement submit. There is no association/cleanup if settlement is never completed.
7. **TsfAdmin UI:** backend/read endpoints can permit TsfAdmin, but frontend routes deny TsfAdmin and session permission lists omit the new read permissions.
8. **No live API verification:** no login credentials or running API session were available; all API observations are code-based.

---

## 8. Business Workflow Verification

| Workflow | Start → end path traced | Result |
|---|---|---|
| Entry | Farmer picker → purchase date → line modal → totals preview → payment summary | Partial: no draft save at Review; payment amount missing for Cash/Bank; picker not produce-filtered; build fails. |
| Review | Local step transition → edit/confirm → `saveDraft` + `submit` | Partial: in-memory only; no route/hydration; totals recompute; build fails. |
| Submit | `SaveDraftAsync` → `SubmitVoucherAsync` → sequence → Submitted | Backend transaction/status/number works by inspection; no audit/idempotency; frontend UI unverified. |
| Approval/Rejection | Approvals page → approve/reject mutation → service status transition | Approve posts stock/wallet; reject saves reason; no audit/idempotency; approve does not recheck eligibility; build fails. |
| Cash/Bank settlement | Approval details (`Settle now`) → proof upload → settle modal → `SettleVoucherAsync` | Separate record created; duplicate blocked; but `Settle now` not on Settlement Progress card; verified account and audit history missing; proof upload weakly validated. |
| Wallet credit | Approval → `PartyLedgerService.PostCreditAsync` → `party_ledger_entries` | Code path present; unique/ref guard; no audit history; no integration test. |
| Stock posting | Approval → per-line `StockPostingService.PostInwardAsync` → ledger + balance | Code path present; locks and unique guards exist; no integration test; approval concurrency not explicitly row-locked. |
| Withdrawal | Finance withdrawals tab/modal → `CreateWithdrawalRequestAsync` → hold + request → approve/reject/mark-paid | Owned account and available balance enforced; verified account missing; no audit/idempotency; no separate screen/route. |
| Farmer New Purchase shortcut | Transactions/Finance header → `/fpc/procurement/new?farmerId=...` → entry preselected | Query preselection present; backend revalidation on draft/submit; no E2E run; build fails. |
| Farmer ledger/transactions | Finance tabs → balance/ledger/withdrawals/vouchers queries | APIs called correctly by inspection; client-side filtering/100-row cap; no pagination/filters; build fails. |

**Workflow conclusion:** backend service logic for core transitions exists and is structured, but the workflow is not fully integrated because the frontend does not build, several OQ rules are only partial, and audit/idempotency/verified-bank foundations are absent.

---

## 9. Shared Component Reuse Findings

### Reused correctly

- `Alert`, `Badge`/`StatusBadge`, `Button`, `Card`, `Table` (typed columns), `MoneyValue`, `AmountInWords`, `ProgressBar`, `PageHeader`, `SegmentedChoice`, `StatCard`/`StatCardGrid`, `TabNav`, `PrintPortal` are used by procurement pages.
- New shared primitives exported from `src/shared/components/index.ts`: `MoneyValue`, `StatusBadge`, `PageHeader`, `TabNav`, `StatCard`, `SegmentedChoice`, `AmountInWords`.

### Deviations / missing matrix components

1. `EntitySelect`, `DynamicRowTable`, `CurrencyInput`, `StageStepper`, `FilterPills`, `DocumentPreviewModal`, `DocumentLetterhead`, `BankAccountSummary`, `QuantityUnitField` do not exist under `src/shared` (none found by file search).
2. `StageStepper` is replaced by feature-local `ProcurementStepTabs`; `FilterPills` is inline in `ProcurementApprovalsPage`.
3. `ProcurementApprovalsPage` uses a raw `<input type="file">` instead of a shared upload pattern.
4. Procurement feature contains 10 hardcoded hex color literals instead of centralized semantic tokens (some in new shared components like `TabNav`/`SegmentedChoice` also use `bg-[#115E3B]`).
5. Shared `Table`/`Select`/`Input`/`Modal` extensions (`dense`, footer/sticky, `optionHint`, prefix/suffix, `stickyFooter`) and shared validation primitives listed in the checklist were not added.
6. Validation/forms are page-local; no shared `producePurchase.schema.ts` / `withdrawal.schema.ts` or reusable hooks exist.

---

## 10. State Management and Maintainability Findings

- **No Redux feature slice** for procurement/finance; all UI state lives in page components. This is acceptable for local form state, but draft persistence, cross-route context, and deep-linked workflow stages are not supported.
- **Finance page complexity:** one large component holds tab state, ledger filters, withdrawal modal state, reject/paid modal state, errors/success, plus multiple independent `useState` values; filter state is not consolidated into a typed object/hook as required by the architecture.
- **API surface:** procurement and farmer finance APIs live in one `procurementApi.ts` with 18 endpoints; plan calls for separate modules/types/endpoints/tags. Types are consolidated in one `procurement.types.ts`.
- **Cache tags:** `TAG_TYPES` lacks `FarmerLedger` and `Withdrawal`; invalidation relies on broad `Farmer: FINANCE`/`Voucher` tags. Approval list/detail caches are invalidated only via `Voucher`; no explicit stock invalidation after approve.
- **Client-side data shaping:** `FarmerFinancePage` filters approved vouchers and computes monthly totals client-side from a 100-row page; this can be wrong when a farmer has more than 100 vouchers and duplicates server business logic.
- **Duplicated UI math:** frontend computes preview totals/GST in PurchaseLineModal/page while backend recomputes; acceptable for preview only if clearly non-authoritative, but no shared calculation utility/test.

---

## 11. Security and Tenant-Isolation Findings

### Positive controls

- Controllers declare `[RequirePermission]` for all procurement/finance actions.
- `Permissions.IsAllowedRole` permits only FpcAdmin/TsfAdmin; mutation permissions for Procurement/FarmerFinance are in `IsFpcAdminOnlyPermission`, blocking TsfAdmin writes.
- Approval/rejection/settlement/withdraw actions are restricted to FpcAdmin permissions at controller level.
- Tenant write methods call `ResolveTenantForWrite` / `ResolveTenant`, rejecting missing tenant context.
- Tenant tables have RLS enabled/forced in migration; DB queries in services generally include `FpcId` predicates/global filters.
- Bank accounts returned to frontend are masked as `XXXXXX{last4}`; no full account number in response DTOs.

### Gaps / risks

1. **RLS not live-verified:** policy source exists; no live SQL verification was run.
2. **TsfAdmin access is inconsistent:** session permission lists omit new read permissions and frontend routes deny TsfAdmin, so the read-only role behavior is incomplete even though backend handler may allow it.
3. **`[AllowCrossTenant]` read endpoints:** list/detail/ledger/withdrawal/bank-account reads are marked cross-tenant for TsfAdmin. Handler/RLS design relies on `app.is_tsf_admin`; live tenant isolation and cross-tenant ID behavior were not tested.
4. **Bank account verification missing:** accounts returned for withdrawal/settlement are not verified; OQ-15 explicitly requires verified/eligible account enforcement.
5. **Audit trail missing:** no audit/approval history rows for money/stock/status mutations, contrary to OQ-02/OQ-16 and overall rule 11.
6. **Idempotency missing:** no idempotency-key request handling; duplicate/replayed money/stock requests are not safely deduplicated.
7. **Proof upload:** `UploadSettlementProof` only checks voucher existence, not approved status/method/ownership; uploaded orphan proof files may be possible.
8. **Global tax config:** `commodity_tax_configs` is not tenant-isolated; any tenant sees global GST configuration. Confirm whether tax configs are intentionally platform-global.

---

## 12. Future Feature Compatibility Findings

### Correct foundations

- Shared enums support future domains: `StockDomain.Produce`/`Input`, `PartyType.Farmer`/`Supplier`/`Buyer`, `PaymentMethod` including UPI; shared `IStockPostingService` and `IPartyLedgerService` are reusable.
- Produce Purchase uses existing `Farmer`, `Store`, `Commodity`, and `FarmerBankAccount` records; no duplicate `BusinessPartner`, `Buyer`, `Supplier`, address, contact, bank, or document entities were introduced.
- `party_ledger_entries` is keyed by `PartyType + PartyId`, supporting future supplier/buyer ledgers; `inventory_stock_ledger`/`balances` support `StockDomain` and item references.
- API endpoints are feature-namespaced (`/api/v1/procurement`, `/api/v1/farmer-finance`), reducing collisions.

### Missing / risky foundations

- No verified-bank status shared model; future supplier/farmer payouts will hit the same gap.
- No approval/audit history model wired into shared workflows.
- No idempotency infrastructure shared across money/stock mutations.
- Hardcoded financial-year helper rather than FPC-level financial-year configuration.
- Tax config is global, not tenant-aware; future features may need tenant exemptions/rates.
- Shared component/validation foundations listed in the matrix are partly missing, so future features will likely duplicate forms/tables/filters.
- No dedicated transactions endpoint or common ledger summary contract; future features may reuse voucher lists differently.

---

## 13. Build and Test Results

All commands were executed on 2026-12-15. Only observed results are reported.

### Frontend

| Command | Result | Details |
|---|---|---|
| `npm run build` | **FAILED** (exit 2) | `tsc -b` reported 10 errors: `Alert` `variant` vs `tone` in `PurchaseLineModal.tsx`, `FarmerFinancePage.tsx`, `ProcurementApprovalsPage.tsx`, `ProducePurchasePage.tsx`; `ProgressBar` receives `value` instead of `percent` at `FarmerFinancePage.tsx:495`. `vite build` did not execute. |
| `npm run test` | **FAILED** (exit 1) | 1 file failed, 41 passed (42 files); 2 failed, 190 passed (192 tests). Both failures are in existing `src/features/onboarding/pages/RegistrationFlowsEndToEnd.test.tsx` (CIN verification/conflict messaging), unrelated to Produce Purchase. No Produce Purchase test files exist. |
| `npm run lint` | **FAILED** (exit 1) | 3 errors, 10 warnings. Errors are in `src/shared/hooks/useInfiniteSelectOptions.ts` (React refs updated during render at lines 55–56; `reset()` called synchronously in effect at line 159). Warnings are in unrelated onboarding/layout/auth files. |

### Backend

| Command | Result | Details |
|---|---|---|
| `dotnet build FpcBackend.slnx --no-restore` | **PASSED** | 0 errors, 1 warning: EF Core Relational 10.0.4 vs 10.0.14 conflict in `Fpc.Tests`. All projects built. |
| `dotnet test tests/Fpc.Tests/Fpc.Tests.csproj --no-build --filter "FullyQualifiedName~ProcurementFoundationTests|FullyQualifiedName~AuthorizationIntentAuditTests"` | **PASSED** | 12 passed, 0 failed, 0 skipped. `ProcurementFoundationTests` is helper-only (AmountInWords/unit/FY helpers); `AuthorizationIntentAuditTests` checks endpoint permission declarations. |
| Full `dotnet test tests/Fpc.Tests` | **NOT RUN** | Outside the focused check; some tests require live DB and were not executed to avoid DB writes. |
| `dotnet ef migrations has-pending-model-changes --project src/Fpc.Infrastructure --startup-project src/Fpc.Api --no-build` | **PASSED** | "No changes have been made to the model since the last migration." Warnings about global query filters on required relationships (`Commodity`/`CommodityTaxConfig`, `Fpc`/`FpcDocumentSequence`). |
| `dotnet ef migrations list --project src/Fpc.Infrastructure --startup-project src/Fpc.Api --no-build` | **PASSED** | Connected read-only to local dev DB; `20261214112153_AddProduceProcurementAndFarmerFinance` is listed in migration history (not pending). |

### Not executed / limitations

- No live API smoke test: no running API session/login credentials were used; no login credentials available.
- No live RLS query: `psql` unavailable; existing live RLS test writes rolled-back rows and was not run under the no-DB-write constraint.
- No browser/E2E interaction test; frontend does not build.
- No visual review of pages.

---

## 14. Confirmed Root Causes

1. **Frontend not compiled after implementation:** new pages pass `Alert` `variant` prop instead of `tone` and pass `value` to `ProgressBar` instead of `percent`. This explains why the UI cannot run despite files existing.
2. **Checklist marked planned/partially built work as complete:** screen/backend items were marked `[x]` with "live E2E verified" although no procurement E2E tests exist and the build fails. Route/screen gaps and missing service features were not reflected.
3. **Settlement foundations incomplete by design/implementation:** no verified-bank flag or check, no audit/approval history, and no idempotency infrastructure; settlement/proof/withdrawal flows depend on these.
4. **Frontend/backend workflow boundary left at page-local state:** draft/review/receipt are local component states, with draft save only on final confirmation; no deep-link/refresh recovery.
5. **Business validation gaps:** commodity picker/backend accepts non-produce items; rate precision is 2 dp instead of 4; date/FY uses hardcoded UTC/Indian FY instead of FPC configuration; remove action allows zero lines.
6. **TsfAdmin read-only path not integrated end-to-end:** role seeding/handler and frontend route guards/session permission lists disagree.
7. **Shared architecture only partially followed:** missing shared components/hooks/schemas/tags; feature builds bespoke inline UI and consolidates finance into one large page.
8. **No automated coverage of new business logic:** only helper tests; concurrency, idempotency, stock/ledger posting, and API integration remain untested.

---

## 15. Missing and Incorrect Implementations

### Missing

- Approval/audit history writes for submit/approve/reject/settle/withdrawal.
- Idempotency-key storage/enforcement on money/stock mutations.
- Verified-bank flag, DTO field, and checks for withdrawal and bank-transfer settlement.
- Dedicated routes/screens for review, receipt, separate finance screens, and TsfAdmin read-only UI.
- Shared components: `EntitySelect`, `DynamicRowTable`, `CurrencyInput`, `StageStepper`, `FilterPills`, `DocumentPreviewModal`, `DocumentLetterhead`, `BankAccountSummary`, `QuantityUnitField`; shared schema/hooks.
- `FarmerLedger` and `Withdrawal` RTK tag types and full invalidation matrix.
- Procurement/finance service, API, concurrency, and frontend tests.
- Live RLS/tenant-isolation test evidence.
- Receipt UI sub-components/style plan from `produce-purchase-receipt-ui-implementation-plan.md` (plan-only pending approval).

### Incorrect

- Frontend TypeScript errors (build fails).
- Purchase date/FY validation uses hardcoded UTC/Indian FY, not FPC configured FY.
- Unit-rate precision is 2 dp vs documented 4 dp.
- Remove action not disabled at one line.
- Commodity validation does not restrict to produce/active items.
- `Settle now` is on approval details, not Settlement Progress card.
- TsfAdmin read-only route/permission integration inconsistent.
- Checklist contains false completion/E2E claims (now corrected in checklist).

---

## 16. Prioritized Corrective Implementation Plan

**Do not implement until the user approves this plan.** Proposed order:

### P0 – Restore correctness and compliance blockers

1. **Fix frontend compile errors:** replace invalid `Alert variant` with `tone`; change `ProgressBar value` to `percent`; rerun `npm run build` until 0 errors.
2. **Add audit/approval history for all transitions:** submit, approve, reject, settle, withdrawal request/approve/reject/mark-paid. Persist actor, timestamp, previous/new status, reason/UTR/reference as applicable.
3. **Add idempotency infrastructure:** `Idempotency-Key` request header/client support; server-side `IdempotencyRecord` storage and replay-safe responses for submit/approve/reject/settle/withdraw mutations.
4. **Enforce verified bank account:** add verified status to bank-account model/contract or source it from existing verification state; expose in DTO; enforce in withdrawal creation and bank-transfer settlement; filter UI accounts.
5. **Fix commodity validation:** frontend picker filters active `PRODUCE` commodities; backend rejects non-produce/inactive commodities and validates unit values.
6. **Fix OQ-14 date/FY configuration:** introduce/read FPC applicable FY configuration and use it consistently in frontend and backend; avoid browser-local/UTC-only drift.
7. **Fix TsfAdmin read-only integration:** sync hardcoded permission lists; allow TsfAdmin read-only routes/actions (hide mutation buttons) while keeping backend mutation 403 enforcement.
8. **Fix remove-line rule:** disable Remove at one line; enforce backend non-empty (already present).

### P1 – Complete workflow integration

9. **Persist and hydrate drafts at Review:** save draft on transition to Review (debounce/upsert), support refresh/re-entry, and preserve review/receipt state or route.
10. **Move/wire `Settle now` on Settlement Progress card:** add action and eligible pending-settlement list/filter; keep separate settlement modal; update progress after settlement; enforce proof/status ownership and orphan cleanup.
11. **Complete payment summaries:** show Cash and Bank Transfer amounts on entry, review, and receipt/document consistent with OQ-01.
12. **Restore dedicated routes/screens and navigation:** add review/receipt and separate finance sub-routes (or explicitly approve consolidated page), farmer overview, transactions, ledger, withdrawals, bank accounts; add farmer-record finance links.
13. **Fix Farmer Finance data behavior:** server-side filters/pagination/search/date filtering, approved-only transactions, kg-based monthly summary, consolidate filter state/hooks, remove 100-row client cap.
14. **Fix rate precision:** align entity/config/migration/frontend to `numeric(18,4)` and 4-decimal input/validation; confirm whether migration requires new migration (do not edit applied migration in shared environments).

### P2 – Architecture and test closure

15. **Implement shared component matrix and reuse:** add missing shared components/hooks/schemas; replace raw file input and hardcoded hex; extend `Table`/`Select`/`Input`/`Modal` incrementally without breaking existing consumers.
16. **Add tag types/invalidation matrix:** `FarmerLedger`, `Withdrawal`, stock/voucher invalidation after approve/settle/withdrawal; verify cache refresh in UI.
17. **Automated tests:** shared-component tests; entry/review/submit/approve/reject/settle/withdrawal integration tests; concurrency tests (double approve, parallel withdraw, duplicate idempotency); stock/ledger posting and rollback; frontend schema/component tests.
18. **Live verification:** run full backend tests with DB test doubles/available environment, read-only RLS/tenant checks, authenticated API smoke tests, and browser E2E after build passes.

### P3 – Follow-up decisions

19. Resolve receipt UI plan open questions (DTO fields, wording, T&C text, print/PDF mechanism) before implementing the 4th plan; add receipt sub-components and print stylesheet after approval.
20. Confirm global `commodity_tax_configs` ownership/governance and whether tenant-specific tax overrides are needed for future features.

---

## 17. Remaining Questions and Risks

1. Should `commodity_tax_configs` remain platform-global, or be tenant-scoped/governed? Current schema has no `fpc_id`.
2. What is the authoritative source of FPC applicable financial-year configuration (FPC record, platform setting, or environment) for OQ-14?
3. Should approval re-check farmer eligibility (plan says reuse predicate at picker/submit/approve), and what should happen if a farmer becomes inactive after submission?
4. Which bank-account verification mechanism/flag is the source of truth for OQ-02/OQ-15?
5. Should the receipt UI plan be approved as written (8-column, letterhead, party details, T&C, bottom actions) and should `PurchaseVoucherDetailDto` be extended with farmer address/phone/bank/category fields?
6. Should separate finance routes be implemented exactly as planned, or is the consolidated tab page accepted? Checklist originally marked separate screens done, which was false.
7. Are `TsfAdmin` read-only pages required in the frontend, and should settlement/withdrawal read endpoints be exposed in a read-only view for TsfAdmin?
8. What idempotency-key strategy/header contract should be standardized across features (client-generated UUID, server retention window)?
9. Does the team expect `dotnet test tests/Fpc.Tests` full suite to require a live DB, and is there a CI-safe fixture to replace rolled-back write tests?
10. The existing full frontend test suite has 2 unrelated onboarding failures; they were pre-existing/outside this feature and should be tracked separately.
11. Migration is applied to local dev DB; production/target environment migration and RLS verification remain pending.

---

## Audit Summary Counts

- **Total Markdown documents reviewed:** 13 (4 Produce Purchase + 9 master documents; none missing).
- **Total requirements verified:** 32 (21 mandatory OQ + 11 cross-cutting technical requirements).
- **Implemented and verified:** 3 (OQ-17, T-02, T-04).
- **Implemented but not fully verified:** 12.
- **Partially implemented:** 11.
- **Missing requirements:** 2 (T-03 test coverage, T-08 audit/idempotency).
- **Incorrect implementations:** 4 (OQ-14, T-01 build, T-10 checklist accuracy, T-11 rate precision).
- **Frontend integration issues:** 8 (FR-01–FR-08).
- **Backend integration issues:** 10 (BE-01–BE-10, including build/migration observations).
- **Database integration issues:** 4 (DB-01–DB-04 findings: precision, global tax config, live RLS limitation, missing audit/verified fields).
- **Shared component reuse issues:** 6.
- **Security issues:** 8.
- **Tests actually executed:** frontend build (failed), frontend tests (failed 2 unrelated), frontend lint (failed 3 errors/10 warnings), backend solution build (passed), focused backend tests (12 passed), EF pending-model check (passed), EF migration list (passed, read-only). Full backend/frontend E2E and live RLS were not run.
- **Highest-priority root causes:** frontend compile errors; missing audit history/idempotency; missing verified-bank enforcement; incomplete commodity/date validation; page-local draft/workflow state; inconsistent TsfAdmin access; checklist marked unverified work complete.
- **Scope confirmation:** no source code, API contract, database schema/data, migration, package, or unrelated feature was modified; no migration or database write was executed. Only this audit report and `produce-purchase-checklist.md` were written/updated.
