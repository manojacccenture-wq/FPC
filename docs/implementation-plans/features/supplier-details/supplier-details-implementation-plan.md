# Supplier Details / Supplier Management — Final Implementation Plan (Flow 05)

**Feature ID:** F23–F27 (Supplier overview · purchase history · transactions · account ledger · outstanding dues · bank account, verification & payments · account statement · supplier deactivation/reactivation lifecycle)
**Version:** **v8** — updated **2026-12-19** to incorporate explicitly confirmed **`OQ-SD-20` (Supplier Deactivation Instead of Deletion)** and complete the **Phase 4 Implementation Readiness Review**.
**Status:** **Planning & Readiness Review ONLY — NOT implemented beyond existing Overview slice (`GET /api/v1/suppliers/{id}/overview`, `SupplierProfilePage.tsx`, `SupplierOverviewTab.tsx`).** Zero source code, APIs, database migrations, or PostgreSQL data were modified for v8.
**Local Scope Only:** All future implementation, migrations, and testing target local development (`fpc_management_dev`). Zero production access, migrations, or deployment.
**Companion Checklist:** [supplier-details-checklist.md](file:///D:/Manoj_Space/projects/FPC/docs/implementation-plans/features/supplier-details/supplier-details-checklist.md) (synchronized to v8).

---

## 1. Executive Summary

Flow 05 upgrades the existing **Supplier Profile** (`/fpc/suppliers/:supplierId` and read-only `/admin/suppliers/:supplierId`) to match the completeness, tab architecture, and visual design of the existing **Buyer Profile** (`/fpc/buyers/:buyerId`) while keeping supplier procurement, payable accounting, bank verification, and lifecycle governance strictly faithful to the supplier domain:

- **UI/UX Parity Without Redesigning Existing Patterns:** Reuse `ProfilePageLayout`, `ProfileHeader`, `PageHeader` (sub-tabs), pill `ProfileTabs` synced to `?tab=`, `StatCardGrid`, `ProfileSectionCard`, `ProfileDetailsGrid`, `SegmentedChoice`, `PrintPortal`, `useFpcLetterhead`, and `src/styles/components/profile.css`. Do **not** modify `BuyerProfilePage.tsx` or any Buyer finance components.
- **Single Source of Truth for Payables:** Reuse existing shared `party_ledger_entries` (`PartyType.Supplier`) via `IPartyLedgerService` — **never** create a duplicate `supplier_ledger_entries` table. Add only `supplier_invoices`, `supplier_payments`, and `supplier_payment_allocations`, plus 4 bank verification columns on `business_partner_bank_accounts`.
- **Flow 03 Integration (Verified Live Locally):** All 44 migrations through `20261218123128_AddGoodsReceiptBatchesAndProductTrackingConfig` are applied locally (`97` tables). Purchase History, Category Split, Line Items, and Stock Received / Batches read directly from Flow 03 (`purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `goods_receipt_line_batches`).
- **Confirmed `OQ-SD-20` Lifecycle Rule:** Suppliers with any historical purchase order, goods receipt, invoice, payment, or ledger entry **must never be permanently or silently deleted**. Instead, use **Deactivate Supplier** (`Status = Inactive` via existing `PATCH /api/v1/suppliers/{id}/status`, enriched with audit logging and UI support) and explicit **Activate Supplier** reactivation, while keeping history, existing active POs/GRNs, payables, bank details, and documents 100% accessible and blocking deactivated suppliers from *new* POs/procurement links.

---

## 2. Business Decisions Status (`OQ-SD-01` to `OQ-SD-21`)

> **Honest Approval Tracking:**
> - **`OQ-SD-20`:** **EXPLICITLY CONFIRMED** by Owner on `2026-12-19` (**Supplier Deactivation Instead of Deletion** + explicit **Activate Supplier** reactivation option).
> - **`OQ-SD-01`–`OQ-SD-19`, `OQ-SD-21`:** **Proposed Option A Defaults Retained** (user previously indicated approval of plan defaults; listed individually below for final explicit sign-off at Phase 4 Gate before coding begins).

| ID | Decision Summary | Status | Confirmed / Proposed Rule |
|---|---|---|---|
| **OQ-SD-01** | Authoritative financial dataset | Default Option A (Pending final sign-off) | Shared `party_ledger_entries` (`PartyType.Supplier`) + `supplier_invoices`/`supplier_payments` is payable truth; Flow 03 POs shown separately in Purchase History. |
| **OQ-SD-02** | Default KPI/ledger reporting period | Default Option A (Pending final sign-off) | Current Indian Financial Year (`FinancialYearHelper`, Apr 1 – Mar 31). |
| **OQ-SD-03** | Supplier invoice creation source | Default Option A (Pending final sign-off) | Post invoices linked to Flow 03 PO/receipt (pre-fill helper); standalone manual invoice allowed as exception; pre-invoice POs show `Unbilled`. |
| **OQ-SD-04** | Purchase & payment numbering | Default Option A (Pending final sign-off) | Keep Flow 03 `PO-<FY>-####`; store supplier bill no. separately on `supplier_invoices`; use `INumberSequenceService` (`SUPPLIER_PAYMENT`, `PAY-OUT-<FY>-####`). No `PUR-IN` sequence. |
| **OQ-SD-05** | Overpayment / supplier advances | Default Option A (Pending final sign-off) | Reject payments exceeding open invoice/payable (`400`/`422`); no unallocated advances. |
| **OQ-SD-06** | Bank edit resets verification | Default Option A (Pending final sign-off) | Editing beneficiary bank details resets `VerificationStatus = Pending` and blocks payments until re-verified. |
| **OQ-SD-07** | Statement persistence | Default Option A (Pending final sign-off) | Regenerated on demand (`GET .../statement?from&to`) with deterministic ref `STMT-<SUP-CODE>-<YYYYMMDD>`; no `supplier_statements` table. |
| **OQ-SD-08** | GSTIN checksum validation | Default Option A (Pending final sign-off) | Keep 15-char format regex only (preserves existing dev/test partner records such as `29AABCB2115P2ZR`). |
| **OQ-SD-09** | Manual payment recording scope | Default Option A (Pending final sign-off) | In scope (`POST .../payments`, `SupplierPaymentModal`, `Permissions.SupplierFinance.Manage`). |
| **OQ-SD-10** | `Record purchase` navigation | Default Option A (Pending final sign-off) | `/fpc/procurement/input-catalogue?supplierId=<id>` with additive `?supplierId=` URL param support in Flow 03. |
| **OQ-SD-11** | Category chart dependency | Default Option A (Pending final sign-off) | Accessible CSS/SVG horizontal bar chart (`CategorySplitChart`); zero new npm chart packages. |
| **OQ-SD-12** | Separate `Transactions` tab | Default Option A (Pending final sign-off) | Dedicated `Transactions` tab (invoice/payment activity feed matching Buyer) + dedicated `Account ledger` tab (dated journal + running balance + CSV). |
| **OQ-SD-13** | Overview `Payment & procurement` duplication | Default Option A (Pending final sign-off) | Avoid repeating top 4 KPI figures; render `Recent account activity` table + non-redundant `Commercial & payment terms` card (Buyer Overview parity). |
| **OQ-SD-14** | `TsfAdmin` access scope | Default Option A (Pending final sign-off) | Cross-tenant read-only via `/admin/suppliers/:supplierId` (`readOnly`) + `[AllowCrossTenant]` GETs; all writes/exports `403`. |
| **OQ-SD-15** | Opening balance storage | Default Option A (Pending final sign-off) | One `SUPPLIER_OPENING` entry per supplier in `party_ledger_entries` (`reference_id = supplierId`) via `IPartyLedgerService`. |
| **OQ-SD-16** | Statement branding/footer | Default Option A (Pending final sign-off) | FPC letterhead from target supplier's `Fpc` entity (`useFpcLetterhead` + backend statement letterhead block for `TsfAdmin` cross-tenant accuracy). |
| **OQ-SD-17** | Mobile required vs optional | Default Option A (Pending final sign-off) | Keep 10-digit Indian mobile mandatory on create/update; inline warning banner only for invalid legacy rows; no DB constraint relaxation. |
| **OQ-SD-18** | "Verified mobile" definition | Default Option A (Pending final sign-off) | Format-validated `^[6-9][0-9]{9}$` AND distinct from any 10-digit `LandlineNumber` (no OTP workflow). |
| **OQ-SD-19** | Statement download mechanism | Default Option A (Pending final sign-off) | Browser Print / Save-as-PDF via existing `PrintPortal` + `window.print()` + `print-document.css` (same as `BuyerAccountStatementTab`). |
| **OQ-SD-20** | **Supplier deletion vs. deactivation** | **EXPLICITLY CONFIRMED (2026-12-19)** | **Supplier Deactivation Instead of Deletion:** Suppliers with ANY historical PO, GRN, invoice, payment, or ledger entry **cannot be deleted** (`409 Conflict`, code `SUPPLIER_HAS_HISTORY_USE_DEACTIVATE`). Provide **Deactivate Supplier** (`Status = Inactive`) and explicit **Activate Supplier** (`Status = Active`) actions. Deactivated suppliers stay visible in profile & historical records, existing active POs/GRNs & payables remain manageable, and Flow 03 strictly blocks deactivated suppliers from *new* POs & catalogue linking. Never hard-delete historical financial/procurement records. Zero-history suppliers may still be soft-deleted (`is_deleted = true`). |
| **OQ-SD-21** | Payment clearance status default | Default Option A (Pending final sign-off) | Payments with mandatory `BankUtr` / reference post immediately as `Status = Cleared` and debit `party_ledger_entries` atomically. |

---

## 3. Existing Frontend Architecture & Required Changes

### 3.1 Verified Existing State (`D:\Manoj_Space\projects\FPC`)
- **Supplier Profile (`src/roles/fpc-admin/features/business-partners/pages/SupplierProfilePage.tsx`, 353 lines):** Uses `ProfilePageLayout`, `ProfileHeader`, `StatCardGrid`, `SupplierOverviewTab`, `SupplierQuickViewModal`, `PartnerRevealModal`, and `useGetSupplierOverviewQuery`. Currently has **no `ProfileTabs`**, **no `?tab=` URL sync**, **no top utility CTAs**, **no `Deactivate`/`Activate` action**, and hides `PartnerProfileLayout` behind a boolean `showManageSection` toggle.
- **Supplier Directory (`src/roles/fpc-admin/features/business-partners/pages/SuppliersPage.tsx`, 255 lines):** Has `Profile`, `Edit`, and `Delete` actions; has **no `Deactivate`/`Activate` toggle** and **no Status filter dropdown** (`Active` / `Inactive` / `All`), even though backend `GetSuppliersAsync` already accepts `filter.Status`.
- **Existing API & Hooks (`businessPartnersApi.ts`, `businessPartners.endpoints.ts`):** Already implements `getSupplierById`, `getSupplierOverview`, **`updateSupplierStatus` (`PATCH /api/v1/suppliers/{id}/status`)**, `deleteSupplier`, `addPartnerBankAccount`, `setPrimaryPartnerBankAccount`, `deletePartnerBankAccount`, `revealPartnerBankAccount`, `revealPartnerMobile`. Missing: `updatePartnerBankAccount`, `verifyPartnerBankAccount`, `uploadPartnerDocument`, `deletePartnerDocument`, and all `supplierFinanceApi` endpoints.
- **Flow 03 (`PurchaseCataloguePage.tsx` & `useCatalogueFilters.ts`):** `CatalogueFiltersState` already defines `supplierId: string`, but `PurchaseCataloguePage.tsx` does **not** read `?supplierId=` from `useSearchParams()` and does **not** forward `supplierId` into `useGetCatalogueQuery`.
- **Shared Components (`src/shared/components/index.ts`):** `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `ProfileSectionCard`, `ProfileDetailsGrid`, `StatCard`, `StatCardGrid`, `MoneyValue`, `StatusBadge`, `Table`, `Pagination`, `SegmentedChoice`, `ConfirmationModal`, `PrintPortal` exist. **Missing:** `LedgerTable`, `PeriodSelector`, `CategorySplitChart`, `ExportButton`, `InlineValidationBanner`.

### 3.2 Required Frontend Changes
1. Add the 5 reusable shared components (`LedgerTable`, `PeriodSelector`, `CategorySplitChart`, `ExportButton`, `InlineValidationBanner`) and export from `src/shared/components/index.ts`.
2. Add `supplierFinance.types.ts`, `supplierFinance.constants.ts`, `supplierFinance.schema.ts`, `hooks/useSupplierProfileFilters.ts` (consolidated typed `useState` objects + `?tab=`/`?from=`/`?to=` `useSearchParams`, zero unnecessary `useEffect`), and `api/supplierFinanceApi.ts`.
3. Extend `businessPartnersApi.ts` with `updatePartnerBankAccount`, `verifyPartnerBankAccount`, `uploadPartnerDocument`, `deletePartnerDocument`; extend `updateSupplierStatus` invalidation to include `TAG_TYPES.PurchaseOrder` and `FIN_${id}` and accept optional `reason`.
4. Upgrade `SupplierProfilePage.tsx` to match `BuyerProfilePage.tsx` across **7 tabs** (`overview`, `purchases`, `transactions`, `ledger`, `outstanding`, `bank`, `statement`) plus **Deactivate / Activate Supplier** confirmation modal, **Inactive supplier warning banner**, and `Record purchase` disabled when `supplier.status === 'Inactive'`.
5. Upgrade `SuppliersPage.tsx` to add Status filter (`All` / `Active` / `Inactive`), **Deactivate / Activate** action button, and hide/replace `Delete` with `Deactivate` whenever a supplier has historical records (`hasHistory === true`).
6. Wire additive `?supplierId=` reading in `PurchaseCataloguePage.tsx` / `useCatalogueFilters.ts` (with clear filter chip) and link supplier name in `PurchaseOrderDocument.tsx` to `/fpc/suppliers/:supplierId`.
7. Keep `BuyerProfilePage.tsx`, all `Buyer*` components, and `PartnerProfileLayout.tsx` (used by `BusinessPartnerManagement.test.tsx`) **untouched**.

---

## 4. Existing Backend Architecture & Required Changes

### 4.1 Verified Existing State (`D:\Manoj_Space\projects\FPC Backend`)
- **`SuppliersController.cs` (90 lines):** Already exposes `GET /suppliers`, `GET /suppliers/{id}`, `GET /suppliers/{id}/overview`, `POST /suppliers`, `PUT /suppliers/{id}`, `PATCH /suppliers/{id}/status`, `DELETE /suppliers/{id}`.
- **`BusinessPartnerService.Queries.cs`:** `GetSuppliersAsync` uses centralized `SortProfile<Supplier>` + `filter.Status` + `filter.SupplierCategory` + `ToPagedResultAsync`. `GetSupplierOverviewAsync` already queries `PartyLedgerEntries` (`PartyType.Supplier`), `PurchaseOrders`, `InputProductSuppliers`, and `PurchaseOrderLines`.
- **`BusinessPartnerService.Workflows.cs`:**
  - `UpdateSupplierStatusAsync` (L278–292) updates `supplier.Status` (`Active` ↔ `Inactive`) — **gap:** no `AuditLog` entry written yet and no optional `Reason`.
  - `DeleteSupplierAsync` (L294–323) soft-deletes unconditionally — **critical gap vs `OQ-SD-20`:** lacks any check for historical POs, GRNs, invoices, payments, or ledger entries (unlike `DeleteBuyerAsync` L230 which blocks open receivable).
- **Flow 03 Inactive-Supplier Enforcement (ALREADY VERIFIED PRESENT!):**
  - `InputCatalogueService.cs` (`GetCatalogueAsync` L80/131/296, `LinkSupplierAsync` L591–592, batch supplier L659–660) enforces `Supplier.Status == BusinessPartnerStatus.Active`.
  - `PurchaseOrderService.cs` (`GetEligibleSuppliersAsync` L104, `ComputeOrderTaxSnapshotAsync` L768–769 used by both `PreviewTaxAsync` and `CreatePurchaseOrderAsync`) rejects `Inactive` suppliers with `ValidationException("SupplierId", "Selected supplier is not active.")`.
  - `GoodsReceiptService.cs` intentionally allows receiving goods against *already-issued* POs even if the supplier is later deactivated — preserving active procurement lifecycle!
- **`BusinessPartnersController.cs` (153 lines):** Has add/primary/delete/reveal bank and GET/POST/DELETE documents, but **lacks** `PUT .../bank-accounts/{bankId}` and `POST .../bank-accounts/{bankId}/verify`.
- **Shared Primitives Verified:** `IPartyLedgerService` / `PartyLedgerService`, `INumberSequenceService`, `SortProfile<T>` / `ISortableQuery`, `Permissions.cs` (no `SupplierFinance` group yet), `AuthorizationIntentAuditTests.cs` (`225 total / 203 permission / 5 auth-only / 17 anonymous / 0 undeclared`).

### 4.2 Required Backend Changes
1. Add `SupplierFinanceEntities.cs` (`SupplierInvoice`, `SupplierPayment`, `SupplierPaymentAllocation`) + enums (`SupplierInvoiceStatus`, `SupplierPaymentMode`, `SupplierPaymentStatus`, `BankAccountVerificationStatus`). **No `SupplierLedgerEntry`.**
2. Extend `BusinessPartnerBankAccount` with 4 verification columns + `BusinessPartnerBankAccountConfiguration`.
3. Add `SupplierPayablesCalculator` (pure, unit-testable) + `ISupplierFinanceService` / `SupplierFinanceService{,.Queries,.Workflows,.Document}.cs`.
4. Extend `BusinessPartnerService.Workflows.cs`:
   - `UpdateBankAccountAsync` (resets `VerificationStatus = Pending` on beneficiary change, keeps historical payment snapshots intact).
   - `VerifyBankAccountAsync` (`Verified`/`Rejected` + timestamp + user + notes + `AuditLog`).
   - `UpdateSupplierStatusAsync`: add optional `Reason` on `UpdatePartnerStatusRequest` (backward-compatible), write `AuditLog` (`SUPPLIER_DEACTIVATED` / `SUPPLIER_ACTIVATED`) with old/new status, user ID, timestamp, reason; confirm `BusinessPartnerRole` remains intact (unlike soft-delete) and does **not** touch `Buyer` status if the same `BusinessPartner` also holds a `BUYER` role!
   - `DeleteSupplierAsync` (`OQ-SD-20`): check for ANY non-deleted `PurchaseOrder`, `GoodsReceipt`, `SupplierInvoice`, `SupplierPayment`, or `PartyLedgerEntry` (`PartyType.Supplier`) for `(fpcId, supplierId)`. If any exist, throw `ConflictException(..., "SUPPLIER_HAS_HISTORY_USE_DEACTIVATE")` (`409 Conflict`). If zero history exists, allow soft-delete only (`is_deleted = true`). Never hard-delete.
   - `NormalizeAndValidatePartnerAsync`: add `MobileNumber != LandlineNumber` cross-field check when landline is 10 digits.
5. Extend `SupplierListItemDto` with `HasHistory` (bool) and `OpenPayable` (optional or lightweight projection) so `SuppliersPage` cleanly displays `Deactivate` / `Activate` instead of `Delete` for suppliers with history.
6. Register `Permissions.SupplierFinance.{Export,Manage}` (FpcAdmin-only), wire controllers, update `AuthorizationIntentAuditTests.cs` pinned totals.

---

## 5. Existing PostgreSQL Schema & Proposed Schema Changes

- **Verified Baseline (`fpc_management_dev`):** **44** applied migrations through `20261218123128_AddGoodsReceiptBatchesAndProductTrackingConfig`; **97** public tables; RLS active (`fpc_tenant_isolation_policy`) on partner, ledger, PO, and GRN tables.
- **Live Counts (Non-Deleted):** `business_partners` (6), `buyers` (4), `suppliers` (4), `business_partner_bank_accounts` (5), `business_partner_documents` (0), `purchase_orders` (12), `purchase_order_lines` (12), `goods_receipts` (9), `goods_receipt_line_batches` (9), `party_ledger_entries` (8 Farmer, **0 Supplier**), `buyer_payments` (0).
- **Additive Extension to `business_partner_bank_accounts`:**
  - `verification_status varchar(20) NOT NULL DEFAULT 'Pending'` (`CHECK IN ('Pending','Verified','Rejected')`)
  - `verified_at_utc timestamptz NULL`
  - `verified_by_user_id uuid NULL`
  - `verification_notes varchar(500) NULL`
  - Existing 5 rows backfilled `'Pending'`; encrypted account fields & `ux_bp_bank_accounts_one_primary` untouched.
- **Three New Tables (All with `fpc_id`, soft-delete audit, `xmin` concurrency, `ENABLE`/`FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy`):**
  1. `supplier_invoices` — `id`, `fpc_id`, `supplier_id` (FK `suppliers` Restrict), `purchase_order_id?` (FK `purchase_orders` Restrict), `invoice_number varchar(60)`, `invoice_date`, `due_date`, `taxable_amount numeric(18,2)`, `gst_amount numeric(18,2)`, `total_amount numeric(18,2)`, `status varchar(20)` (`Unpaid|PartiallyPaid|Paid`), `remarks?`, `idempotency_key?`, `idempotency_payload_hash?`, audit/soft-delete. UQ `(fpc_id, supplier_id, invoice_number) WHERE is_deleted = false`; UQ `(fpc_id, idempotency_key) WHERE idempotency_key IS NOT NULL AND is_deleted = false`; CHECK `taxable_amount >= 0 AND gst_amount >= 0 AND total_amount > 0 AND due_date >= invoice_date`.
  2. `supplier_payments` — `id`, `fpc_id`, `supplier_id` (FK `suppliers` Restrict), `payment_number varchar(40)`, `payment_date`, `mode varchar(20)` (`Neft|Rtgs|Cheque|Upi`), `bank_account_id` (FK `business_partner_bank_accounts` Restrict), `bank_utr varchar(100)`, `beneficiary_account_holder_snapshot varchar(200)`, `beneficiary_bank_name_snapshot varchar(150)`, `beneficiary_last_four_snapshot varchar(4)`, `beneficiary_ifsc_snapshot varchar(11)`, `amount numeric(18,2)`, `status varchar(20)` (`Cleared|Pending|Failed`), `remarks?`, `idempotency_key?`, `idempotency_payload_hash?`, audit/soft-delete. UQ `(fpc_id, payment_number) WHERE payment_number <> '' AND is_deleted = false`; UQ `(fpc_id, idempotency_key) WHERE idempotency_key IS NOT NULL AND is_deleted = false`; CHECK `amount > 0`.
  3. `supplier_payment_allocations` — `id`, `fpc_id`, `supplier_payment_id` (FK `supplier_payments` Cascade), `supplier_invoice_id` (FK `supplier_invoices` Restrict), `supplier_id` (FK `suppliers` Restrict), `allocated_amount numeric(18,2)`, audit/soft-delete. UQ `(supplier_payment_id, supplier_invoice_id) WHERE is_deleted = false`; CHECK `allocated_amount > 0`.
- **Note on `OQ-SD-20` DB Integrity:** `FK -> suppliers` uses `ON DELETE RESTRICT` on `supplier_invoices`, `supplier_payments`, `supplier_payment_allocations` (matching Flow 03 `purchase_orders` / `goods_receipts`), guaranteeing PostgreSQL itself rejects any hard-delete attempt on historical suppliers.

---

## 6. Complete Supplier Invoice Lifecycle

1. **Creation (`POST /api/v1/suppliers/{id}/invoices`):** Available to `FpcAdmin` (`SupplierFinance.Manage`). Allowed for both `Active` suppliers AND `Inactive` suppliers *when settling a historical/existing active PO created prior to deactivation* (cannot create new POs on `Inactive` suppliers, but legitimate bills for already-ordered goods must still be bookable!).
2. **PO Linking (`PurchaseOrderId?`):** Optional FK. When supplied, verifies PO belongs to `(fpcId, supplierId)`, is not Deleted, and is not Cancelled. Supports pre-filling Taxable/GST/Total from PO or GRN accepted quantities.
3. **Validation & Idempotency:** Case-normalized uniqueness on `(fpcId, supplierId, invoice_number)`; `DueDate >= InvoiceDate` (defaults to `InvoiceDate + supplier.PaymentTermsDays`); `TotalAmount == round(TaxableAmount + GstAmount, 2) > 0`; advisory lock `supplier-finance:{fpcId:N}:{supplierId:N}`; idempotency key/hash replay check.
4. **Atomic Posting:** Inside a single transaction (`CreateExecutionStrategy()`): insert `SupplierInvoice` (`Status = Unpaid`) → call `IPartyLedgerService.PostCreditAsync` (`PartyType = Supplier`, `ReferenceType = "SUPPLIER_INVOICE"`, `ReferenceId = invoice.Id`) → write `AuditLog`.
5. **Status Transitions:** `Unpaid` → `PartiallyPaid` (when `0 < allocated < TotalAmount`) → `Paid` (when `allocated == TotalAmount`).

---

## 7. Complete Supplier Payment & Allocation Lifecycle

1. **Preconditions:** `FpcAdmin` (`SupplierFinance.Manage`); supplier may be `Active` or `Inactive` (existing open payables of a deactivated supplier MUST remain payable per `OQ-SD-20`!). Primary non-deleted `BusinessPartnerBankAccount` **must have `VerificationStatus == Verified`** (otherwise `422 SUPPLIER_BANK_NOT_VERIFIED`).
2. **Validation:** `Amount > 0` and `Amount <= openPayable` (`OQ-SD-05`); `PaymentDate <= today`; `Mode` (`Neft|Rtgs|Cheque|Upi`); mandatory `BankUtr` (non-empty trimmed ref/UTR).
3. **Allocation Engine:**
   - Targeted: if `SupplierInvoiceId` or explicit `Allocations[]` supplied, validate each belongs to `(fpcId, supplierId)` and `allocated <= invoice.outstanding`, sum equals `Amount`.
   - FIFO (when no target specified — matches `BuyerFinanceService.RecordPaymentAsync`): order open invoices by `(DueDate ASC, InvoiceDate ASC, Id ASC)` and allocate greedily.
4. **Atomic Execution:** `CreateExecutionStrategy()` + `BeginTransactionAsync` + `pg_advisory_xact_lock` → generate `PAY-OUT-{FY}-{NNNN}` via `INumberSequenceService` (`SUPPLIER_PAYMENT`, `"PAY-OUT"`) → capture immutable beneficiary snapshots (`Holder`, `BankName`, `LastFour`, `IFSC`) → insert `SupplierPayment` (`Status = Cleared` per `OQ-SD-21`) + `SupplierPaymentAllocation` rows → update affected `SupplierInvoice.Status` → call `IPartyLedgerService.PostDebitAsync` (`ReferenceType = "SUPPLIER_PAYMENT"`, `ReferenceId = payment.Id`) → write `AuditLog`.

---

## 8. Supplier Account Ledger & Balance Calculation

- **Single Shared Table:** `party_ledger_entries` (`party_type = 'Supplier'`, `party_id = suppliers.id`). Zero `supplier_ledger_entries` table.
- **Polarity (Liability):**
  - `SUPPLIER_INVOICE` → **Credit** (increases payable).
  - `SUPPLIER_PAYMENT` → **Debit** (reduces payable).
  - `SUPPLIER_OPENING` → **Credit** (initial payable, `reference_id = supplierId`, `OQ-SD-15`).
  - `SUPPLIER_ADJUSTMENT` → Credit or Debit with audit reason.
- **Deterministic Read Computation (`SupplierPayablesCalculator`):**
  - Ordered strictly by `(EntryDate ASC, PostedAtUtc ASC, Id ASC)` so back-dated entries always reconcile accurately.
  - `OpeningBalance(fromDate) = Σ_{e.EntryDate < fromDate} (Credit - Debit)`
  - `Running_i = Running_{i-1} + Credit_i - Debit_i`
  - `ClosingPayable = OpeningBalance + PeriodCredits - PeriodDebits`
  - `BalanceSide`: `> 0` ⇒ `"Payable"` (`Cr`), `< 0` ⇒ `"Advance"` (`Dr`), `== 0` ⇒ `"Nil"`.
  - Opening and Closing summary rows are **excluded** from `postedEntryCount` (`D-05`).
- **CSV Export:** `GET /api/v1/suppliers/{id}/ledger/export?format=csv` (`Permissions.SupplierFinance.Export`) streams exact filtered period rows + writes `AuditLog`.

---

## 9. Outstanding Dues & Aging Calculation

- Queries all non-deleted `SupplierInvoices` with `Status != Paid` (remaining `TotalAmount - Σ allocations > 0`).
- `DaysOverdue = max(0, (Today - DueDate).Days)`.
- **4 Aging Buckets (mirrors `BuyerOutstandingDuesTab.tsx`):**
  - `Current / due today` (`DaysOverdue == 0`)
  - `1–30 days overdue` (`1..30`)
  - `31–60 days overdue` (`31..60`)
  - `61+ days overdue` (`>= 61`)
- Filterable via `SegmentedChoice` (`All`, `Overdue`, `Due today`); displays per-invoice `Pay invoice` action (disabled with link to `?tab=bank` if primary bank is not `Verified`).

---

## 10. Bank Account Verification & Payment Security

- **Verification Columns on `business_partner_bank_accounts`:** `VerificationStatus` (`Pending | Verified | Rejected`), `VerifiedAtUtc`, `VerifiedByUserId`, `VerificationNotes`. Existing accounts default/backfill `Pending`.
- **Canonical Partner Endpoints (`BusinessPartnersController`, `Permissions.BankAccount.Manage`):**
  - `PUT /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}`: re-encrypts + updates blind-index hash + last4 if account number changes; **resets `VerificationStatus = Pending`** and clears verifier timestamp/user whenever beneficiary holder/number/IFSC/bank/branch changes; **never mutates existing `SupplierPayment` snapshots**.
  - `POST /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}/verify`: marks `Verified` or `Rejected` with notes (e.g., *"Cancelled cheque matched"*), timestamps UTC + actor user ID, logs `AuditLog`.
- **Evidence Documents:** Reuses `BusinessPartnerDocument` (`DocumentType = "CANCELLED_CHEQUE"` or GST/PAN/Agreements) via existing `GET/POST/DELETE /api/v1/business-partners/{partnerId}/documents` endpoints.
- **Masking & Audited Reveal:** Continues using backend `MaskedAccountNumber` + `PartnerRevealModal` (`Permissions.Pii.Reveal`, rate-limited, reason-audited).

---

## 11. Purchase History Integration with Flow 03 & Deactivation Enforcement

- **Read-Only Reuse of Flow 03 Data:**
  - `GET .../purchases`: reads `purchase_orders` filtered by `(fpcId, supplierId, !isDeleted)` using `ISortableQuery` + `SortProfile<PurchaseOrder>` (`OrderDate DESC, CreatedAtUtc DESC`). Left-joins `supplier_invoices` + allocations for `BilledAmount`, `PaidAmount`, `PayableAmount`, and `PaymentStatus` (`Unbilled | Unpaid | PartiallyPaid | Paid`). Separate `ReceiptStatus` (`PendingDelivery | PartiallyReceived | Received | Cancelled`).
  - `GET .../purchases/{purchaseId}/items`: verifies `(purchaseId, supplierId, fpcId)`, returns `purchase_order_lines` merged with `goods_receipt_lines` and **`goods_receipt_line_batches`** (batch number, mfg/expiry date, accepted/rejected/damaged qtys).
  - `GET .../purchases/category-split`: aggregates `purchase_order_lines` by `CategorySnapshot` (`total == Σ line totals`).
  - `GET .../stock-received`: summarizes `goods_receipts` + `goods_receipt_line_batches` for the supplier.
- **Deactivated (`Inactive`) Supplier Enforcement (`OQ-SD-20`):**
  - *Already enforced in Flow 03 BE:* `GetCatalogueAsync`, `LinkSupplierAsync`, `GetEligibleSuppliersAsync`, `PreviewTaxAsync`, and `CreatePurchaseOrderAsync` all reject `Inactive` suppliers.
  - *Preserved for existing POs:* `GoodsReceiptService` continues allowing receipt/inspection of active POs placed before deactivation; PO documents & history remain viewable.
  - *FE addition:* Disable `Record purchase` CTA on deactivated supplier profile with tooltip/banner; refresh `PurchaseOrder` & catalogue RTK tags on `updateSupplierStatus`.

---

## 12. All Seven Supplier Profile Tabs & UI/UX Specifications

All 7 tabs use `ProfilePageLayout` + `ProfileTabs` synced to `?tab=` (exact visual & structural parity with `BuyerProfilePage.tsx`):

| Tab Key | Label | Header / Top Utility Bar | Content & Key Actions |
|---|---|---|---|
| `overview` | **Overview** | `← Back to all records` + `Record purchase` (disabled if `Inactive`), `Record payment` (disabled if `openPayable <= 0` or unverified bank) + `ProfileHeader` (`Edit supplier`, `More ...` [`Post invoice`, `View purchase orders`, **`Deactivate supplier` / `Activate supplier`**], `Quick view`) + 4 KPI `StatCard`s | Banners: `Inactive supplier` notice (with `Activate supplier`), `Open payable > 0` / history protection alert, `Contact validation` warning. Grid (`lg:grid-cols-12`, `7/5`): Left `Business & contact details` (masked mobile & bank reveal), `Latest purchase`; Right `Payables & payment summary`, `Banking` (verification badge), `Inventory connection`, `Documents`. Bottom full-width: `Recent account activity` table + `Commercial & payment terms` (`OQ-SD-13`). |
| `purchases` | **Purchase history** | `PageHeader` (`Supplier overview` + `Record purchase`) | 4 KPIs (`Total ordered`, `Accepted value`, `Orders`, `Last purchase`), `CategorySplitChart` + `StockReceivedCard`, `PurchaseHistoryTable` (search/status/date/sort/paging + `View items` / `View PO`), expandable `PurchaseItemsTable` (ordered vs accepted/rejected/damaged + GRN batches). |
| `transactions` | **Transactions** | `PageHeader` (`Supplier overview` + `Record payment`) | 3 KPIs (`Transactions`, `Total credits · Invoices`, `Total debits · Payments`), `PeriodSelector` + filters, `LedgerTable mode="transactions"` (`Invoice`/`Payment` badges). |
| `ledger` | **Account ledger** | `PageHeader` (`Supplier overview` + `Export CSV`) | 4 KPIs (`Opening balance`, `Credits · Invoices` + count, `Debits · Payments` + count, `Closing payable` + `Cr/Nil`), `PeriodSelector` + search + entry type + `ExportButton`, `LedgerTable mode="ledger"` (brought-forward, dated rows, running balance, totals footer). |
| `outstanding` | **Outstanding dues** | `PageHeader` (`Supplier overview` + `Record payment`) | 4 AP KPIs, 4 Aging Bucket `StatCard`s (`Current`, `1–30d`, `31–60d`, `61+d`), `SegmentedChoice` aging filter (`All`, `Overdue`, `Due today`), Open Invoices table with `Pay invoice` (disabled + Bank link if primary bank unverified). |
| `bank` | **Bank & documents** | `PageHeader` (`Supplier overview` + `Add bank account`) | Primary & secondary bank cards (`Edit bank details` warning that verification resets `Pending`, `Verify` / `Reject`, `Set primary`, `Delete`, `Reveal`), `BankVerificationCard`, `PaymentHistoryTable` (UTR + immutable beneficiary snapshots), `PartnerDocumentsSection` (`CANCELLED_CHEQUE` upload/list/delete). |
| `statement` | **Account statement** | `PageHeader` (`Supplier overview` + `Print` / `Download PDF`) | `PeriodSelector` (`Apply period`), `PrintPortal` + target-FPC letterhead (`useFpcLetterhead` / statement DTO) + `print-document.css`: header, statement ref, supplier block, brought-forward, entries, period totals, Outstanding Invoice summary block. |

---

## 13. Complete API Contracts & DTOs

| # | Method & Route | Purpose | Auth / Permission | State |
|---|---|---|---|---|
| 1 | `GET /api/v1/suppliers` | Directory (`SupplierFilterRequest : ISortableQuery`, supports `status` filter; DTO adds `HasHistory`) | `Supplier.View` + `[AllowCrossTenant]` | **Existing (extend DTO)** |
| 2 | `GET /api/v1/suppliers/{id}` | Supplier & partner profile + banks + docs | `Supplier.View` + `[AllowCrossTenant]` | **Existing** |
| 3 | `GET /api/v1/suppliers/{id}/overview` | Overview KPIs + latest PO + products + primary bank + verification + `RecentActivity[]` + `HasHistory` | `Supplier.View` + `[AllowCrossTenant]` | **Existing (extend DTO)** |
| 4 | `PATCH /api/v1/suppliers/{id}/status` | **Deactivate (`Inactive`) / Activate (`Active`) supplier** (`OQ-SD-20`; optional `Reason`; audited) | `Supplier.Update` (FpcAdmin) | **Existing (add AuditLog + optional Reason)** |
| 5 | `DELETE /api/v1/suppliers/{id}` | Soft-delete **ONLY if zero history**; returns `409 SUPPLIER_HAS_HISTORY_USE_DEACTIVATE` otherwise (`OQ-SD-20`) | `Supplier.Delete` (FpcAdmin) | **Existing (add history guard)** |
| 6 | `GET /api/v1/suppliers/{id}/purchases` | Paged/sorted Flow 03 POs + invoice paid/payable (`ISortableQuery`) | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 7 | `GET /api/v1/suppliers/{id}/purchases/{purchaseId:guid}/items` | PO lines + GRN received/accepted/rejected/batches | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 8 | `GET /api/v1/suppliers/{id}/purchases/category-split` | Category breakdown from PO lines | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 9 | `GET /api/v1/suppliers/{id}/stock-received` | Flow 03 GRN + batch summary | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 10 | `GET /api/v1/suppliers/{id}/ledger` | AP ledger (`from`, `to`, `entryType`, `search`) + summary | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 11 | `GET /api/v1/suppliers/{id}/ledger/export?format=csv` | Audited CSV export of filtered AP ledger | `SupplierFinance.Export` (FpcAdmin) | **New** |
| 12 | `GET /api/v1/suppliers/{id}/outstanding-dues` | AP aging buckets + open invoices | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 13 | `GET /api/v1/suppliers/{id}/payments` | Paged/sorted supplier payments + beneficiary snapshots (`ISortableQuery`) | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 14 | `POST /api/v1/suppliers/{id}/invoices` | Post invoice + credit `party_ledger_entries` | `SupplierFinance.Manage` (FpcAdmin) | **New** |
| 15 | `POST /api/v1/suppliers/{id}/payments` | Record payment to Verified bank + allocate + debit ledger | `SupplierFinance.Manage` (FpcAdmin) | **New** |
| 16 | `GET /api/v1/suppliers/{id}/statement?from&to` | Statement payload (includes target FPC letterhead!) | `Supplier.View` + `[AllowCrossTenant]` | **New** |
| 17 | `PUT /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}` | Edit bank details (resets verification `Pending`) | `BankAccount.Manage` (FpcAdmin) | **New** |
| 18 | `POST /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}/verify` | Verify/Reject bank account + audit | `BankAccount.Manage` (FpcAdmin) | **New** |

---

## 14. Authorization, Tenant Isolation & PostgreSQL RLS

- Every controller uses `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`; every endpoint carries `[RequirePermission(...)]`.
- `[AllowCrossTenant]` **only** on GET read endpoints (`Permissions.Supplier.View`). Writes (`POST`/`PUT`/`PATCH`/`DELETE`) and CSV Export (`Permissions.SupplierFinance.Export`) are strictly tenant-scoped and return `403` for `TsfAdmin`.
- New permissions in `Permissions.cs`: `SupplierFinance.Export` (`supplier_finance:export`) and `SupplierFinance.Manage` (`supplier_finance:manage`) — both registered in `IsFpcAdminOnlyPermission` and seeded to `FpcAdmin` in `DbInitializer.cs`.
- **`AuthorizationIntentAuditTests.cs`:** Current pinned baseline = **`225` total / `203` permission / `5` auth-only / `17` anonymous / `0` undeclared**. Adding the 13 new endpoints updates totals to **`238` total / `216` permission / `5` auth-only / `17` anonymous / `0` undeclared** (verified by running `dotnet test` during implementation).
- PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` with `fpc_tenant_isolation_policy` on all 3 new AP tables (`supplier_invoices`, `supplier_payments`, `supplier_payment_allocations`).

