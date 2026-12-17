# Supplier Details / Supplier Management — Implementation Checklist (Flow 05)

Inseparable companion to `supplier-details-implementation-plan.md` (v6 validated 2026-12-16). Task IDs map to plan sections. Check off only after code/tests/DB evidence exists. This checklist is the implementation task list — not a claim that work is done.

**Legend:** `[EXISTING]` verify/reuse only — do not re-implement. `[NEW]` implement. `[EXT]` additive change to existing code. `[OQ]` blocked until the open question is answered.

---

## G0 — Pre-implementation gates (do first)

- [ ] **G0.1** Confirm decisions for OQ-SD-01…OQ-SD-21 (especially OQ-SD-03 invoice source, OQ-SD-04 numbering, OQ-SD-07 statement persistence, OQ-SD-10 Record purchase route, OQ-SD-17/18 mobile, OQ-SD-19 download, OQ-SD-20 delete, OQ-SD-21 payment status).
- [ ] **G0.2** Recheck working tree in both repos before coding: Flow 03 is uncommitted working-tree code; confirm which files changed since validation; do not overwrite developer work.
- [ ] **G0.3** Verify DB migration state: `dotnet ef migrations list --project src/Fpc.Infrastructure --startup-project src/Fpc.Api --no-build` — all migrations through `20261215120510_AddBuyerFinanceLedgerAndPayments` applied; `20261216053020_AddSupplierProcurementAndInputStock` pending locally. Record target/dev DB status; apply Flow 03 migration there only after approval.
- [ ] **G0.4** Register that this validation task **changed only the two Supplier Details documents**; source/DB/migrations/packages/other docs were not touched.
- [ ] **G0.5** Confirm approval to begin implementation.

---

## 1. Existing functionality — reuse only (do not rebuild)

