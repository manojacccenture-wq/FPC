# Buyer Buy Commodity — Developer Implementation Checklist (Flow 02, F12–F14)

`[ ]` not started · `[~]` in progress · `[x]` done — mark done only after the stated verification has been run.

**Companion:** `buyer-buy-commodity-implementation-plan.md`  
**Status:** **Plan Only — Awaiting Approval (including Open Decisions `OD-01`–`OD-07`).** No source code, API, schema, or migration changes have been made.

---

## 0. Locked Business Decisions (`BQ-01`–`BQ-18`)

- [x] **BQ-01 (A):** `Back` + `Review order` on Entry; submit only on Review
- [x] **BQ-02 (A):** New tenant-scoped `sales_product_skus` table linked to `Commodity` (`Restrict`); unique `(fpc_id, sku)`
- [x] **BQ-03 (A):** Read-only selling rate from `sales_product_skus`
- [x] **BQ-04 (A):** Exact document title **`PURCHASE ORDER`**; replace `"draft invoice"` copy on Review blue panel
- [x] **BQ-05 (B):** Dedicated **`SO-<FY>-####`** sequence per FPC (FY-aware, concurrency-safe)
- [x] **BQ-06 (A):** Numeric quantity input + separate unit selector (`KG` / `Quintal`)
- [x] **BQ-07 (A):** `Edit` + `Remove` on every line; prevent duplicate product + grade
- [x] **BQ-08 (A):** Reserve stock on submit; no `on_hand_quantity` deduction or `inventory_stock_ledger` row
- [x] **BQ-09 (A):** Source `Buyer.PaymentTermsDays`; compute & snapshot `DueDate` at submit
- [x] **BQ-10 (A):** Credit-limit warning only (allow submit; outstanding receivables = `0`)
- [x] **BQ-11 (A):** Omit unexplained `18 Dec 2026` date from PO document
- [x] **BQ-12 (B):** Always display GST/tax line on Review, including `₹0.00`
- [x] **BQ-13 (B):** Optional `remarks` (Entry → Review → Purchase Order → DB)
- [x] **BQ-14 (A):** Auto-set line status to **`Confirmed`** (read-only badge)
- [x] **BQ-15 (A):** Duplicate buyer PO ref warning (allow submit; idempotency preserved)
- [x] **BQ-16 (A):** No approval workflow (`FpcAdmin` submits directly → `Pending Delivery`)
- [x] **BQ-17 (A):** No `Record Sale` shortcut on Buyer profile
- [x] **BQ-18 (A):** Preserve existing FPC application shell (`AppLayout`, `AppHeader`, `AppSidebar`)

## 1. Open Decisions (`OD-01`–`OD-07`) — Approved & Implemented

- [x] **OD-01:** PDF download reuses `PrintPortal`, `window.print()`, and `src/styles/print-receipt.css` (no server PDF library)
- [x] **OD-02:** SKU management APIs only initially (no separate SKU management UI screen)
- [x] **OD-03:** Draft orders retained indefinitely until explicitly soft-deleted (excluded from default submitted list)
- [x] **OD-04:** Preserved exact reference screenshot layout and column counts (no proposed table-column splits)
- [x] **OD-05:** Auto-normalize selling rate when `EnteredUnit ≠ SalesProductSku.Unit` (`1 Quintal = 100 KG`)
- [x] **OD-06:** Standardized on `OrderDate`; `DueDate = OrderDate.AddDays(PaymentTermsDays)` (no `InvoiceDate` column)
- [x] **OD-07:** `GET /api/v1/sales/orders` implemented as API-only baseline (no listing UI screen)

---

## 2. Phase 1 — Shared UI & Permissions

