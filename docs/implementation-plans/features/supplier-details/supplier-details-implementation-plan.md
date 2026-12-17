# Supplier Details / Supplier Management — Implementation Plan (Flow 05)

**Feature ID:** F23–F27 (Supplier overview · purchase history · ledger · bank account & payments · account statement)
**Status:** Documentation analysis and plan update only — **not implemented**. No source, API, schema, migration or package was changed for this validation.
**Version:** v6 — validated against the actual frontend, backend and applied local PostgreSQL migration history on 2026-12-16.
**Sources:** `Feature Documentation.docx` — Flow 05 "Supplier Management – Supplier Details, Procurement History, Ledger & Banking" (§1–§7); the five supplied reference screens; source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`; actual database history verified with `dotnet ef migrations list`.
**Companions:** `supplier-details-checklist.md` (kept synchronized with this plan). Earlier companion summaries `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md` and `03-cross-feature-reusable-components-matrix.md` were **not** changed in this task; they still contain pre-v6 assumptions and need a later follow-up update after approval.

> **Audit correction (v5, retained).** Supplier payables use the shared `party_ledger_entries` with `party_type = Supplier` (not a separate `supplier_ledger_entries` table). Purchase stock uses the shared `inventory_stock_balances` / `inventory_stock_ledger` (`stock_domain = Input`). `supplier_invoices`, `supplier_payments` and `supplier_payment_allocations` are owned by this flow. No business requirement or rule changed.

> **Naming.** The document titles the flow **Supplier Management**; its first screen is **Supplier Details**. This plan covers all five screens and lives in `features/supplier-details/` because that is the requested path. "Supplier Details" means *screen 1*, not the whole flow.

---

## 0. Validated architecture baseline (v6)

### 0.1 Repository and database state verified

| Area | Verified state | Evidence |
|---|---|---|
| Business Partner model | **Confirmed existing** | `BusinessPartner`, `BusinessPartnerRole`, `Buyer`, `Supplier`, `BusinessPartnerBankAccount`, `BusinessPartnerDocument` in `Backend/src/Fpc.Domain/Entities/BusinessPartnerEntities.cs` (L59, L104, L127, L154, L181, L221). EF configuration in `BusinessPartnerConfigurations.cs`; migration `20261209070022_AddBusinessPartnerBuyerSupplierTables.cs`. |
| Supplier API and profile | **Confirmed existing, reusable** | `SuppliersController` (`/api/v1/suppliers` CRUD/status/delete), `BusinessPartnersController` (lookup, bank add/primary/delete/reveal, documents), `BusinessPartnerService{,.Queries,.Workflows}.cs`; `SupplierProfilePage.tsx` and `SupplierFormPage.tsx`. |
| Mobile validation | **Confirmed existing (partly stronger than the old plan)** | `CommonPartnerInputDto` still has length 10–16, but `BusinessPartnerService.NormalizeAndValidatePartnerAsync` (L151–L228) applies `^[6-9][0-9]{9}$`; DB check `ck_business_partners_mobile_format` exists in migration `20261209070022` L50; frontend `commonPartnerSchema` has the same regex. An 11-digit landline cannot be stored as a mobile through the current API/DB. **Missing:** backend/frontend check that mobile is not equal to a 10-digit landline, and there is no "verified mobile" workflow. |
| Produce Purchase | **Confirmed unrelated to supplier identity** | `PurchaseVoucher`, `PurchaseVoucherLine`, `PurchaseSettlement` in `ProcurementEntities.cs` (L6, L48, L73) are farmer produce purchases. No `SupplierId`/supplier fields. Do not reuse these entities for supplier history. |
| Flow 03 Purchase Orders | **Code exists in working tree; migration pending locally** | `SupplierProcurementEntities.cs` (L10–L177: `InputProduct`, `InputProductSupplier`, `InputProductBatch`, `PurchaseOrder`, `PurchaseOrderLine`, `GoodsReceipt`, `GoodsReceiptLine`); `SupplierProcurementController.cs`; `PurchaseOrderService.cs`; `GoodsReceiptService.cs`; migration `20261216053020_AddSupplierProcurementAndInputStock.cs`. `dotnet ef migrations list` shows this migration as **(Pending)** while all earlier migrations are applied. Changes are uncommitted in the working tree. |
| Flow 03 APIs useful to Supplier Details | **Confirmed existing** | `GET /api/v1/supplier-procurement/purchase-orders` with `supplierId`, `search`, `status`, `fromDate`, `toDate`, paging (`PurchaseOrderFilterRequest`, `PurchaseOrderService.cs` L257, L378–L403); `GET .../summary`; `GET .../{id}` (detail with supplier, store, lines, receipts); `GET .../{id}/receipts`; `GET .../{id}/document`. PO number uses existing `INumberSequenceService` as `PO-<FY>-####`. |
| Shared ledger writer | **Confirmed existing** | `PartyLedgerEntry` in `SharedFoundationEntities.cs` (L68–L85); `PartyLedgerService` in `SharedEngineServices.cs` (L279); interface `IPartyLedgerService` in `SharedEngineContracts.cs`; migration `20261214112153_AddProduceProcurementAndFarmerFinance.cs` creates `party_ledger_entries`, its unique reference index and RLS. `PartyType` includes `Farmer`, `Supplier`, `Buyer` (`ProcurementEnums.cs` L30–L35); `LedgerEntryType` has only `Credit`/`Debit` (L38–L42). |
| Buyer finance pattern | **Confirmed existing, different implementation detail** | `BuyerPayments`/`BuyerPaymentAllocations` + `BuyerFinanceService` (`GetOverviewAsync` L38, `GetLedgerAsync` L104, `GetOutstandingDuesAsync` L128, `RecordPaymentAsync` L160); `BuyerReceivablesCalculator.cs` derives buyer ledger from `SalesOrder` + `BuyerPayment` rather than writing `party_ledger_entries`. This is a **buyer-specific receivable pattern**; supplier payables will use the shared `party_ledger_entries` writer as decided in v5. |
| Bank verification | **Confirmed missing on partner bank; pattern exists on farmer bank** | `BusinessPartnerBankAccount` has no verification fields. `FarmerBankAccount` (L37–L39) has `IsVerified`, `VerifiedAtUtc`, `VerifiedByUserId`, added by applied migration `20261215052558_AddUnitRatePrecisionAndBankVerification.cs`; `FarmerFinanceService.VerifyFarmerBankAccountAsync` (L128–L166) and `FarmerFinanceController` (`POST /api/v1/farmer-finance/bank-accounts/{id}/verify`, permission `BankAccount.Manage`) are the precedent. |
| Bank edit endpoint | **Confirmed missing** | `BusinessPartnersController` has add (`L57`), set primary (`L68`), delete (`L79`) and reveal (`L90`), but **no update bank details endpoint**. Requirement "Edit bank details" needs an additive `PUT` endpoint. |
| Document upload | **Backend exists; frontend API missing** | `BusinessPartnersController` has GET/POST/DELETE documents; `PartnerProfileLayout` documents tab lists documents only. `businessPartnersApi.ts` has no upload/delete document mutation. Use `BusinessPartnerDocument` with `DocumentType` such as `CANCELLED_CHEQUE`; no new document table. |
| Frontend supplier profile | **Existing, old shell; buyer profile uses newer shared shell** | `SupplierProfilePage.tsx` (L43) uses `PartnerProfileLayout.tsx` (hard-coded `ProfileTab` union at L46). `PartnerProfileLayout` is used only by `SupplierProfilePage` and `BusinessPartnerManagement.test.tsx` (L11, L193); **BuyerProfilePage no longer uses it**. `BuyerProfilePage.tsx` uses shared `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `StatCardGrid`, query-string `tab` (L18–L19, L146, L164) and `BuyerLedgerTab`/`BuyerAccountStatementTab`/`BuyerPaymentModal`. |
| TsfAdmin read-only path | **Confirmed existing** | Frontend `TsfAdmin` routes `/admin/suppliers` and `/admin/suppliers/:supplierId` render `SuppliersPage`/`SupplierProfilePage` with `readOnly` and `basePath` (`roles/tsf-admin/routing/index.tsx` L143–L155). Backend `GET /suppliers` and `GET /suppliers/{id}` have `[AllowCrossTenant]`; `TsfAdmin` permission list includes `Supplier.View` and `SupplierProcurement.View` (`AuthHelpers.cs` L35–L38, `DbInitializer.cs` L24–L39). |
| Shared frontend components | **Some old-plan "missing" items already exist** | `StatCard`, `StatCardGrid` (`src/shared/components/StatCard.tsx`), `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `ProfileSectionCard`, `ProfileDetailsGrid` (`src/shared/components/profile/`), `MoneyValue`, `StatusBadge`, `Table`, `Pagination`, `PrintPortal`, `useFpcLetterhead`, `print-document.css`, `useReceiptPrint` exist. **Still missing:** `LedgerTable`, `PeriodSelector`, `CategorySplitChart`, `ExportButton`, `InlineValidationBanner`. |
| Database verification | **Applied history verified; live schema not directly queried** | `dotnet ef migrations list --project src/Fpc.Infrastructure --startup-project src/Fpc.Api --no-build` connected to the configured local database and listed every migration through `20261215120510_AddBuyerFinanceLedgerAndPayments` as applied; `20261216053020_AddSupplierProcurementAndInputStock` is **Pending**. A `psql` client/connection string was not available in the shell for direct `information_schema` queries; table/column findings below are verified from the applied migration files, EF configurations and model snapshot. |

### 0.2 Findings classification summary

| Finding | Classification | Evidence and effect on plan |
|---|---|---|
| Supplier is a BusinessPartner role + 1:1 `Supplier` profile, with shared bank/documents | **Confirmed** | `BusinessPartnerEntities.cs` L59/L104/L154/L181/L221. Keep §10 architecture; no duplicate supplier/org/address/contact/bank/document tables. |
| Supplier CRUD/profile, bank add/primary/delete/reveal, documents | **Confirmed existing** | Controllers/services listed above. Reuse; only add missing bank update/verify and finance APIs. |
| Mobile 11-digit landline can pass backend (old D-03/V-04 claim) | **Incorrect** | Service `BusinessPartnerService.cs` L151–L181 and DB check constraint reject non-10-digit values. Correct V-04; only missing rule is mobile ≠ 10-digit landline and "verified" definition. Do **not** schedule a migration/release-note fix for the old claim. |
| `PartnerProfileLayout` tabs prop is needed to avoid changing Buyer profile | **Incorrect as stated** | Buyer uses `BuyerProfilePage` + shared `ProfilePageLayout`; only Supplier profile and one test use `PartnerProfileLayout`. Extending `PartnerProfileLayout` is still safe/additive for Supplier and its default four-tab test; Buyer regression is still tested independently. |
| Existing `party_ledger_entries` is a new table | **Incorrect** | It already exists from migration `20261214112153`; `PartyType.Supplier` and `IPartyLedgerService` exist. Reuse; do not add `supplier_ledger_entries` or a domain `SupplierLedgerEntry` entity. |
| `BuyerFinanceService` uses `IPartyLedgerService` | **Incorrect** | Buyer finance derives its ledger from sales orders/payments (`BuyerReceivablesCalculator.cs`). Supplier plan still uses `party_ledger_entries` + `IPartyLedgerService` per v5; do not model Supplier Finance as a copy of buyer's implementation. |
| Flow 03 is only "planned" | **Incorrect / Partially implemented** | Code and 7 tables now exist in the working tree; migration `20261216053020` is pending locally. Update dependencies and checklist; recheck working tree before coding. |
| Flow 01 ledger + document sequences are "planned" | **Incorrect** | `PartyLedgerService`, `INumberSequenceService`, `fpc_document_sequences` and migration `20261214112153` exist/applied. |
| Statement download endpoint `.../statement/download?format=pdf` | **Incorrect / Requires clarification** | No server PDF generator exists. `BuyerAccountStatementTab.tsx` (L37–L39) prints via `window.print()` inside `PrintPortal`; reuse this. No new PDF endpoint unless OQ-SD-19 approves a server generator. |
| Supplier bank list endpoint `GET /suppliers/{id}/bank-accounts` | **Incorrect set of endpoints** | Bank accounts are embedded in `SupplierProfileDto.Partner.BankAccounts`; bank CRUD lives under `/api/v1/business-partners/{partnerId}/bank-accounts`. No separate supplier bank-list endpoint needed. |
| `GET /suppliers/{id}/overview` etc. already exist | **Missing** | New supplier finance service/endpoints required for F23–F27. |
| Supplier invoices, supplier payments, payment allocations, statements | **Missing** | No `SupplierInvoice`/`SupplierPayment`/allocation/statement entities, DbSets, migrations, services or UI exist. `supplier_invoices` is not part of Flow 03. |
| Supplier bank verification columns | **Missing** | Only `farmer_bank_accounts` has `is_verified`/`verified_at_utc`/`verified_by_user_id` (migration `20261215052558`). Extend `business_partner_bank_accounts` additively. |
| Supplier bank edit endpoint | **Missing** | Add `PUT /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}` (additive, shared by roles). |
| Supplier deletion open-payable guard | **Missing** | Buyer deletion blocks open receivable (`BusinessPartnerService.Workflows.cs` L204–L247, `BUYER_HAS_OPEN_BALANCE`); `DeleteSupplierAsync` (L294) has no equivalent guard. Add supplier guard in this flow. |
| Mobile optional field for "Not provided" reference | **Requires clarification** | API/DTO/DB require a valid mobile for every partner. The reference screen shows "Not provided"; cannot occur for a normal new record. OQ-SD-17. |
| "Verified mobile" rule | **Requires clarification** | No email/OTP/mobile verification workflow exists for BusinessPartner. OQ-SD-18. |

### 0.3 Architectural decisions locked by this validation