- [ ] **1.1 [EXISTING]** Business Partner identity, roles (`BUYER`/`SUPPLIER`), 1:1 `Supplier` profile, `BusinessPartnerBankAccount`, `BusinessPartnerDocument`, `FpcPartnerSequence`. No new supplier/org/contact/address/bank/document identity tables.
- [ ] **1.2 [EXISTING]** Supplier directory, profile, create/edit, status, delete, auto code `SUP-###`, lookup, bank add/set-primary/delete/reveal, documents list/upload/delete, PII reveal modal. Preserve existing UI/behaviour and tests.
- [ ] **1.3 [EXISTING]** Shared ledger infrastructure: `party_ledger_entries`, `IPartyLedgerService`/`PartyLedgerService` (`PartyType.Supplier` exists), `INumberSequenceService`, `fpc_document_sequences`; migration applied. Do not create `supplier_ledger_entries` or `SupplierLedgerEntry`.
- [ ] **1.4 [EXISTING]** Flow 03 code in working tree: 7 supplier-procurement/input-stock tables, `SupplierProcurementController`, `PurchaseOrderService`, `GoodsReceiptService`; PO list supports `supplierId`, dates, search, paging. Reuse data/APIs; do not duplicate PO/receipt logic. Migration pending locally.
- [ ] **1.5 [EXISTING]** Shared frontend primitives: `StatCard`, `StatCardGrid`, `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `ProfileSectionCard`, `ProfileDetailsGrid`, `MoneyValue`, `StatusBadge`, `Table`, `Pagination`, `PrintPortal`, `useFpcLetterhead`, `print-document.css`, `PageHeader`, modals/inputs, `PartnerIdentityFields`, `PartnerBankFields`, `PartnerRevealModal`, `PartnerListingTable`. Reuse; do not create duplicate `StatCard`, buyer/farmer-specific copies or new styles folders.
- [ ] **1.6 [EXISTING]** Shared profile validation (`commonPartnerSchema`, `createSupplierFormSchema`, `bankAccountSchema`) and backend partner validators (GSTIN/PAN/IFSC/PIN/mobile). Extend only where listed.
- [ ] **1.7 [EXISTING]** Produce Purchase (`PurchaseVoucher`/farmer settlement), Buyer finance (`BuyerProfilePage`, `BuyerFinanceService`, `BuyerPayments`/allocations) are reference/pattern only. Do not use Produce Purchase for supplier history; do not modify Buyer/Farmer behaviour; do not copy Buyer's accrual ledger design into Supplier.
- [ ] **1.8 [EXISTING]** TsfAdmin read-only routes `/admin/suppliers`, `/admin/suppliers/:supplierId`; FpcAdmin routes `/fpc/suppliers`, `/new`, `/:supplierId`, `/:supplierId/edit`; `Supplier.View` + `[AllowCrossTenant]` for supplier GETs.

---

## 2. Database and migration tasks (all `[NEW]` unless marked)

- [ ] **2.1 [EXT]** Add verification columns to `business_partner_bank_accounts`: `verification_status` (Pending/Verified/Rejected, default/backfill `Pending`, CHECK), `verified_at_utc`, `verified_by_user_id`, `verification_notes` (≤500). Existing rows backfilled `Pending`; existing encrypted fields untouched.
- [ ] **2.2 [EXT]** Update EF configuration for bank verification columns/checks; no duplicate bank table.
- [ ] **2.3 [NEW]** Entity `SupplierInvoice`: FpcId, SupplierId, optional `PurchaseOrderId` FK to Flow 03 PO, `InvoiceNumber`, `InvoiceDate`, `DueDate`, `TaxableAmount`, `GstAmount`, `TotalAmount`, `Status`, `IdempotencyKey?`, audit/soft-delete/concurrency. UQ `(fpc_id, supplier_id, invoice_number)`; IX supplier/date, due/status, PO; CHECK amounts ≥ 0 and due ≥ invoice date; numeric(18,2).
- [ ] **2.4 [NEW]** Entity `SupplierPayment`: FpcId, SupplierId, `PaymentNumber`, `PaymentDate`, `Mode`, `BankAccountId`, `BankUtr`, beneficiary snapshots (`BeneficiaryAccountHolderSnapshot`, `BeneficiaryBankNameSnapshot`, `BeneficiaryLastFourSnapshot`, `BeneficiaryIfscSnapshot`), `Amount`, `Status`, `Remarks?`, audit/soft-delete/concurrency. UQ `(fpc_id, payment_number)`; IX supplier/date, bank; CHECK amount > 0.
- [ ] **2.5 [NEW]** Entity `SupplierPaymentAllocation`: FpcId, SupplierPaymentId, SupplierInvoiceId, SupplierId, `AllocatedAmount > 0`, audit/soft-delete/concurrency. UQ `(supplier_payment_id, supplier_invoice_id)`; IX supplier/invoice; FK payment Cascade, invoice/supplier Restrict. Mirrors `buyer_payment_allocations`.
- [ ] **2.6 [NEW]** Create migration `AddSupplierFinanceAndBankVerification`: 3 new tables + bank verification columns + constraints/indexes/FKs; update model snapshot. `Down()` reverses only this migration.
- [ ] **2.7 [NEW]** Add RLS `ENABLE`/`FORCE` + `fpc_tenant_isolation_policy` to all 3 new tables (copy applied migration pattern). Confirm existing `party_ledger_entries` RLS is already present and needs no change.
- [ ] **2.8 [NEW]** No `supplier_statements` table by default; if OQ-SD-07 approves persisted statements, add table/design before implementation (not in default migration).
- [ ] **2.9 [NEW]** Verify no new organisation/address/contact/bank/document/ledger tables; `party_ledger_entries`, Flow 03 tables, Buyer tables untouched by this migration.
- [ ] **2.10 [NEW]** Generate/review migration SQL and test rollback/additive behavior on a non-production DB; confirm existing bank rows remain and show Pending.
- [ ] **2.11 [NEW]** Run `dotnet ef migrations has-pending-model-changes` / model snapshot check; apply migration only to approved dev/test DB; never production without approval.
- [ ] **2.12 [NEW]** Document migration ordering: Flow 03 migration `20261216053020` must be applied before supplier finance integration/tests rely on `purchase_orders`.

---

## 3. Backend — shared/domain/extensions

- [ ] **3.1 [EXT]** Extend `PartnerBankAccountDto` with verification status/verified date/verified-by/notes; add request DTO for bank edit; keep existing response fields/consumers compatible.
- [ ] **3.2 [EXT]** Add `UpdateBankAccountAsync` and `VerifyBankAccountAsync` to `IBusinessPartnerService`/`BusinessPartnerService.Workflows.cs`: encrypt/hash update if account number changes; reset verification to `Pending` on beneficiary change; preserve old payment snapshots; verify sets status/verifier/time/notes; audit; tenant checks. Existing add/primary/delete/reveal methods stay behavior-compatible.
- [ ] **3.3 [EXT]** Supplier delete guard: block soft-delete while open payable exists (mirror `DeleteBuyerAsync` `BUYER_HAS_OPEN_BALANCE`); decide PO/invoice blocking per OQ-SD-20; return explicit error.
- [ ] **3.4 [EXT]** Add mobile ≠ 10-digit landline cross-field validation (service + frontend schema). Keep existing 10-digit `[6-9]` service/DB/Zod rule; **do not** implement the old incorrect "11-digit landline passes backend" fix. Optionality/verified-mobile per OQ-SD-17/18. GSTIN checksum only if OQ-SD-08 approved.
- [ ] **3.5 [NEW]** Add `SupplierPayablesCalculator` (pure): posting direction, period opening/closing, ordering by `(entry_date, posted_at_utc, id)`, invoice outstanding, statement totals, category split summation helper if useful. Unit tests in same task.
- [ ] **3.6 [NEW]** Add `ISupplierFinanceService` + implementation split Queries/Workflows/Document; register in DI; add 3 DbSets/configurations to `IFpcDbContext`/`FpcDbContext`.
- [ ] **3.7 [NEW]** Invoice posting workflow: validate supplier/non-deleted, unique invoice per supplier/FPC, PO belongs to supplier/FPC when linked, amounts/due date; transaction; post credit via `IPartyLedgerService` (`reference_type = SUPPLIER_INVOICE`, `reference_id = invoice.Id`); idempotency/unique; audit. OQ-SD-03 manual vs generated from received PO.
- [ ] **3.8 [NEW]** Payment posting workflow: require verified primary/approved beneficiary; require mode + UTR per policy; validate allocations sum = payment amount, each ≤ invoice outstanding, total ≤ open payable unless OQ-SD-05 approved; transaction + execution strategy + advisory lock `supplier-payment:{fpcId}:{supplierId}`; create payment + allocations + ledger debit via `IPartyLedgerService` (`SUPPLIER_PAYMENT`); snapshot beneficiary holder/bank/last4/IFSC; payment number via `INumberSequenceService` (`SUPPLIER_PAYMENT`, `PAY-OUT`); audit/idempotency. OQ-SD-21 status default.
- [ ] **3.9 [NEW]** Ledger read: opening before `from`, period entries ordered by date/posted/id, running balance, credits total/count, debits total/count, closing payable, signed amount + `balanceSide`, exclude opening/closing from posted count. Do not use stored `PartyLedgerEntry.RunningBalance` for back-dated rewind. Opening entry `SUPPLIER_OPENING` via `IPartyLedgerService` per OQ-SD-15.
- [ ] **3.10 [NEW]** One aggregation source: overview KPIs, ledger summary, statement totals all call same ledger period calculation; overview primary bank reads same primary account as Bank tab (guard D-01/D-02).
- [ ] **3.11 [NEW]** Overview query: supplier/header info, payment terms, open payable, total purchases, last purchase, latest payment status, products from `input_product_suppliers`/PO history, primary bank summary, contact warning (legacy/invalid mobile; never treat landline as mobile).
- [ ] **3.12 [NEW]** Purchase history query reading Flow 03 `purchase_orders` filtered by `supplier_id`: search PO number/supplier invoice/item, status filter, date range, paging; join `supplier_invoices`/allocations for paid/payable/status; return Flow 03 `receiptStatus`; handle `Unbilled` per OQ-SD-03. No duplicate purchase table.
- [ ] **3.13 [NEW]** Purchase items query from `purchase_order_lines` + received quantity/receipts; category split from `CategorySnapshot` summing line amounts and verifying total = Σ items; stock-received query from `goods_receipts`/lines; verify PO belongs to supplier/FPC; supplier category and input product category remain separate enums (D-12).
- [ ] **3.14 [NEW]** Payments list query filtered by supplier/account/period; statement query builds header/period/rows/totals/outstanding invoice; no sequence increment on GET; statement reference per OQ-SD-07; due date after period end allowed without implying due inside period.
- [ ] **3.15 [NEW]** CSV export service for filtered ledger; stable column order; audit export with actor/permission.
- [ ] **3.16 [EXISTING]** Reuse `IPartyLedgerService`, `INumberSequenceService`, `AuditLog`, `IdempotencyRecord`, `PiiRevealAuditService`, tenant/current-user services; do not create a second sequence or ledger implementation.
- [ ] **3.17 [NEW]** Structured errors for: unverified/non-primary bank, invalid allocations/overpayment, duplicate invoice/payment, missing UTR, cross-supplier PO, supplier with open payable, invalid period, missing statement data.

---

## 4. Backend — API and authorization

- [ ] **4.1 [NEW]** Add supplier finance actions to `SuppliersController` (or same-prefix controller) with `[Authorize(AuthenticatedOnly)]` + `[RequirePermission]`:
  - [ ] `GET /api/v1/suppliers/{id}/overview` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/purchases` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/purchases/{purchaseId}/items` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/purchases/category-split` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/stock-received` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/ledger` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `GET /api/v1/suppliers/{id}/ledger/export?format=csv` — `SupplierFinance.Export`
  - [ ] `GET /api/v1/suppliers/{id}/payments` — `Supplier.View` + `[AllowCrossTenant]`
  - [ ] `POST /api/v1/suppliers/{id}/payments` — `SupplierFinance.Manage`
  - [ ] `POST /api/v1/suppliers/{id}/invoices` — `SupplierFinance.Manage`
  - [ ] `GET /api/v1/suppliers/{id}/statement?from&to` — `Supplier.View` + `[AllowCrossTenant]`