---

## 15. Validation, Error Handling & Edge Cases

- `SUPPLIER_HAS_HISTORY_USE_DEACTIVATE` (`409 Conflict`): deleting a supplier with any PO, GRN, invoice, payment, or ledger entry.
- `SUPPLIER_BANK_NOT_VERIFIED` (`422`): paying a supplier without a `Verified` primary bank account.
- `SUPPLIER_PAYMENT_EXCEEDS_OPEN_DUES` (`422` / `400`): payment > open payable (`OQ-SD-05`).
- `DUPLICATE_SUPPLIER_INVOICE` (`409`): duplicate `(fpcId, supplierId, invoice_number)`.
- `IDEMPOTENCY_KEY_REUSED` (`409`): same idempotency key with different payload hash.
- `CROSS_SUPPLIER_PO` (`404`/`422`): linking a PO owned by another supplier/FPC.
- `MobileNumber == LandlineNumber` (10-digit): rejected in both Zod & `NormalizeAndValidatePartnerAsync`.
- `Opening`/`Closing` summary rows excluded from `postedEntryCount` (`D-05`); forward-looking invoice `DueDate` preserved cleanly (`D-06`); back-dated entries ordered by `(entry_date, posted_at_utc, id)`; `Inactive` suppliers retain full history & payment capability while blocked from new POs.