1. **No new supplier identity model.** Extend `BusinessPartner`/`Supplier`/`BusinessPartnerBankAccount`/`BusinessPartnerDocument`.
2. **No new supplier ledger table.** Add only `supplier_invoices`, `supplier_payments` and `supplier_payment_allocations`; reuse existing `party_ledger_entries` through `IPartyLedgerService`.
3. **Reuse Flow 03** `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `input_products` and existing supplier-filtered PO APIs for purchase history, category split and stock received. Supplier invoices link optionally to a Flow 03 `purchase_order_id`.
4. **Reuse existing payment/sequence primitives.** Use `INumberSequenceService` for supplier payment numbering (pattern: `SUPPLIER_PAYMENT`, prefix `PAY-OUT`; confirm in OQ-SD-04/15 where applicable) and existing `IPartyLedgerService` for invoice credit/payment debit. Do not copy `BuyerFinanceService` or create a second sequence service.
5. **Supplier payables ledger calculation:** Posted ledger rows store running balance in posting order. For period statements, compute opening/closing/running balance in `(entry_date, posted_at_utc, id)` order from the same ledger query, so back-dated posts cannot produce inconsistent period totals. Reuse this one query for overview, ledger summary and statement.
6. **Bank verification** extends `business_partner_bank_accounts`; payment posting requires `Verified` primary beneficiary and stores structured beneficiary snapshots; bank edits reset verification to `Pending`; existing `BusinessPartnerDocument` stores cancelled-cheque evidence.
7. **Frontend profile shell:** extend `PartnerProfileLayout` with an optional `tabs`/custom content API. Default four tabs and `BusinessPartnerManagement.test.tsx` behavior remain unchanged. `SupplierProfilePage` composes supplier tabs; `BuyerProfilePage` and Farmer profile remain untouched. Tab selection uses URL search params (`?tab=`) like BuyerProfilePage so refresh/deep links preserve the tab; existing `/fpc/suppliers/:supplierId` and `/admin/suppliers/:supplierId` routes stay unchanged.
8. **No server PDF generator** and no statement PDF API by default; print/download uses `PrintPortal` + `useFpcLetterhead` + `print-document.css` (OQ-SD-19 decides if a real file download is mandatory).
9. **Authorization:** new reads reuse `Permissions.Supplier.View` and `[AllowCrossTenant]` (TsfAdmin already holds it); new export uses `Permissions.SupplierFinance.Export`; new invoice/payment posting uses `Permissions.SupplierFinance.Manage`; bank update/verify reuse `Permissions.BankAccount.Manage`; reveal uses `Permissions.Pii.Reveal`. No `bankAccount:verify` duplicate. New permission seeds go into `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`, and `AuthorizationIntentAuditTests` counts are recalculated.
10. **Do not change Flow 03, Buyer, Farmer, Produce Purchase, or existing Supplier CRUD behavior** except additive hooks explicitly listed in §23.

---

## 1. Feature overview and business objective

**What it does.** Gives the FPC one supplier record with five connected views: the profile and financial summary, the procurement history with item-level received quantities, the accounts-payable ledger with a running balance, the verified bank beneficiary with the payments sent to it, and a period account statement that reconciles all of it.

**Direction:** neither buying nor selling — this is the **read/aggregate + finance-posting** flow. It creates no purchase orders or stock receipts of its own; it aggregates Flow 03's POs/receipts/stock and adds the payables layer (invoices, payments, ledger, statements).

**Business objective.** One supplier identity that ties procurement, stock receipts, invoices, payments, bank details and ledger entries together, so the FPC can answer at any moment: *what did we buy from this supplier, what did we receive, what do we owe, when is it due, and which of our payments cleared?*

**Primary roles:** `FpcAdmin`. `TsfAdmin` is read-only. The reference shows a `TSF Central Admin` actor viewing an FPC supplier (D-10); the existing TsfAdmin routes `/admin/suppliers` and `/admin/suppliers/:supplierId` plus `[AllowCrossTenant]` GET reads make this path real. Mutations are FpcAdmin-only.

**The architectural point (verified, §10).** `BusinessPartner` + `BusinessPartnerRole` + 1:1 `Supplier` + `BusinessPartnerBankAccount` + `BusinessPartnerDocument` already exist. Flow 05 must extend that model. Any proposal that creates a `supplier` organisation table, a second address table or a second bank-account table is wrong.

**The data point that must be fixed first (§4.6).** The five screens are internally consistent *within* the ledger (₹1,56,564 invoiced − ₹1,37,814 paid = ₹18,750 payable) but the profile and history screens show a different dataset (₹45,000, fully paid, zero payable, 10 Oct 2026). One aggregation service with one explicit period must replace per-screen totals.

---

## 2. Requirements extracted from Feature 05 of the document

### 2.1 Screen 01 — Supplier Details / Overview (§1)

| Requirement | Source |
|---|---|
| Breadcrumb `Agri Business → All Suppliers → <supplier>`; actions `Back to all records`, `Edit supplier`, `More`, `Quick view` | §1.1 |
| Header shows name, supplier ID, contact person, location, category, status | §1.1 |
| Four summary cards: open payable, payment terms, total purchases, last purchase | §1.2 |
| **Business & contact details**: GSTIN, contact person, mobile, landline, location, status, address, category, masked bank account with reveal | §1.3 |
| **Payables summary**: open payable, payment terms, "no outstanding dues", `View transactions` | §1.4 |
| **Banking**: masked account ending, `View banking details` | §1.5 |
| **Inventory connection**: supplier-associated products with `Stock received →` | §1.6 |
| **Latest purchase**: reference, date, items, amount, payment status, `View purchase` | §1.7 |
| **Payment & procurement** card consolidating total purchases, payment terms, open payable, last purchase, purchase reference, items received | §1.8 |
| **Contact validation warning**: keep landline and mobile separate; never accept a landline as a mobile; require a valid 10-digit mobile; display the warning until a verified mobile is provided | §1.9 |

### 2.2 Screen 02 — Purchase History & Items (§2)

| Requirement | Source |
|---|---|
| Header plus `Record purchase`, `More`, `Quick view` | §2.1 |
| Summary: total purchases, open payable, orders received, last purchase | §2.2 |
| **Purchase category split** chart with amount per category, total = product of item costs, **calculated from purchase items, not maintained totals** | §2.3 |
| **Stock received** card: reference, date, items, fully paid amount, `View stock received` | §2.4 |
| **Input purchase history**: search by reference/commodity, all-statuses filter, date range, export, pagination; columns reference/date, items, total, paid, payable, status, actions | §2.5 |
| **Purchase item details** (`Items in <reference>`): item, category, quantity, unit, rate, amount, stock status; total row with item count and completion | §2.6 |
| Behaviour: show all supplier purchase transactions; search; filter by payment/purchase status and date; open details; expand items; show received status; export; paginate | §2.7 |

### 2.3 Screen 03 — Supplier Ledger (§3)

| Requirement | Source |
|---|---|
| Header with supplier identity, GSTIN, category, status, `30 days net`; tabs `Transactions`, `Ledger`, `Bank Account`, `Account Statement` | §3.1 |
| Ledger summary: opening balance (as of start), credits·invoices, debits·payments, closing payable (as of end) | §3.2 |
| **Posted-invoice count and cleared-payment count** under each total | §3.2 |
| Ledger entries: accounting period label, search reference/particulars, all-entry-types filter, date range, `Export CSV` | §3.3 |
| Columns: posting date, reference, particulars, debit, credit, running balance | §3.3 |
| Opening, invoices, payments and closing rows; **opening/closing rows are not "posted entries"** | §3.4 |
| Invoices **credit** the payable; payments **debit** it; closing reconciles | §3.5, §3.6 |

### 2.4 Screen 04 — Supplier Bank Account (§4)

| Requirement | Source |
|---|---|
| Heading and description; `Edit bank details`; tabs with Bank Account active | §4.1 |
| **Registered bank account**: primary beneficiary, account holder, bank name, masked account number, account type, IFSC, branch, payment methods (NEFT/RTGS), currency | §4.2 |
| **Verification**: status `Verified`, method note ("cancelled cheque and account holder name matched"), verification date, verifying administrator, primary-beneficiary designation | §4.3 |
| Verification must: maintain status, record date and verifier, retain evidence, **and restrict supplier payments to approved beneficiary details** | §4.3 |
| **Payments to this account**: period total, table of payment date, payment/invoice, mode, bank UTR, amount, status | §4.4, §4.5 |
| Display masked account, verification status, payments with UTR and status, payment audit trail; allow authorised edit | §4.6 |
| **Changing a bank account must not rewrite historical payment records**; each historical transfer retains its own beneficiary and bank reference | §4.6 |

### 2.5 Screen 05 — Account Statement (§5)

| Requirement | Source |
|---|---|
| Heading, description, `Print`, `Download statement`; tabs with Account Statement active | §5.1 |
| **Statement period**: start date, end date, `Apply period`; end ≥ start; retrieve entries in period; recalculate running balance; update totals; regenerate the statement reference where required | §5.2 |
| Statement header: FPC name and registered address, email/telephone, title `SUPPLIER ACCOUNT STATEMENT`, statement number, issued date | §5.3 |
| Supplier details: supplier ID, name, address, statement period, currency, payment terms | §5.4 |
| Table: date, document no., description, payments, invoices, running balance; includes a balance-brought-forward row and a period-totals/closing row | §5.5 |
| **Outstanding invoice** block: invoice number, due date, status (partially paid), payment mode, beneficiary, net amount payable | §5.6 |
| Print/download must preserve the selected period and include all transactions, FPC/supplier details, references, closing payable and outstanding invoice | §5.7 |

### 2.6 Consolidated requirements (§2 of the flow) and acceptance (§6)

- **Profile**: display info/ID/category/status; edit; manage contact information; validate GSTIN; validate mobile and landline **separately**; display address; manage payment terms; display masked bank details; navigate to transactions and banking.
- **Procurement**: create purchase records; associate with supplier; maintain reference numbers and dates; record products, quantities, categories, unit rates; calculate invoice totals; track received stock; display history and item details; export; track fully/partially/unpaid.
- **Financial**: opening balance; record invoices; record payments; debit/credit totals; running payable; outstanding payable; invoice due dates; payments associated with invoices; **partial payments**; payment references; ledger export.
- **Banking**: register accounts; primary designation; holder/bank/number/IFSC/branch; masking; verification status; verifier and date; NEFT/RTGS history; UTR; cleared status.
- **Statements**: custom periods; opening balance; invoices and payments; running balances; closing payable; outstanding invoices; due dates; print; download; statement references.
- The flow's §6 lists **32 acceptance checklist items** — all carried into §25.

### 2.7 Proposed API responsibilities (§5 of the flow — verified against repositories in §15)

Supplier get/update/overview metrics · purchases, purchase items, category summary · stock received · ledger and running balances · ledger CSV · verified bank account, bank update, payment history, beneficiary verification · statement generation, download, print. The document itself says: *"The existing API routes and database schema should be inspected before creating new endpoints."* Actual reuse/extensions are listed in §15.

---

## 3. Detailed user workflow

```
[Suppliers directory]  →  select supplier  (/fpc/suppliers/:supplierId or /admin/suppliers/:supplierId)
        │
        ▼
[Supplier profile with ?tab=]  Overview (existing + new KPI/overview content)
        ├─ Edit supplier ──────────────▶ existing SupplierFormPage (/suppliers/:id/edit)
        ├─ Reveal (mobile / bank) ─────▶ existing PartnerRevealModal (reason-gated, PII.Reveal)
        ├─ View transactions ──────────▶ Transactions tab (populated supplier transactions)
        ├─ Stock received → ───────────▶ Purchase History filtered to received stock (Flow 03 receipts)
        └─ View purchase → ────────────▶ Flow 03 PO detail/document (/fpc/procurement/purchase-orders/:poId)

[Purchase History tab / screen]  KPIs · category split · stock received
        ├─ View purchase → item table (PO lines with received quantities; Flow 03 PO detail)
        └─ Record purchase → ──────────▶ Flow 03 catalogue with supplier filter (additive ?supplierId=)

[Transactions tab]  supplier purchase/invoice/payment activity (BuyerProfilePage Transactions pattern)

[Ledger tab]  period · opening · credits · debits · closing
        ├─ search / entry type / date range / Export CSV
        └─ running balance per row, footer totals

[Bank Account tab]  verified beneficiary
        ├─ Edit bank details ──────────▶ existing PartnerBankFields / new PUT endpoint → verification resets to Pending
        ├─ Add/set primary/reveal ─────▶ existing BusinessPartnersController endpoints
        └─ Payments to this account ───▶ date · payment/invoice · mode · UTR · amount · status

[Account Statement tab]  period → Apply period
        ├─ Print ──────────────────────▶ PrintPortal + useFpcLetterhead + print-document.css
        └─ Download statement ─────────▶ browser print/save-as-PDF (default); no server PDF endpoint
