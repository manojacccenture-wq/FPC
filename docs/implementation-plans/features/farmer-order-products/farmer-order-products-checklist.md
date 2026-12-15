# Farmer Order Products — Implementation Checklist

**Companion to:** `farmer-order-products-implementation-plan.md`
**Rule:** tick in order; a group is complete only when its verification passes. Nothing here is implemented — every box starts unchecked.

**Gate G0 — preconditions**
- [ ] OQ-F20-01…OQ-F20-16 answered and recorded in plan §26
- [ ] Flow 03 catalogue + input stock tables exist (`input_products`, `inventory_stock_balances`, `inventory_stock_ledger`)
- [ ] Flow 01 wallet ledger exists (`party_ledger_entries`, `farmer_wallet_holds`) and the money/GST/words engine is available
- [ ] Shared `PaymentMethod` enum agreed once (Wallet / Cash / UPI / Bank transfer)
- [ ] No existing farmer-purchase / catalogue code has appeared since this plan was written

## 1. Shared components
- [ ] `WalletDeltaCards` (opening / movement / closing) with server-supplied values only
- [ ] `BalanceSourceNote` (distinguishes account balance vs wallet available vs holds)
- [ ] Reuse `ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel`, `FilterPills` from Flow 03 **without behavioural change**
- [ ] Optional additive props only: `ProductCard.showSupplier`, `ReadOnlyLineTable.statusColumn`
- [ ] Reuse `ReadOnlyLineTable`, `TotalsCard`, `PaymentMethodSelector`, `FarmerSummaryCard`, `StoreSelectCard`, `EntitySelect`, `MoneyValue`, `AmountInWords`, `DocumentPreviewModal`, `DocumentLetterhead`, `StatusBadge`, `PageHeader`
- [ ] Export new components from `src/shared/components/index.ts`
- [ ] Component tests for the two new components

