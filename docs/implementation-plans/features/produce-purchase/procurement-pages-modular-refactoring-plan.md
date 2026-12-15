# Procurement Pages — Filter State Consolidation & Modular Architecture Refactoring Plan

**Status:** Plan Only — Awaiting Explicit Approval (No Frontend Source Code Modified)  
**Scope:**
1. `src/features/procurement/pages/FarmerFinancePage.tsx` (709 lines)
2. `src/features/procurement/pages/ProcurementApprovalsPage.tsx` (489 lines)
3. `src/features/procurement/pages/ProducePurchasePage.tsx` (587 lines)

**Date:** 2026-12-15

---

## 1. Current Audit Findings Summary

| Page | Lines | `useEffect` | Total `useState` | Filter `useState` Status | Main Architectural Issue |
|---|---:|---:|---:|---|---|
| `FarmerFinancePage.tsx` | 709 | 0 | 11 | `ledgerFilters` already consolidated (`{ fromDate, toDate }`) | Single file mixes 5 tabs (`Profile`, `Transactions`, `Account ledger`, `Withdrawals`, `Bank accounts`), 3 modals, 4 `TableColumn` definitions, and 9 separate form/dialog/feedback `useState` hooks |
| `ProcurementApprovalsPage.tsx` | 489 | 0 | 12 | `filters` already consolidated (`{ status, search }`) | Single file mixes filter bar, queue table, details panel, Reject modal, Settle modal (+ file upload), Receipt modal, and 6 separate settle/feedback `useState` hooks |
| `ProducePurchasePage.tsx` | 587 | 0 | 9 | No list filters (entry workflow) | Single file mixes Step 1 (Entry), Step 2 (Review), Step 3 (Receipt), inline payment/totals math, and 4 separate draft form `useState` hooks |

**Positive findings verified:**
- **0 `useEffect` hooks** across all three pages.
- **0 raw `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>`, or raw `<button>` tags** across all three pages (all use shared `<Table>`, `<Button>`, `<TabNav>`, `<SegmentedChoice>`, `<PageHeader>`, `<StatCard>`, `<MoneyValue>`, `<StatusBadge>`).
- Both existing **filter** groups (`ProcurementQueueFilters` and `LedgerDateFilters`) are already consolidated into typed state objects with `updateFilter` and `resetFilters`.

---

## 2. Page-by-Page Audit & Proposed Refactoring

### 2.1 `FarmerFinancePage.tsx` (709 lines → target < 200 lines)

**Existing separate `useState` clusters to consolidate:**
- *Withdrawal form (2 hooks → 1):* `bankAccountId`, `amount` → `WithdrawalFormState`: `{ bankAccountId: string; amount: string }`
- *Reject dialog (2 hooks → 1):* `rejectId`, `rejectReason` → `RejectDialogState`: `{ id: string | null; reason: string }`
- *Mark-paid dialog (2 hooks → 1):* `paidId`, `paidUtr` → `MarkPaidDialogState`: `{ id: string | null; utr: string }`
- *Feedback banner (2 hooks → 1):* `error`, `success` → `FeedbackState`: `{ tone: 'danger' | 'success'; message: string } | null`
- *Keep separate:* `tab: FinanceTab`, `createOpen: boolean`, `ledgerFilters: LedgerDateFilters` *(already consolidated)*

**Proposed extracted components (`src/features/procurement/components/farmer-finance/`):**
1. `FarmerProfileOverviewTab.tsx` *(already extracted)* — `Profile` tab.
2. `FarmerTransactionsTab.tsx` — Settlement `ProgressBar`, monthly procurement bar summary, transactions `<Table>`.
3. `FarmerLedgerTab.tsx` — Opening/closing `StatCardGrid`, `LedgerDateFilters` inputs + Reset, ledger `<Table>`.
4. `FarmerWithdrawalsTab.tsx` — Withdrawals `<Table>` + Approve / Reject / Mark Paid actions.
5. `FarmerBankAccountsTab.tsx` — Read-only masked bank accounts `<Table>` + `Use for withdrawal` action.
6. `FarmerWithdrawalModals.tsx` — `New withdrawal` (with presets, NO Payment Mode per `OQ-15`), `Reject withdrawal`, and `Mark paid` modals.

**Shared components reused:** `PageHeader`, `StatCard`, `StatCardGrid`, `TabNav`, `Table`, `MoneyValue`, `StatusBadge`, `ProgressBar`, `Modal`, `Alert`, `FormField`, `Input`, `Select`, `Textarea`, `Button`.

---

### 2.2 `ProcurementApprovalsPage.tsx` (489 lines → target < 190 lines)