```

**Cross-flow entry points.**
- Flow 03's PO document and receipt screens should link to this supplier profile (additive links; do not change Flow 03 behavior).
- Flow 05's `Record purchase` navigates to Flow 03's `/fpc/procurement/input-catalogue` with a supplier query parameter. The API already accepts `supplierId` on `GET /api/v1/supplier-procurement/catalogue`; `PurchaseCataloguePage.tsx`/`useCatalogueFilters.ts` do **not** read URL params today and need additive query handling (OQ-SD-10).
- Flow 05's `View purchase` routes to existing `/fpc/procurement/purchase-orders/:poId`.

**No new transactional step exists in this flow** — every write is profile/bank administration or a finance posting.

---

## 4. Screen and section breakdown

### 4.1 Screen 01 — Supplier Details (verified against the supplied image)

- Breadcrumb `Agri Business > All Suppliers > Utkal Agro Inputs Pvt Ltd`; `DEMO MODE`; workspace `FPC Desk · Green Valley FPC`; actor `Neha Sharma · TSF Central Admin`; sidebar highlights `Onboard New FPC`.
- Header: initials avatar `UA`; `Utkal Agro Inputs Pvt Ltd`; `Anil Mishra · Bhubaneswar, Odisha`; chips `SUP-001`, `Fertiliser`, `✓ Active`; actions `Edit supplier`, `More …`, `Quick view`.
- KPI row (order): `Open payable ₹0` ("No outstanding dues"), `Payment terms 30 days` ("From invoice date"), `Total purchases ₹45,000` ("Sample purchase total"), `Last purchase 10 Oct 2026` ("5 input items").
- **Business & contact details** card ("Supplier information · sensitive values masked"): GSTIN `21AABCU1234A1Z5`; Contact person `Anil Mishra`; Mobile `Not provided - requires 10 digits`; Landline `0674 255 0001`; Location `Bhubaneswar`; Status `Active`; Address `Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha`; Category `Fertiliser`; Bank account `•••• 7342 · Reveal`.
- Right column: **Payables summary** (₹0, 30 days, no outstanding dues, `View transactions →`); **Banking** (ending 7342, masked, `View banking details →`); **Inventory connection** (`DAP, Urea, Paddy seed, Neem pesticide, Vermicompost`, `Stock received →`); **No outstanding dues** card.
- **Latest purchase**: `PUR-IN-2026-0009 · 10 Oct 2026`, `5 items · ₹45,000 · Fully paid`, `View purchase →`.
- **Payment & procurement** card: total purchases ₹45,000, payment terms 30 days, open payable ₹0, last purchase 10 Oct 2026, purchase reference `PUR-IN-2026-0009`, items received `5`.
- Amber **Contact validation**: "06742550001 is an 11-digit landline, not a mobile number. A separate verified 10-digit mobile is still required."

### 4.2 Screen 02 — Purchase History (verified)

- Actions `Record purchase`, `More …`, `Quick view`.
- KPIs (different order/labels from screen 1): `Total purchases ₹45,000` ("FY 2026-27 example data"), `Open payable ₹0` ("Fully paid"), `Orders received 1` ("5 items received"), `Last purchase 10 Oct 2026` (`PUR-IN-2026-0009`).
- **Purchase category split**: Fertiliser ₹30,000; Seed ₹9,000; Pesticide ₹3,000; Organic inputs ₹3,000; total ₹45,000.
- **Stock received**: `PUR-IN-2026-0009`, `10 Oct 2026 · 5 items`, `Fully paid · ₹45,000`, `View stock received →`.
- **Input purchase history** toolbar: search, `All statuses`, `Date range`, `Export ↓`; columns `Reference / date`, `Items`, `Total`, `Paid`, `Payable`, `Status`, `Actions`; row `PUR-IN-2026-0009 / 10 Oct 2026`, `5 items ⌄`, ₹45,000, ₹45,000, ₹0, `Paid`, `View purchase →`; footer `← Previous 1 2 3 Next →`.
- **Items in PUR-IN-2026-0009** (same toolbar repeated) columns `Item`, `Category`, `Quantity`, `Unit`, `Rate`, `Amount`, `Stock`: DAP / Fertiliser / 20 / bag / ₹1,200 / ₹24,000 / Received; Urea / Fertiliser / 20 / bag / ₹300 / ₹6,000 / Received; Paddy seed / Seed / 300 / kg / ₹30 / ₹9,000 / Received; Neem pesticide / Pesticide / 30 / litre / ₹100 / ₹3,000 / Received; Vermicompost / Organic inputs / 600 / kg / ₹5 / ₹3,000 / Received; total row `5 items … ₹45,000 … Complete`.
- Arithmetic verified: 24,000 + 6,000 + 9,000 + 3,000 + 3,000 = **₹45,000**; category split 30,000 / 9,000 / 3,000 / 3,000 = ₹45,000.

### 4.3 Screen 03 — Supplier Ledger (verified)

- Header: `Utkal Agro Inputs Pvt Ltd` `SUP-001`; `Anil Mishra · Bhubaneswar, Odisha · GSTIN 21AABCU1234A1Z5`; chips `Fertiliser`, `Active`, `30 days net`; `Export ledger`.
- Tabs `Transactions · Ledger (active) · Bank Account · Account Statement`.
- Summary: `OPENING BALANCE ₹0` ("As of 01 Oct 2026"); `CREDITS · INVOICES ₹1,56,564` ("4 posted supplier invoices"); `DEBITS · PAYMENTS ₹1,37,814` ("5 cleared NEFT payments"); `CLOSING PAYABLE ₹18,750 Cr` ("As of 11 Dec 2026").
- `Supplier ledger entries` — "Accounts payable journal · 01 October to 11 December 2026", `9 posted entries`; toolbar search + `All entry types` + `01 Oct – 11 Dec 2026` + `Export CSV`.
- Columns `POSTING DATE | REFERENCE | PARTICULARS | DEBIT (₹) | CREDIT (₹) | BALANCE (₹)`; rows: opening 01 Oct; 10 Oct `UAI/26-27/081` purchase invoice 5 items — credit 45,000 → 45,000 Cr; 19 Oct `PAY-2026-0071` NEFT — debit 45,000 → ₹0; 22 Oct `UAI/26-27/096` — credit 82,068 → 82,068 Cr; 10 Nov `PAY-2026-0084` — debit 60,000 → 22,068 Cr; 19 Nov `PAY-2026-0091` — debit 22,068 → ₹0; 28 Nov `UAI/26-27/106` — credit 28,750 → 28,750 Cr; 03 Dec `PAY-2026-0102` — debit 10,000 → 18,750 Cr; 11 Dec `UAI/26-27/119` — credit 746 → 19,496 Cr; 11 Dec `PAY-2026-0118` — debit 746 → 18,750 Cr; footer `Period totals / closing payable ₹1,37,814 ₹1,56,564 ₹18,750`.
- Footer note: "Payments debit the payable account; invoices credit it." · `9 journal entries`.
- Arithmetic verified: credits 45,000 + 82,068 + 28,750 + 746 = **1,56,564**; debits 45,000 + 60,000 + 22,068 + 10,000 + 746 = **1,37,814**; 1,56,564 − 1,37,814 = **18,750**.

### 4.4 Screen 04 — Supplier Bank Account (verified)

- Heading/description; `Edit bank details`; tabs with `Bank Account` active.
- `Registered bank account` — "Primary beneficiary for supplier payments." + `Primary account`; ACCOUNT HOLDER `Utkal Agro Inputs Pvt Ltd`; BANK NAME `State Bank of India`; ACCOUNT NUMBER `•••• •••• 4182`; ACCOUNT TYPE `Current account`; IFSC `SBIN0000041`; BRANCH `Bhubaneswar Main, Odisha`; PAYMENT METHODS `NEFT / RTGS`; CURRENCY `INR – Indian rupee`.
- `Verification`: `Verified` badge; "Cancelled cheque and account holder name matched."; `Verified 06 Oct 2026`; `By Bijay Kumar Mohanty`.
- Notice: "Account number is masked. Only the last four digits are visible in the supplier workspace."
- `Payments to this account` — `₹1,37,814 paid this period`; "Cleared transfers to the verified beneficiary ending in 4182."; columns `PAYMENT DATE | PAYMENT / INVOICE | MODE | BANK UTR | AMOUNT | STATUS`; five rows (₹746, ₹10,000, ₹22,068, ₹60,000, ₹45,000), all `Cleared`; footer `Showing 5 of 5 payments · 01 Oct – 11 Dec 2026`.
- Sum verified: 746 + 10,000 + 22,068 + 60,000 + 45,000 = **₹1,37,814** = ledger debits.

### 4.5 Screen 05 — Account Statement (verified)

- `Print`, `Download statement`; `Statement period` card with `01 Oct 2026` → `11 Dec 2026` and `Apply period`.
- Document: `GREEN VALLEY FARMER PRODUCER COMPANY LTD.`, `Plot No. 12, Industrial Estate, Keonjhar Sadar, Odisha 758001`, `office@greenvalleyfpc.in`, `+91 94370 04412`; title `SUPPLIER ACCOUNT STATEMENT`; `STMT-SUP001-2026-1211`; `Issued 11 Dec 2026`.
- Supplier block: `SUP-001`, `Utkal Agro Inputs Pvt Ltd`, `Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha`; `STATEMENT PERIOD 01 Oct – 11 Dec 2026`; `Currency: INR · Payment terms: 30 days net`.
- Table `DATE | DOCUMENT NO. | DESCRIPTION | PAYMENTS | INVOICES | RUNNING BALANCE`, beginning with `01 Oct — Balance brought forward — — ₹0` and ending with `11 Dec — Period totals / closing payable ₹1,37,814 ₹1,56,564 ₹18,750`.
- `Outstanding invoice: UAI/26-27/106` · `Due 28 Dec 2026` · `Partially paid · NEFT to SBI account ending 4182` · **`NET AMOUNT PAYABLE ₹18,750`**.
- Footer: `FPC Development Project - Green Valley Farmer Producer Company Ltd.` · `Amounts in INR`.

### 4.6 Discrepancies (document §3 + additions from this inspection)

| # | Discrepancy | Evidence | Consequence / resolution |
|---|---|---|---|
| D-01 | **Two financial datasets** — overview/history: 1 purchase, ₹45,000, ₹0 payable, last 10 Oct; ledger/statement: 4 invoices ₹1,56,564, ₹18,750 payable, last 11 Dec | §3.1; screens 1–2 vs 3–5 | One aggregation service + explicit period; never per-screen totals |
| D-02 | **Two bank accounts** — overview `•••• 7342`, banking/statement `4182` | §3.2 | One primary-beneficiary source; overview reads the same primary account |
| D-03 | **Landline used as mobile** — reference shows `Not provided` and an 11-digit landline warning | §1.9, §3.3; actual `BusinessPartnerService.cs` L151–L181 + DB check `ck_business_partners_mobile_format` | 11-digit mobile is **already rejected** by current service/DB. Remaining: mobile ≠ 10-digit landline equality check; warning only for legacy/invalid rows; OQ-SD-17/18 for optional/verified mobile |
| D-04 | **Procurement history ≠ ledger** — 1 purchase vs 4 invoices | §3.4 | Procurement = Flow 03 POs/lines/receipts; invoices/payments = new finance tables; clearly separate datasets |
| D-05 | **Entry count contradiction** — §3.3 says "ten displayed dated transactions … count says 9", §3.5 says 9 is correct | §3.3 vs §3.5 | Opening/closing rows are not posted entries; count `party_ledger_entries` in period |
| D-06 | **Outstanding invoice due date (28 Dec 2026) is after statement end (11 Dec 2026)** | §3.6, screen 5 | Due date is a forward-looking attribute; statement must not imply it was due inside the period |
| D-07 | **Reference families**: screen `PUR-IN-2026-0009`; actual Flow 03 uses `PO-<FY>-####`; supplier invoices use supplier invoice numbers | screens 1–3; `PurchaseOrderService.cs`; `FpcDocumentSequence`; Flow 03 plan v6 | Use Flow 03 PO number for purchase records; store supplier invoice number separately on `supplier_invoices`; no `PUR-IN` sequence unless approved (OQ-SD-04) |
| D-08 | **KPI cards differ between screens** | screens 1–2 | One card spec with explicit metrics/period per screen; document both sets |
| D-09 | **`Payment & procurement` card duplicates the four KPIs** | §1.8, screen 1 | Drop duplicate or make it the only one (OQ-SD-13) |
| D-10 | **Actor context** — `TSF Central Admin` viewing an FPC supplier | screen 1 | Existing TsfAdmin routes `/admin/suppliers/:supplierId` and read-only pages; backend GETs `[AllowCrossTenant]`; no writes |
| D-11 | **Masking format differs** — `•••• 7342` vs `•••• •••• 4182`; existing API returns `XXXXXX4391` | screens 1, 4; `BusinessPartnerService` mask helper | Reuse the existing backend `maskedAccountNumber` value for all supplier screens; one display helper; do not add a second mask format that conflicts with existing Buyer/Supplier UI |
| D-12 | **Category vocabulary drift** — `Seed` vs `Seeds`; `OrganicInputs`; Flow 03 has separate `InputProductCategory` (`Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`) and `SupplierCategory` (`Fertiliser`, `Seed`, `Pesticide`, `OrganicInputs`, `Equipment`, `Other`) | `BusinessPartnerEntities.cs` L32; `SupplierProcurementEnums.cs` | These are two intentional domains: supplier category vs product category. Do not merge enums in this flow. Purchase category split reads `purchase_order_lines.CategorySnapshot`; display mapping only. |
| D-13 | **Item table repeats history toolbar** | §2.5–2.6, screen 2 | One toolbar per data set; item panel has no duplicate global filters |
| D-14 | **Pagination shows pages for one row** | screens 2, 4 | Real counts; hide pagination when one page |
| D-15 | **`Record purchase` has no destination** | §2.1; actual `PurchaseCataloguePage` has no supplier URL param | Navigate to Flow 03 catalogue with additive `?supplierId=` filter (OQ-SD-10) |
| D-16 | **Branding/numbering** — statement says "Green Valley Farmer Producer Company Ltd." while workspace says "Green Valley FPC"; `STMT-SUP001-2026-1211` | screen 5; `useFpcLetterhead` | Letterhead comes from `Fpc`/`useFpcLetterhead` (OQ-SD-16); statement reference per OQ-SD-07 |
| D-17 | **`₹18,750 Cr`** — a credit suffix on a payable balance | screen 3 | API returns signed `payableAmount` + explicit `balanceSide`; UI chooses suffix/format |
| D-18 | **Actual Flow 03 has no supplier invoice/payment fields or invoice generation** | `SupplierProcurementEntities.cs`; `PurchaseOrder` fields | Supplier invoice/payment layer and PO link/generation are genuinely new; OQ-SD-03 must be answered before purchase payment status is final |
| D-19 | **Actual bank update endpoint is missing** | `BusinessPartnersController.cs` L57–L118 | Add additive partner bank `PUT` and verify endpoints; existing add/primary/delete/reveal untouched |
| D-20 | **Actual statement "Download" is browser print, not a server PDF** | `BuyerAccountStatementTab.tsx` L32–L39; no PDF service | No server PDF endpoint by default; reuse `PrintPortal` + print CSS (OQ-SD-19) |
| D-21 | **Supplier delete has no open-payable guard** | `DeleteBuyerAsync` L204–L247 has guard; `DeleteSupplierAsync` L294 does not | Add supplier guard in this flow; preserve history/documents behavior (OQ-SD-20) |

---

## 5. Field-by-field specification

`Req` = required. Existing fields are verified in `CommonPartnerInputDto`, `Supplier`, `BusinessPartner`, `BusinessPartnerBankAccount`, `BusinessPartnerDocument`.

### 5.1 Supplier Details — profile & header (F23)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier name | text | Yes | 2–200 chars | `BusinessPartner.BusinessName` | `PartnerIdentityFields` / `ProfileHeader` |
| Supplier ID / code | read-only chip | — | `SUP-###` sequence | `Supplier.SupplierCode` (`FpcPartnerSequence`, `SUP`) | `Badge` |
| Category | read-only chip (editable in form) | — | `SupplierCategory` enum | `Supplier.SupplierCategory` | `Badge` + `formatSupplierCategoryLabel` |
| Status | read-only badge (editable) | — | `Active`/`Inactive` | `Supplier.Status` | `StatusBadge` |
| Contact person | read-only text | — | 2–150 | `BusinessPartner.ContactPerson` | `ProfileDetailsGrid` / `DetailRow` |
| GSTIN | read-only text | — | 15 chars, format regex; checksum optional (OQ-SD-08) | `BusinessPartner.Gstin` | `ProfileDetailsGrid` |
| PAN | read-only text | — | 10 chars, format regex | `BusinessPartner.Pan` | `ProfileDetailsGrid` |
| Mobile | read-only, masked, revealable | **Yes (current API/DB)** | exactly 10 digits, starts 6–9; never equal to a 10-digit landline; optional/verified definition OQ-SD-17/18 | `BusinessPartner.MobileNumber` | `PartnerRevealModal` + `Reveal` button |
| Landline | read-only text | No | ≤ 20 chars; stored separately | `BusinessPartner.LandlineNumber` | `ProfileDetailsGrid` |
| Email | read-only | Yes | valid email, ≤ 254 | `BusinessPartner.Email` | `ProfileDetailsGrid` |
| Address | read-only multi-line | Yes | 3–2000 | `BusinessPartner.Address` | `ProfileDetailsGrid` |
| State / District / PIN | read-only | Yes | LGD codes active; PIN 6 digits | `State`/`District`/`PinCode` | `ProfileDetailsGrid` |
| Payment terms | read-only | Yes | 0–365 days | `Supplier.PaymentTermsDays` | `StatCard` / `ProfileDetailsGrid` |
| Bank account (masked) | read-only + reveal | No | existing backend mask `maskedAccountNumber` | `SupplierProfileDto.Partner.BankAccounts` primary | existing bank card/Reveal modal |
| Contact warning | inline banner | — | shown while mobile is missing/invalid/legacy | derived | new shared `InlineValidationBanner` |
| KPIs: open payable, payment terms, total purchases, last purchase | stat cards | — | computed from one period/ledger source | new overview endpoint | shared `StatCard` + `StatCardGrid` |

### 5.2 Purchase history & items (F24)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Search (reference/commodity) | text | No | debounced; matches PO number/supplier invoice/line item name | new purchases query + Flow 03 `purchase_orders` | `Input` + `useDebouncedValue` |
| Status filter | select | No | all / paid / partially paid / unpaid / unbilled (state defined with OQ-SD-03) | derived from linked invoice/allocation; PO receipt status separate | `Select` / `SegmentedChoice` |
| Date range | period selector | No | from ≤ to | query | new shared `PeriodSelector` (or `Input type="date"` in `FormField` until extracted) |
| Export | button | No | CSV of filtered set | export endpoint | new shared `ExportButton` |
| Category split | horizontal CSS/SVG bars | — | computed from `purchase_order_lines.CategorySnapshot` items; total = Σ items | new category-split endpoint | new shared `CategorySplitChart` (no chart library) |
| Stock received card | summary card | — | latest PO/receipt summary from Flow 03 `goods_receipts` | new stock-received endpoint / Flow 03 receipts | shared `ProfileSectionCard` |
| History table | table | — | PO reference/date, items, total, paid, payable, status, actions | new purchases endpoint + Flow 03 POs | shared `Table`, `StatusBadge`, `MoneyValue` |
| Item table | table | — | item, category, quantity, unit, rate, amount, received quantity/stock status; total row | new items endpoint from Flow 03 `purchase_order_lines` + receipts | shared `Table` |
| `View purchase` | action | — | opens Flow 03 PO detail/document `/fpc/procurement/purchase-orders/:poId` | existing Flow 03 route | `Button` |
| `Record purchase` | action | — | navigates to `/fpc/procurement/input-catalogue?supplierId=<id>` (OQ-SD-10) | additive Flow 03 query support | `Button` |
| Pagination | pagination | — | server-side; hidden for one page | paged result | shared `Pagination` + `usePaginationState` |

### 5.3 Supplier ledger (F25)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Opening balance (+ as-of date) | read-only | — | opening balance for period; from `party_ledger_entries` (`SUPPLIER_OPENING` and prior entries) | new ledger endpoint | shared `StatCard` / `StatCardGrid` |
| Credits · invoices (+ count) | read-only | — | Σ invoice credits in period | ledger endpoint | shared `StatCard` / `StatCardGrid` |
| Debits · payments (+ count) | read-only | — | Σ payment debits in period | ledger endpoint | shared `StatCard` / `StatCardGrid` |
| Closing payable (+ as-of) | read-only | — | opening + credits − debits | ledger endpoint | shared `StatCard` / `StatCardGrid` |
| Accounting period label | read-only | — | from applied range | derived | text |
| Search reference/particulars | text | No | debounced; matches reference or description | query | `Input` |
| Entry type filter | select | No | all / invoice / payment / opening / adjustment (maps to `reference_type`/ledger rows; actual `LedgerEntryType` is only Credit/Debit) | query | `Select` |
| Date range | period selector | Yes (defaults to FY start → today) | from ≤ to | query | new shared `PeriodSelector` |
| Export CSV | button | No | filtered set | export endpoint | new shared `ExportButton` |
| Ledger table | table | — | posting date, reference, particulars, debit, credit, running balance; footer totals; posted-entry count excludes opening/closing | ledger endpoint | new shared `LedgerTable` |

### 5.4 Bank account & payments (F26)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Account holder | read-only (editable in form) | Yes | 2–200 | `BusinessPartnerBankAccount.AccountHolderName` | `PartnerBankFields` |
| Bank name | read-only | Yes | 2–150 | `BankName` | `ProfileDetailsGrid` / alias `DetailRow` |
| Account number | masked read-only + reveal | Yes | 9–18 digits stored encrypted; display existing masked format | `AccountNumberEncrypted`/`AccountNumberLastFour`/`MaskedAccountNumber` | existing reveal modal / bank card |
| Account type | read-only | No | ≤ 30 | `AccountType` | `ProfileDetailsGrid` |
| IFSC | read-only | Yes | `^[A-Z]{4}0[A-Z0-9]{6}$` | `IfscCode` | `ProfileDetailsGrid` |
| Branch | read-only | No | ≤ 150 | `BranchName` | `ProfileDetailsGrid` |
| Payment methods | read-only chips | — | NEFT / RTGS (config) | config | `Badge` |
| Currency | read-only | — | INR | config | `ProfileDetailsGrid` |
| Primary flag | read-only badge | — | one primary per partner (DB unique index exists) | `IsPrimary` | `Badge` |
| Verification status | read-only badge | — | `Pending` / `Verified` / `Rejected` (**new columns**) | new columns | `StatusBadge` |
| Verification method/notes | read-only | — | ≤ 500 | new column | `ProfileDetailsGrid` |
| Verified on / by | read-only | — | date + user | new columns | `ProfileDetailsGrid` |
| `Edit bank details` | action | — | new `PUT` endpoint; resets verification to `Pending`; preserves old payments | new endpoint + service | `Button` + existing `PartnerBankFields` |
| Payments table | table | — | date, payment/invoice, mode, UTR, amount, status; period total | new payments endpoint | supplier feature `PaymentHistoryTable` (or shared if reused later) |