## 2. Database
- [ ] `farmer_purchases` (unique `transaction_number` and `receipt_number` per FPC; farmer/store FKs Restrict)
- [ ] `farmer_purchase_lines` (snapshots + `quantity`, `unit_rate`, `gst_amount`, `line_total`)
- [ ] `farmer_payments` (one row per purchase; method, amount, reference)
- [ ] EF configurations: enum→string, `numeric(18,2)` money, `numeric(18,3)` quantity, filtered unique indexes
- [ ] Migration `AddFarmerPurchases` (three tables only — **no** product/stock/wallet tables)
- [ ] RLS `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` on all three, with `Down()`
- [ ] Permissions `farmerSale:view|create` seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`
- [ ] Verify: `dotnet ef migrations script` renders cleanly (not applied unless approved)

## 3. Backend
- [ ] `FarmerPurchase` / `FarmerPurchaseLine` / `FarmerPayment` entities with tenant + audit interfaces
- [ ] `FarmerPurchaseStatus { Draft, Issued, Cancelled }` (+ `Placed` only if OQ-F20-08 changes the model)
- [ ] `IFarmerPurchaseService` split into Queries / Workflows / Document
- [ ] Quote path: re-price from catalogue, GST, totals, line statuses, wallet sufficiency
- [ ] Submit path: idempotency → validate farmer/store → lock stock → re-price → wallet guard → insert purchase + lines → ledger **debit** → payment row → **outward** `inventory_stock_ledger` → decrement `inventory_stock_balances` → allocate numbers → audit → commit
- [ ] Failure injection: transaction rolls back with no orphan debit and no stock change
- [ ] Cash/UPI path creates **no** wallet ledger entry
- [ ] Balances returned by the server; closing = opening − debit, asserted in tests
- [ ] Document DTO built from saved snapshots (not cart state)
- [ ] Reuse `IInputStockService` and `IPartyLedgerService` — no duplicate stock/ledger logic

## 4. APIs
- [ ] `GET /api/v1/input-catalogue` (shared handler with F15 — no duplicate catalogue endpoint)
- [ ] `GET /api/v1/farmers/{id}/wallet` (account balance, wallet available, holds, outstanding)
- [ ] `POST /api/v1/farmer-purchases/quote`
- [ ] `POST /api/v1/farmer-purchases` (idempotency key)
- [ ] `GET /api/v1/farmer-purchases` (filters + pagination) and `GET /{id}`
- [ ] `GET /{id}/document` and `GET /{id}/document/download?format=pdf`
- [ ] `POST /{id}/cancel` only if OQ-F20-14 approves
- [ ] Existing `/farmers`, `/stores`, `/catalog/commodities/paged` reused unchanged
- [ ] `ApiResponse<T>` / `PagedResult<T>` envelopes + RFC 7807 field errors
- [ ] DI registration in `ServiceCollectionExtensions`

## 5. Frontend
- [ ] `farmerPurchases.endpoints.ts` + `farmerPurchasesApi`; `FarmerSale` tag added and invalidated
- [ ] `useFarmerCart` (cart survives search, filtering and back-navigation)
- [ ] `farmerPurchase.schema.ts` (farmer, store, payment method, conditional UPI reference)
- [ ] `FarmerCataloguePage` — search, category pills, cards, cart panel, `Clear all`, `Proceed to Checkout`
- [ ] `FarmerPurchaseReviewPage` — `Issue details`, `Items to issue` (7 columns + line status), `Debit on issue`, `Payment method`
- [ ] Farmer selection placed in `Issue details` (gap G-01 / OQ-F20-01)
- [ ] `FarmerPurchaseConfirmationPage` — document + `WalletDeltaCards`
- [ ] `FarmerPurchaseHistoryPage` (OQ-F20-15)
- [ ] Routes under `fpc/agri-business/farmer-orders/*` with `RoleGuard`
- [ ] Navigation entry per OQ-F20-13
- [ ] No `useEffect` beyond cart hydration and wallet-context resolution
- [ ] Submit button disabled while pending; loading/empty/error states per plan §21

## 6. Validation
- [ ] V-01…V-18 implemented on both sides
- [ ] Quantity > 0 and ≤ store availability (client + server)
- [ ] Farmer `Approved` + active; store active; price/GST recomputed server-side
- [ ] Wallet: grand total ≤ available (holds excluded)
- [ ] One payment row, one debit, one outward event per submit; idempotent replay
- [ ] Closing balance reconciled exactly (reference defect: 9,196 − 156 must equal 9,040)
- [ ] Units locked to product; no mixing

## 7. Security
- [ ] Cross-tenant farmer/store/product ⇒ 404 (verified with a foreign-tenant session)
- [ ] Missing permission ⇒ 403; `TsfAdmin` cannot issue stock or move money
- [ ] RLS verified on all three new tables
- [ ] Audit rows on issue with actor + timestamp
- [ ] Supplier identity / purchase price not exposed unless OQ-F20-04 approves

## 8. Testing
- [ ] FE unit: amounts, GST, totals, stepper bounds, payment switching, schemas
- [ ] FE component: `ProductCard`, `CartPanel`, `IssueLineTable`, `PaymentMethodSelector`, `WalletDeltaCards`
- [ ] FE integration (MSW): full issue flow; wallet-insufficient; cash; UPI; history
- [ ] BE unit: totals, words, available = balance − holds, status
- [ ] BE integration: atomicity (all-or-nothing), cash ⇒ no ledger entry, wallet ⇒ exactly one
- [ ] Persistence: snapshots immutable; `Σ line_total = grand_total`; stock never negative
- [ ] Concurrency: last-unit double issue; duplicate idempotency key
- [ ] Arithmetic regression for the ₹6 defect
- [ ] Regression: F15 catalogue/cart, F19 receipt, farmer directory, store screens
- [ ] `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

## 9. Deployment verification
- [ ] Migration applied in a non-production environment
- [ ] End-to-end walk: catalogue → cart → review → wallet issue → document → history
- [ ] Cash and UPI walks produce no wallet debit
- [ ] Stock decreased by exactly the issued quantity; one outward event per line
- [ ] Printed/downloaded document matches the saved transaction (numbers, farmer, store, amounts, balances)
- [ ] `00-overall-feature-architecture.md` §12 and `01-reusable-forms-and-components.md` §11 updated with decisions
