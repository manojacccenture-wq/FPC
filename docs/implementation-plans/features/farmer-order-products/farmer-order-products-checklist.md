# Farmer Order Products — Implementation Checklist

**Companion to:** `farmer-order-products-implementation-plan.md`
**Rule:** tick in order; a group is complete only when its verification passes. Tick only what is done and checked.
**Status:** in progress. Backend domain, contracts, EF configurations and DbSets are created. Nothing is built, migrated or tested yet. The frontend is not started.

**Gate G0 — preconditions**
- [x] OQ-F20-01…OQ-F20-16 answered and recorded (plan v6 addendum)
- [x] Input catalogue and stock tables exist (`input_products`, `inventory_stock_balances`, `inventory_stock_ledger`)
- [x] Wallet ledger exists (`party_ledger_entries`, `farmer_wallet_holds`) and the money/GST/words engine is available
- [x] Shared `PaymentMethod` enum reused (`FarmerWallet`, `Cash`, `Upi`, `BankTransfer`; farmer flow allows the first three)
- [x] No duplicate farmer-purchase or catalogue code existed before this work

## 1. Shared components
- [ ] `WalletDeltaCards` (opening / movement / closing) with server-supplied values only
- [ ] `BalanceSourceNote` (distinguishes account balance vs wallet available vs holds)
- [ ] Reuse `ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel`, `FilterPills` **without behavioural change**
- [ ] Optional additive props only: `ProductCard.showSupplier`, `ReadOnlyLineTable.statusColumn`
- [ ] Reuse `ReadOnlyLineTable`, `TotalsCard`, `PaymentMethodSelector`, `FarmerSummaryCard`, `StoreSelectCard`, `EntitySelect`, `MoneyValue`, `AmountInWords`, `DocumentPreviewModal`, `DocumentLetterhead`, `StatusBadge`, `PageHeader`
- [ ] Export new components from `src/shared/components/index.ts`
- [ ] Component tests for the two new components