### 5.5 Account statement (F27)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Start date | date picker | Yes | ≤ end; defaults to FY start | user input | new shared `PeriodSelector` |
| End date | date picker | Yes | ≥ start; ≤ today (or OQ approved) | user input | new shared `PeriodSelector` |
| `Apply period` | action | Yes | triggers reload + statement regeneration | — | `Button` |
| Statement number | read-only text | — | deterministic or persisted per OQ-SD-07 | server | text |
| Issued date | read-only | — | generation date | server | text |
| FPC letterhead | read-only block | — | name, registered address, email, phone | `useFpcLetterhead` | `PrintPortal` + print CSS |
| Supplier block | read-only | — | ID, name, address, period, currency, terms | snapshot | supplier statement document |
| Statement rows | table | — | date, document no., description, payments, invoices, running balance | ledger query | `LedgerTable` (statement variant) |
| Totals row | read-only | — | period payments / invoices / closing | ledger | supplier statement document |
| Outstanding invoice | read-only block | — | invoice no., due date, status, mode, beneficiary, net payable | invoices + allocations + payments | supplier statement document |
| `Print` / `Download statement` | actions | — | preserve applied period; browser print/save-as-PDF (OQ-SD-19) | print CSS | `PrintPortal` + existing print pattern |

### 5.6 Edit supplier and bank forms (existing — reuse, do not rebuild)

- `SupplierFormPage.tsx` uses `PartnerIdentityFields` + `PartnerBankFields` + `commonPartnerSchema` / `createSupplierFormSchema` (schema already has GSTIN, PAN, mobile `^[6-9][0-9]{9}$`, PIN, landline, IFSC/account validation).
- Create-new-partner supplier requires `partner` and primary `bankAccount` in `CreateSupplierAsync`; linking an existing partner (`ExistingBusinessPartnerId`) skips both.
- Existing profile (`PartnerProfileLayout`) supports bank add via modal, set-primary, delete, reveal, and document list. It has **no bank edit** endpoint/UI; add `PUT` and verification.
- No new supplier identity/bank-account form; extend existing bank form only for edit/verification and notification of reset.

---

## 6. Required and optional fields (summary)

**Required to create a new supplier (existing DTO/service):** business name, GSTIN (15, format regex), PAN (10, format regex), contact person, mobile (10 digits starting 6–9 via service/DB check), email, address, state code, district code, PIN (6), supplier category, payment terms, and a primary bank account (only for new partner; not required when linking existing partner).
**Optional:** landline, branch name, account type, set-primary flag on later add.
**Required for financial views:** a primary `Verified` bank account before any payment is recorded (§2.4 rule); invoices/payments fields as §7.
**System-generated:** supplier code `SUP-###`, partner code `BP-###`, masked account, ledger running balance, closing payable, payment number, statement reference (per OQ-SD-07), issued date, allocation totals.
**Defaults (existing DTOs):** `PaymentTermsDays = 30`, `Status = Active`, `SupplierCategory = Fertiliser`, `IsPrimary = true` for primary bank, verification status `Pending` for existing/new accounts.
**Not documented / not built:** supplier credit notes, debit notes, TDS, advances, multi-currency (currency is fixed `INR`), supplier portal access, server PDF generation.

---

## 7. Validation rules

| # | Rule | Where | Status (v6 actual) |
|---|---|---|---|
| V-01 | Business name 2–200 | DTO + service + Zod | **exists** |
| V-02 | GSTIN exactly 15 chars + format regex; checksum depends on OQ-SD-08 | DTO `[StringLength(15)]`, service `GstinRegex`, DB `ck_business_partners_gstin_format`, Zod | **exists — no checksum** |
| V-03 | PAN exactly 10 + format regex | DTO + service + DB + Zod | **exists** |
| V-04 | Mobile exactly 10 digits starting 6–9; **never equal to a 10-digit landline** | service `NormalizeAndValidatePartnerAsync` (`L151–L181`), DB check `ck_business_partners_mobile_format`, Zod `MOBILE_REGEX` | **partially exists** — 10-digit rule exists in all three; landline-equality rule **missing**; DTO still length 10–16 (service/DB enforce); no "verified" workflow (OQ-SD-18) |
| V-05 | Landline optional, ≤ 20, stored separately from mobile | DTO/property | **exists** |
| V-06 | Email valid, ≤ 254 | DTO + service + Zod | **exists** |
| V-07 | PIN exactly 6 digits | DTO + service + DB + Zod | **exists** |
| V-08 | IFSC `^[A-Z]{4}0[A-Z0-9]{6}$` | DTO/service/DB/Zod | **exists** |
| V-09 | Account number 9–18 digits | DTO/service/Zod | **exists** |
| V-10 | Category must be a `SupplierCategory` value | enum/DTO | **exists** |
| V-11 | Payment terms 0–365 days | DTO `[Range]`; DB check non-negative | **exists** |
| V-12 | One primary bank account per partner | DB unique filtered index `ux_bp_bank_accounts_one_primary` + service | **exists** |
| V-13 | Changing bank details must set verification back to `Pending` and must not alter historical payments | new service + `PUT` endpoint | **missing** |
| V-14 | Payments may only be recorded to a `Verified` primary beneficiary | new payment service | **missing** |
| V-15 | Statement/ledger end date ≥ start date; period validation | Zod + new service | **missing** |
| V-16 | Ledger/closing balance must equal `opening + Σcredits − Σdebits` exactly | new service/calculator/tests | **missing** |
| V-17 | Invoice paid amount ≤ invoice total; outstanding = total − applied allocations | new service/allocations | **missing** |
| V-18 | Partial payments allowed; multiple payments per invoice; multiple invoices per payment via allocations | new `supplier_payment_allocations` | **missing** |
| V-19 | Payment UTR required for NEFT/RTGS (and reference required for cheque/UPI per policy) | new DTO/service | **missing** |
| V-20 | Posted ledger entries are immutable; corrections use `SUPPLIER_ADJUSTMENT` reference entries | new service/post rules | **missing** |
| V-21 | Every new endpoint has explicit authorization intent, tenant scope; TsfAdmin read-only where applicable | controller + audit test | **required** |
| V-22 | Money `numeric(18,2)`; never float; round each posting, then sum | EF configs + calculator | **existing shared pattern; new tables must match** |
| V-23 | Purchase/category/item endpoints verify the PO belongs to the supplier and FPC | new service | **required** |
| V-24 | Supplier delete blocked while open payable exists (mirror buyer delete guard) | service | **missing** |

---

## 8. Business rules and calculations

### 8.1 Documented rules

| # | Rule | Source |
|---|---|---|
| BR-01 | Display supplier information, ID, category and status; support edit | §2.1 |
| BR-02 | Validate GSTIN; validate mobile and landline **separately** | §2.1 |
| BR-03 | Do not accept a landline as a mobile; require a valid 10-digit mobile; show the warning until provided | §1.9 |
| BR-04 | Manage payment terms; display masked bank details; navigate to transactions and banking | §2.1 |
| BR-05 | Associate purchases with the supplier; maintain reference numbers and dates | §2.2 |
| BR-06 | Record products, quantities, categories and unit rates; calculate invoice totals | §2.2 |
| BR-07 | Track received stock; display history and item details; export | §2.2 |
| BR-08 | Track fully paid, partially paid and unpaid purchases | §2.2 |
| BR-09 | Category split must be computed from purchase items, not maintained totals | §2.3 |
| BR-10 | Maintain the supplier opening balance | §2.3 |
| BR-11 | Record invoices and payments; calculate debit/credit totals | §2.3 |
| BR-12 | **Invoices credit the payable; payments debit it** | §3.6 |
| BR-13 | Compute a running payable balance and closing payable | §3.5 |
| BR-14 | Associate payments with invoices; support partial payments; display payment references | §2.3 |
| BR-15 | Track invoice due dates and outstanding payable | §2.3 |
| BR-16 | Register bank accounts; support primary designation; store holder/bank/number/IFSC/branch | §2.4 |
| BR-17 | Mask account numbers; only the last four digits are visible | §4.2 |
| BR-18 | Maintain verification status, verifier and verification date; retain evidence | §4.3 |
| BR-19 | **Restrict supplier payments to approved beneficiary details** | §4.3 |
| BR-20 | Display NEFT/RTGS payment history with bank UTR and cleared status | §4.4, §2.4 |
| BR-21 | **Changing a bank account must not rewrite historical payment records**; each transfer keeps its own beneficiary and UTR | §4.6 |
| BR-22 | Generate statements for custom periods with opening balance, invoices, payments, running balance, closing payable | §2.5 |
| BR-23 | Identify outstanding invoices with due dates | §2.5, §5.6 |
| BR-24 | Print and download statements with the same saved data and a statement reference | §5.7 |
| BR-25 | Opening and closing rows are not counted as posted transactions | §3.5 |

### 8.2 Calculations (all verified against the reference figures)

| Quantity | Formula | Reference check |
|---|---|---|
| Line amount | `quantity × rate` | 20 × 1,200 = 24,000 ✓ |
| Purchase total | `Σ line amounts` | 24,000 + 6,000 + 9,000 + 3,000 + 3,000 = **45,000** ✓ |
| Category split | `Σ line amounts per category from PO lines` | Fertiliser 24,000 + 6,000 = 30,000; Seed 9,000; Pesticide 3,000; Organic 3,000 → **45,000** ✓ |
| Credits total | `Σ posted invoices` | 45,000 + 82,068 + 28,750 + 746 = **1,56,564** ✓ |
| Debits total | `Σ cleared payments` | 45,000 + 60,000 + 22,068 + 10,000 + 746 = **1,37,814** ✓ |
| Running balance | `previous balance + credit − debit` (ordered by entry date, posted time, id) | 28,750 → −10,000 → 18,750 → +746 → 19,496 → −746 → **18,750** ✓ |
| Closing payable | `opening + credits − debits` | 0 + 1,56,564 − 1,37,814 = **18,750** ✓ |
| Invoice outstanding | `invoice total − Σ allocations` | 28,750 − 10,000 = **18,750** ✓ |
| Payments to account | `Σ cleared payments allocated / recorded to that account` | 746 + 10,000 + 22,068 + 60,000 + 45,000 = **1,37,814** ✓ |
| Statement totals | same as ledger, for the period | 1,37,814 / 1,56,564 / 18,750 ✓ |

**Sign convention (D-17).** A supplier balance is a **liability**: invoices increase it (credit), payments reduce it (debit). The API returns a signed `payableAmount` plus an explicit `balanceSide` (`Payable`/`Advance`/`Nil`), so no screen has to interpret a suffix.

### 8.3 References and numbering (actual architecture)

| Reference | Actual architecture / decision |
|---|---|
| Supplier code `SUP-001` | Existing `FpcPartnerSequence` (`sequence_type = SUPPLIER`, prefix `SUP`, `{prefix}-{N:D3}` from `BusinessPartnerService.NextSequenceCodeAsync` L92–L133). |
| Partner code `BP-###` | Same sequence table (`PARTNER`, prefix `BP`). |
| Purchase reference | **Existing Flow 03 PO numbering** via `INumberSequenceService`: `PO-<FY>-####` (e.g., `PO-2026-27-0005`). The reference screen's `PUR-IN-2026-0009` is not implemented. Default: show PO number in supplier purchase history; do not add a `PUR-IN` sequence unless OQ-SD-04 approves it. |
| Supplier invoice number | Supplier's own invoice number stored on `supplier_invoices.invoice_number`; unique per supplier/FPC. Both supplier invoice number and originating PO reference must be available. |
| Payment number | Reuse `INumberSequenceService`: document type `SUPPLIER_PAYMENT`, prefix `PAY-OUT` (buyer uses `BUYER_PAYMENT` / `PAY-IN`, `BuyerFinanceService.cs` L262–L263). Output format `{prefix}-{FY}-####`; confirm exact prefix in OQ if needed. |
| Statement reference | No statement table exists. Deterministic reference candidate: `STMT-<supplierCode>-<FY>-<MMDD of period end>`; must not call `INumberSequenceService` from a GET if GET must not mutate sequence. If immutable persisted statements are required, add a statement table/snapshot under OQ-SD-07. |
| Adjustment reference | `party_ledger_entries.reference_type = 'SUPPLIER_ADJUSTMENT'` with a unique reference GUID; opening entry uses `SUPPLIER_OPENING` and `reference_id = supplierId` (one opening per supplier under OQ-SD-15 default). |

**Invoice vs purchase reference (D-07):** `supplier_invoices` stores supplier's invoice number + optional `purchase_order_id`; purchase history displays PO number and linked invoice number; statement prints invoice number and description referencing PO.

---

## 9. Reusable components and shared services

### 9.1 Reuse from existing supplier/business-partner code (no rebuild)

Frontend:
- Pages/components: `SuppliersPage.tsx`, `SupplierProfilePage.tsx`, `SupplierFormPage.tsx`, `PartnerIdentityFields`, `PartnerBankFields`, `PartnerExistingLookupBanner`, `PartnerRevealModal`, `PartnerListingTable`, `PartnerProfileLayout` (extend additively only).
- Schemas/API: `commonPartnerSchema`, `createSupplierFormSchema`, `bankAccountSchema`, `businessPartnersApi.ts`, `SUPPLIER_ENDPOINTS`/`BUSINESS_PARTNER_ENDPOINTS`.
- Existing test: `BusinessPartnerManagement.test.tsx` (must still pass unchanged).

Backend:
- `IBusinessPartnerService`/`BusinessPartnerService` (Queries/Workflows), `SuppliersController`, `BusinessPartnersController`, `BusinessPartnerConfigurations`, `FpcPartnerSequence`.
- Reuse `IFpcDbContext`, `ITenantContext`, `ICurrentUserService`, `ApiResponse<T>`, `PagedResult<T>`, RFC 7807 errors, `AuditLog`, `ApprovalHistory`, `PiiRevealAuditService`, `AuditLog`/`IdempotencyRecord`.

### 9.2 Requested reuse matrix (nine columns)