- [x] Extend `STATUS_VARIANT_MAP` in `src/shared/components/StatusBadge.tsx` (`confirmed`, `pending delivery`, `pendingdelivery`)
- [x] Add `SalesOrder` and `SalesProductSku` to `src/app/api/tagTypes.ts`
- [x] Add `Permissions.Sales` (`sales:view`, `sales:create`, `sales:submit`, `sales:sku:manage`) in `src/Fpc.Application/Common/Security/Permissions.cs`
- [x] Add `Sales.Create`, `Sales.Submit`, `Sales.ManageSkus` to `IsFpcAdminOnlyPermission` (keep `Sales.View` read-only for `TsfAdmin`)
- [x] Register permissions in `DbInitializer.cs` (`AuthHelpers.cs` / `AuthService.Workflows.cs` load dynamically from DB)

## 3. Phase 2 — Database, EF Core, Migration & RLS

- [x] Create `src/Fpc.Domain/Enums/SalesEnums.cs` (`SalesOrderStatus`, `SalesLineStatus`, `StockReservationStatus` with `JsonStringEnumConverter`)
- [x] Create `src/Fpc.Domain/Entities/SalesEntities.cs` (`SalesProductSku`, `SalesOrder`, `SalesOrderLine`, `StockReservation`)
- [x] Add EF configurations (`numeric(18,2)` money, `numeric(18,4)` rates, `numeric(18,3)` qty, check constraints, unique indexes)
- [x] Add `DbSet`s to `IFpcDbContext` and `FpcDbContext`
- [x] Create migration `20261215073851_AddBuyerSalesOrdersAndSkus` (local dev only)
- [x] Add `ENABLE` + `FORCE` RLS + `fpc_tenant_isolation_policy` on all 4 new tables
- [x] Reversible `Down()` implemented and migration applied cleanly to local `fpc_management_dev`

## 4. Phase 3 — Stock Reservation Service

- [x] Create `IStockReservationService` + `StockReservationService`
- [x] Implement `GetAvailabilityAsync` = `OnHandQuantity - ReservedQuantity`
- [x] Implement `ReserveForSalesOrderAsync` with sorted `pg_advisory_xact_lock` using `NumberSequenceService.ComputeLockKey`
- [x] Enforce unique `(reference_type, reference_id, line_id)` reservation guard
- [x] Zero writes to `inventory_stock_ledger` on submission (increments `ReservedQuantity` only)

## 5. Phase 4 — SKU & Selling-Rate APIs

- [x] Create `SalesProductSkusController` with `[Authorize]` + `[RequirePermission]` on every action:
  - [x] `GET /api/v1/sales/skus` (`sales:view`)
  - [x] `POST /api/v1/sales/skus` (`sales:sku:manage`) — `CommodityItemKinds.Produce` only
  - [x] `PUT /api/v1/sales/skus/{id}` (`sales:sku:manage`)

## 6. Phase 5 — Sales Order Backend APIs

- [x] Create `SalesOrderService` (draft, submit, document, duplicate-ref check, credit warning, `SO-<FY>-####`)
- [x] Implement effective `commodity_tax_configs` lookup by `orderDate` with `0%` fallback warning
- [x] Create `SalesOrdersController` with `[Authorize]` + `[RequirePermission]` on every action:
  - [x] `GET /api/v1/sales/buyers/options` (`sales:view`)
  - [x] `GET /api/v1/sales/products/options?storeId=` (`sales:view`)
  - [x] `GET /api/v1/sales/stock/availability?storeId=&commodityId=` (`sales:view`)
  - [x] `GET /api/v1/sales/orders/check-duplicate-ref` (`sales:view`)
  - [x] `PUT /api/v1/sales/orders/draft` (`sales:create`)
  - [x] `POST /api/v1/sales/orders/{id}/submit` (`sales:submit`)
  - [x] `GET /api/v1/sales/orders/{id}` (`sales:view`)
  - [x] `GET /api/v1/sales/orders/{id}/document` (`sales:view`)
  - [x] `GET /api/v1/sales/orders` (`sales:view`)
- [x] Update `AuthorizationIntentAuditTests.cs` baseline (`165→177`, `143→155`, **`UndeclaredCount = 0`**) — verified passing

## 7. Phase 6 — Frontend API, Types, Schemas & Utils