**Existing separate `useState` clusters to consolidate:**
- *Settle form (4 hooks → 1):* `settlementDate`, `utrReferenceNumber`, `farmerBankAccountId`, `proofFile` → `SettleFormState`: `{ settlementDate: string; utrReferenceNumber: string; farmerBankAccountId: string; proofFile: File | null }`
- *Feedback banner (2 hooks → 1):* `actionError`, `actionSuccess` → `FeedbackState`: `{ tone: 'danger' | 'success'; message: string } | null`
- *Keep separate:* `filters: ProcurementQueueFilters` *(already consolidated)*, `selectedId: string | null`, `receiptOpen: boolean`, `rejectOpen: boolean`, `rejectReason: string`, `settleOpen: boolean`

**Proposed extracted components (`src/features/procurement/components/approvals/`):**
1. `VoucherDetailsPanel.tsx` — Selected voucher metadata, rejection reason `Alert`, and action bar (`Approve`, `Reject`, `Settle now`, `View receipt`, `Farmer finance`).
2. `RejectVoucherModal.tsx` — Mandatory 5–500 char reason modal.
3. `SettleVoucherModal.tsx` — Cash / Bank Transfer settlement modal with consolidated `SettleFormState` and real file upload.

**Shared components reused:** `PageHeader`, `TabNav`, `Table`, `MoneyValue`, `StatusBadge`, `Card`, `Modal`, `Alert`, `FormField`, `Input`, `Select`, `Textarea`, `Button`, `PurchaseReceiptCard`.

---

### 2.3 `ProducePurchasePage.tsx` (587 lines → target < 180 lines)

**Existing separate `useState` clusters to consolidate:**
- *Draft form (4 hooks → 1):* `farmerId`, `purchaseDate`, `paymentMethod`, `lines` → `PurchaseDraftState`: `{ farmerId: string; purchaseDate: string; paymentMethod: PaymentMethod; lines: DraftPurchaseLine[] }`
- *Keep separate:* `step: 'entry' | 'review' | 'receipt'`, `lineModalOpen: boolean`, `editingLine: DraftPurchaseLine | null`, `error: string | null`, `submittedVoucher: PurchaseVoucherDetailDto | null`

**Proposed extracted components (`src/features/procurement/components/entry/`):**
1. `ProducePurchaseEntryStep.tsx` — Purchase details card, line items `<Table>` (reuse `purchaseTotals.ts`), `SegmentedChoice` payment method card with dynamic amount summary, total card.
2. `ProducePurchaseReviewStep.tsx` — 3-card `StatCardGrid` summary, breakdown `<Table>` (reuse `purchaseTotals.ts`), payment info card, approval-required `Alert`.

**Shared components & utilities reused:** `PageHeader`, `ProcurementStepTabs`, `Table`, `Button`, `Card`, `Badge`, `Alert`, `FormField`, `Input`, `Select`, `SegmentedChoice`, `StatCard`, `StatCardGrid`, `MoneyValue`, `PurchaseLineModal`, `PurchaseReceiptCard`, `purchaseTotals.ts`.

---

## 3. Cross-Page Reusable Patterns & Styles

- **Shared `FeedbackState` type:** Define `{ tone: 'danger' | 'success'; message: string } | null` once in `src/features/procurement/types/procurement.types.ts` and reuse across both `ProcurementApprovalsPage` and `FarmerFinancePage`.
- **Shared line math:** Replace inline `roundMoney` expressions inside `ProducePurchasePage.tsx` and `PurchaseLineModal.tsx` with existing `src/features/procurement/utils/purchaseTotals.ts`.
- **Centralized styles:** Reuse existing design tokens (`bg-brand`, `text-brand`, `bg-brand-soft`, `border-default`, `bg-neutral-50`, `text-primary`, `text-secondary`) — remove remaining hardcoded `#115E3B` / `#E9F5EF` literals inside `FarmerFinancePage.tsx` and `ProcurementApprovalsPage.tsx`.
- **Zero new shared component libraries needed:** Every primitive required is already in `src/shared/components/`.

---

## 4. Verification & Acceptance Criteria

- [ ] No changes to UI layout, styling, API contracts, routes, filter defaults, or business logic.
- [ ] All 3 pages reduced below ~200 lines each.
- [ ] All related form/dialog/feedback `useState` clusters consolidated into typed state objects.
- [ ] Zero `useEffect` hooks introduced; zero raw HTML `<table>` / `<button>` tags introduced.
- [ ] Zero remaining hardcoded `#115E3B` / `#E9F5EF` literals in the 3 pages.
- [ ] `npm run build` (`tsc -b && vite build --mode production`) exits 0.
- [ ] Vitest unit tests (`moneyAndUnits.test.ts`, `purchaseTotals.test.ts`) pass.
- [ ] Manual smoke test: `/fpc/procurement/new` (Entry → Review → Receipt), `/fpc/procurement` (filter/search/clear/approve/reject/settle), `/fpc/farmers/:id/finance` (all 5 tabs + ledger date filter + withdrawal modal).

---

## 5. Risks

- **Low risk:** Pure structural extraction and local state consolidation with identical props, API queries, and rendered DOM.
- **No backend or database changes required** for this frontend refactoring plan.