| Candidate | Existing path | Current behaviour | Features needing it | Direct reuse? | Extension? | Shared validation | Shared API/data | Must stay specific |
|---|---|---|---|---|---|---|---|---|
| Partner identity form | `business-partners/components/PartnerIdentityFields.tsx` | identity + address + contact | F23, F12, F03 | **Yes** | No | GSTIN 15 regex, PAN 10, mobile 10-digit, PIN 6; add mobile≠landline refine | `/suppliers`, `/buyers` | category, terms |
| Partner profile shell | `PartnerProfileLayout.tsx`; shared `ProfilePageLayout/Header/Tabs` | Supplier uses PartnerProfileLayout; Buyer/Farmer use shared profile components | F23–F27 | **Yes (additive)** | **Optional `tabs` prop**; extract default content children so default four tabs unchanged | — | `GET /suppliers/{id}` | supplier finance tab content |
| Bank fields | `PartnerBankFields.tsx` | holder, number, IFSC, bank, branch, type | F23, F26 | **Yes** | No | IFSC + account number | bank-account endpoints | verification state, bank edit |
| PII reveal | `PartnerRevealModal.tsx` | reason-gated reveal | F23, F26, F04, F11 | **Yes** | No | reason 3–300 | `/reveal*` | — |
| Documents | `BusinessPartnerDocument` + documents API | list/upload/delete backend; profile lists | F23, F26 | **Yes** | Add frontend upload/delete API methods if evidence upload UI in scope | size/type | `/business-partners/{id}/documents` | cancelled-cheque type/evidence label |
| Supplier directory | `PartnerListingTable.tsx`, `SuppliersPage.tsx` | list + filters | F23 | **Yes** | No | — | `/suppliers` | — |
| KPI cards | `StatCard.tsx`, `StatCardGrid.tsx` | already shared and used by Buyer/Farmer | F23, F24, F25 | **Yes** | No new `StatCard` | numeric format via `MoneyValue` | metrics endpoints | which metrics/period |
| Profile content | `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `ProfileSectionCard`, `ProfileDetailsGrid` | shared profile primitives used by Buyer/Farmer | F23–F27 | **Yes** | No | — | — | supplier tab composition |
| Ledger table | `BuyerLedgerTable.tsx` only (buyer-specific) | buyer ledger/transactions table | F25, F27 | **No direct reuse** | **New shared `LedgerTable`**; do not edit Buyer component | sign, running balance, totals | ledger endpoints | payable vs receivable |
| Statement document | `BuyerAccountStatementTab.tsx` (buyer-specific, browser print) | statement layout with `PrintPortal` | F27 | **Pattern reuse only** | new supplier statement document; reuse print shell | period | statement endpoint | supplier/invoice block |
| Category chart | none; no charting library installed | — | F24 | **No** | new shared `CategorySplitChart` with CSS/SVG bars | totals equal Σ items | category endpoint | — |
| Bank verification card | Farmer bank UI pattern; no supplier verification UI | farmer verification endpoint uses `BankAccount.Manage` | F26 | **Pattern reuse** | supplier feature `BankVerificationCard` (or shared if reused later) | status/verifier/date | new verify endpoint | payment restriction |
| Payment history table | `BuyerPaymentModal`/receipts (buyer-specific) | buyer receipts | F26 | **No direct reuse** | supplier feature `PaymentHistoryTable` | amount/UTR/status | supplier payments endpoint | supplier beneficiary |

### 9.3 Shared backend services

| Service | Actual state | Responsibility | Reused by |
|---|---|---|---|
| `BusinessPartnerService` / `IBusinessPartnerService` | **exists** | identity, roles, bank accounts, documents, reveal; extend with bank update/verify and delete guard? (bank update/verify additive) | F23–F27 |
| `IPartyLedgerService` / `PartyLedgerService` | **exists** (`SharedEngineServices.cs` L279) | single writer of `party_ledger_entries`; credit/debit; running balance under lock; idempotent by reference/type; used by Farmer wallet/produce purchase | F25, F27; **Supplier** uses `PartyType.Supplier`; do not duplicate ledger |
| `INumberSequenceService` / `NumberSequenceService` | **exists** | `{prefix}-{FY}-{NNNN}` via `fpc_document_sequences` under advisory lock | Flow 03 PO already uses `PO`; supplier payment `PAY-OUT`; no new sequence service |
| `IStockPostingService` / `StockPostingService` | **exists, extended in Flow 03 work** | input/produce stock posting; Flow 03 receipts post `StockDomain.Input` | Flow 03; Flow 05 only reads stock/receipts for stock-received |
| `IFlow03` purchase services / tables | **exists in working tree; migration pending** | PO lines/receipts/summary/document | F24/F25 read via DbContext or new SupplierFinance query |
| `ISupplierFinanceService` | **missing — new here** | overview, purchases, items, category split, stock received, ledger, payments, invoices, allocations, statement calculation | F23–F27 |
| `SupplierPayablesCalculator` (new pure class, mirrors `BuyerReceivablesCalculator`) | **missing — new** | unit-testable ledger ordering/summary/outstanding calculations | Supplier finance tests |

**Rule:** the ledger writer is shared with the farmer ledger; direction and party are parameters of the posting call, not a duplicated implementation. Buyer finance currently computes its receivable ledger in `BuyerReceivablesCalculator` and does not call `IPartyLedgerService`; do not change Buyer behavior in this flow.

---

## 10. Business Partner architecture analysis (the decisive section)

### 10.1 What exists today (source-verified)

```
BusinessPartner (FpcId, PartnerCode, BusinessName, Gstin, Pan, ContactPerson,
                 MobileNumber, LandlineNumber, Email, Address,
                 StateCode, DistrictCode, State, District, PinCode, Status)
   ├── BusinessPartnerRole [BUYER | SUPPLIER]         ← role, not a duplicate org
   ├── Buyer (1:1, BuyerCode, BuyerType, CreditLimit, PaymentTermsDays, Status)
   ├── Supplier (1:1, SupplierCode, SupplierCategory, PaymentTermsDays, Status)
   ├── BusinessPartnerBankAccount[] (encrypted number + key version + hash + last4,
   │                                 IFSC, BankName, BranchName, AccountType, IsPrimary)
   └── BusinessPartnerDocument[] (DocumentType, FileName, StorageProvider, StorageKey, ...)
```

| Question from the brief | Answer | Evidence |
|---|---|---|
| Is Supplier a role/category of an existing Business Partner? | **Yes.** `BusinessPartnerRole.RoleType = SUPPLIER`, plus 1:1 `Supplier` profile holding category, payment terms and status. | `BusinessPartnerEntities.cs` L104, L154; `BusinessPartnerConfigurations.cs` L105–L211 |
| Does a separate supplier organisation record exist? | **No**, and none may be created. | Same |
| Are organisation details duplicated for buyers and suppliers? | **No.** Identity, address, contact and bank accounts live once on `BusinessPartner`. | Same |
| Can one organisation be both buyer and supplier? | **Yes** — `CreateSupplierRequest.ExistingBusinessPartnerId` / `CreateBuyerRequest.ExistingBusinessPartnerId` link an existing partner. | `BusinessPartnerDtos.cs`; `BusinessPartnerService.Workflows.cs` L84–L147, L630–L650 |
| Is the bank account shared across roles? | **Yes** — `BusinessPartnerBankAccount.BusinessPartnerId`. | `BusinessPartnerConfigurations.cs` L214–L252 |
| Is the bank account encrypted? | **Yes** — AES-256-GCM ciphertext + blind-index hash + last4, mirroring `FarmerBankAccount`. | `BusinessPartnerEntities.cs` L181–L220; `BusinessPartnerService.Workflows.cs` L350–L370, L697–L729 |
| Are documents supported? | **Yes** — `BusinessPartnerDocument` with Cloudinary key; backend upload/list/delete exists. | `BusinessPartnersController.cs`; `BusinessPartnerService.Workflows.cs` |
| What is missing for Flow 05? | Bank **verification** fields and **edit** endpoint; supplier **invoices/payments/allocations**; supplier finance service/ledger read/statement; finance UI. Supplier payables writer/table `party_ledger_entries` **already exists**. | `BusinessPartnerEntities.cs` L181–L220; `SharedFoundationEntities.cs` L68; `SharedEngineServices.cs` L279 |

### 10.2 What Flow 05 must therefore do

1. **Extend** `business_partner_bank_accounts` with verification columns (additive, nullable/default `Pending`).
2. **Add** `supplier_invoices`, `supplier_payments`, `supplier_payment_allocations` keyed by `supplier_id`, never new organisation tables.
3. **Reuse** existing `party_ledger_entries` via `IPartyLedgerService`; **do not add** a supplier ledger table or a second ledger implementation.
4. **Consume** Flow 03 `purchase_orders`/`purchase_order_lines`/`goods_receipts`/`goods_receipt_lines` for purchases, items, stock received and category split; do not copy purchase data into finance tables beyond the optional invoice→PO link.
5. **Reuse** `PartnerProfileLayout` additively with optional tabs/composition, so existing default tabs and test stay unchanged; `BuyerProfilePage` is untouched.
6. **Not create**: a supplier address table, a supplier contact table, a second bank-account table, a second document table, a supplier-specific identity form, or a supplier ledger table.

---

## 11. Existing frontend implementation analysis

| Need | Existing | Classification |
|---|---|---|
| Supplier directory | `roles/fpc-admin/features/business-partners/pages/SuppliersPage.tsx` + `PartnerListingTable`; TsfAdmin `/admin/suppliers` readOnly | **existing, reusable** |
| Supplier profile | `SupplierProfilePage.tsx` → `PartnerProfileLayout` + commercial terms card; TsfAdmin `/admin/suppliers/:supplierId` readOnly | **existing — extend** |
| Buyer finance profile reference | `BuyerProfilePage.tsx`, `ProfilePageLayout`, `ProfileHeader`, `ProfileTabs`, `StatCardGrid`, `BuyerLedgerTab`, `BuyerAccountStatementTab`, `BuyerPaymentModal` | **reference pattern; buyer-specific, do not modify** |
| Farmer finance reference | `features/procurement/pages/FarmerFinancePage.tsx` uses shared profile shell + `StatCardGrid` + tabs | **reference pattern; don't force farmer-specific data** |
| Supplier create/edit | `SupplierFormPage.tsx`, `PartnerIdentityFields`, `PartnerBankFields`, `commonPartnerSchema`, `createSupplierFormSchema`, `bankAccountSchema` | **existing, reusable** |
| Profile header/chips/initials | inside `PartnerProfileLayout`; shared `ProfileHeader` also exists | **existing — reuse/extract** |
| Tabs: overview, details, documents | `PartnerProfileLayout` tabs | **existing** |
| Tabs: transactions, purchases, ledger, bank account, statement | `transactions` is a stub ("No transactions recorded yet") inside `PartnerProfileLayout`; other tabs do not exist | **missing — extend additively** |
| KPI cards | `StatCard.tsx`, `StatCardGrid.tsx` exist; used by Buyer/Farmer | **existing shared** |
| Purchase history / items | none for suppliers; Flow 03 PO pages exist | **missing in Supplier Details; consume Flow 03 APIs** |
| Category chart | none; no charting library | **missing — CSS/SVG bars (OQ-SD-11)** |
| Ledger table + running balance | Buyer-specific `BuyerLedgerTable.tsx` exists; no generic | **missing shared** |
| Bank verification UI | none for partner; farmer bank pattern only | **missing** |
| Payments table | none for supplier | **missing** |
| Statement document | `PrintPortal` + `print-document.css` + `useFpcLetterhead` + `BuyerAccountStatementTab` pattern | **existing shell/pattern, new supplier body** |
| Export | none for supplier finance; `PartnerListingTable` has CSV export prop pattern | **missing shared `ExportButton`** |
| PII reveal | `PartnerRevealModal` + `businessPartnersApi` reveal mutations | **existing, reusable** |
| Bank CRUD | `PartnerProfileLayout` + `businessPartnersApi` add/set-primary/delete/reveal | **existing, reusable; edit/verify missing** |
| Documents upload | backend exists; frontend API/UI only lists | **partially implemented** |
| API | `businessPartnersApi.ts`, `buyerFinanceApi.ts`, `purchaseOrdersApi.ts`, endpoint constants | **existing — add supplier finance endpoints, reuse tags** |
| Routing | `roles/fpc-admin/routing/index.tsx` `suppliers`, `suppliers/new`, `suppliers/:supplierId`, `suppliers/:supplierId/edit`; TsfAdmin `/admin/suppliers...` | **existing — use `?tab=`; no extra route needed** |
| Navigation | `Business Operations → Suppliers` (`/fpc/suppliers`) | **existing** |

**Concrete extension constraint (corrected):** `PartnerProfileLayout`'s `ProfileTab` union is hard-coded (`'overview' | 'details' | 'transactions' | 'documents'`). **BuyerProfilePage does not use it** (it uses shared `ProfilePageLayout`/`ProfileTabs` with `?tab=`), so Buyer is not coupled to this change. `SupplierProfilePage` and `BusinessPartnerManagement.test.tsx` are the only users. Add an optional `tabs`/custom-content API while keeping the default four-tab output unchanged; supplier composition adds tabs and populates transactions, purchases, ledger, bank-account and statement.

---

## 12. Existing backend implementation analysis

| Need | Existing | Classification |
|---|---|---|
| `BusinessPartner`, roles, `Supplier`, bank accounts, documents | `BusinessPartnerEntities.cs` (L59, L104, L154, L181, L221) | **existing, reusable** |
| Supplier CRUD + status + delete | `SuppliersController` → `IBusinessPartnerService`; `BusinessPartnerService.Queries.cs` L247/L320; `Workflows.cs` L84/L257/L294 | **existing, reusable; add delete open-payable guard** |
| Bank account add/primary/delete/reveal | `BusinessPartnersController` (`BankAccount.Manage`, `Pii.Reveal`) L57–L110; `BusinessPartnerService.Workflows.cs` L325/L389/L439/L466 | **existing, reusable; edit + verify missing** |
| Bank details update | No `PUT` in `BusinessPartnersController`; no `UpdateBankAccountAsync` | **missing — additive endpoint** |
| Bank verification status/date/verifier | **absent on partner bank**; `FarmerBankAccount` has `IsVerified`/`VerifiedAtUtc`/`VerifiedByUserId` | **missing on partner bank — schema extension using existing pattern** |
| Documents list/upload/delete | `BusinessPartnersController`; `BusinessPartnerDocument` | **existing, reusable; frontend API missing** |
| Partner lookup | `GET /api/v1/business-partners/lookup` | **existing, reusable** |
| Supplier code sequence | `FpcPartnerSequence` (`SUPPLIER`, prefix `SUP`) + `BusinessPartnerService.NextSequenceCodeAsync` | **existing, reusable** |
| Supplier invoices | absent; Flow 03 `purchase_orders` exists, no invoice fields | **missing — depends on Flow 03 + new finance tables** |
| Supplier payments / allocations | absent; buyer `BuyerPayments`/`BuyerPaymentAllocations` is pattern only | **missing** |
| Supplier ledger / running payable / opening balance | `party_ledger_entries` + `IPartyLedgerService` exist; `PartyType.Supplier` exists; no supplier read endpoints | **partially implemented — reuse writer, add read/aggregation** |
| Statement generation/numbering | absent; `INumberSequenceService` exists; no statement table | **missing; decision OQ-SD-07** |
| Overview metrics / purchase history / items / category split / stock received | No supplier aggregation endpoints; Flow 03 `GET /supplier-procurement/purchase-orders` supports `supplierId`, summary/detail/receipts | **missing in Supplier Finance; consume Flow 03 data** |
| Mobile validation strictness | Service `NormalizeAndValidatePartnerAsync` rejects invalid 10-digit; DB check exists; DTO still length 10–16 | **implemented; old "backend allows 11 digits" claim incorrect; add landline equality check** |
| GSTIN validation | service/DB regex; no checksum | **existing format validation; checksum OQ-SD-08** |
| RLS + tenant filters | `fpc_tenant_isolation_policy`, `IMustHaveTenant`; applied to business partner, party ledger, buyer payments, farmer finance | **existing, reusable** |
| Permissions | `Supplier.*`, `BusinessPartner.*`, `BankAccount.Manage`, `Pii.Reveal`, `SupplierProcurement.*` | **existing — add `SupplierFinance.Export/Manage`; reuse existing reads/bank/reveal** |
| Error contract / envelopes / audit / idempotency | RFC 7807, `ApiResponse<T>`, `PagedResult<T>`, `AuditLog`, `IdempotencyRecord` | **existing, reusable** |
| Flow 03 backend | `SupplierProcurementController`, `IPurchaseOrderService`, `IGoodsReceiptService`, 7 entities, migration pending | **partially implemented in repo (uncommitted; migration not applied locally)** |

---

## 13. Frontend implementation plan

### 13.1 Structure

```
src/features/supplier-details/ (or supplier-finance — choose once; keep feature inside supplier-details)
  api/supplierFinanceApi.ts
  components/overview/SupplierOverviewTab.tsx
  components/overview/SupplierOverviewCards.tsx
  components/overview/SupplierContactWarning.tsx
  components/overview/SupplierLatestPurchaseCard.tsx
  components/overview/SupplierInventoryConnection.tsx
  components/purchases/PurchaseHistoryTab.tsx
  components/purchases/PurchaseHistoryTable.tsx
  components/purchases/PurchaseItemsTable.tsx
  components/purchases/StockReceivedCard.tsx
  components/transactions/SupplierTransactionsTab.tsx
  components/ledger/SupplierLedgerTab.tsx
  components/ledger/SupplierLedgerFilterBar.tsx
  components/bank/SupplierBankTab.tsx
  components/bank/BankVerificationCard.tsx
  components/bank/BankEditModal.tsx
  components/bank/PaymentHistoryTable.tsx
  components/statement/SupplierStatementTab.tsx
  components/statement/SupplierAccountStatementDocument.tsx
  hooks/useSupplierPeriod.ts / useSupplierTab.ts
  types/supplierFinance.types.ts
  utils/supplierFinance.ts
  SupplierDetails.test.tsx

