# Uncommitted Code Architecture, Modularity & Maintainability Refactoring Plan

**Status:** Plan Only — Awaiting Explicit Approval (No Source Code Modified)  
**Scope:** Strictly uncommitted frontend changes in `D:\Manoj_Space\projects\FPC` (and read-only cross-reference where needed).  
**Date:** 2026-12-14

---

## 1. Git Working-Tree Summary

### Tracked Modified (Unstaged) — 3 files (`+44` lines)
| File | Status | Change |
|---|---|---|
| `src/roles/fpc-admin/routing/index.tsx` | Modified (unstaged) | `+36` lines — added lazy routes for `procurement`, `procurement/new`, `farmers/:farmerId/finance` |
| `src/shared/components/index.ts` | Modified (unstaged) | `+7` lines — exported 7 new shared primitives |
| `src/shared/layout/navigation.config.ts` | Modified (unstaged) | `+1` line — added `Produce Purchases` nav item under **Business Operations** |

### Staged Changes — 0 files
### Deleted / Renamed Files — 0 files

### Untracked Source Files — 19 files
- `src/features/procurement/api/procurementApi.ts` (289 lines)
- `src/features/procurement/types/procurement.types.ts` (201 lines)
- `src/features/procurement/components/ProcurementStepTabs.tsx` (56 lines)
- `src/features/procurement/components/PurchaseLineModal.tsx` (223 lines)
- `src/features/procurement/components/PurchaseReceiptCard.tsx` (169 lines)
- `src/features/procurement/pages/ProducePurchasePage.tsx` (549 lines)
- `src/features/procurement/pages/ProcurementApprovalsPage.tsx` (484 lines)
- `src/features/procurement/pages/FarmerFinancePage.tsx` (738 lines)
- `src/shared/api/endpoints/procurement.endpoints.ts` (26 lines)
- `src/shared/components/AmountInWords.tsx` (19 lines)
- `src/shared/components/MoneyValue.tsx` (19 lines)
- `src/shared/components/PageHeader.tsx` (32 lines)
- `src/shared/components/SegmentedChoice.tsx` (48 lines)
- `src/shared/components/StatCard.tsx` (47 lines)
- `src/shared/components/StatusBadge.tsx` (36 lines)
- `src/shared/components/TabNav.tsx` (50 lines)
- `src/shared/utils/money.ts` (29 lines)
- `src/shared/utils/units.ts` (23 lines)
- `src/shared/utils/moneyAndUnits.test.ts` (18 lines)

### Untracked Documentation Files — 19 files (Out of Code Refactoring Scope)
- `docs/implementation-plans/00-overall-feature-architecture.md` through `07-five-feature-future-integration-strategy.md`
- `docs/implementation-plans/features/*/*` (5 feature plan/checklist folders + `21 Question Answer.md`)

**Totals:** 41 uncommitted files identified (22 code/config files audited line-by-line + 19 documentation files excluded from code refactoring).

---

## 2. Metrics Overview (19 Untracked Source Files)

| File | Lines | `useState` | `useEffect` | Hardcoded Hex (`#115E3B`/`#E9F5EF`/`#D7ECE1`) | Raw HTML `<table>`/`<button>` |
|---|---:|---:|---:|---:|---:|
| `FarmerFinancePage.tsx` | 738 | 12 | 0 | 5 | 0 |
| `ProducePurchasePage.tsx` | 549 | 10 | 0 | 0 | 0 |
| `ProcurementApprovalsPage.tsx` | 484 | 13 | 0 | 2 | 0 |
| `PurchaseLineModal.tsx` | 223 | 7 | 0 | 1 | 0 |
| `PurchaseReceiptCard.tsx` | 169 | 0 | 0 | 1 | 0 |
| `ProcurementStepTabs.tsx` | 56 | 0 | 0 | 0 | 0 |
| `procurementApi.ts` | 289 | 0 | 0 | 0 | 0 |
| `procurement.types.ts` | 201 | 0 | 0 | 0 | 0 |
| `TabNav.tsx` | 50 | 0 | 0 | 1 | 1 (intentional primitive) |
| `SegmentedChoice.tsx` | 48 | 0 | 0 | 2 | 1 (intentional primitive) |
| `StatCard.tsx` | 47 | 0 | 0 | 0 | 0 |
| `StatusBadge.tsx` | 36 | 0 | 0 | 0 | 0 |
| `PageHeader.tsx` | 32 | 0 | 0 | 0 | 0 |
| `money.ts` | 29 | 0 | 0 | 0 | 0 |
| `procurement.endpoints.ts` | 26 | 0 | 0 | 0 | 0 |
| `units.ts` | 23 | 0 | 0 | 0 | 0 |
| `AmountInWords.tsx` | 19 | 0 | 0 | 0 | 0 |
| `MoneyValue.tsx` | 19 | 0 | 0 | 0 | 0 |
| `moneyAndUnits.test.ts` | 18 | 0 | 0 | 0 | 0 |

