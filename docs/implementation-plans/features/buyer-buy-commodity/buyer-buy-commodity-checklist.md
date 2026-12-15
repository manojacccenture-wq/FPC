# Buyer Buy Commodity — Implementation Checklist (Flow 02, F12–F14)

`[ ]` not started · `[~]` in progress · `[x]` done — mark done only after the stated verification has been run.

**Gate G0 — Approved plan.** Blocked until the open questions in `buyer-buy-commodity-implementation-plan.md` §22 are answered (minimum: BQ-01, BQ-02, BQ-03, BQ-04, BQ-05, BQ-08, BQ-09).

**Gate G1 — Prerequisites from Feature 1.** Buyer sale consumes produce stock that only Produce Purchase approval posting creates. Required before this feature's submit path can be tested end-to-end:
- [ ] `inventory_stock_balances` + `inventory_stock_ledger` exist and are written by Produce Purchase approval
- [ ] `MoneyValue` / amount-in-words engine available (server + client)
- [ ] `DocumentPreviewModal`, `DocumentLetterhead`, `TotalsCard`, `StatusBadge`, `EntitySelect`, `QuantityUnitField` exist from the Produce Purchase shared layer
- [ ] Document numbering service available (`fpc_document_sequences`)
- [ ] Permissions seeding pattern confirmed in all three sites (`Permissions.cs`, `DbInitializer`, `AuthHelpers` + `AuthService.Workflows`)

---

## 1. Decisions & preconditions

- [ ] BQ-01 navigation action on the entry screen agreed
- [ ] BQ-02 SKU / grade / selling-price model agreed
- [ ] BQ-03 selling rate source (and whether overridable)
- [ ] BQ-04 document type and title agreed
- [ ] BQ-05 sales order numbering scheme agreed
- [ ] BQ-06 quantity control + allowed units agreed
- [ ] BQ-07 line edit/remove + duplicate-product policy
- [ ] BQ-08 stock timing (reserve vs deduct) agreed
- [ ] BQ-09 payment-terms single source agreed
- [ ] BQ-10 credit-limit policy (off/warn/block) agreed
- [ ] BQ-11…BQ-18 answered
- [ ] Confirm no approval step is required for this flow
- [ ] Confirm scope: 3 screens, `FpcAdmin` role, existing app shell preserved

---

## 2. Reusable components

- [ ] `AddItemComposer` (product select + quantity/unit + `Add Item`) built in `src/shared/components` + unit tests
- [ ] `ReadOnlyLineTable` (7 columns, no actions, `Table dense`) + test
- [ ] `TotalsCard` reused for `Order total` / `Invoice total` (muted card variant)
- [ ] `StatusBadge` map extended with `Confirmed`, `Pending Delivery`
- [ ] `Alert tone="info" variant="card"` used for the `Order review` panel (no new component)
- [ ] `EntitySelect` reused for buyer / godown / product
- [ ] `QuantityUnitField` reused in the composer
- [ ] `DocumentPreviewModal` + `DocumentLetterhead` + `AmountInWords` reused
- [ ] Export new components from `src/shared/components/index.ts`
- [ ] Regression check: Produce Purchase screens still render after shared-layer changes

---

## 3. Database

- [ ] Enums: `SalesOrderStatus`, `SalesLineStatus`, `StockReservationStatus`
- [ ] Entities: `SalesOrder`, `SalesOrderLine`
- [ ] Entity: `StockReservation`
- [ ] Entity: `SalesProductSku` (only if BQ-02 approves)
- [ ] EF configurations: table names, precision (`18,2` / `18,4` / `18,3`), max lengths, indexes, FKs
- [ ] Unique constraints: `(fpc_id, order_number)`, `(fpc_id, sku)`, `(reference_type, reference_id, commodity_id, store_id)`
- [ ] Check constraints: `quantity > 0`, `unit_rate > 0`
- [ ] `DbSet`s added to `IFpcDbContext` and `FpcDbContext`
- [ ] Migration `AddSalesOrdersAndReservations`
- [ ] RLS enable + force + `fpc_tenant_isolation_policy` on every new table
- [ ] Reversible `Down()`
- [ ] Migration applies cleanly on a local database
- [ ] RLS verified with a tenant-scoped DB role