- [x] Create `src/shared/api/endpoints/sales.endpoints.ts` + export in `index.ts`
- [x] Create `src/features/sales/api/salesApi.ts`
- [x] Create `src/features/sales/types/sales.types.ts`
- [x] Create `src/features/sales/schemas/salesOrder.schema.ts`
- [x] Create `src/features/sales/utils/salesTotals.ts` (reusing `money.ts` & `units.ts`)

## 8. Phase 7 — Screen 1: Enter Produce Sale

- [x] `EnterProduceSalePage.tsx` with consolidated `header`, `composer`, `feedback` (`0` unnecessary `useEffect`)
- [x] `SalesOrderDetailsCard.tsx` (2×2 + optional `Remarks`, godown change `ConfirmationModal`)
- [x] `SalesOrderItemsCard.tsx` (Table, `Edit`/`Remove`, duplicate product+grade guard, read-only rate, `KG`/`Quintal`, `Confirmed` badge)
- [x] `SalesOrderTotalsCard.tsx` (Subtotal, always-visible GST incl. `₹0.00`, Order total)
- [x] `Back` + `Review order` buttons; non-blocking credit & duplicate-ref warnings

## 9. Phase 8 — Screen 2: Review Buyer Order

- [x] `ReviewBuyerOrderPage.tsx` (`Edit sale` + idempotent `Submit order`)
- [x] Blue `Order review` panel with Purchase Order wording (no `"draft invoice"`)
- [x] `BuyerOrderDetailsCard.tsx` (3×2 grid + `Remarks`)
- [x] `ReviewOrderItemsCard.tsx` (exact latest values, `Confirmed` badge)
- [x] `ReviewOrderWarnings.tsx` (credit limit + duplicate ref)
- [x] Always-visible GST line (`₹0.00`) + Grand Total

## 10. Phase 9 — Screen 3: Purchase Order Document

- [x] `SalesOrderDocument.tsx` reusing `PrintPortal` + `src/styles/print-receipt.css`
- [x] Title exact **`PURCHASE ORDER`**, number **`SO-<FY>-####`**, status **`Pending Delivery`**
- [x] FPC `OUTWARD` seller block from DB; buyer block without `18 Dec 2026`
- [x] Server-generated amount in words, GST breakdown, remarks, buyer-appropriate notice
- [x] Print (`PrintPortal`) / Download / Close (no mutation on close)

## 11. Phase 10 — Routing & Navigation

- [x] Add 3 `FpcAdmin` routes (`/fpc/sales/orders/new`, `/:orderId/review`, `/:orderId/document`)
- [x] Add `Buyer Buy Commodity` under `Business Operations` in `src/shared/layout/navigation.config.ts`
- [x] Verify Buyer profile has **no** `Record Sale` shortcut (**BQ-17**)
- [x] Static scan: **0** unnecessary `useEffect`, **0** raw HTML table/button tags, **0** hardcoded brand hex literals

## 12. Testing & Regression Verification

- [x] **Unit (FE):** `salesTotals.test.ts`, `moneyAndUnits.test.ts`, `purchaseTotals.test.ts` — **7/7 passed**
- [ ] **Unit (BE):** dedicated unit tests for `SO-<FY>-####`, due date, GST config lookup & `0%` fallback (not yet written)
- [ ] **Integration (BE):** DB integration tests for draft/submit/rollback/no-ledger-row/warnings (not yet written)
- [ ] **Concurrency (BE):** automated concurrency tests for duplicate idempotency key & competing godown stock (not yet written)
- [x] **Security (BE):** `AuthorizationIntentAuditTests` passed (`Total=177`, `Permission=155`, `Undeclared=0`)
- [ ] **E2E (Local):** live browser walkthrough (Flow 01 stock → Entry → Review → Submit → PO modal)
- [x] **Regression (Unit):** `ProcurementFoundationTests` passed alongside `AuthorizationIntentAuditTests` (12/12)
- [x] **Builds:** `npm run build` (**0 errors, 1.49s**), `dotnet build` (**0 errors**)