src/shared/components/LedgerTable.tsx
src/shared/components/PeriodSelector.tsx
src/shared/components/CategorySplitChart.tsx
src/shared/components/ExportButton.tsx
src/shared/components/InlineValidationBanner.tsx
src/shared/api/endpoints/businessPartners.endpoints.ts   (extend SUPPLIER_ENDPOINTS / BUSINESS_PARTNER_ENDPOINTS)
```

Reuse existing shared components rather than creating `LedgerSummaryCards`, `StatementDocument`, etc. as new shared unless another feature needs them: use `StatCard`/`StatCardGrid` for summary cards, `ProfileSectionCard`/`ProfileDetailsGrid`, `Table`, `Pagination`, `MoneyValue`, `StatusBadge`, `PrintPortal`, `useFpcLetterhead`, `print-document.css`. Keep `PaymentHistoryTable`, `BankVerificationCard`, `SupplierAccountStatementDocument` under supplier feature to avoid overengineering; a later consumer can promote them. Do not modify `BuyerLedgerTable`/`BuyerAccountStatementTab`.

### 13.2 Layout strategy

- `PartnerProfileLayout` stays as Supplier profile shell for compatibility, with optional `tabs`/content support and extracted default section components so the default four-tab rendering and existing test remain unchanged.
- `SupplierProfilePage` composes:
  - `overview` (new Supplier Overview content)
  - `details` (existing partner details)
  - `purchases` (new Purchase History & Items)
  - `transactions` (new supplier transactions, replacing the stub only for supplier composition; default layout still has its honest empty stub)
  - `ledger` (new)
  - `bank-account` (new; reuses existing bank CRUD/reveal and adds verification/edit)
  - `statement` (new)
  - `documents` (existing documents tab, plus upload/delete if evidence workflow is approved)
- Tab state is read from/written to `?tab=` in URL search params (consistent with `BuyerProfilePage`); default `overview`. Keep `/fpc/suppliers/:supplierId` and `/admin/suppliers/:supplierId` routes; `readOnly`/`basePath` props already support TsfAdmin and FpcAdmin.

### 13.3 State and data

- RTK Query: add supplier finance endpoints to `businessPartnersApi` or a new `supplierFinanceApi` using existing endpoint constants; reuse existing `Supplier` tag (and `PurchaseOrder`/`PurchaseReceipt` where reading Flow 03) with `FIN_${supplierId}` sub-tag; no new tag implementation needed unless chosen. Invalidate on invoice/payment/bank mutations.
- Ledger/statement period and filters: strongly typed state object in a hook; period in URL search params (`from`, `to`) for refresh/print/deep links. Follow BuyerProfilePage's `useSearchParams` pattern; avoid `useEffect` for derived state/filtering.
- No Redux slice for supplier detail; only existing global cart/other slices unchanged.
- No `useEffect` beyond genuine external synchronization (URL/form hydration if unavoidable); prefer derived values and event handlers.

### 13.4 Routing

Existing routes stay:
```
fpc/suppliers                                  directory
fpc/suppliers/new                              create
fpc/suppliers/:supplierId                      profile (supports ?tab=overview|details|purchases|transactions|ledger|bank-account|statement|documents)
fpc/suppliers/:supplierId/edit                 edit
admin/suppliers                                TsfAdmin read-only directory
admin/suppliers/:supplierId                    TsfAdmin read-only profile with same ?tab= (write controls hidden)
```
No new route files needed; `Record purchase` target: `/fpc/procurement/input-catalogue?supplierId=<supplierId>` (needs additive query support in Flow 03 page/hook; TsfAdmin read-only hides it).

---

## 14. Backend implementation plan

### 14.1 Domain

- **Extend** `BusinessPartnerBankAccount` with `VerificationStatus` (`Pending|Verified|Rejected`), `VerifiedAtUtc`, `VerifiedByUserId`, `VerificationNotes`; default Pending; no change to encrypted account fields. Use `BusinessPartnerDocument` for cancelled-cheque evidence.
- **New** `SupplierInvoice` — `FpcId`, `SupplierId`, `PurchaseOrderId?` (Flow 03 FK), `InvoiceNumber`, `InvoiceDate`, `DueDate`, `TaxableAmount`, `GstAmount`, `TotalAmount`, `Status` (`Unpaid|PartiallyPaid|Paid`, or derive; enum name to be fixed with OQ-SD-03), `IdempotencyKey?`, audit/soft-delete/concurrency. Unique `(FpcId, SupplierId, InvoiceNumber)`.
- **New** `SupplierPayment` — `FpcId`, `SupplierId`, `PaymentNumber`, `PaymentDate`, `Mode` (`Neft|Rtgs|Cheque|Upi`), `BankAccountId`, `BankUtr`, structured beneficiary snapshots (`BeneficiaryAccountHolderSnapshot`, `BeneficiaryBankNameSnapshot`, `BeneficiaryAccountLastFourSnapshot`, `BeneficiaryIfscSnapshot`), `Amount`, `Status` (`Cleared|Pending|Failed` with default per OQ), `Remarks`, audit/soft-delete/concurrency. Unique `(FpcId, PaymentNumber)`.
- **New** `SupplierPaymentAllocation` — `FpcId`, `SupplierPaymentId`, `SupplierInvoiceId`, `SupplierId`, `AllocatedAmount > 0`, unique `(SupplierPaymentId, SupplierInvoiceId)`, audit/soft-delete. Mirrors `BuyerPaymentAllocation`, enables partial/multiple payments and one payment across invoices.
- **Do NOT add** `SupplierLedgerEntry` entity/table; reuse existing `PartyLedgerEntry` + `IPartyLedgerService` (`party_type = Supplier`, reference types `SUPPLIER_INVOICE`/`SUPPLIER_PAYMENT`/`SUPPLIER_OPENING`/`SUPPLIER_ADJUSTMENT`).

### 14.2 Application / infrastructure

- `ISupplierFinanceService` split Queries / Workflows / Document; add pure `SupplierPayablesCalculator` for opening/closing/running balance/outstanding/statement totals and tests.
- Reuse `IPartyLedgerService` for posting invoice credit and payment debit; reuse `INumberSequenceService` for supplier payment numbers (`SUPPLIER_PAYMENT`, `PAY-OUT`). Do not call `INumberSequenceService` from GET statement unless statement persistence is approved.
- Invoice posting: validate supplier/PO link/amounts, unique invoice; transaction; post ledger credit; audit. Manual vs auto from received PO per OQ-SD-03.
- Payment posting: validate verified primary beneficiary at posting time; require UTR/mode; validate allocations sum equals amount, each allocation ≤ invoice outstanding and total payment ≤ open dues unless OQ-SD-05 approves; create payment + allocations + ledger debit in one transaction using execution strategy and advisory lock `supplier-payment:{fpcId:N}:{supplierId:N}`; snapshot beneficiary fields; audit. Replay/idempotency via `IdempotencyRecord`/unique payment reference.
- **One aggregation source:** overview KPIs, ledger summary and statement totals read the same supplier ledger query/period. Purchase history/items/category split/stock received read Flow 03 `purchase_orders`/lines/receipts; purchase payment status joins `supplier_invoices` + allocations.
- **Ledger read ordering:** compute running balance from entries ordered by `entry_date`, `posted_at_utc`, `id`; opening = sum before `from`; closing = opening + credits − debits; ignore opening/closing in posted count. Note existing `PartyLedgerService` stores running balance in posting order; do not use stored value for back-dated period rewind.
- Bank edit (`PUT /business-partners/{id}/bank-accounts/{bankId}`): validate, encrypt new account/hash if changed, reset verification to Pending for changed beneficiary fields, keep same row and historical payment snapshots untouched. Verify (`POST .../verify`): require `BankAccount.Manage`, set Verified/verifier/date/notes, audit; reject TsfAdmin. Add/primary/delete/reveal existing methods remain behavior-compatible; ensure delete guards primary/sole account preserve.
- Supplier delete guard: add check for open payable/outstanding before soft-delete (mirror `DeleteBuyerAsync` `BUYER_HAS_OPEN_BALANCE`); decide whether POs without payable also block (OQ-SD-20).
- Mobile: keep existing service/DB 10-digit validation; add mobile != landline cross-field check; no migration needed for old V-04 claim. GSTIN checksum only if OQ-SD-08.

### 14.3 Cross-cutting

- Permissions: `Permissions.SupplierFinance.Export`, `Permissions.SupplierFinance.Manage` (new group); reuse `Permissions.Supplier.View` for reads, `Permissions.BankAccount.Manage` for bank update/verify, `Permissions.Pii.Reveal` for reveal, `Permissions.Supplier.Update` for supplier edit. Add new permissions to `IsFpcAdminOnlyPermission`, `DbInitializer` FpcAdmin role, `AuthHelpers` TsfAdmin allow-list only if a new view permission is added (not planned), `AuthService.Workflows` if needed; update `AuthorizationIntentAuditTests` exact totals (recalculate at implementation; do not guess a number now).
- `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` on controller; `[RequirePermission(...)]` on every action; `[AllowCrossTenant]` on read endpoints matching existing `SuppliersController`/`BuyersController`; write endpoints tenant-scoped and no `[AllowCrossTenant]`.
- TsfAdmin read-only: GET reads allowed via `Supplier.View`; `TsfAdmin` lacks finance mutations and `BankAccount.Manage`; all finance writes return 403 for TsfAdmin; services use `ResolveTargetFpcIdForWrite`/read-scope resolution analogous to `BusinessPartnerService`/`BuyerFinanceService`.
- CSV export streams filtered set with stable column order; audit export/reveal with acting user (existing `PiiRevealAuditService`/`AuditLog`).
- RLS on three new finance tables; `party_ledger_entries`/existing tables already RLS-protected; no new RLS policy on existing tables except none needed.

---

## 15. API endpoint specifications (validated against actual controllers)

| # | Method & path | Purpose | Permission / auth | Implementation |
|---|---|---|---|---|
| 1 | `GET /api/v1/suppliers` | Directory | `Supplier.View` + `[AllowCrossTenant]` | **existing** `SuppliersController` |
| 2 | `GET /api/v1/suppliers/{id}` | Profile (includes `partner.bankAccounts`, `partner.documents`) | `Supplier.View` + `[AllowCrossTenant]` | **existing** |
| 3 | `POST /api/v1/suppliers` | Create supplier/new partner or link existing partner | `Supplier.Create` | **existing** |
| 4 | `PUT /api/v1/suppliers/{id}` | Edit supplier identity/category/terms/status | `Supplier.Update` | **existing** |
| 5 | `PATCH /api/v1/suppliers/{id}/status` | Status | `Supplier.Update` | **existing** |
| 6 | `DELETE /api/v1/suppliers/{id}` | Soft-delete supplier | `Supplier.Delete` | **existing; add open-payable guard** |
| 7 | `GET /api/v1/suppliers/{id}/overview` | KPI metrics + latest purchase + inventory/products + primary bank + contact issue | `Supplier.View` + `[AllowCrossTenant]` | **new** supplier finance |
| 8 | `GET /api/v1/suppliers/{id}/purchases` | History (`search`, `status`, `from`, `to`, paging) | `Supplier.View` + `[AllowCrossTenant]` | **new**; reads Flow 03 `purchase_orders` + linked invoices |
| 9 | `GET /api/v1/suppliers/{id}/purchases/{purchaseId}/items` | Item table from PO lines/receipts | `Supplier.View` + `[AllowCrossTenant]` | **new**; verify PO belongs to supplier/FPC |
| 10 | `GET /api/v1/suppliers/{id}/purchases/category-split` | Category split from PO lines (`CategorySnapshot`) | `Supplier.View` + `[AllowCrossTenant]` | **new** |
| 11 | `GET /api/v1/suppliers/{id}/stock-received` | Stock received card / latest receipts | `Supplier.View` + `[AllowCrossTenant]` | **new**; reads `goods_receipts`/lines |
| 12 | `GET /api/v1/suppliers/{id}/ledger` | Entries + summary (`from`, `to`, `entryType`, `search`) | `Supplier.View` + `[AllowCrossTenant]` | **new**; reads `party_ledger_entries` + opening/adjustment |
| 13 | `GET /api/v1/suppliers/{id}/ledger/export?format=csv` | CSV export of filtered ledger | `SupplierFinance.Export` | **new** |
| 14 | `GET /api/v1/suppliers/{id}/payments` | Payments to supplier (`accountId`, `from`, `to`, paging) | `Supplier.View` + `[AllowCrossTenant]` | **new** |
| 15 | `POST /api/v1/suppliers/{id}/payments` | Record payment (verified primary beneficiary; allocations) | `SupplierFinance.Manage` | **new** |
| 16 | `POST /api/v1/suppliers/{id}/invoices` | Post supplier invoice (manual/linked PO per OQ-SD-03) | `SupplierFinance.Manage` | **new** |
| 17 | `GET /api/v1/suppliers/{id}/statement?from&to` | Statement payload (ledger/rows/totals/outstanding invoice) | `Supplier.View` + `[AllowCrossTenant]` | **new** |
| 18 | `POST /api/v1/suppliers/{id}/bank-accounts/{bankId}/verify` | Verify beneficiary (supplier-scoped alias) or use partner-scoped `POST /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}/verify` | `BankAccount.Manage` | **new**; choose one canonical route — prefer shared partner route; frontend already holds `partner.id` |
| 19 | `PUT /api/v1/business-partners/{partnerId}/bank-accounts/{bankId}` | Edit bank details; reset verification to Pending | `BankAccount.Manage` | **new additive to `BusinessPartnersController` / `IBusinessPartnerService`** |
| 20 | Existing bank endpoints (`POST`, `PATCH primary`, `DELETE`, `POST reveal`) | Bank account management | existing `BankAccount.Manage` / `Pii.Reveal` | **existing, untouched** |
| 21 | Existing documents endpoints (`GET/POST/DELETE /business-partners/{partnerId}/documents`) | Evidence upload/list/delete | existing `BusinessPartner.View/Update/Delete` | **existing, reusable** |
| 22 | `GET /api/v1/suppliers/{id}/statement/download` | No server PDF endpoint by default | — | **Not planned** unless OQ-SD-19 approves; browser print via `PrintPortal` |

All new endpoints return `ApiResponse<T>`/`PagedResult<T>` and RFC 7807 errors; no anonymous endpoints. Existing supplier CRUD, bank CRUD, documents and reveal stay behavior-compatible.

---

## 16. Request and response DTO requirements

**SupplierOverviewDto** — `supplierId`, `supplierCode`, `category`, `status`, `paymentTermsDays`, `openPayable`, `totalPurchases`, `lastPurchaseDate`, `lastPurchaseReference`, `lastPurchaseItemCount`, `latestPaymentStatus` (nullable if unbilled), `primaryBankAccount{ id, maskedNumber, lastFour, isPrimary, verificationStatus, isVerified }`, `contactIssue{ hasMobile, message }`, `products[]`, `period{ from, to }`.

**PurchaseHistoryItemDto** — `purchaseId` (Flow 03 PO id), `reference` (PO number), `invoiceNumber?`, `date` (order date), `itemCount`, `total`, `paid`, `payable`, `status` (`Paid|PartiallyPaid|Unpaid|Unbilled` per OQ-SD-03), `receiptStatus` (Flow 03 `PendingDelivery|PartiallyReceived|Received|Cancelled`), `hasStockReceived`.
**PurchaseItemDto** — `item` (product name snapshot), `category`, `quantity`, `unit`, `rate`, `amount`, `receivedQuantity`, `stockStatus`.
**CategorySplitDto** — `total`, `categories[]{ category, amount, percentage }`, computed from `purchase_order_lines`.
**SupplierLedgerDto** — `openingBalance`, `openingAsOf`, `creditsTotal`, `invoiceCount`, `debitsTotal`, `paymentCount`, `closingPayable`, `closingAsOf`, `balanceSide` (`Payable|Advance|Nil`), `entries[]{ postingDate, reference, particulars, debit, credit, runningBalance, entryType }`, `postedEntryCount`.
**SupplierPaymentDto** — `paymentNumber`, `paymentDate`, `invoiceNumber` (or allocations array), `mode`, `bankUtr`, `amount`, `status`, `bankAccountLastFour`, `beneficiarySnapshot`.
**SupplierInvoiceDto** — `id`, `invoiceNumber`, `invoiceDate`, `dueDate`, `purchaseOrderId`, `purchaseReference`, `totalAmount`, `paidAmount`, `outstandingAmount`, `status`.
**BankAccountDto (extended)** — existing `PartnerBankAccountDto` fields + `verificationStatus`, `verifiedAtUtc`, `verifiedBy`, `verificationNotes`, `isPrimary`.
**AccountStatementDto** — `statementNumber`, `issuedDate`, `period{ from, to }`, `fpc` (letterhead), `supplier` (snapshot), `openingBalance`, `rows[]`, `totals{ payments, invoices, closingPayable }`, `outstandingInvoice{ number, dueDate, status, mode, beneficiaryLastFour, netPayable }`, `currency`, `paymentTermsDays`.
Validation attributes mirror §7; all DTOs read-only except existing supplier update and new invoice/payment/request DTOs.

---

## 17. Database tables and relationships (actual + required changes)

### 17.1 Reused (verified existing; no structural change required)

`business_partners`, `business_partner_roles`, `suppliers`, `business_partner_bank_accounts` (extended only), `business_partner_documents`, `fpc_partner_sequences`, `fpcs`, `audit_logs`, `idempotency_records`, `party_ledger_entries` (applied migration `20261214112153`, existing indexes `uq_party_ledger_entries_ref` on `(fpc_id, reference_type, reference_id, entry_type)` and `ix_party_ledger_entries_party_date`, RLS), `buyer_payments`/`buyer_payment_allocations` (pattern only), `purchase_vouchers`/`purchase_voucher_lines` (Produce Purchase; not used), `inventory_stock_balances`/`inventory_stock_ledger` (shared stock; not changed), and Flow 03's `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines` (code exists; migration `20261216053020` pending locally — must be applied before Supplier Details integration in an environment).

**Actual existing table/column facts (from migrations/EF configuration):**
- `business_partners`: `id uuid PK`, `fpc_id uuid`, `partner_code varchar(30)`, `business_name varchar(200)`, `gstin varchar(15)`, `pan varchar(10)`, `contact_person varchar(150)`, `mobile_number varchar(16)` with CHECK `~ '^[6-9][0-9]{9}$'`, `landline_number varchar(20)`, `email varchar(254)`, `address text`, `state_code`, `district_code`, LGD `state`, `district`, `pin_code varchar(10)` with CHECK `^[0-9]{6}$`, `status varchar(20)` CHECK Active/Inactive, audit/soft-delete/`xmin`; unique filtered indexes per `(fpc_id, partner_code)`, `(fpc_id, gstin)`, `(fpc_id, pan)`; FKs to `fpcs`/`lgd_states`/`lgd_districts`; composite unique `(fpc_id, id)`.
- `business_partner_roles`: `role_type` CHECK BUYER/SUPPLIER; unique `(business_partner_id, role_type)` filtered `is_deleted = false`.
- `suppliers`: `business_partner_id`, `supplier_code varchar(30)`, `supplier_category varchar(50)`, `payment_terms_days int` CHECK >= 0, `status` CHECK Active/Inactive, unique filtered `(fpc_id, business_partner_id)` and `(fpc_id, supplier_code)`.
- `business_partner_bank_accounts`: `account_holder_name`, `account_number_encrypted text`, `account_number_key_version varchar(16)`, `account_number_hash varchar(64)`, `account_number_last_four varchar(4)`, `ifsc_code varchar(11)` CHECK IFSC regex, `bank_name`, `branch_name`, `account_type`, `is_primary`, audit/soft-delete/`xmin`; unique filtered `(fpc_id, business_partner_id, account_number_hash)` and one-primary unique index `ux_bp_bank_accounts_one_primary`. **No verification columns.**
- `business_partner_documents`: document metadata with `storage_provider`, `storage_key`, `content_type`, `size_bytes > 0`.
- `fpc_partner_sequences`: PK `(fpc_id, sequence_type)`, CHECK sequence_type PARTNER/BUYER/SUPPLIER, `last_number`; codes generated as `BP-###`/`BUY-###`/`SUP-###`.
- `party_ledger_entries`: `id`, `fpc_id`, `party_type varchar(20)` (Farmer/Supplier/Buyer), `party_id`, `entry_date date`, `reference_type varchar(40)`, `reference_id`, `entry_type varchar(20)` (Credit/Debit), `description varchar(500)`, `credit_amount numeric(18,2)`, `debit_amount numeric(18,2)`, `running_balance numeric(18,2)`, `posted_by_user_id`, `posted_at_utc`; CHECK non-negative amounts; unique `(fpc_id, reference_type, reference_id, entry_type)`; index `(fpc_id, party_type, party_id, entry_date, posted_at_utc)`. No FK to supplier; Java/C# service enforces party.
- `farmer_bank_accounts`: applied migration `20261215052558` added `is_verified boolean`, `verified_at_utc timestamptz?`, `verified_by_user_id uuid?` — pattern only; do not copy columns to Supplier table.
- Flow 03 `purchase_orders`: `supplier_id` FK to `suppliers.id`, supplier/store snapshots, dates, status string, subtotal/GST/grand total `numeric(18,2)`, idempotency, audit; `purchase_order_lines` has `input_product_id`, product/category/pack snapshots, quantity/unit/unit price `numeric(18,4)`, GST, line total, received quantity; `goods_receipts`/`goods_receipt_lines` store receipts/each receipt line. Migration includes RLS on all 7 tables and alters ledger check to `base_quantity_kg >= 0 AND entered_quantity > 0`. **Pending locally**.
- `purchase_vouchers`/lines/settlements: farmer produce; no supplier fields.