## 2. Database
- [x] `FarmerPurchase` entity (unique `transaction_number` and `receipt_number` per FPC; farmer/store FKs Restrict)
- [x] `FarmerPurchaseLine` entity (snapshots + `quantity`, `unit_rate`, `gst_amount`, `line_total`)
- [x] `FarmerPayment` entity (one row per purchase; method, amount, reference, wallet snapshots)
- [x] Enum `FarmerPurchaseStatus { Issued, Cancelled }`
- [x] EF configurations: enum→string, `numeric(18,2)` money, `numeric(18,3)` quantity, filtered unique indexes
- [x] `DbSet`s added to `IFpcDbContext` and `FpcDbContext`
- [ ] Migration `AddFarmerPurchases` (three tables only — **no** product/stock/wallet tables)
- [ ] RLS `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` on all three, with `Down()`
- [ ] Permissions `farmer_sale:view` and `farmer_sale:create` seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`; `farmer_sale:create` added to `IsFpcAdminOnlyPermission`
- [ ] Verify: `dotnet ef migrations script` renders cleanly (apply locally only after SQL inspection)

## 3. Backend
- [x] `FarmerPurchase` / `FarmerPurchaseLine` / `FarmerPayment` entities with tenant + audit interfaces
- [x] `IFarmerPurchaseService` and DTOs in `FarmerPurchaseContracts.cs`
- [ ] `FarmerPurchaseService`: catalogue read model (no supplier identity; preferred price, else lowest positive active supplier price)
- [ ] Quote path: re-price from catalogue, GST via `ICommodityTaxService` + `TaxCalculationHelper` (origin FPC, destination issuing store with FPC fallback; unconfigured tax = 0% with warning), totals, line statuses, wallet sufficiency
- [ ] Submit path: idempotency → validate farmer/store → lock stock (`InputStockAllocationHelper`) → re-price → lock wallet (ledger advisory lock + `hashtextextended('farmer-wallet:{fpc:N}:{farmerId:N}', 0)`) → insert header + lines + payment + audit → wallet debit → outward `inventory_stock_ledger` → decrement `inventory_stock_balances` → numbers (`FI` / `FIR`) → commit
- [ ] Failure injection: transaction rolls back with no orphan debit and no stock change
- [ ] Cash/UPI path creates **no** wallet ledger entry; wallet method creates no cash collection
- [ ] Balances returned by the server; closing = opening − debit, asserted in tests
- [ ] Document DTO built from saved snapshots (not cart state)
- [ ] Reuse `IStockPostingService` and `IPartyLedgerService` — no duplicate stock/ledger logic
- [ ] Service guards `Database?.IsRelational() == true` for mocked tests

## 4. APIs
- [ ] `GET /api/v1/farmer-purchases/catalogue`
- [ ] `POST /api/v1/farmer-purchases/quote`
- [ ] `POST /api/v1/farmer-purchases` (idempotency key)
- [ ] `GET /api/v1/farmer-purchases` (filters + pagination) and `GET /api/v1/farmer-purchases/{id}`
- [ ] `GET /api/v1/farmer-purchases/{id}/document`
- [ ] Wallet balance reuses existing `GET /api/v1/farmer-finance/farmers/{farmerId}/balance`
- [ ] No cancel endpoint; no server PDF endpoint (browser print/Save-as-PDF on the client)
- [ ] Explicit authorization on every endpoint; `FpcAdmin` view + create, `TsfAdmin` view only
- [ ] Existing `/farmers`, `/stores`, `/catalog/commodities/paged` reused unchanged
- [ ] `ApiResponse<T>` / `PagedResult<T>` envelopes + RFC 7807 field errors
- [ ] DI registration in `ServiceCollectionExtensions`
- [ ] `FarmerPurchasesController` added and audited

## 5. Frontend
- [ ] `farmerPurchases.endpoints.ts` + `farmerPurchasesApi`; `FarmerSale` tag added and invalidated
- [ ] `useFarmerCart` (cart survives search, filtering and back-navigation)
- [ ] `farmerPurchase.schema.ts` (farmer, store, payment method, conditional UPI reference)
- [ ] `FarmerCataloguePage` — search, category pills, cards, cart panel, `Clear all`, `Proceed to Checkout`
- [ ] `FarmerPurchaseReviewPage` — `Issue details`, `Items to issue`, `Debit on issue`, `Payment method`; default `Cash`; UPI reference required when `Upi`
- [ ] Farmer selection placed in `Issue details`
- [ ] `FarmerPurchaseConfirmationPage` — document + `WalletDeltaCards` + `BalanceSourceNote`
- [ ] `FarmerPurchaseHistoryPage`
- [ ] Idempotency key regenerates when cart/farmer/store/payment/remarks change
- [ ] Routes under `/fpc/procurement/farmer-orders/*` with `PermissionGuard` (`farmer_sale:view` / `farmer_sale:create`)
- [ ] Navigation entry under existing **Business Operations** group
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
- [ ] Supplier identity / purchase price not exposed

## 8. Testing
- [ ] FE unit: amounts, GST, totals, stepper bounds, payment switching, schemas
- [ ] FE component: `ProductCard`, `CartPanel`, `IssueLineTable`, `PaymentMethodSelector`, `WalletDeltaCards`
- [ ] FE integration (MSW): full issue flow; wallet-insufficient; cash; UPI; history
- [ ] BE unit: totals, words, available = balance − holds, status, permission matrix (TSF read-only, FPC allowed)
- [ ] BE integration: atomicity (all-or-nothing), cash ⇒ no ledger entry, wallet ⇒ exactly one
- [ ] Persistence: snapshots immutable; `Σ line_total = grand_total`; stock never negative
- [ ] Concurrency: last-unit double issue; duplicate idempotency key
- [ ] Arithmetic regression for the ₹6 defect
- [ ] Regression: F15 catalogue/cart, F19 receipt, farmer directory, store screens
- [ ] `AuthorizationIntentAuditTests` counts updated (expected 215 endpoints / 193 permissions)
- [ ] `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

## 9. Deployment verification
- [ ] Migration applied in a non-production environment
- [ ] End-to-end walk: catalogue → cart → review → wallet issue → document → history
- [ ] Cash and UPI walks produce no wallet debit
- [ ] Stock decreased by exactly the issued quantity; one outward event per line
- [ ] Printed/downloaded document matches the saved transaction (numbers, farmer, store, amounts, balances)