*Positive findings verified:* Zero `useEffect` misuse across all 19 files. Zero raw `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>` or raw `<button>` tags remain inside `src/features/procurement/`.

---

## 3. Component-by-Component `useState` Consolidation Audit

| Component | Current `useState` Hooks | Consolidation Recommendation | Keep Separate |
|---|---|---|---|
| `PurchaseLineModal.tsx` | `commodityId`, `storeId`, `enteredQuantity`, `enteredUnit`, `unitRate`, `error` (6 hooks) | Consolidate the 5 form fields into `LineFormState` (`useState<LineFormState>`) with typed `updateField` helper | `error` (or inline validation error map) |
| `ProducePurchasePage.tsx` | `step`, `farmerId`, `purchaseDate`, `paymentMethod`, `lines`, `lineModalOpen`, `editingLine`, `error`, `submittedVoucher` (9 hooks) | Consolidate draft fields into `PurchaseDraftState` (`{ farmerId, purchaseDate, paymentMethod, lines }`) with typed `updateDraft` | `step`, `lineModalOpen`, `editingLine`, `error`, `submittedVoucher` |
| `ProcurementApprovalsPage.tsx` | `filters` *(already consolidated: `{ status, search }`)*, `selectedId`, `receiptOpen`, `rejectOpen`, `rejectReason`, `settleOpen`, `settlementDate`, `utrReferenceNumber`, `farmerBankAccountId`, `proofFile`, `actionError`, `actionSuccess` (12 hooks) | Consolidate Settle form fields into `SettleFormState` (`{ settlementDate, utrReferenceNumber, farmerBankAccountId, proofFile }`) and feedback into `feedback: { type: 'error' | 'success'; message: string } | null` | `filters` *(already typed object)*, `selectedId`, `receiptOpen`, `rejectOpen`, `rejectReason`, `settleOpen` |
| `FarmerFinancePage.tsx` | `tab`, `ledgerFilters` *(already consolidated: `{ fromDate, toDate }`)*, `createOpen`, `bankAccountId`, `amount`, `rejectId`, `rejectReason`, `paidId`, `paidUtr`, `error`, `success` (11 hooks) | Consolidate withdrawal form into `WithdrawalFormState`, reject modal into `RejectDialogState`, mark-paid modal into `MarkPaidDialogState`, and feedback into `feedback: { type: 'error' | 'success'; message: string } | null` | `tab`, `ledgerFilters` *(already typed object)*, `createOpen` |

**Note on Filter State:** Both related **filter** groups (`ProcurementQueueFilters` and `LedgerDateFilters`) are already consolidated into typed state objects with `updateFilter` and `resetFilters`. The remaining consolidation work is for logically grouped **form/dialog/feedback** `useState` clusters inside the 4 components listed above.

---

## 4. Prioritized Refactoring Findings

### P1 — Critical: Oversized God-Pages (Modular Architecture)

#### F-01: Decompose `FarmerFinancePage.tsx` (738 lines)
- **File:** `src/features/procurement/pages/FarmerFinancePage.tsx`
- **Problem:** Single 738-line file implements 5 full tabs (`Overview`, `Transactions` + settlement progress + monthly bar summary, `Account ledger`, `Withdrawals`, `Bank accounts`), 3 modals (`New withdrawal`, `Reject withdrawal`, `Mark paid`), and 4 `TableColumn` memo definitions.
- **Impact:** Hard to read, test, and extend as remaining features (`Farmer Order Products`, `Buyer Buy Commodity`) reuse farmer finance views.
- **Recommended Correction:** Extract focused, feature-scoped sub-components under `src/features/procurement/components/farmer-finance/`:
  - `FarmerFinanceOverviewTab.tsx`
  - `FarmerTransactionsTab.tsx` (KPI progress + monthly chart + transactions `Table`)
  - `FarmerLedgerTab.tsx` (opening/closing cards + consolidated `LedgerDateFilters` + ledger `Table`)
  - `FarmerWithdrawalsTab.tsx` (withdrawals `Table`)
  - `FarmerBankAccountsTab.tsx` (read-only masked bank accounts `Table`)
  - `FarmerFinanceModals.tsx` (New withdrawal, Reject, Mark paid modals with consolidated state objects)
- **Risk:** Low (pure extraction; no API or UI changes).
- **Acceptance Criteria:** `FarmerFinancePage.tsx` < 220 lines; all 5 tabs and 3 modals preserve exact visual layout and behavior.