- [ ] **4.2 [EXT]** Add to `BusinessPartnersController` / `IBusinessPartnerService`: `PUT /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}` and `POST /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}/verify`; both `BankAccount.Manage`; tenant-scoped; no `[AllowCrossTenant]`; existing add/primary/delete/reveal/doc actions unchanged. Use this canonical partner route; do **not** add duplicate `/suppliers/{id}/bank-accounts` list/verify routes.
- [ ] **4.3 [NEW]** Permissions: add `SupplierFinance.Export` + `SupplierFinance.Manage` to `Permissions.cs` and `IsFpcAdminOnlyPermission`; seed FpcAdmin in `DbInitializer`; check `AuthHelpers.cs`/`AuthService.Workflows.cs` (TsfAdmin keeps read via existing `Supplier.View`; no `bankAccount:verify` new permission; no new `SupplierFinance.View` by default).
- [ ] **4.4 [NEW]** Add permission declarations/audit coverage for every new endpoint; no anonymous endpoints; GETs only carry `[AllowCrossTenant]`; writes tenant-scoped and reject TsfAdmin (403).
- [ ] **4.5 [EXISTING]** Reuse existing supplier/bank/document/reveal endpoints without breaking them; supplier GETs already `[AllowCrossTenant]`.
- [ ] **4.6 [NEW]** Do not add `GET /suppliers/{id}/bank-accounts` or `GET /suppliers/{id}/statement/download`; statement download is browser print unless OQ-SD-19 approves server file.
- [ ] **4.7 [NEW]** Update `AuthorizationIntentAuditTests.cs` pinned totals after adding endpoints; run test to derive exact counts. Confirm no policy weakening (`DefaultPolicy`/`FallbackPolicy` intact).
- [ ] **4.8 [NEW]** Tenant isolation tests for new finance tables/endpoints: cross-tenant supplier/PO/payment/statement ⇒ 404; RLS policies present.