---

## 16. File-by-File Implementation Inventory

- **Frontend Create:** `src/shared/components/{LedgerTable,PeriodSelector,CategorySplitChart,ExportButton,InlineValidationBanner}.tsx`; `src/features/business-partners/{types/supplierFinance.types.ts,api/supplierFinanceApi.ts,constants/supplierFinance.constants.ts,schemas/supplierFinance.schema.ts,hooks/useSupplierProfileFilters.ts}`; `src/features/business-partners/components/supplier-profile/{SupplierPurchasesTab,SupplierTransactionsTab,SupplierLedgerTab,SupplierOutstandingDuesTab,SupplierBankDocumentsTab,SupplierAccountStatementTab,SupplierInvoiceModal,SupplierPaymentModal}.tsx`.
- **Frontend Edit (Additive):** `src/shared/components/index.ts`, `src/shared/api/endpoints/businessPartners.endpoints.ts`, `src/features/business-partners/api/businessPartnersApi.ts`, `src/features/business-partners/types/businessPartner.types.ts`, `src/features/business-partners/components/supplier-profile/SupplierOverviewTab.tsx`, `src/roles/fpc-admin/features/business-partners/pages/{SupplierProfilePage.tsx,SuppliersPage.tsx}`, `src/roles/fpc-admin/features/supplier-procurement/pages/{PurchaseCataloguePage.tsx,PurchaseOrderDocumentPage.tsx}`, `src/features/supplier-procurement/hooks/useCatalogueFilters.ts`.
- **Frontend Untouched:** `BuyerProfilePage.tsx`, all `Buyer*` components, `PartnerProfileLayout.tsx`, `BusinessPartnerManagement.test.tsx`, `src/features/procurement/*`, `src/features/sales/*`.
- **Backend Create:** `Fpc.Domain/Entities/SupplierFinanceEntities.cs`, `Fpc.Domain/Enums/SupplierFinanceEnums.cs`, `Fpc.Application/Features/BusinessPartners/{ISupplierFinanceService.cs,SupplierPayablesCalculator.cs,Dtos/SupplierFinanceDtos.cs}`, `Fpc.Infrastructure/Features/BusinessPartners/SupplierFinanceService{,.Queries,.Workflows,.Document}.cs`, `Fpc.Infrastructure/Persistence/Configurations/SupplierFinanceConfigurations.cs`, Migration `AddSupplierFinanceAndBankVerification`, Tests under `tests/Fpc.Tests/Features/SupplierFinance/`.
- **Backend Edit (Additive):** `BusinessPartnerEntities.cs`, `BusinessPartnerConfigurations.cs`, `BusinessPartnerDtos.cs`, `SupplierOverviewDtos.cs`, `IBusinessPartnerService.cs`, `BusinessPartnerService{,.Queries,.Workflows}.cs`, `SuppliersController.cs`, `BusinessPartnersController.cs`, `IFpcDbContext.cs`, `FpcDbContext.cs`, `Permissions.cs`, `DbInitializer.cs`, `ServiceCollectionExtensions.cs`, `AuthorizationIntentAuditTests.cs`.
- **Backend Untouched:** `BuyerFinanceService.cs`, `BuyersController.cs`, `BuyerReceivablesCalculator.cs`, `PurchaseOrderService.cs`, `GoodsReceiptService.cs`, `InputCatalogueService.cs` (active-supplier guards already verified present!), `PartyLedgerService`, `NumberSequenceService`.