### 17.2 Extended (additive migration)

`business_partner_bank_accounts` + `verification_status` (string enum, default/backfill `Pending`, CHECK values Pending/Verified/Rejected), `verified_at_utc`, `verified_by_user_id`, `verification_notes` (≤500). No data loss; existing rows backfill `Pending`; existing encrypted fields untouched. `Down()` drops only these columns.

### 17.3 New tables

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `supplier_invoices` | `id, fpc_id, supplier_id, purchase_order_id?, invoice_number, invoice_date, due_date, taxable_amount, gst_amount, total_amount, status, idempotency_key?` + audit/soft-delete/concurrency | UQ `(fpc_id, supplier_id, invoice_number)`; IX `(fpc_id, supplier_id, invoice_date)`, `(due_date, status)`, `(purchase_order_id)`; FK FPC/supplier Restrict, PO optional Restrict/SetNull; CHECK amounts ≥0 and due_date ≥ invoice_date |
| `supplier_payments` | `id, fpc_id, supplier_id, payment_number, payment_date, mode, bank_account_id, bank_utr, beneficiary_account_holder_snapshot, beneficiary_bank_name_snapshot, beneficiary_last_four_snapshot, beneficiary_ifsc_snapshot, amount, status, remarks?` + audit/soft-delete/concurrency | UQ `(fpc_id, payment_number)`; IX `(fpc_id, supplier_id, payment_date)`, `(bank_account_id)`; FK FPC/supplier/bank-account Restrict; CHECK `amount > 0`; mode string enum; UTR rule service-validated |
| `supplier_payment_allocations` | `id, fpc_id, supplier_payment_id, supplier_invoice_id, supplier_id, allocated_amount` + audit/soft-delete/concurrency | UQ `(supplier_payment_id, supplier_invoice_id)`; IX `(fpc_id, supplier_id, supplier_invoice_id)`; FK payment Cascade, invoice/supplier Restrict; CHECK `allocated_amount > 0` |

No `supplier_ledger_entries`, no `supplier_statements` default (OQ-SD-07), no supplier address/contact/bank/document tables.

### 17.4 Relationships

```
business_partners 1─1 suppliers 1─n supplier_invoices 1─n supplier_payment_allocations
business_partners 1─n business_partner_bank_accounts 1─n supplier_payments
suppliers 1─n supplier_payments 1─n supplier_payment_allocations
supplier_invoices ──1 purchase_orders (optional link, Flow 03)
suppliers 1─n party_ledger_entries (party_type=Supplier, party_id=suppliers.id; no FK)
supplier_invoices/supplier_payments ──▶ party_ledger_entries reference (logical, via reference_type/reference_id)
```

### 17.5 Integrity invariants

1. `Σ credits − Σ debits + opening = closing` for every supplier and period; ledger query recalculates in date/posted order.
2. `party_ledger_entries` has exactly one entry per invoice and one per payment (unique reference key), plus at most one `SUPPLIER_OPENING` per supplier under default OQ-SD-15.
3. `invoice.outstanding = total − Σ allocations ≥ 0`.
4. One primary bank account per partner (existing DB index); payments only reference a `Verified` primary/approved account at posting time.
5. Historical payments keep structured `beneficiary_*_snapshot` values after bank account edit/delete/replacement.
6. Supplier cannot be soft-deleted while open payable exists; existing soft-deleted rows must not break historical PO/ledger reads (Flow 03 snapshots preserve display; decide OQ-SD-20).

---

## 18. Authentication, authorization and tenant isolation

**Actual policy architecture:** controllers use `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`; every action has `[RequirePermission(...)]`; `PermissionAuthorizationPolicyProvider`/`Handler` handle `Perm:{permission}`; `DefaultPolicy`/`FallbackPolicy` require explicit authorization intent; `AuthorizationIntentAuditTests` pins endpoint totals (currently 198 total / 176 permission / 5 auth-only / 17 anonymous after Flow 03). **These counts must be recalculated and updated when new endpoints are added** (do not hard-code an unverified total in this plan).

| Action | Permission | Roles | Notes |
|---|---|---|---|
| View supplier profile/overview/purchases/items/category/stock-received/ledger/payments/statement | `Supplier.View` (existing) | FpcAdmin; TsfAdmin read-only | `[AllowCrossTenant]` on GETs; service resolves read scope; TsfAdmin routes `/admin/suppliers/:id` |
| Export ledger CSV | `SupplierFinance.Export` (new) | FpcAdmin | audit the export |
| Post invoice / record payment | `SupplierFinance.Manage` (new) | FpcAdmin | verified beneficiary required for payment; TsfAdmin forbidden |
| Edit supplier / status | `Supplier.Update` (existing) | FpcAdmin | existing |
| Add/set-primary/delete/edit/verify bank account | `BankAccount.Manage` (existing) | FpcAdmin | reuse existing; verify/edit new; FpcAdmin-only per `IsFpcAdminOnlyPermission` |
| Reveal mobile / bank account | `Pii.Reveal` (existing) | FpcAdmin | rate-limited, audited, reason required |
| Upload/delete partner documents | `BusinessPartner.Update`/`BusinessPartner.Delete` (existing) | FpcAdmin | existing endpoints; evidence |
| Existing supplier CRUD/list | `Supplier.*` (existing) | FpcAdmin/TsfAdmin read | existing; add open-payable guard on delete |

**Permission wiring proposal:** add `Permissions.SupplierFinance` group with `Export = "supplier_finance:export"` and `Manage = "supplier_finance:manage"`; add both to `IsFpcAdminOnlyPermission`; add to FpcAdmin in `DbInitializer`; `TsfAdmin` does not receive them; `AuthHelpers.cs`/`AuthService.Workflows.cs` TsfAdmin allow-list already includes `Supplier.View`/`SupplierProcurement.View`; no `bankAccount:verify` new permission because `BankAccount.Manage` already covers farmer bank verification and is FpcAdmin-only. If a separate `SupplierFinance.View` is desired later, seed it consistently in all four sites instead of mixing with `Supplier.View`; default here is reuse `Supplier.View`.

**Tenant isolation:** all new tables have `fpc_id` and RLS `ENABLE`/`FORCE` + `fpc_tenant_isolation_policy` copied from applied migrations; all reads/writes filter by FPC except explicit TsfAdmin cross-tenant read path matching `BusinessPartnerService.ResolveScopeFpcIdForRead`/`BuyerFinanceService.ResolveReadScopeFpcId`; writes require active FPC tenant context and reject TsfAdmin; cross-tenant supplier/ledger/statement/payment ⇒ 404. Existing Flow 03 tables already have RLS in pending migration; apply before local integration testing.

---

## 19. Dependencies on other features (updated actual state)

| Dependency | Type | Actual state (v6) | Blocks |
|---|---|---|---|
| Business Partner / Supplier master | prerequisite | **exists** (`BusinessPartnerEntities`, `BusinessPartnerService`, `SuppliersController`) | F23–F27 |
| Partner bank accounts + documents + reveal | prerequisite | **exists**; bank edit/verify missing | F26 |
| Flow 03 purchase orders + receipts + input stock | **hard dependency** | **code exists in working tree; migration `20261216053020` pending locally**; APIs exist with supplier filtering; not committed | F24, F25 |
| Shared ledger writer `IPartyLedgerService` + `party_ledger_entries` | prerequisite | **exists, migration applied** (`20261214112153`); buyer finance does not use it | F25, F27 |
| Document sequences `INumberSequenceService`/`fpc_document_sequences` | prerequisite | **exists**; PO and buyer payment numbers use it | F25, F27 |
| Buyer finance pattern / components | reference | **exists** (`BuyerFinanceService`, `BuyerProfilePage`, `BuyerReceivablesCalculator`); receivable-specific, do not modify | frontend patterns/tests |
| Print/document shell | prerequisite | **exists** (`PrintPortal`, `useFpcLetterhead`, `print-document.css`, `useReceiptPrint`) | F27 |
| Farmer bank verification pattern | reference | **exists on `farmer_bank_accounts`**; schema fields `IsVerified/VerifiedAtUtc/VerifiedByUserId`; no partner bank columns | F26 |
| Flow 01/02/04 | independent | existing/related flows; Producer Purchase and Sales not modified | — |

```
BusinessPartner/Supplier (exists)
        │
        ├── BankAccount + Documents (exists) + edit/verify (new) + history snapshots (new)
        │
Flow 03 ── POs ── lines ── receipts ── input stock (code exists; pending migration)
        │
        ▼
 Flow 05: supplier_invoices ─▶ party_ledger_entries (credit) ◀─ supplier_payments (allocations + debit) ─▶ bank UTR/snapshots
        │                                      │
        └────────▶ overview KPIs ◀─────────────┘
        └────────▶ purchase history / items / category split
        └────────▶ account statement (+ outstanding invoice)
```

**Sequence:** Flow 05 is last because it aggregates Flow 03 and reuses shared ledger/sequence primitives. Flow 03 migration must be applied in the target environment before Flow 05 integration testing; the code existing in working tree does not imply the database is migrated.

---

## 20. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Supplier not found / foreign tenant | 404 panel with back link (existing pattern) |
| E-02 | No purchases yet | empty history + category chart hidden, not zero bars |
| E-03 | No ledger entries in period | opening/closing rows only; `0 posted entries` |
| E-04 | Start date > end date | inline error; `Apply period` disabled/server validation |
| E-05 | Period outside any data | zero totals, clear "no activity" message |
| E-06 | Two bank accounts, none primary | cannot happen (DB unique); if legacy data, block payments and prompt |
| E-07 | Bank account changed during an open payment | payment keeps structured beneficiary snapshot (BR-21) |
| E-08 | Payment posted to unverified/non-primary account | 422/400 verification error; UI links to Bank Account tab |
| E-09 | Payment exceeds invoice outstanding / allocations do not sum | 422/400; reject unless OQ-SD-05 approves advances |
| E-10 | Duplicate payment submission | idempotency key/unique payment/ledger reference; one payment + one ledger debit |
| E-11 | Invoice number duplicate for supplier | 409 (unique constraint/service) |
| E-12 | Purchase has no linked invoice (OQ-SD-03) | return clearly defined payment status (`Unbilled` or configured default); never fake paid/payable totals |
| E-13 | Statement print/download fails | error toast; period preserved; browser print fallback |
| E-14 | Export with no rows | disabled export, not an empty file |
| E-15 | Mobile missing/invalid legacy row | persistent warning banner (OQ-SD-17/18); landline never accepted as mobile |
| E-16 | Very long ledger | server pagination; running balance remains continuous/calculated server-side from full ordered ledger |
| E-17 | Currency/rounding drift | `numeric(18,2)`; round each posting before summing |
| E-18 | Supplier is both buyer and supplier | one identity; roles badge; shared bank/docs; no duplicated finance |
| E-19 | Flow 03 PO belongs to another supplier/FPC | 404/403 in supplier item/history endpoints; verify ownership |
| E-20 | Bank edit after verification | reset Pending; block payments until verified; old payments unchanged |
| E-21 | Supplier delete with open payable/POs | 409 with explicit code (mirror `BUYER_HAS_OPEN_BALANCE`); UI disables/delete explains |

---

## 21. Loading, empty, success and failure states

| Surface | Loading | Empty | Success | Failure |
|---|---|---|---|---|
| Overview | KPI skeletons | metrics 0 with "no purchases yet" | — | banner + retry |
| Purchase history | table skeleton | "No purchases recorded" | — | alert + retry |
| Category chart | skeleton bars | hidden | — | replace with totals table |
| Ledger | summary + table skeleton | opening/closing only | — | alert + retry; period preserved |
| Bank account | card skeleton | "No verified bank account" + add CTA | verify/edit/payment toast | field errors + banner |
| Payments | table skeleton | "No payments to this account" | — | alert + retry |
| Statement | document skeleton | "No activity in this period" | print/download enabled | error toast, period kept |
| Bank edit | button loading | — | toast + verification resets to Pending | field errors |

---

## 22. Testing strategy