---

## 5. Shared frontend components and infrastructure

- [ ] **5.1 [NEW]** Add shared `LedgerTable` (date/reference/particulars/debit/credit/running balance, optional statement variant, footer totals, server-order preserving, keyboard/semantic table). Do not edit Buyer's ledger table.
- [ ] **5.2 [NEW]** Add shared `PeriodSelector` (from/to, validation, optional `Apply period` action, controlled state) and integrate existing date input/form primitives.
- [ ] **5.3 [NEW]** Add shared `CategorySplitChart` using CSS/SVG bars (no chart library unless OQ-SD-11 approves one); total = Σ item amounts; empty state hides chart.
- [ ] **5.4 [NEW]** Add shared `ExportButton` (disabled on empty; calls export handler).
- [ ] **5.5 [NEW]** Add shared `InlineValidationBanner` for contact warning and form/validation notices.
- [ ] **5.6 [NEW]** Export all new shared components from `src/shared/components/index.ts`; add component tests.
- [ ] **5.7 [EXISTING]** Reuse existing `StatCard`/`StatCardGrid` for summary metrics instead of new `LedgerSummaryCards`; reuse shared profile/table/money/status/print components. Keep supplier-specific `PaymentHistoryTable`/`BankVerificationCard`/`SupplierAccountStatementDocument` under supplier feature unless later shared.
- [ ] **5.8 [NEW]** Extend `businessPartners.endpoints.ts` / API layer with supplier finance paths; reuse existing `Supplier` tag and `PurchaseOrder` tag with sub-IDs; no new Redux slice; no global state unless truly shared. If a new tag is added, update `tagTypes.ts` in same change (default: none).
- [ ] **5.9 [EXISTING]** Centralized styles only (`src/styles`, existing print CSS/Tailwind patterns); no duplicate styles folder/hardcoded design system.