---

## 17. Database Migration & Data-Preservation Strategy

1. Local-only migration `AddSupplierFinanceAndBankVerification` generated after verifying `dotnet ef migrations has-pending-model-changes` is clean.
2. Review full SQL script before executing against `fpc_management_dev`; take a local backup snapshot if desired.
3. Additive only: zero dropped columns/tables, zero destructive alters, zero hard deletes. Existing `5` bank rows backfill `verification_status = 'Pending'` without touching encrypted fields. Existing `4` suppliers, `12` POs, `9` GRNs, and `8` farmer ledger entries remain 100% intact.
4. `Down()` cleanly reverses only the 3 new tables and 4 added bank columns.
5. **Never** run against or connect to production.

---

## 18. Testing Strategy (Unit, Integration, Security & Frontend)

- **Backend Unit:** `SupplierPayablesCalculatorTests` (polarity, back-dated order, opening/closing, FIFO/targeted allocations, aging buckets, category split sum).
- **Backend Integration & Concurrency:** PO → GRN batches → Invoice (`Credit`) → Bank Verify → Payment (`PAY-OUT`, `Debit`, beneficiary snapshot) → Partial/multi allocation → Bank Edit resets `Pending` without changing snapshots → Duplicate invoice `409` → Unverified bank `422` → Overpayment `422` → **`OQ-SD-20`: Deactivate (`Inactive`), block new PO in Flow 03, allow GRN & payment on existing PO, block Delete (`409 SUPPLIER_HAS_HISTORY_USE_DEACTIVATE`), Reactivate (`Active`), allow new PO again** → Advisory lock concurrent payment test → Audited CSV export.
- **Security & RLS:** `AuthorizationIntentAuditTests` exact counts (`238/216/5/17/0`), `TsfAdmin` `[AllowCrossTenant]` GET `200` vs write/export `403`, cross-tenant `404` & PostgreSQL RLS isolation on all 3 new tables.
- **Frontend (Vitest + RTL + MSW):** 5 shared primitives, all 7 Supplier tabs & `?tab=` sync, `SuppliersPage` Status filter + `Deactivate`/`Activate` vs `Delete`, `SupplierProfilePage` inactive banner & disabled `Record purchase`, `TsfAdmin` `readOnly`, mobile != landline validation; regression runs on `BuyerProfilePage`, `BusinessPartnerManagement.test.tsx`, `SupplierProcurement.test.tsx`.