| Layer | Cases |
|---|---|
| Unit (FE) | KPI formatting, category split percentages, running balance render, period validation, sign convention, existing mask format |
| Component (FE) | `LedgerTable` footer/running balance, supplier summary via `StatCardGrid`, `PeriodSelector`, `CategorySplitChart`, `BankVerificationCard`, `PaymentHistoryTable`, statement document; existing `PartnerProfileLayout` default test unchanged |
| Integration (FE, MSW) | supplier profile `?tab=` navigation; overview → purchases → items → ledger → bank → statement; apply period; export; print; TsfAdmin readOnly hides mutations; existing Buyer/Farmer/BusinessPartner tests |
| Unit (BE) | `SupplierPayablesCalculator`: posting direction, back-dated running balance, outstanding allocations, statement totals; existing `BuyerReceivablesCalculator` untouched |
| Integration (BE) | supplier invoice credit + supplier payment debit + allocation + reconciliation; unverified beneficiary rejected; bank edit resets Pending and preserves payment snapshots; duplicate invoice/payment; supplier delete guard; Flow 03 supplier-filtered PO/receipt/history reads; cross-tenant 404 |
| Persistence | additive migration keeps existing suppliers/bank rows; bank rows backfilled Pending; unique constraints/indexes; `party_ledger_entries` unchanged; RLS on three new tables; Flow 03 pending migration applied first in test DB |
| Business Partner relationship | buyer+supplier on one partner shows one identity, shared bank account, both roles; Buyer profile/ledger/statement unchanged |
| Duplicate validation | duplicate supplier GSTIN/PAN per FPC, duplicate invoice number, duplicate payment submit; mobile vs landline equality |
| Authorization | new `SupplierFinance.Manage/Export` enforced; reads `Supplier.View` + `AllowCrossTenant`; TsfAdmin cannot post/verify/edit; reveal requires permission + reason; `AuthorizationIntentAuditTests` updated counts and passes |
| Tenant isolation | cross-tenant supplier, ledger, payment, statement ⇒ 404; RLS verified on three new tables |
| Regression | Buyers directory/profile/form/ledger/statement, Supplier CRUD/profile/form/bank/documents/reveal, Produce Purchase, Buyer Buy Commodity, Supplier procurement PO/receipt, Farmer finance; existing tests must pass except documented pre-existing unrelated failures |
| Data-consistency regression | overview KPIs, ledger summary and statement totals agree for same supplier/period (guards D-01); overview bank equals banking/statement bank (D-02) |

Commands: frontend `npx vitest run <affected tests>` / `npm run test`, `npm run lint`, `npm run build`; backend `dotnet build FpcBackend.slnx --nologo`, `dotnet test tests/Fpc.Tests/Fpc.Tests.csproj --no-build`, focused `dotnet ef migrations script` / `has-pending-model-changes` as appropriate. Do not apply production migrations.

---

## 23. File-by-file proposed changes

### 23.1 New — frontend
- `src/features/supplier-details/**` (§13.1): API, types, hooks, utils, overview/purchases/transactions/ledger/bank/statement components and tests. (Directory named `supplier-details` for consistency with the plan path; do not create a duplicate `supplier-finance` feature folder.)
- Shared new components: `src/shared/components/{LedgerTable,PeriodSelector,CategorySplitChart,ExportButton,InlineValidationBanner}.tsx` + exports in `src/shared/components/index.ts`.
- Supplier finance endpoint constants: extend `src/shared/api/endpoints/businessPartners.endpoints.ts` (or add `supplierFinance.endpoints.ts` exported from index; choose one and keep checklist in sync).

### 23.2 Edited — frontend (additive; preserve Buyer/Farmer/Flow 03 behavior)
- `src/features/business-partners/components/PartnerProfileLayout.tsx` — optional tabs/custom content; extract default internal sections into child components if needed; default output/test unchanged.
- `src/features/business-partners/api/businessPartnersApi.ts` — supplier finance slices or separate `supplierFinanceApi.ts`; add `updatePartnerBankAccount`, `verifyPartnerBankAccount`, and document upload/delete methods if evidence UI is included.
- `src/features/business-partners/types/businessPartner.types.ts` — verification fields, finance DTOs (or new `supplierFinance.types.ts`).
- `src/roles/fpc-admin/features/business-partners/pages/SupplierProfilePage.tsx` — compose supplier tabs via `PartnerProfileLayout` optional tabs; read `?tab=`; pass `readOnly`/`basePath` through; `TsfAdmin` route works unchanged.
- `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseCataloguePage.tsx` + `src/features/supplier-procurement/hooks/useCatalogueFilters.ts` — additive `?supplierId=` reading/filtering for `Record purchase` (do not alter existing default behavior).
- `src/shared/api/endpoints/index.ts` if adding new endpoint constants; `src/app/api/tagTypes.ts` only if a new tag is chosen (default reuse `Supplier`/`PurchaseOrder`, no new tag needed).
- `src/roles/fpc-admin/routing/index.tsx` — no new route expected if using `?tab=`; if subroutes are chosen instead, update checklist/route tests. `src/shared/layout/navigation.config.ts` — existing Suppliers item; no change expected.
- No changes to `BuyerProfilePage.tsx`, `BuyerLedgerTab.tsx`, `BuyerAccountStatementTab.tsx`, farmer profile components, Flow 03 PO behaviour, or `SupplierFormPage.tsx` identity behaviour.

### 23.3 New — backend
- `src/Fpc.Domain/Entities/SupplierFinanceEntities.cs` (+ enums `SupplierInvoiceStatus`, `SupplierPaymentMode`, `SupplierPaymentStatus`, `BankAccountVerificationStatus`; put `BankAccountVerificationStatus` beside partner bank entity or in finance enums as decided, keep names consistent with `SupplierCategory` style; actual codebase uses string enums with `JsonStringEnumConverter` where exposed).
- `src/Fpc.Application/Features/SupplierFinance/ISupplierFinanceService.cs` + DTOs + `SupplierPayablesCalculator.cs`.
- `src/Fpc.Infrastructure/Features/SupplierFinance/SupplierFinanceService{,.Queries,.Workflows,.Document}.cs`.
- `src/Fpc.Infrastructure/Persistence/Configurations/SupplierFinanceConfigurations.cs`.
- Migration `AddSupplierFinanceAndBankVerification` (3 new tables + 4 bank verification columns + indexes/checks/FKs/RLS) + designer/snapshot update.
- Tests under `tests/Fpc.Tests/Features/SupplierFinance/` (or `BusinessPartners`), plus authorization audit updates.

### 23.4 Edited — backend (additive)
- `BusinessPartnerEntities.cs` — 4 verification columns on `BusinessPartnerBankAccount`.
- `BusinessPartnerConfigurations.cs` — verification column mappings/checks.
- `BusinessPartnerDtos.cs` — extended `PartnerBankAccountDto`, `UpdatePartnerBankAccountRequest` (if PUT body), bank verify response, landline equality validation (or service); mobile DTO remains length 10? Change attribute to 10 for consistency but service/DB already enforce; note behavior-safe.
- `IBusinessPartnerService`/`BusinessPartnerService{,.Workflows}.cs` — `UpdateBankAccountAsync`, `VerifyBankAccountAsync`; reselect/soft-delete/verify permission logic; supplier delete open-payable guard.
- `BusinessPartnersController.cs` — `PUT` bank details and `POST .../verify` (reuse `BankAccount.Manage`); no changes to existing actions’ behavior.
- `SuppliersController.cs` — add supplier finance GET/POST/export/statement endpoints (or separate controller with same route prefix).
- `IFpcDbContext` + `FpcDbContext` — 3 new DbSets (plus existing `PartyLedgerEntries` already present).
- `Permissions.cs` — `SupplierFinance.Export/Manage`; `IsFpcAdminOnlyPermission`.
- `DbInitializer.cs`, `AuthHelpers.cs`, `AuthService.Workflows.cs` — seed new FpcAdmin permissions; no new TsfAdmin permission needed if reads reuse `Supplier.View`; if any new view permission is added, update all four sites.
- `ServiceCollectionExtensions.cs` — register `ISupplierFinanceService`.
- `AuthorizationIntentAuditTests.cs` — recalculate/update exact endpoint totals.
- No changes to Flow 03 entities/services/controllers except additive reads from SupplierFinance; no changes to Buyer/Farmer/Produce Purchase behavior.

---

## 24. Phased implementation sequence

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Resolve OQ-SD-01…OQ-SD-20; confirm Flow 03 migration `20261216053020` applied in target/dev DB; recheck working tree (Flow 03 uncommitted changes, business partner files) | decisions recorded; migration status known |
| P1 | Shared components: `LedgerTable`, `PeriodSelector`, `CategorySplitChart`, `ExportButton`, `InlineValidationBanner`; supplier profile shell extension | component tests; default `PartnerProfileLayout` test unchanged |
| P2 | Migration: extend `business_partner_bank_accounts` + new `supplier_invoices`, `supplier_payments`, `supplier_payment_allocations`; constraints/indexes/RLS; configs/snapshot | migration script clean; existing bank rows intact/backfilled Pending; RLS verified; `has-pending-model-changes` clean |
| P3 | `SupplierFinanceService` + `SupplierPayablesCalculator`: invoice/payment/allocation posting through `IPartyLedgerService`/`INumberSequenceService`; bank edit/verify; delete guard; landline equality | ledger reconciles to reference figures; unit/integration tests pass |
| P4 | Overview, purchase history/items/category split/stock received reading Flow 03 POs/receipts + linked invoices | KPIs/ledger/statement agree for same period |
| P5 | Ledger tab, CSV export, statement payload/print document/outstanding invoice | running balance continuous; totals correct; print uses existing shell |
| P6 | Frontend supplier tabs/API/bank verification edit/payments/statement/transactions; `Record purchase` query support | TsfAdmin read-only verified; Buyer/Farmer unchanged; no `useEffect` misuse |
| P7 | Permissions/audit counts, tests, regression, documentation follow-up for `00`/`01` (later task) | checklist complete; commands pass; no duplicate tables |

---

## 25. Acceptance criteria

**Supplier profile** — [ ] Supplier overview · [ ] Edit supplier details · [ ] Contact validation · [ ] GSTIN validation · [ ] Payment terms · [ ] Supplier status
**Procurement** — [ ] Purchase history · [ ] Purchase-item details · [ ] Category-wise purchase chart · [ ] Stock received navigation · [ ] Purchase export · [ ] Purchase reference tracking
**Financial ledger** — [ ] Opening balance · [ ] Invoice credits · [ ] Payment debits · [ ] Running balance · [ ] Outstanding payable · [ ] Partial payment tracking · [ ] Ledger CSV export
**Bank account** — [ ] Primary bank account · [ ] Account masking · [ ] Bank verification · [ ] Edit bank details · [ ] Payment history · [ ] Bank UTR tracking
**Account statement** — [ ] Custom statement period · [ ] Opening balance · [ ] Invoice/payment entries · [ ] Running balance · [ ] Outstanding invoice · [ ] Print statement · [ ] Download statement

**Added by this analysis / v6**
- [ ] Overview KPIs, ledger summary and statement totals reconcile for the same period (D-01)
- [ ] Overview shows the same primary bank account as Banking and Statement tabs (D-02)
- [ ] 11-digit mobile/landline cannot be stored as mobile (existing service/DB verification retained; add mobile≠landline equality check) (D-03)
- [ ] Procurement (Flow 03 POs/receipts), invoices, stock receipts and payments are separately defined datasets (D-04)
- [ ] Opening/closing rows excluded from posted-entry counts (D-05)
- [ ] Invoice carries supplier invoice number and originating PO reference where linked (D-07)
- [ ] No new supplier organisation, address, contact, bank-account, document or supplier-ledger table was created
- [ ] Existing `party_ledger_entries` reused; no `SupplierLedgerEntry` entity/table
- [ ] `PartnerProfileLayout` changes are additive; default four tabs and Buyer/Farmer profiles unchanged
- [ ] Historical payments retain structured beneficiary snapshots after a bank change
- [ ] Every new endpoint is tenant-scoped, permission-gated and covered by `AuthorizationIntentAuditTests`
- [ ] Bank edit/verify endpoints are additive under `BusinessPartnersController`; no duplicate supplier bank-list endpoint
- [ ] No server PDF endpoint introduced by default; print/download uses existing print shell
- [ ] Flow 03 migration is applied in integration environment before supplier history tests

---

## 26. Open questions requiring clarification

| ID | Question | Default if unanswered | Affects |
|---|---|---|---|
| OQ-SD-01 | **Which dataset is authoritative** — the ₹45,000 single-purchase view or the ₹1,56,564 / ₹18,750 ledger view? | Ledger is authoritative; overview derives from it for a stated period; purchase history shows Flow 03 POs separately | F23–F27 |
| OQ-SD-02 | What is the default **reporting period** for KPIs — FY, current month, or last 12 months? | Current FY (existing `FinancialYearHelper` pattern) | F23, F24 |
| OQ-SD-03 | Are **invoices** posted manually, generated from Flow 03 POs/receipts, or both? Flow 03 currently has no invoice entity/generation. | Generated/recorded from a received PO; manual entry as exception; before invoicing purchase payment status = `Unbilled` | F24, F25 |
| OQ-SD-04 | Purchase numbering: screens show `PUR-IN-2026-0009`; actual Flow 03 uses `PO-<FY>-####`. One scheme or two? | Use existing PO numbers for purchases; supplier invoice number separate; no `PUR-IN` sequence unless approved | F24, F25 |
| OQ-SD-05 | Can a payment exceed invoice outstanding (advance/on-account)? | No; reject | F25, F26 |
| OQ-SD-06 | When bank details change, does verification reset to `Pending` and block payments? | Yes | F26 |
| OQ-SD-07 | Must a generated statement be **persisted and immutable**, or regenerated? | Regenerated on demand; deterministic reference; no statement table unless persistence approved | F27 |
| OQ-SD-08 | Is **GSTIN checksum** validation required, or format regex only (current state)? | Format regex only for now; add checksum if approved | F23, V-02 |
| OQ-SD-09 | Is manual **payment recording** in scope, or only viewing recorded payments? | Recording in scope (document §2.3 requires it); new `SupplierFinance.Manage` | F26 |
| OQ-SD-10 | Where does `Record purchase` go? | `/fpc/procurement/input-catalogue?supplierId=<id>`; requires additive Flow 03 query support | F24 |
| OQ-SD-11 | Category chart dependency? None installed. | CSS/SVG bars, no dependency | F24 |
| OQ-SD-12 | Is the **Transactions** tab required, and how is it different from Ledger? | Keep tab, populate supplier activity (invoices/payments/PO receipts) while Ledger shows dated journal with running payable; default layout's honest empty stub remains for compatibility | F23 |
| OQ-SD-13 | Show `Payment & procurement` *and* KPI cards (they duplicate)? | One only (keep KPI row; use card for distinct details if needed) | F23 |
| OQ-SD-14 | TSF-admin access: read-only across FPCs or hidden? | Read-only via existing `/admin/suppliers/:id` and `[AllowCrossTenant]` reads; no mutation | F23–F27 |
| OQ-SD-15 | Opening balance: ledger entry, supplier field, or import? | One `SUPPLIER_OPENING` ledger entry per supplier (`reference_id = supplierId`) via `IPartyLedgerService`; per-FY multiple openings would require a new table | F25 |
| OQ-SD-16 | Statement footer/terms and FPC branding? | Letterhead from `Fpc`/`useFpcLetterhead`; footer configurable/default FPC name | F27 |
| OQ-SD-17 | Current API/DB requires a valid 10-digit mobile; reference shows "Not provided". Should supplier mobile become optional/nullable for existing/legacy records? | Keep required for new/updated records; show warning only for legacy/invalid API data; no schema relaxation without approval | F23, V-04 |
| OQ-SD-18 | What does "verified mobile" mean? No mobile verification workflow exists for partners. | Valid 10-digit mobile format (current rule); add OTP/verification only if approved | F23, V-04 |
| OQ-SD-19 | Is a real downloadable statement file required, or is browser print/save-as-PDF acceptable? No server PDF generator exists. | Browser print via `PrintPortal`/`window.print`; no server PDF endpoint | F27 |
| OQ-SD-20 | Should supplier deletion be blocked only by open payable (mirror buyer), or also by any PO/invoice/payment? How should historical supplier profile remain accessible? | Block delete when open payable > 0; also evaluate blocking when any non-cancelled PO exists; preserve history via snapshots/ledger; no hard delete | F23, F25, V-24 |
| OQ-SD-21 | Supplier payment mode/status default: are NEFT/RTGS payments `Cleared` immediately when UTR recorded, or `Pending` until bank confirmation? | `Cleared` when required UTR is recorded for NEFT/RTGS; cheque/UPI per policy; status visible in ledger/payment history | F26, V-19 |