---

## 6. Frontend — Supplier Details implementation

### 6.1 API, types, hooks

- [ ] **6.1.1 [NEW]** Create supplier finance types/DTO mirrors under `src/features/supplier-details/types/`; align with backend DTOs (§16 plan).
- [ ] **6.1.2 [NEW]** Add RTK Query endpoints for overview, purchases, items, category split, stock received, ledger, export, payments list/create, invoices create, statement; use `Supplier` tag + `FIN_${supplierId}` invalidation; reuse existing supplier/bank/reveal API methods; ensure errors use existing envelope handling.
- [ ] **6.1.3 [EXT]** Add `updatePartnerBankAccount`, `verifyPartnerBankAccount` mutations and (if evidence upload UI approved) document upload/delete methods to `businessPartnersApi.ts`/endpoints.
- [ ] **6.1.4 [NEW]** Add query/filter hooks with strongly typed state objects; period URL params for ledger/statement; no one-`useState`-per-filter; no `useEffect` for derived data/filtering/RTK-fetched state; use event handlers/derived values.

### 6.2 Profile shell and routing

- [ ] **6.2.1 [EXT]** Extend `PartnerProfileLayout` additively with optional `tabs`/content API; extract default overview/details/transactions/documents sections into child components if needed; default render and `BusinessPartnerManagement.test.tsx` remain unchanged. Note: BuyerProfilePage uses shared `ProfilePageLayout`, not this component; do not edit Buyer.
- [ ] **6.2.2 [EXT]** Update `SupplierProfilePage.tsx` to compose tabs: `overview`, `details`, `purchases`, `transactions`, `ledger`, `bank-account`, `statement`, `documents`; preserve `readOnly`/`basePath` for TsfAdmin and existing Details/Documents behavior; tab via `?tab=` (default overview) using `useSearchParams`.
- [ ] **6.2.3 [NEW]** No new routes required; keep existing FpcAdmin/TsfAdmin routes and edit route. If subroutes are later chosen instead of `?tab=`, update routing/checklist/tests together (default is `?tab=`).
- [ ] **6.2.4 [EXT]** `Record purchase` navigates to `/fpc/procurement/input-catalogue?supplierId=<id>`; add additive query-param support in Flow 03 `PurchaseCataloguePage`/`useCatalogueFilters` so catalogue filters by supplier when param present without changing default catalogue behavior (OQ-SD-10). Hide for TsfAdmin readOnly.
- [ ] **6.2.5 [EXT]** Add additive supplier link from Flow 03 PO detail/document to supplier profile if not already present; do not alter Flow 03 workflows.

### 6.3 Overview tab (F23)

- [ ] **6.3.1 [NEW]** Header identity with existing mask/initials/chips; KPI cards (open payable, payment terms, total purchases, last purchase) from `/overview`; resolve OQ-SD-13 duplicate card (keep one default).
- [ ] **6.3.2 [NEW]** Business/contact details using `ProfileDetailsGrid`; masked mobile reveal via existing `PartnerRevealModal`; masked bank account using backend-returned mask; no alternate mask format.
- [ ] **6.3.3 [NEW]** Payables summary card (`View transactions` → Transactions tab), Banking card (`View banking details` → Bank Account tab), Inventory connection products (`Stock received` → Purchase History/Stock received view), Latest purchase (`View purchase` → Flow 03 PO route).
- [ ] **6.3.4 [NEW]** Contact warning banner using shared `InlineValidationBanner`; show for legacy/invalid mobile only; never label landline as mobile or accept it; wording aligned to OQ-SD-17/18.
- [ ] **6.3.5 [EXT]** Preserve existing `Edit supplier` link to `/suppliers/:id/edit` and reveal actions.

### 6.4 Purchase History tab (F24)