---

## 19. Manual End-to-End Test Scenarios (`TS-01`–`TS-18`)

- **Phase A (Baseline & Flow 03):**
  - `TS-01` Overview load & Buyer parity (`SUP-003` / `PO-2026-0007`).
  - `TS-02` Masked Mobile & Bank PII audited Reveal.
  - `TS-03` Purchase History, Category Split chart, PO line items & GRN batches (`goods_receipt_line_batches`).
  - `TS-04` `Record purchase` navigates to `/fpc/procurement/input-catalogue?supplierId=<id>`.
- **Phase B (AP, Bank Verification, Lifecycle & Security):**
  - `TS-05` All 7 `?tab=` deep links, browser Back/Forward & refresh.
  - `TS-06` Post supplier invoice linked to PO → `party_ledger_entries` Credit + KPI update.
  - `TS-07` Duplicate supplier invoice number → `409 Conflict`.
  - `TS-08` Payment blocked until primary bank `Verified` → `422` + UI link to `?tab=bank`.
  - `TS-09` Upload `CANCELLED_CHEQUE` + verify bank account → Overview badge updates.
  - `TS-10` Partial payment & FIFO/targeted allocation → `PAY-OUT-<FY>-0001` + Debit + running balance.
  - `TS-11` Edit bank details resets `Pending` while historical payment snapshot remains unchanged.
  - `TS-12` Back-dated ledger period filter, Opening/Closing math, `postedEntryCount`, audited CSV export.
  - `TS-13` Account statement period apply + target-FPC letterhead + Print/Save-as-PDF via `PrintPortal`.
  - `TS-14` Mobile != 10-digit landline cross-field validation.
  - `TS-15` `TsfAdmin` read-only across all 7 tabs & `403` on writes; cross-tenant `404` & RLS.
  - `TS-16` **`OQ-SD-20` Deactivate Supplier with History:** Confirm `Delete` is blocked/hidden for `SUP-003` (`409 SUPPLIER_HAS_HISTORY_USE_DEACTIVATE`); click `Deactivate supplier` → verify status `Inactive`, `AuditLog` written, profile/history/payables remain accessible, `Buyer` role unaffected if dual-role partner.
  - `TS-17` **`OQ-SD-20` Inactive Supplier Blocked from New POs, Existing Active POs Continue:** With `SUP-003` `Inactive`, confirm `Record purchase` disabled, Flow 03 catalogue/PO creation rejects `SUP-003`, while receiving existing PO `PO-2026-0007` and posting/paying its invoice still work.
  - `TS-18` **`OQ-SD-20` Reactivate Supplier:** Click `Activate supplier` → confirm status `Active`, `AuditLog` written, `Record purchase` re-enabled, Flow 03 catalogue & PO creation accept `SUP-003` again.