---

## 4. Backend

### 4.1 Shared services (reuse or add)
- [ ] Stock availability query = on-hand − active reservations (single service)
- [ ] `IStockReservationService` + implementation (reserve / release / consume)
- [ ] Document number allocation for sales orders (per FPC + FY, transactional)
- [ ] Idempotency helper wired for submit
- [ ] Amount-in-words service reused for the document

### 4.2 Sales order service
- [ ] DTOs: draft request, detail, line, list item, buyer option, product option, availability, document, submit response
- [ ] `SaveDraft` — validate header + lines, recompute totals, upsert `Draft`, no reservation
- [ ] `Submit` — idempotency, revalidation, availability re-check, totals recomputation, buyer terms snapshot, due-date computation, number allocation, order + lines insert, reservations, status `Submitted`
- [ ] `GetDetail`, `GetDocument`, `GetList`
- [ ] Product options with availability at the selected godown
- [ ] Totals reconciliation guard (client payload vs server computation ⇒ 422)
- [ ] Credit-limit evaluation per BQ-10
- [ ] Audit record on submit
- [ ] Unit tests: totals, due date, words, availability
- [ ] Integration tests: one order + lines + reservations per submit; rollback on injected failure; **no `inventory_stock_ledger` row**
- [ ] Concurrency tests: duplicate idempotency key; two orders competing for stock

---

## 5. API integration

- [ ] `GET /api/v1/sales/buyers/options`
- [ ] `GET /api/v1/sales/products/options?storeId=`
- [ ] `GET /api/v1/sales/stock/availability?storeId=&commodityId=`
- [ ] `PUT /api/v1/sales/orders/draft`
- [ ] `POST /api/v1/sales/orders/{id}/submit`
- [ ] `GET /api/v1/sales/orders/{id}`
- [ ] `GET /api/v1/sales/orders/{id}/document`
- [ ] `GET /api/v1/sales/orders/{id}/document/download?format=pdf`
- [ ] `GET /api/v1/sales/orders` (baseline list)
- [ ] `SalesOrdersController` with `[RequirePermission]` per action
- [ ] Services registered in `ServiceCollectionExtensions`
- [ ] Permissions added to `Permissions.cs` (`sales:view`, `sales:create`, `sales:submit`)
- [ ] Permissions granted to `FpcAdmin` (and read-only `TsfAdmin` where intended)
- [ ] Envelope (`ApiResponse`/`PagedResult`) and `ProblemDetails` error shape verified
- [ ] Frontend `sales.endpoints.ts` + `salesApi.ts` with tags `SalesOrder`, `Stock`
- [ ] `SalesOrder` added to `tagTypes.ts`
- [ ] Invalidation verified (submit refreshes detail, document and stock)

---

## 6. Frontend

### 6.1 Screens
- [ ] Entry page: flow selector, header, `Sales order details` (2×2), `Produce selected for sale` (table + composer), muted `Order total`
- [ ] Review page: `Order review` info panel, `Buyer order details` (3×2), `Order items`, muted `Invoice total`, `Edit sale` / `Submit order`
- [ ] Document page/modal: success banner, letterhead, seller OUTWARD block, buyer block, product table, words, payment notice, totals, commercial terms, signature, actions
- [ ] Empty state (no lines) with disabled review action
- [ ] Loading/error/success states on every card and table
- [ ] Responsive check at 1280/1024/768 px (composer stacks, table scrolls inside its card)