#### F-02: Decompose `ProducePurchasePage.tsx` (549 lines)
- **File:** `src/features/procurement/pages/ProducePurchasePage.tsx`
- **Problem:** Single 549-line file mixes Step 1 (Entry form + line table + payment method + total card), Step 2 (Review KPIs + breakdown table + approval alert), Step 3 (Receipt), and repeated line-total arithmetic.
- **Recommended Correction:** Extract under `src/features/procurement/components/entry/`:
  - `ProducePurchaseEntryStep.tsx`
  - `ProducePurchaseReviewStep.tsx`
  - `src/features/procurement/utils/purchaseTotals.ts` (shared pure helper for `computeLineAmounts` and `computeVoucherTotals`)
- **Risk:** Low.
- **Acceptance Criteria:** `ProducePurchasePage.tsx` < 200 lines; `purchaseTotals.ts` covered by Vitest unit tests.

#### F-03: Decompose `ProcurementApprovalsPage.tsx` (484 lines)
- **File:** `src/features/procurement/pages/ProcurementApprovalsPage.tsx`
- **Problem:** Single 484-line file mixes filter bar, queue table, voucher details panel, Reject modal, Settle modal (with file upload), and Receipt modal.
- **Recommended Correction:** Extract under `src/features/procurement/components/approvals/`:
  - `VoucherDetailsPanel.tsx`
  - `RejectVoucherModal.tsx`
  - `SettleVoucherModal.tsx` (with consolidated `SettleFormState`)
- **Risk:** Low.
- **Acceptance Criteria:** `ProcurementApprovalsPage.tsx` < 200 lines; Reject and Bank Transfer / Cash settlement behavior preserved verbatim.

---

### P2 — High: Duplicated Calculation Logic

#### F-04: Repeated line-amount & GST calculation across 4 places
- **Files:** `ProducePurchasePage.tsx` (`totals` memo, `entryColumns`, `reviewColumns`), `PurchaseLineModal.tsx` (live preview)
- **Problem:** `taxable = roundMoney(qty * rate)`, `gst = roundMoney((taxable * gstRate) / 100)`, `lineTotal = roundMoney(taxable + gst)` is duplicated 4 times.
- **Recommended Correction:** Create `src/features/procurement/utils/purchaseTotals.ts` with `computeLineAmounts(qty, rate, unit, gstRatePercent)` and `computeDraftTotals(lines)` and reuse everywhere.
- **Acceptance Criteria:** Single source of truth for preview math matching backend line-level rounding (`OQ-05`).

---

### P3 — Medium: Design-Token & Architecture Consistency

#### F-05: Hardcoded brand hex colors instead of centralized design tokens
- **Files (6 uncommitted files):**
  - `src/shared/components/TabNav.tsx` (`#115E3B`)
  - `src/shared/components/SegmentedChoice.tsx` (`#115E3B`, `#E9F5EF`, `#D7ECE1`)
  - `src/features/procurement/components/PurchaseReceiptCard.tsx` (`#115E3B`)
  - `src/features/procurement/components/PurchaseLineModal.tsx` (`#115E3B`)
  - `src/features/procurement/pages/ProcurementApprovalsPage.tsx` (`#E9F5EF`, `#115E3B`)
  - `src/features/procurement/pages/FarmerFinancePage.tsx` (`#115E3B`)
- **Problem:** Violates centralized styling token conventions used by `Button.tsx` (`bg-brand`, `text-brand`, `bg-brand-soft`, `hover:bg-forest-100`).
- **Recommended Correction:** Replace hardcoded hex classes with existing theme tokens (`bg-brand`, `text-brand`, `bg-brand-soft`, `hover:bg-forest-100`).
- **Risk:** Very low (visual tone stays virtually identical; check brand contrast visually).

#### F-06: Missing barrel re-export in `src/shared/api/endpoints/index.ts`
- **File:** `src/shared/api/endpoints/procurement.endpoints.ts`
- **Problem:** `src/shared/api/endpoints/index.ts` exists, but `procurement.endpoints.ts` is imported directly instead of being re-exported consistently with sibling endpoint modules.
- **Recommended Correction:** Add `export * from './procurement.endpoints';` to `src/shared/api/endpoints/index.ts` (note: do not modify if keeping existing committed files untouched unless approved).