---

## 20. Phased Implementation Sequence & 21. Phase Acceptance Criteria

| Phase | Scope | Acceptance Criteria |
|---|---|---|
| **P0** | Final Owner Sign-off on Phase 4 Readiness Review + remaining `OQ-SD-01..19, 21` confirmation | Explicit go-ahead logged; working tree checked |
| **P1** | DB Migration `AddSupplierFinanceAndBankVerification` (4 bank cols + 3 AP tables + RLS + `ON DELETE RESTRICT`) + `Permissions.SupplierFinance.{Manage,Export}` | Clean SQL review + applied locally on `fpc_management_dev`; `has-pending-model-changes` clean; existing rows intact |
| **P2** | `SupplierPayablesCalculator` + `ISupplierFinanceService` (Invoice/Payment/Ledger/Dues/Statement) + `BusinessPartnerService` (Bank edit/verify, `UpdateSupplierStatusAsync` audit, `DeleteSupplierAsync` history guard, mobile!=landline) | Unit + integration + concurrency + `OQ-SD-20` tests pass |
| **P3** | Procurement query endpoints (`purchases` w/ `SortProfile`, `items` w/ GRN batches, `category-split`, `stock-received`), CSV export, `overview`/`list` DTO updates (`HasHistory`), `SuppliersController`/`BusinessPartnersController` | `AuthorizationIntentAuditTests` (`238/216/5/17/0`) + RLS + `TsfAdmin` `403` + cross-tenant `404` pass |
| **P4** | 5 shared FE components + `supplierFinanceApi` / `businessPartnersApi` extensions / types / Zod / `useSupplierProfileFilters` | Shared component Vitest suite passes; zero `useEffect` misuse |
| **P5** | Upgrade `SupplierProfilePage` (7 tabs + `?tab=` + `Deactivate`/`Activate`), `SupplierOverviewTab`, `SuppliersPage` (status filter + `Deactivate`/`Activate`), 6 new tabs, modals, Flow 03 `?supplierId=` + PO link | Vitest MSW tests, `npm run lint`, `npm run build`, `dotnet test`, and `TS-01`–`TS-18` pass locally |