### 6.2 State & data
- [ ] `useSalesOrderForm` (RHF + Zod via `useFpcForm`)
- [ ] `useSalesOrderLines` (add/remove/edit, duplicate policy, godown-change reset)
- [ ] `useStockAvailability` (debounced re-check on godown/product change)
- [ ] `useSalesOrderDraft` (hydrate + save before review)
- [ ] Totals derived from lines, never form fields
- [ ] `useEffect` limited to hydration, godown-change reset and focus after add

### 6.3 Wiring
- [ ] Routes: `fpc/sales/orders/new`, `/:orderId/review`, `/:orderId/document` with `RoleGuard(['FpcAdmin'])`
- [ ] Sidebar entry `Buyer buy commodity`
- [ ] No route collision with existing buyers/farmers routes
- [ ] Deep link to review rehydrates the draft

---

## 7. Validation

- [ ] Buyer required, active, tenant-owned
- [ ] Dispatch godown required, `Warehouse`, active, tenant-owned
- [ ] Buyer reference required (length/pattern), distinct from FPC order number
- [ ] Order date required, no future beyond policy
- [ ] ≥ 1 line required before review/submit
- [ ] Product valid, active, available at the godown
- [ ] Quantity > 0, ≤ available, ≤ 3 decimals
- [ ] Unit supported (per BQ-06)
- [ ] Rate > 0 from master (no manual override unless BQ-03 allows)
- [ ] SKU + grade present on every line
- [ ] Duplicate product policy enforced (BQ-07)
- [ ] Totals server-recomputed and reconciled
- [ ] Payment terms resolved server-side; due date = invoice date + terms
- [ ] Amount in words equals grand total
- [ ] Credit-limit rule applied per BQ-10
- [ ] Field errors mapped from RFC 7807 into RHF

---

## 8. Testing

- [ ] Unit (FE): schema, totals, due-date display, composer validation
- [ ] Unit (BE): due-date arithmetic, totals, words, availability formula
- [ ] Component: `AddItemComposer`, `ReadOnlyLineTable`, `BuyerOrderDetailsCard`, `StatusBadge`
- [ ] Integration (FE, MSW): full entry → review → submit → document journey
- [ ] Integration (BE): order + reservations exactly once; no stock movement row
- [ ] Rollback test on mid-submit failure
- [ ] Concurrency: duplicate submit; competing stock
- [ ] Document consistency: subtotal + GST = grand total; words match; line arithmetic correct
- [ ] Print output hides app chrome; download produces a valid file
- [ ] Regression: Produce Purchase, Buyers list/profile, Stores, Commodity catalogue
- [ ] Commands run: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

---

## 9. Security

- [ ] RLS present on `sales_orders`, `sales_order_lines`, `stock_reservations`, `sales_product_skus`
- [ ] Cross-tenant order/buyer/store/commodity ids ⇒ 404
- [ ] Role without `sales:submit` ⇒ 403
- [ ] `TsfAdmin` cannot create or submit orders
- [ ] Audit row written on submit
- [ ] Idempotency enforced on submit
- [ ] No PII/bank data leaked into responses, logs or errors
- [ ] Document endpoints require the same permission as the screen

---

## 10. Deployment verification

- [ ] Migration applied in the target environment
- [ ] RLS policies verified in the target database
- [ ] `FpcAdmin` role JSON contains the new `sales:*` permissions after startup
- [ ] Smoke: add two products → submit → one order, correct reference, reservations created, no ledger movement
- [ ] Smoke: insufficient stock is rejected with a clear message
- [ ] Smoke: document prints/downloads with correct totals and words
- [ ] Smoke: Create a Produce Purchase approval first, then confirm the sale sees the stock
- [ ] Logs free of unhandled exceptions during the smoke run

---

## 11. Documentation

- [ ] Record BQ answers in `buyer-buy-commodity-implementation-plan.md` §22
- [ ] Record actual table/column names if they differ from the plan
- [ ] Note every shared-component extension and its verified existing consumer
- [ ] Update the feature progress record: `Draft → Analysis completed → Approved → In development → Implemented → Testing completed → Completed`