#### F-07: Structural decision — page placement (`src/features/procurement/pages` vs `src/roles/fpc-admin/features/...`)
- **Files:** `ProducePurchasePage.tsx`, `ProcurementApprovalsPage.tsx`, `FarmerFinancePage.tsx`, `src/roles/fpc-admin/routing/index.tsx`
- **Observation:** Other FPC Admin modules (Farmers, Shareholders, Stores, Buyers, Suppliers) place route-level page shells inside `src/roles/fpc-admin/features/<module>/pages/` while keeping domain logic/components inside `src/features/<module>/`.
- **Recommendation:** Either keep pages in `src/features/procurement/pages/` (current working structure) or move thin page wrappers under `src/roles/fpc-admin/features/procurement/pages/`. **Flagged as an explicit decision before moving files.**

---

### P4 — Low: Shared Component Reuse & Polish

#### F-08: Raw `<input type="file">` inside `SettleVoucherModal`
- **File:** `src/features/procurement/pages/ProcurementApprovalsPage.tsx`
- **Problem:** Uses raw `<input type="file">` instead of evaluating `src/shared/components/FileUpload.tsx`.
- **Recommended Correction:** Check `FileUpload.tsx` props during implementation; if it fits a single-file PDF/PNG/JPG picker without altering committed behavior, reuse it; otherwise keep the styled file input inside `SettleVoucherModal.tsx` and document the reason.

#### F-09: Add component unit tests for newly added shared primitives
- **Files:** `src/shared/components/StatusBadge.tsx`, `TabNav.tsx`, `SegmentedChoice.tsx`, `MoneyValue.tsx`
- **Problem:** Only `money.ts` and `units.ts` have Vitest unit tests (`moneyAndUnits.test.ts`).
- **Recommended Correction:** Add concise Vitest + Testing Library specs covering status→variant mapping (`StatusBadge` including `'neutral'` fallback so the `Badge` crash can never regress) and `SegmentedChoice` / `TabNav` selection callbacks.

---

## 5. API & Backend Compatibility Audit

- `procurementApi.ts` correctly injects into `baseApi`, uses relative endpoints (`/procurement/...`, `/farmer-finance/...` — no duplicated `/api/v1/`), and uses existing `TAG_TYPES` (`Voucher`, `Stock`, `Farmer`, `Store`, `Catalog`, `BankAccount`).
- All enum values (`PaymentMethod`: `'FarmerWallet' | 'Cash' | 'BankTransfer'`; `QuantityUnit`: `'Kg' | 'Quintal'`) match backend `[JsonConverter(typeof(JsonStringEnumConverter))]`.
- `ProducePurchasePage.tsx` uses `useGetBusinessCatalogQuery()` (`GET /api/v1/catalog/fpc-business-activities`, `200 OK`), keeping `GET /api/v1/catalog/commodities/paged` strictly restricted to `TsfAdmin.ManageFpc`.
- No backend API changes are required for this refactoring plan.

---

## 6. Recommended Execution Order (After Approval)

1. Create `src/features/procurement/utils/purchaseTotals.ts` + unit tests (**F-04**).
2. Consolidate `useState` clusters in `PurchaseLineModal.tsx`, `ProducePurchasePage.tsx`, `ProcurementApprovalsPage.tsx`, and `FarmerFinancePage.tsx` (Section 3).
3. Extract sub-components for `FarmerFinancePage.tsx` (**F-01**), `ProducePurchasePage.tsx` (**F-02**), and `ProcurementApprovalsPage.tsx` (**F-03**).
4. Replace hardcoded hex colors with existing design tokens (**F-05**).
5. Evaluate `FileUpload.tsx` reuse (**F-08**) and optionally add `procurement.endpoints` barrel export (**F-06**).
6. Add Vitest tests for `StatusBadge`, `TabNav`, `SegmentedChoice`, and `purchaseTotals` (**F-09**).
7. Verify `npx tsc --noEmit`, `npx vite build --mode production`, and Vitest suites.

---

## 7. Verification & Acceptance Criteria

- [ ] No committed unrelated modules modified.
- [ ] All 3 Procurement pages under ~220 lines each with clear single responsibilities.
- [ ] All related form/filter/dialog/feedback state clusters use typed state objects with typed updaters.
- [ ] Zero duplicated GST/line-total math across components.
- [ ] Zero hardcoded `#115E3B` / `#E9F5EF` / `#D7ECE1` classes in uncommitted files.
- [ ] `npx tsc --noEmit` exits 0; `npx vite build --mode production` exits 0; all Vitest tests pass.
- [ ] Live behavior unchanged on `/fpc/procurement/new`, `/fpc/procurement`, and `/fpc/farmers/:farmerId/finance`.

---

## 8. Unresolved Decisions (Need Approval Before Coding)

1. **Page folder placement (F-07):** Keep pages in `src/features/procurement/pages/` or move thin wrappers to `src/roles/fpc-admin/features/procurement/pages/`?
2. **Endpoints barrel (F-06):** OK to add the 1-line re-export in `src/shared/api/endpoints/index.ts`?