- [ ] **6.4.1 [NEW]** KPI row (total purchases, open payable, orders received, last purchase) from overview/purchases data; no hardcoded sample values.
- [ ] **6.4.2 [NEW]** Category split chart from `/purchases/category-split` using `CategorySplitChart`; no maintained totals; verify sum = items total.
- [ ] **6.4.3 [NEW]** Stock received card from `/stock-received` with `View stock received` navigation to filtered/receipt context or Flow 03 PO receipts.
- [ ] **6.4.4 [NEW]** Purchase history table: search, status filter, period, export, pagination; columns reference/date, items, total, paid, payable, status, actions; `View purchase` → Flow 03 PO detail/document; hide pagination for one page. Use Flow 03 PO number as reference (D-07).
- [ ] **6.4.5 [NEW]** Item detail panel/table via `/purchases/{id}/items`: item, category, quantity, unit, rate, amount, received/stock status, total row with item count/completion; no duplicate filter toolbar (D-13).
- [ ] **6.4.6 [NEW]** Empty/loading/error states; unbilled status text when OQ-SD-03 pending/default.
- [ ] **6.4.7 [NEW]** `Record purchase` CTA with Flow 03 catalogue query integration (6.2.4); hidden for TsfAdmin.

### 6.5 Transactions tab

- [ ] **6.5.1 [NEW]** Supplier transactions view (invoices/payments/PO receipts activity) according to OQ-SD-12, consistent with Ledger totals; default layout's empty stub remains for non-supplier default tests.
- [ ] **6.5.2 [NEW]** `View transactions` from Overview switches to this tab; loading/empty/error states.

### 6.6 Ledger tab (F25)

- [ ] **6.6.1 [NEW]** Summary cards using `StatCardGrid`: opening balance, credits·invoices (+count), debits·payments (+count), closing payable; as-of dates and balance side from API.
- [ ] **6.6.2 [NEW]** Ledger filter bar: period, search reference/particulars, entry-type filter, `Export CSV` via API (`SupplierFinance.Export`), pagination; strongly typed state.
- [ ] **6.6.3 [NEW]** `LedgerTable`: opening row, dated entries, closing/totals row; running balance; posted-entry count excludes opening/closing; verify D-01/D-05/D-17 formatting.
- [ ] **6.6.4 [NEW]** Empty/loading/error states; period preserved on refresh (URL params); verify closing = opening + credits − debits on screen.

### 6.7 Bank Account tab (F26)

- [ ] **6.7.1 [NEW]** Registered bank card: primary badge, holder, bank, masked account (existing backend mask; reveal via existing modal), account type, IFSC, branch, methods, currency.
- [ ] **6.7.2 [NEW]** Verification card: status badge, method/notes, verified date, verifier; show Pending/Rejected states; notice that payments require verified primary beneficiary.
- [ ] **6.7.3 [EXT]** `Edit bank details` using existing `PartnerBankFields`/new `PUT` endpoint; warn before save that verification resets to Pending; refresh supplier/tag after save; preserve old payment snapshots display.
- [ ] **6.7.4 [EXISTING]** Add/set-primary/delete/reveal bank CRUD and documents from existing profile remain available; no duplicate bank CRUD implementation. Verify/edit only for FpcAdmin, hidden for TsfAdmin readOnly.
- [ ] **6.7.5 [NEW]** Payments to this account: period total + table (date, payment/invoice, mode, UTR, amount, status); empty/loading/error; hide pagination for one page; status from API.
- [ ] **6.7.6 [NEW]** Add bank verification/edit tests and payment list rendering.

### 6.8 Account Statement tab (F27)

- [ ] **6.8.1 [NEW]** Statement period card (`PeriodSelector`, start/end, `Apply period`), validation start ≤ end, default from FY start/today; period in URL/search params; preserves applied period on print.
- [ ] **6.8.2 [NEW]** Supplier statement document using `PrintPortal` + `useFpcLetterhead` + existing `print-document.css`: FPC letterhead, title, statement number, issued date, supplier block, period/currency/terms.
- [ ] **6.8.3 [NEW]** Statement table with balance-brought-forward row, dated document rows, payments/invoices columns, running balance, period totals/closing payable; reuse `LedgerTable` statement variant.
- [ ] **6.8.4 [NEW]** Outstanding invoice block: invoice number, due date, status (including partially paid), mode, beneficiary last four, net payable. Only show due date semantics correctly when due date is after period end (D-06).
- [ ] **6.8.5 [NEW]** `Print` and `Download statement` actions using browser print/save-as-PDF; no server PDF endpoint by default (OQ-SD-19). Disable/hide download if no document/print unavailable? Print button always available with empty-period message; loading/error states; tested with period preservation.
- [ ] **6.8.6 [EXT]** TsfAdmin read-only can view/print but must not post/edit/verify; write controls hidden; backend enforces.