---

## 22. Risks, Dependencies & Phase 4 Readiness Summary

| Risk / Item | Severity | Verified Mitigation |
|---|---|---|
| **Dual-role `BusinessPartner` (`BUYER` + `SUPPLIER`)** | High | Deactivating a `Supplier` updates `suppliers.status` only (leaves `business_partners.status` and `buyers.status` intact). Editing shared bank account resets verification on the shared bank row — harmless to Buyers (Buyers don't check verification). |
| **Cross-tenant `TsfAdmin` statement letterhead** | Medium | `useFpcLetterhead()` reads the *logged-in* user's FPC. For `TsfAdmin`, `GET /suppliers/{id}/statement` MUST return the **target supplier's `Fpc` letterhead DTO**, used by `SupplierAccountStatementTab` whenever present. |
| **Existing `SuppliersPage` Status filter missing** | Low | Backend `GetSuppliersAsync` already supports `filter.Status`; expose dropdown (`All`/`Active`/`Inactive`) in `SuppliersPage.tsx` so deactivated suppliers can be found and reactivated easily. |
| **`UpdatePartnerStatusRequest` shared with Buyers** | Low | Adding optional `string? Reason = null` is 100% additive & backward-compatible with `BuyersController`. |
| **Stale RTK cache after Deactivate/Activate** | Medium | `updateSupplierStatus` invalidates `TAG_TYPES.Supplier` (`id`, `'LIST'`, `FIN_${id}`) AND `TAG_TYPES.PurchaseOrder` (`'LIST'`) / catalogue queries. |
| **Zero-history `Delete` vs always-`Deactivate`** | Low | Confirm whether zero-history suppliers may keep soft-delete while historical suppliers are locked to `Deactivate` (current v8 design) OR remove `Delete` UI entirely in favor of `Deactivate`. |
| **Remaining `OQ-SD-01..19, 21` sign-off** | Gate | `OQ-SD-20` is explicitly confirmed; confirm final sign-off on remaining 20 Option A defaults before P1 coding starts. |
