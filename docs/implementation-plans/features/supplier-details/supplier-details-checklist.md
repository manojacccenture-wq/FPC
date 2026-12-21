# Supplier Details / Supplier Management — Implementation Checklist (Flow 05)

Inseparable companion to [supplier-details-implementation-plan.md](file:///D:/Manoj_Space/projects/FPC/docs/implementation-plans/features/supplier-details/supplier-details-implementation-plan.md) (**v8**, updated **2026-12-19** with confirmed **`OQ-SD-20` Supplier Deactivation Instead of Deletion** and Phase 4 Implementation Readiness Review). Check off only after code/tests/DB evidence exists.

**Legend:** `[EXISTING]` verified present & reusable — do not rebuild. `[NEW]` implement. `[EXT]` additive enhancement. `[CONFIRMED]` owner-approved rule. `[GATE]` pending final sign-off before coding.

---

## G0 — Pre-Implementation Gates & Readiness Review

- [x] **G0.1a [CONFIRMED]** `OQ-SD-20` confirmed by Owner (2026-12-19): **Supplier Deactivation Instead of Deletion** (with explicit `Activate Supplier` reactivation, zero hard deletes, history preserved, deactivated suppliers blocked from new POs).
- [ ] **G0.1b [GATE]** Confirm final individual sign-off on remaining 20 Option A defaults (`OQ-SD-01`–`OQ-SD-19`, `OQ-SD-21`) and zero-history delete policy (allow soft-delete when zero history vs always deactivate).
- [ ] **G0.2 [GATE]** Obtain explicit user approval of Phase 4 Readiness Review before modifying any source code or creating/applying migrations.
- [ ] **G0.3 [EXISTING]** Verified `fpc_management_dev`: **44** applied migrations through `20261218123128_AddGoodsReceiptBatchesAndProductTrackingConfig` (`97` tables); zero supplier AP tables yet; `party_ledger_entries` has `8` Farmer rows, `0` Supplier rows. Local only — never touch production.
- [ ] **G0.4 [EXISTING]** Verify `git status` on both Frontend and Backend before coding; preserve all prior approved Flow 03 / Flow 04 / Centralized Sorting changes.

---

## 1. Existing Functionality Verified Present — Reuse Only

- [ ] **1.1 [EXISTING]** Business Partner identity, roles (`BUYER`/`SUPPLIER`), 1:1 `Supplier`, `BusinessPartnerBankAccount`, `BusinessPartnerDocument`, `FpcPartnerSequence`.
- [ ] **1.2 [EXISTING]** Supplier CRUD, `PATCH /api/v1/suppliers/{id}/status` (`UpdateSupplierStatusAsync`), `SUP-###` sequence, bank add/set-primary/delete/reveal, document upload/list/delete, `PartnerRevealModal`, `SupplierQuickViewModal`.
- [ ] **1.3 [EXISTING]** `GET /api/v1/suppliers/{id}/overview` (`GetSupplierOverviewAsync`) and rebuilt `SupplierProfilePage.tsx` (`ProfilePageLayout`, `ProfileHeader`, `StatCardGrid`, `SupplierOverviewTab.tsx`).
- [ ] **1.4 [EXISTING]** Shared ledger table & writer: `party_ledger_entries`, `IPartyLedgerService` / `PartyLedgerService` (`PartyType.Supplier`), `INumberSequenceService`. No `supplier_ledger_entries`.
- [ ] **1.5 [EXISTING]** Flow 03 fully migrated (`purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `goods_receipt_line_batches`). **Verified:** `InputCatalogueService` & `PurchaseOrderService` (`GetEligibleSuppliersAsync`, `ComputeOrderTaxSnapshotAsync`, `CreatePurchaseOrderAsync`) **already reject `Inactive` suppliers**, while `GoodsReceiptService` allows completing active POs placed before deactivation.
- [ ] **1.6 [EXISTING]** Centralized sorting (`Fpc.Application/Common/Pagination/`: `SortProfile<T>`, `ISortableQuery`, `QueryableSortingExtensions`, `ToPagedResultAsync`).
- [ ] **1.7 [EXISTING]** Shared UI primitives (`ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `ProfileSectionCard`, `ProfileDetailsGrid`, `StatCard`, `StatCardGrid`, `MoneyValue`, `StatusBadge`, `Table`, `Pagination`, `SegmentedChoice`, `ConfirmationModal`, `PrintPortal`, `useFpcLetterhead`, `print-document.css`, `profile.css`, `PartnerBankFields`, `PartnerRevealModal`, `PartnerListingTable`, `PartnerProfileLayout`).
- [ ] **1.8 [EXISTING]** `BuyerProfilePage.tsx` & `BuyerFinanceService.cs` (reference only — do **not** modify).
- [ ] **1.9 [EXISTING]** `TsfAdmin` read-only routes `/admin/suppliers`, `/admin/suppliers/:supplierId` and `Permissions.Supplier.View` + `[AllowCrossTenant]` GETs.

---

## 2. Database & Migration Tasks (Local Dev Only)

- [ ] **2.1 [EXT]** Add 4 verification columns to `business_partner_bank_accounts` (`verification_status` default/backfill `'Pending'` + CHECK, `verified_at_utc`, `verified_by_user_id`, `verification_notes` ≤ 500) preserving all encrypted fields & unique indexes.
- [ ] **2.2 [NEW]** Entity/config `SupplierInvoice` (`supplier_invoices`): `FK -> fpcs (Restrict)`, `FK -> suppliers (Restrict)`, nullable `FK -> purchase_orders (Restrict)`, filtered UQ `(fpc_id, supplier_id, invoice_number)`, filtered UQ `(fpc_id, idempotency_key)`, CHECK amounts & `due_date >= invoice_date`, `numeric(18,2)`.
- [ ] **2.3 [NEW]** Entity/config `SupplierPayment` (`supplier_payments`): `FK -> fpcs/suppliers/business_partner_bank_accounts (Restrict)`, beneficiary snapshot columns, filtered UQ `(fpc_id, payment_number)`, filtered UQ `(fpc_id, idempotency_key)`, CHECK `amount > 0`.
- [ ] **2.4 [NEW]** Entity/config `SupplierPaymentAllocation` (`supplier_payment_allocations`): `FK -> supplier_payments (Cascade)`, `FK -> supplier_invoices/suppliers (Restrict)`, filtered UQ `(supplier_payment_id, supplier_invoice_id)`, CHECK `allocated_amount > 0`.
- [ ] **2.5 [NEW]** Create additive migration `AddSupplierFinanceAndBankVerification`, verify SQL script & clean `Down()`, verify `has-pending-model-changes` clean, apply locally on `fpc_management_dev` only.
- [ ] **2.6 [NEW]** Add PostgreSQL `ENABLE`/`FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy` on all 3 new AP tables.
- [ ] **2.7 [NEW]** Verify `ON DELETE RESTRICT` on all supplier historical FKs (`purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `supplier_payment_allocations`) blocks hard deletion (`OQ-SD-20`).

---

## 3. Backend — Domain, Application, Services & `OQ-SD-20` Lifecycle

- [ ] **3.1 [EXT]** Extend `PartnerBankAccountDto` + add `UpdatePartnerBankAccountRequest` / `VerifyPartnerBankAccountRequest`.
- [ ] **3.2 [EXT]** Extend `BusinessPartnerService.Workflows.cs`:
  - `UpdateBankAccountAsync`: re-encrypt/hash if account number changed, reset `VerificationStatus = Pending`, preserve old `SupplierPayment` snapshots.
  - `VerifyBankAccountAsync`: set `Verified`/`Rejected`, timestamp, user ID, notes + `AuditLog`.
  - **`UpdateSupplierStatusAsync` (`OQ-SD-20`)**: add optional `Reason?` on `UpdatePartnerStatusRequest` (backward-compatible with Buyers), log `AuditLog` (`SUPPLIER_DEACTIVATED` / `SUPPLIER_ACTIVATED`), leave `BusinessPartner` & `Buyer` role status untouched.
  - **`DeleteSupplierAsync` (`OQ-SD-20`)**: reject with `409 Conflict` (`SUPPLIER_HAS_HISTORY_USE_DEACTIVATE`) whenever ANY non-deleted `PurchaseOrder`, `GoodsReceipt`, `SupplierInvoice`, `SupplierPayment`, or `PartyLedgerEntry` (`PartyType.Supplier`) exists. Allow soft-delete only when zero history exists.
  - `NormalizeAndValidatePartnerAsync`: add `MobileNumber != LandlineNumber` cross-field check (10 digits).
- [ ] **3.3 [EXT]** Extend `SupplierListItemDto` & `SupplierOverviewDto` with `HasHistory` (and overview AP summary fields + `PrimaryBankVerificationStatus` + `RecentActivity[]`).
- [ ] **3.4 [NEW]** Add pure `SupplierPayablesCalculator` (polarity `Credit - Debit`, `(EntryDate, PostedAtUtc, Id)` ordering, opening/closing/running balance, FIFO/targeted allocations, aging buckets, category split sum) + unit tests.
- [ ] **3.5 [NEW]** Add `ISupplierFinanceService` + `SupplierFinanceService{,.Queries,.Workflows,.Document}.cs`; register DI & DbSets.
- [ ] **3.6 [NEW]** `CreateInvoiceAsync`: allowed for `Active` (and `Inactive` for historical/existing PO bills per `OQ-SD-20`), validates PO ownership, duplicate invoice no. `409`, transactional `IPartyLedgerService.PostCreditAsync` (`SUPPLIER_INVOICE`), idempotency + `AuditLog`.
- [ ] **3.7 [NEW]** `RecordPaymentAsync`: allowed for `Active` and `Inactive` open payables (`OQ-SD-20`); enforces `Verified` primary bank (`422`), `BankUtr` + amount ≤ open payable (`422`), `CreateExecutionStrategy` + `pg_advisory_xact_lock`, `PAY-OUT-{FY}-{NNNN}` via `INumberSequenceService`, immutable beneficiary snapshot, allocations + invoice status update, `IPartyLedgerService.PostDebitAsync` (`SUPPLIER_PAYMENT`), idempotency + `AuditLog`.
- [ ] **3.8 [NEW]** Procurement & finance reads (`ISortableQuery` + `SortProfile<T>` + `ToPagedResultAsync`): `GetPurchasesAsync`, `GetPurchaseItemsAsync` (w/ `goods_receipt_line_batches`), `GetCategorySplitAsync`, `GetStockReceivedAsync`, `GetLedgerAsync`, `ExportLedgerCsvAsync` (audited), `GetOutstandingDuesAsync`, `GetPaymentsAsync`, `GetStatementAsync` (including target supplier's `Fpc` letterhead DTO for `TsfAdmin`).

---

## 4. Backend — Controllers, Permissions & Authorization

- [ ] **4.1 [NEW]** Add 11 endpoints on `SuppliersController` (`[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`): `GET /purchases`, `GET /purchases/{purchaseId}/items`, `GET /purchases/category-split`, `GET /stock-received`, `GET /ledger`, `GET /ledger/export?format=csv` (`SupplierFinance.Export`), `GET /outstanding-dues`, `GET /payments`, `POST /invoices` (`SupplierFinance.Manage`), `POST /payments` (`SupplierFinance.Manage`), `GET /statement`. All read GETs carry `Supplier.View` + `[AllowCrossTenant]`.
- [ ] **4.2 [EXT]** Add 2 canonical bank endpoints on `BusinessPartnersController` (`BankAccount.Manage`, tenant-scoped): `PUT /bank-accounts/{bankId}` and `POST /bank-accounts/{bankId}/verify`.
- [ ] **4.3 [NEW]** Add `Permissions.SupplierFinance.{Export,Manage}` in `Permissions.cs` + `IsFpcAdminOnlyPermission` + `DbInitializer.cs` (`FpcAdmin` only).
- [ ] **4.4 [NEW]** Update `AuthorizationIntentAuditTests.cs` (`225/203/5/17/0` → exact new totals, expected `238/216/5/17/0`) and verify zero undeclared endpoints.

---

## 5. Shared Frontend Components & RTK Query Layer

- [ ] **5.1 [NEW]** Build & export in `src/shared/components/index.ts`: `LedgerTable`, `PeriodSelector`, `CategorySplitChart`, `ExportButton`, `InlineValidationBanner`.
- [ ] **5.2 [NEW]** Create `supplierFinance.types.ts`, `supplierFinance.constants.ts`, `supplierFinance.schema.ts`, `hooks/useSupplierProfileFilters.ts` (consolidated filter `useState` objects + `?tab=`/`?from=`/`?to=` `useSearchParams`), `api/supplierFinanceApi.ts`.
- [ ] **5.3 [EXT]** Extend `businessPartners.endpoints.ts` + `businessPartnersApi.ts`: add `updatePartnerBankAccount`, `verifyPartnerBankAccount`, `uploadPartnerDocument`, `deletePartnerDocument`; extend `updateSupplierStatus` to accept optional `reason` and invalidate `Supplier` (`id`, `'LIST'`, `FIN_${id}`) + `PurchaseOrder` (`'LIST'`).

---

## 6. Frontend — Supplier Profile, Directory & Flow 03 Integration

- [ ] **6.1 [EXT]** Upgrade `SupplierProfilePage.tsx`: 7 `ProfileTabs` (`overview`, `purchases`, `transactions`, `ledger`, `outstanding`, `bank`, `statement`) synced via `?tab=`, top utility bar (`Record purchase` disabled when `Inactive`, `Record payment`), `PageHeader` on sub-tabs, **`Deactivate supplier` / `Activate supplier` confirmation modal (`OQ-SD-20`)**, `Inactive supplier` notice banner, `More ...` menu, `readOnly` for `TsfAdmin`.
- [ ] **6.2 [EXT]** Upgrade `SupplierOverviewTab.tsx` to `BuyerOverviewTab` parity: `lg:grid-cols-12` (`7/5`), open-payable / history protection banner, contact validation `InlineValidationBanner`, `Documents` summary card, `VerificationStatus` in `Banking` card, `Recent account activity` table, `Commercial & payment terms`.
- [ ] **6.3 [EXT]** Upgrade `SuppliersPage.tsx` (`OQ-SD-20`): add Status filter (`All` / `Active` / `Inactive`), **Deactivate / Activate** row actions with confirmation modal (optional reason), and hide/replace `Delete` with `Deactivate` whenever `hasHistory === true`.
- [ ] **6.4 [NEW]** Build `SupplierPurchasesTab.tsx`, `SupplierTransactionsTab.tsx`, `SupplierLedgerTab.tsx`, `SupplierOutstandingDuesTab.tsx`, `SupplierBankDocumentsTab.tsx`, `SupplierAccountStatementTab.tsx` (using target-FPC letterhead DTO + `PrintPortal`), `SupplierInvoiceModal.tsx`, `SupplierPaymentModal.tsx`.
- [ ] **6.5 [EXT]** Flow 03 links: read `?supplierId=` in `PurchaseCataloguePage.tsx` / `useCatalogueFilters.ts` (with clear filter chip) and link supplier name in `PurchaseOrderDocumentPage.tsx` to `/fpc/suppliers/:supplierId`.

---

## 7. Tests, Security Verification & Regressions

- [ ] **7.1 [NEW]** `SupplierPayablesCalculatorTests` (unit).
- [ ] **7.2 [NEW]** `SupplierFinanceIntegrationTests`: full AP lifecycle, `PAY-OUT`, FIFO/targeted allocation, unverified bank `422`, bank edit reset + snapshot preservation, duplicate invoice `409`, **`OQ-SD-20` deactivate/block new PO/allow GRN & payment/block delete `409`/reactivate/dual-role Buyer unaffected**, concurrency lock, audited CSV.
- [ ] **7.3 [NEW]** `SupplierFinanceRlsAndAuthTests`: `AuthorizationIntentAuditTests` (`238/216/5/17/0`), `TsfAdmin` GET `200` / write `403`, cross-tenant `404` & PostgreSQL RLS on all 3 new tables.
- [ ] **7.4 [NEW]** Frontend Vitest/RTL/MSW: 5 shared components, 7 tabs, `SuppliersPage` status filter + `Deactivate`/`Activate`, `SupplierProfilePage` inactive banner & disabled `Record purchase`, `TsfAdmin` `readOnly`, Buyer/BusinessPartner/Flow 03 regressions.
- [ ] **7.5 [EXISTING]** Full gates: `npm run lint`, `npm run build`, `npx vitest run`, `dotnet build FpcBackend.slnx --nologo`, `dotnet test`.

---

## 8. Handover & Manual Verification (`TS-01`–`TS-18`)

- [ ] **8.1** Verify Phase A (`TS-01`–`TS-04`) and Phase B (`TS-05`–`TS-18`, including `OQ-SD-20` deactivation/reactivation/PO-blocking).
- [ ] **8.2** Verify zero inconsistencies across Overview KPIs, Purchase History, Account Ledger, Outstanding Dues, Statement, and Primary Bank (`D-01`, `D-02`).
- [ ] **8.3** Verify zero duplicate org/address/contact/bank/document/ledger/statement tables & zero production DB impact.