---

## 7. Tests and verification

- [ ] **7.1 [NEW]** Backend unit tests for `SupplierPayablesCalculator`: credit/debit direction, opening/closing, running balance ordering including back-dated entries, partial/multiple allocations, statement totals, zero/negative guards.
- [ ] **7.2 [NEW]** Backend integration tests for invoice posting (credit ledger), payment posting (debit ledger + allocations + snapshot + verified beneficiary requirement), duplicate/idempotency, overpayment rejection, unverified bank rejection, bank edit reset + historical snapshot preservation, supplier delete guard, CSV export, statement payload, cross-supplier PO rejection.
- [ ] **7.3 [NEW]** Backend integration tests reading Flow 03 supplier-filtered PO/receipt data after applying `20261216053020` in test DB; verify category split sums PO line amounts and item/stock received data.
- [ ] **7.4 [NEW]** Backend auth tests: permissions for every new endpoint, `[AllowCrossTenant]` only on intended GETs, TsfAdmin 403 on writes, cross-tenant 404, `AuthorizationIntentAuditTests` updated counts.
- [ ] **7.5 [NEW]** RLS/database tests: new tables have RLS; migration backfills bank rows Pending; constraints/indexes enforced; no duplicate tables; existing `party_ledger_entries` unchanged.
- [ ] **7.6 [NEW]** Frontend component tests for new shared components and supplier tabs/components; existing `PartnerProfileLayout` default test unchanged; `BuyerProfilePage`/Buyer ledger/statement and Farmer tests unchanged.
- [ ] **7.7 [NEW]** Frontend MSW integration tests: tab navigation (`?tab=`), period apply/refresh, Record purchase query navigation, TsfAdmin readOnly hides Edit/Record/Payment/Verify/Download mutations, empty/loading/error states.
- [ ] **7.8 [NEW]** Data-consistency tests: overview KPIs/primary bank/ledger summary/statement totals reconcile for same supplier/period (D-01/D-02); no stale tag after invoice/payment/bank mutation.
- [ ] **7.9 [EXISTING]** Regression: Supplier CRUD/profile/create/edit/bank/documents/reveal; Buyer directory/profile/form/ledger/statement; Producer Purchase; Buyer Buy Commodity; Flow 03 PO/receipt/catalogue; Farmer finance. Document only pre-existing unrelated failures.
- [ ] **7.10 [EXISTING]** Commands: frontend affected Vitest + `npm run lint` + `npm run build`; backend `dotnet build FpcBackend.slnx --nologo` + focused/full `dotnet test` as appropriate; migration script and pending-model check. Do not weaken/skip tests to pass.

---

## 8. Acceptance, smoke and handover

- [ ] **8.1** Supplier profile acceptance: overview, edit, contact validation, GSTIN validation, payment terms, supplier status.
- [ ] **8.2** Procurement acceptance: purchase history, item details, category chart, stock received navigation, purchase export, reference tracking.
- [ ] **8.3** Financial ledger acceptance: opening balance, invoice credits, payment debits, running balance, outstanding payable, partial payment tracking, ledger CSV.
- [ ] **8.4** Bank acceptance: primary account, masking, verification, edit bank, payment history, UTR tracking.
- [ ] **8.5** Statement acceptance: custom period, opening balance, entries, running balance, outstanding invoice, print, download.
- [ ] **8.6** Smoke walkthrough on dev/test with approved seed data for screens 1–5; confirm figures reconcile and bank shown on Overview matches Bank tab. **Do not run against production data without approval.**
- [ ] **8.7** Confirm no new duplicate organisation/address/contact/bank/document/ledger/statement tables; no `SupplierLedgerEntry`; Flow 03 migration applied before smoke.
- [ ] **8.8** Confirm no source/DB/package changes from this documentation-validation task; only the two Supplier Details documents changed (check `git status` scoped).
- [ ] **8.9** After implementation, schedule a separate follow-up doc sync for `00-overall-feature-architecture.md` and `01-reusable-forms-and-components.md`; do not edit other Markdown files in this validation task.
