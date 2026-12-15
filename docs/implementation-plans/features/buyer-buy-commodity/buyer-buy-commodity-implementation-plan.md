# Buyer Buy Commodity — Consolidated Implementation Plan (Flow 02)

**Feature ID:** F12–F14  
**Status:** **Plan Only — Gap Closure Consolidated, Awaiting Approval.** No source code, API contracts, database schemas, or migrations have been modified.  
**Projects:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`  
**Companion Checklist:** `buyer-buy-commodity-implementation-checklist.md`

---

## 1. Feature Overview

Buyer Buy Commodity lets an authenticated `FpcAdmin` create a **multi-product outward sales order for a registered buyer** using available Produce Inventory:

1. **Enter Produce Sale** (`/fpc/sales/orders/new`) — select Buyer, Dispatch Godown, Buyer Order Reference, Order Date, optional Remarks, and one or more produce lines (Product + SKU + Grade + read-only selling rate + numeric quantity + `KG`/`Quintal` unit). Supports Edit/Remove on every line and prevents duplicate product + grade combinations.
2. **Review Buyer Order** (`/fpc/sales/orders/:orderId/review`) — review Bill to, Buyer Reference, Dispatch Location, Order Date, snapshotted Payment Terms & Due Date, Order Items, **always-visible GST/tax line** (including `₹0.00`), Remarks, non-blocking warnings, and submit directly (no approval queue).
3. **Purchase Order** (`/fpc/sales/orders/:orderId/document`) — document modal titled exactly **`PURCHASE ORDER`** with dedicated FPC-generated number **`SO-<FY>-####`**, status **`Pending Delivery`**, stock **reserved** (not physically deducted), outward FPC seller block, buyer block, GST breakdown, amount in words, remarks, commercial terms, Download File, Print Purchase Order, and Close.

**Business direction:** FPC → Buyer (outward).  
**Primary role:** `FpcAdmin` (no approval workflow).  
**Application shell:** Existing FPC layout (`AppLayout`, `AppHeader`, `AppSidebar`). No demo sidebar or `DEMO MODE`.

**Out of scope:** Physical dispatch deduction, delivery confirmation, buyer payment receipts / outstanding receivables ledger, sales returns, order cancellation / reservation-release UI, Buyer profile `Record Sale` shortcut, separate Sales Invoice document, approval queue/workflow.

---

## 2. Existing Architecture Findings (Verified in Live Repositories)

### 2.1 Frontend (`D:\Manoj_Space\projects\FPC`)
- **Stack:** React 19, TypeScript, Redux Toolkit, Redux Persist, RTK Query, React Hook Form, Zod, Tailwind CSS, React Router (`createBrowserRouter`).
- **Existing feature pattern:** `src/features/procurement/` (pages, `components/entry/`, `components/approvals/`, `components/farmer-finance/`, `components/receipt/`, `api/`, `types/`, `utils/`).
- **Existing tag registry:** `src/app/api/tagTypes.ts` already includes `Stock` and `Buyer` (need to add `SalesOrder` and `SalesProductSku`).
- **Existing navigation:** `src/shared/layout/navigation.config.ts` (`fpc-business-operations`) already lists `Store Management`, `Buyers`, `Suppliers`, `Produce Purchases`.
- **Existing styles:** `src/styles/print-receipt.css` (912 B), `print-document.css` (4,333 B), `print.css` (811 B), `tokens/`, `semantic/`, `components/`.

### 2.2 Backend (`D:\Manoj_Space\projects\FPC Backend`)
- **Stack:** ASP.NET Core .NET 10, C# 14, EF Core, PostgreSQL, layered architecture (`Domain` / `Application` / `Infrastructure` / `Api`).
- **Verified existing entities:**
  - `src/Fpc.Domain/Entities/SharedFoundationEntities.cs`: `FpcDocumentSequence`, `CommodityTaxConfig`, `InventoryStockLedger`, `InventoryStockBalance` (**already includes `OnHandQuantity` and `ReservedQuantity`**), `PartyLedgerEntry`.
  - `src/Fpc.Domain/Entities/BusinessPartnerEntities.cs`: `BusinessPartner`, `Buyer` (`BuyerCode`, `BuyerType`, `CreditLimit`, `PaymentTermsDays`, `Status`).
  - `src/Fpc.Domain/Entities/BusinessCatalogEntities.cs`: `Commodity` + `CommodityItemKinds.Produce` (`"PRODUCE"`).
  - `src/Fpc.Domain/Entities/StoreEntities.cs`: `Store` (`StoreType.Warehouse`).
- **Verified existing enums:** `src/Fpc.Domain/Enums/ProcurementEnums.cs` — `StockDomain`, `InventoryMovementType`, `PartyType`, `QuantityUnit` (`Kg = 0`, `Quintal = 1`), all decorated with `[JsonConverter(typeof(JsonStringEnumConverter))]`.
- **Verified existing shared engines:**
  - `src/Fpc.Application/Features/SharedEngines/SharedEngineContracts.cs` (`INumberSequenceService`, `IStockPostingService`, `IPartyLedgerService`).
  - `src/Fpc.Infrastructure/Features/SharedEngines/SharedEngineServices.cs` (`NumberSequenceService.NextFormattedNumberAsync`, `NumberSequenceService.ComputeLockKey`, `StockPostingService`).
- **Verified existing authorization files:**
  - `src/Fpc.Application/Common/Security/Permissions.cs` (`IsFpcAdminOnlyPermission` at line 140).
  - `src/Fpc.Infrastructure/Persistence/DbInitializer.cs`.
  - `src/Fpc.Infrastructure/Features/Auth/AuthHelpers.cs`.
  - `src/Fpc.Infrastructure/Features/Auth/AuthService.Workflows.cs`.
  - `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` (current baseline: **`TotalEndpoints = 165`**, **`PermissionCount = 143`**, **`UndeclaredCount = 0`**).

---

## 3. Existing Reusable Components & Utilities

### 3.1 Frontend Reusable Components (`src/shared/components/`)
- Layout & containers: `PageHeader`, `Card`, `Modal`, `TabNav`, `StatCard`
- Forms & controls: `FormField`, `Input`, `Select`, `Textarea`, `DatePicker`, `Button`, `SegmentedChoice`
- Data display & feedback: `Table`, `Alert`, `Badge`, `StatusBadge` *(extend `STATUS_VARIANT_MAP` with `confirmed` and `pending delivery`)*, `MoneyValue`, `AmountInWords`, `InfoTooltip`, `Pagination`, `ConfirmationModal`
- Utilities (`src/shared/utils/`): `money.ts` (`formatIndianCurrency`, `roundMoney`), `units.ts` (`toNormalizedKg`, `formatQuantity`, `formatRateUnit`), `date.ts`, `financialYear.ts`
- Receipt sub-component pattern: `src/features/procurement/components/receipt/` (`ReceiptHeader`, `ReceiptPartyDetails`, `ReceiptItemsTable`, `ReceiptTotalsAndPayment`, `ReceiptFooter`)

### 3.2 Backend Reusable Services
- `INumberSequenceService` / `NumberSequenceService` — concurrency-safe `pg_advisory_xact_lock` + `fpc_document_sequences`.
- `NumberSequenceService.ComputeLockKey` — reuse exact lock-key hashing convention in `StockReservationService`.
- `IStockPostingService` — reference for stock balance conventions (Flow 02 does **not** call `PostOutwardAsync` on submit).
- `IdempotencyRecord` — existing duplicate-submit protection table.

---

## 4. All 18 Locked Business Decisions (`BQ-01` to `BQ-18`)

All 18 decisions are **final and locked**. No new recommendation overrides any of them.

| ID | Topic | Confirmed Option | Locked Business Meaning | Implementation Impact |
|---|---|---|---|---|
| **BQ-01** | Entry Back & Review buttons | **Option A** | Add `Back` + `Review order` on Entry; submission happens only on Review | Two header buttons on `/fpc/sales/orders/new` |
| **BQ-02** | SKU and Grade master | **Option A** | Create new tenant-scoped `sales_product_skus` linked to `Commodity` (`Restrict`); do not alter `Commodity`/`FpcCommodity`; unique `(fpc_id, sku)` | New table + RLS + FK to `commodities` |
| **BQ-03** | Selling rate source | **Option A** | Read-only selling rate from `sales_product_skus.selling_rate`; no manual overrides | Server ignores any client-sent rate |
| **BQ-04** | Purchase Order title | **Option A** | Keep title exactly **`PURCHASE ORDER`**; replace `"draft invoice"` copy in Review blue panel with Purchase Order wording; no Sales Invoice doc | Document title locked; Review alert text updated |
| **BQ-05** | Sales order numbering | **Option B** | Dedicated **`SO-<FY>-####`** per FPC, FY-aware, concurrency-safe | Uses `INumberSequenceService` (`DocumentType="SALES_ORDER"`, `Prefix="SO"`) |
| **BQ-06** | Quantity & unit selector | **Option A** | Numeric quantity input + separate unit selector (`KG`, `Quintal`); reuse Flow 01 model | Reuses `QuantityUnit` + `src/shared/utils/units.ts` |
| **BQ-07** | Edit & remove order lines | **Option A** | Allow `Edit` + `Remove` on every line; prevent duplicate product + grade; recalculate totals | `Actions` column on Entry + unique `(sales_order_id, sales_product_sku_id)` |
| **BQ-08** | Stock reservation timing | **Option A** | Reserve stock on submission; physical deduction at future dispatch only | Inserts `stock_reservations`, increments `reserved_quantity`; **no** `inventory_stock_ledger` row |
| **BQ-09** | Buyer payment terms | **Option A** | Use `Buyer.PaymentTermsDays`; compute `DueDate`; snapshot both at submission | Snapshots `payment_terms_days` & `due_date` |
| **BQ-10** | Buyer credit-limit handling | **Option A** | Warning only, allow submission (outstanding receivables = `0` until module exists) | Non-blocking `Alert tone="warning"` + `credit_limit_exceeded_warning` flag |
| **BQ-11** | Unlabelled `18 Dec 2026` date | **Option A** | Omit unexplained date; keep only Order Date & calculated Due Date | No extra date field created |
| **BQ-12** | GST/tax line visibility | **Option B** | **Always** show GST/tax line on Review, **including `₹0.00`**; resolve from tax master | Always rendered on Entry, Review & Document |
| **BQ-13** | Remarks / instructions | **Option B** | Optional `remarks` on Entry, preserved on Review, displayed on Purchase Order, stored on `sales_orders` | Nullable `remarks` (max 500 chars) |
| **BQ-14** | Order-line status | **Option A** | Auto-set line status to **`Confirmed`** (read-only badge); no manual transitions | `SalesLineStatus.Confirmed` |
| **BQ-15** | Duplicate buyer PO ref | **Option A** | Warn within same `(fpc_id, buyer_id)`, allow submission; preserve idempotency | Non-blocking check endpoint + submit revalidation |
| **BQ-16** | Approval workflow | **Option A** | No approval required; `FpcAdmin` submits directly → `Pending Delivery` | No approval queue/role/transitions |
| **BQ-17** | Buyer profile shortcut | **Option A** | Do not add `Record Sale` shortcut on Buyer profile | Buyer profile untouched |
| **BQ-18** | Demo sidebar & layout | **Option A** | Preserve existing FPC app shell; no demo sidebar / `DEMO MODE` | Uses existing `AppLayout`, `AppHeader`, `AppSidebar` |

---

## 5. Three-Screen Specification (Preserving Existing UI/UX)

### 5.1 Screen 1 — Enter Produce Sale (`/fpc/sales/orders/new`)
- `PageHeader`: eyebrow `AGRI BUSINESS`, title `Enter produce sale`, subtitle `"Build a multi-product order using available Produce Inventory."`, actions: **`Back`** (`secondary`) + **`Review order`** (`primary`) (**BQ-01**).
- `SalesOrderDetailsCard` (2×2 grid + optional `Remarks`):
  - `Buyer *` (`BusinessName · BuyerCode`, active buyers only).
  - `Dispatch godown *` (active `Warehouse` stores; changing godown with existing lines prompts confirmation via `ConfirmationModal`; cancelling preserves existing lines & godown, confirming clears lines).
  - `Buyer order reference *` (1–64 chars, `A-Z a-z 0-9 / - _`; triggers non-blocking duplicate check **BQ-15**).
  - `Order date *` (defaults to today; validated against current Indian FY).
  - `Remarks` (optional `Textarea`, max 500 chars **BQ-13**).
- Non-blocking `Alert tone="warning"` banners for duplicate buyer PO ref (**BQ-15**) and credit-limit excess (**BQ-10**, explicitly noting outstanding receivables are not yet tracked).
- `SalesOrderItemsCard`: `Table` + inline `AddItemComposer` (active `sales_product_skus` with available stock > 0, read-only selling rate **BQ-03**, numeric qty + `KG`/`Quintal` selector **BQ-06**, `Add Item` / `Update Item`, duplicate product+grade rejection **BQ-07**).
- `SalesOrderTotalsCard` (muted `Card`): `Subtotal`, `Applicable GST` (**always visible, incl. `₹0.00`** — **BQ-12**), `Order total`.
- `Review order` validates header + ≥1 line + stock availability → calls `PUT /api/v1/sales/orders/draft` → navigates to `/fpc/sales/orders/:orderId/review`.

### 5.2 Screen 2 — Review Buyer Order (`/fpc/sales/orders/:orderId/review`)
- `PageHeader`: `Edit sale` (`secondary`) + `Submit order` (`primary`, disabled while pending, idempotency key sent).
- Blue info `Alert tone="info" variant="card"`: title `Order review`, body `"Confirm agreed pricing and quantities before the Purchase Order is generated."` *(no `"draft invoice"` wording per **BQ-04**)*.
- `ReviewOrderWarnings`: non-blocking credit-limit & duplicate-PO warnings.
- `BuyerOrderDetailsCard` (3×2 grid + `Remarks` when provided): `Bill to`, `Buyer reference`, `Dispatch location` (name only), `Order date`, `Payment terms` (`{N} days`), `Due date`.
- `ReviewOrderItemsCard`: read-only `Table` with exact latest values matching backend DTO fields.
- Totals card: `Subtotal`, `Applicable GST` (**always visible, incl. `₹0.00`** — **BQ-12**), `Grand total`.
- `Edit sale` navigates back preserving all fields (including `remarks`).
- `Submit order` calls `POST /api/v1/sales/orders/{id}/submit` → navigates to `/fpc/sales/orders/:orderId/document`.

### 5.3 Screen 3 — Purchase Order Document (`/fpc/sales/orders/:orderId/document`)
- `Modal` (`Purchase Order Created Successfully`) containing modular `SalesOrderDocument`.
- Green banner: `"Purchase Order SO-2026-0001 has been created with status Pending Delivery. Stock has been reserved and will be deducted upon dispatch."` (**BQ-05**, **BQ-08**).
- Letterhead: authenticated FPC details + exact title **`PURCHASE ORDER`** (**BQ-04**), `SO No: SO-<FY>-####`, `Order Date`, `Due Date`, badge `Pending Delivery`.
- Seller block (`SELLER / SUPPLIER (FPC)`): FPC record + `Direction: Dispatch · OUTWARD` *(never sample `Utkal Agro Inputs Pvt Ltd`)*.
- Buyer block (`BUYER / CUSTOMER (REGISTERED BUYER)`): buyer snapshot (`BuyerCode`, address, type, GSTIN, contact, credit limit, payment terms). **No `18 Dec 2026` date** (**BQ-11**).
- Product table (see §6.3).
- Left summary: `AMOUNT IN WORDS` (server-generated), buyer-appropriate notice (no farmer-procurement wording), `Remarks` (if present, **BQ-13**).
- Right summary: `Subtotal`, `Applicable GST` (**always visible, incl. `₹0.00`** — **BQ-12**), `Grand Total`.
- Footer: Commercial terms (using snapshotted payment terms) + `Authorized Signatory` + `Download File`, `Print Purchase Order` (`PrintPortal`), `Close` (does not mutate/delete order).

---

## 6. Updated Table-Column Specifications (Deliverable 4)

### 6.1 Entry Produce Sale Table (`SalesOrderItemsCard`)

| Column Name | Data Source | Display Format | Editable / Read-Only | Calculation Source | Validation | Status |
|---|---|---|---|---|---|---|
| Product | `SalesProductSku.CommodityName` | Text | Read-only (edited via composer) | Master | Active Produce commodity | Existing |
| SKU | `SalesProductSku.Sku` | Monospace/text (`PRD-001`) | Read-only | Master | Unique per FPC | Existing |
| Grade / category | `SalesProductSku.GradeLabel` | Text / `Badge` (`Standard`) | Read-only | Master | Required on SKU | Existing |
| Quantity | `line.enteredQuantity` | Number (up to 3 decimals) | Editable via `Edit` | User input | `> 0`, `≤ availableStock` | Proposed split (currently combined `Qty + Unit`) |
| Unit | `line.enteredUnit` | `KG` / `Quintal` | Editable via `Edit` | User input | `QuantityUnit` enum | Proposed split (approval required if changing visual layout) |
| Unit rate | `SalesProductSku.SellingRate` | `₹30 / kg` (`MoneyValue`) | Read-only (**BQ-03**) | Master | `> 0` server-verified | Existing |
| GST % / Amt | `taxConfig.gstRatePercent` | `0% (₹0.00)` | Read-only | Server / preview util | `≥ 0` | Proposed addition (optional; summary already shows GST) |
| Amount | `lineTotalAmount` (or `taxableAmount`) | `₹3,600.00` (`MoneyValue`) | Read-only | `round(qty × rate, 2)` (+ GST if shown) | Recomputed on change | Existing (clarify taxable vs incl. GST) |
| Line status | `SalesLineStatus.Confirmed` | `StatusBadge` (`Confirmed`) | Read-only (**BQ-14**) | Auto-set on add | None | Existing |
| Actions | Row actions | `Edit` / `Remove` buttons | Interactive | Handler | `Edit` opens composer (**BQ-07**) | Required by **BQ-07** |

### 6.2 Review Buyer Order Table (`ReviewOrderItemsCard`)

| Column Name | Data Source | Display Format | Editable / Read-Only | Calculation Source | Validation | Status |
|---|---|---|---|---|---|---|
| Product | `line.productNameSnapshot` | Text | Read-only | Saved draft | Must match Entry | Existing |
| SKU | `line.skuSnapshot` | Text | Read-only | Saved draft | Must match Entry | Existing |
| Grade / category | `line.gradeLabelSnapshot` | Text / `Badge` | Read-only | Saved draft | Must match Entry | Existing |
| Quantity | `line.enteredQuantity` | Number (up to 3 decimals) | Read-only | Saved draft | `> 0` | Proposed split from `Quantity / Unit` |
| Unit | `line.enteredUnit` | `KG` / `Quintal` | Read-only | Saved draft | `QuantityUnit` enum | Proposed split |
| Unit rate | `line.unitRate` | `₹30.00 / kg` | Read-only | Server master snapshot | `> 0` | Existing |
| Taxable amount | `line.taxableAmount` | `₹3,600.00` | Read-only | `round(qty × unitRate, 2)` | Server-authoritative | Proposed clarity column |
| GST % | `line.gstRatePercent` | `0%` / `5%` | Read-only | `commodity_tax_configs` | Always shown (**BQ-12**) | Proposed split from combined `GST` |
| GST amount | `line.gstAmount` | `₹0.00` | Read-only | `round(taxable × gst% / 100, 2)` | Always shown (**BQ-12**) | Proposed split from combined `GST` |
| Line total | `line.lineTotalAmount` | `₹3,600.00` | Read-only | `taxable + gstAmount` | Incl. GST | Existing (`Amount` renamed for clarity) |
| Line status | `line.lineStatus` | `StatusBadge` (`Confirmed`) | Read-only | Saved draft | Always `Confirmed` | Existing |

### 6.3 Purchase Order Document Table (`SalesOrderDocItemsTable`)

| Column Name | Data Source | Display Format | Editable / Read-Only | Calculation Source | Validation | Status |
|---|---|---|---|---|---|---|
| SL. | `displayOrder` | `1, 2, ...` | Read-only | Sequence | Sequential | Existing |
| Product description | `productNameSnapshot` + `skuSnapshot` | Title + sub-text `SKU: ...` | Read-only | Order snapshot | Snapshot immutable | Existing (clarify SKU line) |
| Category / grade | `gradeLabelSnapshot` | `Badge` | Read-only | Order snapshot | Snapshot immutable | Existing |
| Quantity | `enteredQuantity` | Number (3 dec max) | Read-only | Order snapshot | `> 0` | Proposed split (keep `100 kg` if matching ref strictly) |
| Unit | `enteredUnit` | `kg` / `quintal` | Read-only | Order snapshot | `QuantityUnit` | Proposed split |
| Unit rate | `unitRate` | `₹30.00` | Read-only | Order snapshot | `> 0` | Existing |
| Taxable amount | `taxableAmount` | `₹3,600.00` | Read-only | Order snapshot | Server-computed | Proposed optional column (verify width on A4) |
| GST % | `gstRatePercent` | `0%` | Read-only | Order snapshot | Always shown (**BQ-12**) | Existing |
| GST amt | `gstAmount` | `₹0.00` | Read-only | Order snapshot | Always shown (**BQ-12**) | Existing |
| Total (₹) | `lineTotalAmount` | `₹3,600.00` | Read-only | `taxable + gstAmount` | Incl. GST | Existing |

> **UI preservation rule:** Proposed table column splits (Quantity/Unit, Taxable Amount, GST %/Amt) are flagged for approval in the Gap Analysis & Open Decisions Register before changing the visual column count of the reference screenshots.

---

## 7. Database Entities & Relationships

### 7.1 New Tables (Tenant-Scoped + Mandatory RLS)
| Table | Entity | Key Columns & Types | Constraints & Indexes |
|---|---|---|---|
| `sales_product_skus` | `SalesProductSku` | `id`, `fpc_id`, `commodity_id` (FK `commodities`, `Restrict`), `sku` (varchar 50), `grade_label` (varchar 100), `unit` (`QuantityUnit`), `selling_rate` (`numeric(18,4)`), `is_active`, audit + soft-delete | UQ `(fpc_id, sku)` WHERE `is_deleted = false`; UQ `(fpc_id, commodity_id, grade_label)` WHERE `is_deleted = false`; CHECK `selling_rate > 0` |
| `sales_orders` | `SalesOrder` | `id`, `fpc_id`, `order_number` (nullable while Draft), `financial_year`, `buyer_id` (FK `buyers`, `Restrict`), buyer snapshots, `buyer_reference` (varchar 64), `dispatch_store_id` (FK `stores`, `Restrict`), `dispatch_store_name_snapshot`, `order_date` (`date`), `payment_terms_days` (`int`), `due_date` (`date`), `remarks` (varchar 500, nullable), `status` (`SalesOrderStatus`), `subtotal_amount` (`numeric(18,2)`), `total_gst_amount` (`numeric(18,2)`), `grand_total_amount` (`numeric(18,2)`), `grand_total_in_words`, `credit_limit_exceeded_warning`, `duplicate_buyer_ref_warning`, `idempotency_key`, `submitted_at_utc`, `submitted_by_user_id`, audit + soft-delete | UQ `(fpc_id, order_number)` WHERE `order_number IS NOT NULL`; IX `(fpc_id, status, order_date)`; IX `(fpc_id, buyer_id, buyer_reference)` |
| `sales_order_lines` | `SalesOrderLine` | `id`, `fpc_id`, `sales_order_id` (FK `sales_orders`, `Cascade`), `commodity_id` (FK `commodities`, `Restrict`), `sales_product_sku_id` (FK `sales_product_skus`, `Restrict`), snapshots, `entered_quantity` (`numeric(18,3)`), `entered_unit` (`QuantityUnit`), `base_quantity_kg` (`numeric(18,3)`), `unit_rate` (`numeric(18,4)`), `taxable_amount` (`numeric(18,2)`), `gst_rate_percent` (`numeric(5,2)`), `gst_amount` (`numeric(18,2)`), `line_total_amount` (`numeric(18,2)`), `line_status` (`SalesLineStatus.Confirmed`), `display_order` | UQ `(sales_order_id, sales_product_sku_id)`; CHECK `entered_quantity > 0`, `base_quantity_kg > 0`, `unit_rate > 0` |
| `stock_reservations` | `StockReservation` | `id`, `fpc_id`, `store_id` (FK `stores`, `Restrict`), `commodity_id` (FK `commodities`, `Restrict`), `stock_domain` (`StockDomain.Produce`), `reference_type` (`"SALES_ORDER"`), `reference_id`, `line_id`, `reserved_quantity_kg` (`numeric(18,3)`), `status` (`StockReservationStatus`), `created_at_utc`, `created_by_user_id`, `released_at_utc`, `consumed_at_utc` | UQ `(reference_type, reference_id, line_id)`; IX `(fpc_id, store_id, commodity_id, status)`; CHECK `reserved_quantity_kg > 0` |

### 7.2 Reused Tables (Unchanged)
`business_partners`, `buyers`, `stores`, `commodities`, `commodity_tax_configs`, `inventory_stock_balances`, `inventory_stock_ledger` *(no rows written on submit)*, `fpc_document_sequences`, `fpcs`, `audit_logs`, `idempotency_records`.

### 7.3 Migration & RLS
- Single additive migration: `AddBuyerSalesOrdersAndSkus` (local dev DB only until approved).
- `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, `fpc_tenant_isolation_policy` on all 4 new tables.
- Reversible `Down()`.

---

## 8. API Contracts & 9. Authorization / Permission Mapping

### 8.1 Role-to-Permission Matrix
| Permission | Constant | `FpcAdmin` | `TsfAdmin` | Notes |
|---|---|---|---|---|
| `sales:view` | `Permissions.Sales.View` | Yes | Yes (read-only) | Viewing orders, options, SKUs, PO documents |
| `sales:create` | `Permissions.Sales.Create` | Yes | **No** | Added to `IsFpcAdminOnlyPermission` |
| `sales:submit` | `Permissions.Sales.Submit` | Yes | **No** | Added to `IsFpcAdminOnlyPermission` |
| `sales:sku:manage` | `Permissions.Sales.ManageSkus` | Yes | **No** | Added to `IsFpcAdminOnlyPermission` |

Must update all 5 sites: `Permissions.cs`, `DbInitializer.cs`, `AuthHelpers.cs`, `AuthService.Workflows.cs`, and `AuthorizationIntentAuditTests.cs` (`TotalEndpoints`: `165 → 177`, `PermissionCount`: `143 → 155`, **`UndeclaredCount` MUST remain `0`**).

### 8.2 Endpoints (Every Endpoint Declares `[Authorize]` + `[RequirePermission]`)
| # | Method & Route | Permission | Controller | Purpose |
|---|---|---|---|---|
| 1 | `GET /api/v1/sales/buyers/options` | `Permissions.Sales.View` | `SalesOrdersController` | Active buyers + `creditLimit`, `paymentTermsDays` |
| 2 | `GET /api/v1/sales/products/options?storeId=` | `Permissions.Sales.View` | `SalesOrdersController` | Active SKUs + `sellingRate`, `gstRatePercent`, `availableQuantityKg` |
| 3 | `GET /api/v1/sales/stock/availability?storeId=&commodityId=` | `Permissions.Sales.View` | `SalesOrdersController` | `{ onHandKg, reservedKg, availableKg }` |
| 4 | `GET /api/v1/sales/orders/check-duplicate-ref?buyerId=&reference=&excludeOrderId=` | `Permissions.Sales.View` | `SalesOrdersController` | Non-blocking duplicate PO ref check |
| 5 | `PUT /api/v1/sales/orders/draft` | `Permissions.Sales.Create` | `SalesOrdersController` | Create/update Draft (no order #, no reservation) |
| 6 | `POST /api/v1/sales/orders/{id}/submit` | `Permissions.Sales.Submit` | `SalesOrdersController` | Atomic submit + reserve + snapshot + `SO-<FY>-####` |
| 7 | `GET /api/v1/sales/orders/{id}` | `Permissions.Sales.View` | `SalesOrdersController` | Order detail + warnings |
| 8 | `GET /api/v1/sales/orders/{id}/document` | `Permissions.Sales.View` | `SalesOrdersController` | PO document payload (submitted orders only) |
| 9 | `GET /api/v1/sales/orders` | `Permissions.Sales.View` | `SalesOrdersController` | Baseline paged API (UI screen deferred — see Open Decisions) |
| 10 | `GET /api/v1/sales/skus` | `Permissions.Sales.View` | `SalesProductSkusController` | List tenant SKUs |
| 11 | `POST /api/v1/sales/skus` | `Permissions.Sales.ManageSkus` | `SalesProductSkusController` | Create SKU/Grade + selling rate |
| 12 | `PUT /api/v1/sales/skus/{id}` | `Permissions.Sales.ManageSkus` | `SalesProductSkusController` | Update SKU selling rate / active status |

---

## 10. Stock Reservation & Transaction Flow

1. Check `IdempotencyRecord` (return cached response on replay).
2. Acquire `pg_advisory_xact_lock` using `NumberSequenceService.ComputeLockKey(...)` in sorted `(storeId, commodityId)` order.
3. Revalidate buyer (`Active`, same FPC), dispatch store (`Warehouse`, `Active`, same FPC), ≥1 line, unique SKUs.
4. Load authoritative `SalesProductSku.SellingRate` (**BQ-03**) and effective `CommodityTaxConfig.GstRatePercent` (**BQ-12**).
5. Recompute line-level `TaxableAmount`, `GstAmount`, `LineTotalAmount`, order `SubtotalAmount`, `TotalGstAmount`, `GrandTotalAmount`, `GrandTotalInWords`.
6. Check `availableKg = OnHandQuantity - ReservedQuantity`. If insufficient → rollback + HTTP `422` listing offending line(s).
7. Snapshot `PaymentTermsDays = buyer.PaymentTermsDays`, `DueDate = orderDate.AddDays(paymentTermsDays)` (**BQ-09**).
8. Evaluate non-blocking warnings: `CreditLimitExceededWarning` (**BQ-10**; outstanding = `0`), `DuplicateBuyerRefWarning` (**BQ-15**).
9. Allocate `SO-<FY>-####` via `INumberSequenceService` (**BQ-05**).
10. Insert `StockReservation` (`Active`) rows and increment `InventoryStockBalance.ReservedQuantity` (**BQ-08**). **Zero `inventory_stock_ledger` rows written.**
11. Set `Status = PendingDelivery`, write `AuditLog`, store `IdempotencyRecord`, commit.

**Reservation state lifecycle:** `Active` (created at Flow 02 submit) → `Consumed` (future dispatch module) or `Released` (future cancellation module). No dispatch/cancel UI in Flow 02.

---

## 11. Frontend Modular Structure, 12. State Strategy & 13. Centralized Styles

```text
src/features/sales/
  api/salesApi.ts
  types/sales.types.ts
  schemas/salesOrder.schema.ts
  utils/salesTotals.ts
  components/
    entry/   SalesOrderDetailsCard.tsx, SalesOrderItemsCard.tsx, SalesOrderTotalsCard.tsx
    review/  BuyerOrderDetailsCard.tsx, ReviewOrderItemsCard.tsx, ReviewOrderWarnings.tsx
    document/ SalesOrderDocument.tsx, SalesOrderDocHeader.tsx, SalesOrderDocParties.tsx,
              SalesOrderDocItemsTable.tsx, SalesOrderDocSummary.tsx, SalesOrderDocFooter.tsx
  pages/     EnterProduceSalePage.tsx, ReviewBuyerOrderPage.tsx, SalesOrderDocumentPage.tsx
src/shared/api/endpoints/sales.endpoints.ts
```

- **State consolidation (no per-field `useState` sprawl):**
  - `headerState: SalesOrderHeaderState` (`{ buyerId, dispatchStoreId, buyerReference, orderDate, remarks }`).
  - `composerState: LineComposerState` (`{ skuId, quantity, unit, editingClientId }`).
  - `lines: SalesOrderLineDraft[]` (totals derived with `useMemo`).
  - `feedback: FeedbackState | null` (`{ tone: 'danger' | 'success' | 'warning'; message: string }`).
  - `confirmGodownChange: { pendingStoreId: string | null }` (modal state).
- **`useEffect` policy:** **Target: 0 `useEffect` hooks.** Use RTK Query for server fetches, `useMemo` for derived totals/warnings, and event handlers for godown resets, edits, and submits.
- **Centralized styles:** Reuse `src/styles/print-receipt.css`, `src/styles/print-document.css`, semantic Tailwind classes (`bg-brand`, `text-brand`, `bg-brand-soft`, `border-default`, `bg-neutral-50`, `text-primary`, `text-secondary`). Zero hardcoded `#115E3B` / `#E9F5EF` / `#D7ECE1` literals.

---

## 14. GST, Payment & Financial Calculations

- **Line math (matching Flow 01 rounding):**
  - `baseQuantityKg = toNormalizedKg(enteredQuantity, enteredUnit)` (`1 Quintal = 100 kg`).
  - `taxableAmount = roundMoney(enteredQuantity * unitRate)`.
  - `gstAmount = roundMoney((taxableAmount * gstRatePercent) / 100)`.
  - `lineTotalAmount = roundMoney(taxableAmount + gstAmount)`.
- **Order totals:** `subtotalAmount = Σ taxableAmount`, `totalGstAmount = Σ gstAmount`, `grandTotalAmount = roundMoney(subtotalAmount + totalGstAmount)`.
- **GST config selection (`commodity_tax_configs`):** Active row for `commodityId` where `EffectiveFromDate <= orderDate && (EffectiveToDate == null || EffectiveToDate >= orderDate)`. If missing/inactive → `0%` fallback with explicit warning flag (never hardcode rates).
- **Date terminology resolution:** The UI has **no** separate Invoice Date field. `DueDate = OrderDate.AddDays(PaymentTermsDays)` — no extra `InvoiceDate` DB column is required unless separately approved.

---

## 15. Draft Lifecycle & 16. Print / Document Generation

- **Draft:** Created/updated on `Review order` via `PUT /api/v1/sales/orders/draft`. No order number, no stock reservation. Survives page refresh via `GET /api/v1/sales/orders/{id}`. Soft-deletable; excluded from submitted orders list. Reopening on `Edit sale` preserves all fields incl. `remarks`.
- **Print & PDF:** Reuses existing `PrintPortal`, `window.print()`, and `src/styles/print-receipt.css` / `print-document.css` (same pattern as Flow 01 receipt). Server-side PDF generation library is **not** introduced unless separately requested (tracked in Open Decisions).

---

## 17. Validation & Edge Cases

- Stock becomes unavailable between add and submit → HTTP `422` listing offending line(s); user adjusts qty/removes line.
- Godown changed with existing lines → `ConfirmationModal`; Cancel keeps godown + lines, Confirm switches godown + clears lines.
- `SalesProductSku.Unit` vs `EnteredUnit`: clarify whether selling rate must be normalized when user enters `Quintal` for a `KG`-priced SKU (see Open Decisions #4).
- Order date restricted to current Indian FY (`minDate` = FY start, `maxDate` = today) matching Flow 01.
- Missing buyer/FPC letterhead optional fields (e.g. phone/PAN) render safely as `—` without breaking document layout.
- Duplicate product + grade/SKU blocked client & server.
- Submitted orders are strictly immutable snapshots — master updates never retroactively alter existing PO documents.

---

## 18. Testing Strategy

- **Unit (FE):** `salesOrder.schema`, `salesTotals` (`KG`/`Quintal`, GST, rounding).
- **Unit (BE):** `SO-<FY>-####`, due date calc, GST config lookup & `0%` fallback, amount-in-words, availability formula.
- **Integration (BE):** draft save, atomic submit, rollback on insufficient stock, **zero `inventory_stock_ledger` rows**, credit warning & duplicate-ref warning non-blocking, snapshot immutability.
- **Concurrency (BE):** double-submit with same idempotency key; two concurrent orders competing for the same godown stock.
- **Security (BE):** cross-tenant 404, unauthorized 403, `TsfAdmin` read-only, **`AuthorizationIntentAuditTests` (`Undeclared: 0`)**.
- **E2E & Regression:** Flow 01 → Flow 02 end-to-end; verify Produce Purchase, Buyers list/profile (unchanged), Stores, Commodities unaffected.

---

## 19. Implementation Phases (Dependency-Ordered)

1. Shared UI (`StatusBadge`) & Permissions prep (`Permissions.cs`, `tagTypes.ts`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`, `AuthorizationIntentAuditTests`).
2. Domain & Database (`SalesEnums`, `SalesEntities`, EF configs, `AddBuyerSalesOrdersAndSkus` + RLS on local dev DB).
3. Stock Reservation Service (`IStockReservationService` + advisory locks + availability).
4. SKU & Selling-Rate APIs (`SalesProductSkusController`).
5. Sales Order Backend (`SalesOrderService` + `SalesOrdersController`).
6. Frontend API, types, Zod schemas & `salesTotals.ts`.
7. Screen 1 — Enter Produce Sale.
8. Screen 2 — Review Buyer Order.
9. Screen 3 — Purchase Order Document.
10. Routing, Sidebar link (no Buyer profile shortcut), E2E & Regression verification.

---

## 20. Gap Analysis and Change Register (Deliverable 2)

| ID | Existing Document Requirement | Identified Gap | Proposed Improvement | Impact | Approval Required? |
|---|---|---|---|---|---|
| **GAP-01** | `sales_product_skus` table & APIs (#10–#12) | No UI specified to create/edit SKUs | Decide between API-only initially vs. minimal SKU management screen | Onboarding usability | **Yes** |
| **GAP-02** | Entry table: `Qty / Unit` combined | Harder to scan numbers vs units | Split into separate `Quantity` & `Unit` columns (or keep combined for screenshot parity) | Minor Entry table change | **Yes** |
| **GAP-03** | Entry table: no GST column | User sees GST only in summary card | Optionally show `GST % / Amt` per row | Minor Entry table width | **Yes** |
| **GAP-04** | Review table: combined `GST`, ambiguous `Amount` | Doesn't separate `Taxable`, `GST %`, `GST Amt`, `Line Total` | Split columns aligned to backend fields (`TaxableAmount`, `GstRatePercent`, `GstAmount`, `LineTotalAmount`) | Clearer financial audit | **Yes** |
| **GAP-05** | PO table: combined `Qty / Unit`, no Taxable column | Check A4 print width | Optionally split Qty/Unit & add Taxable Amount while preserving PO design | Print layout | **Yes** |
| **GAP-06** | `DueDate = InvoiceDate + PaymentTermsDays` | UI has `Order Date` only — no separate `Invoice Date` field | Standardize to `OrderDate` in schema & service (remove unused `InvoiceDate` column) | Simplifies model; zero UI change | **Yes** |
| **GAP-07** | `commodity_tax_configs` used for GST | Missing/inactive config behavior & date-effective lookup not fully specified | Lookup by `orderDate` within `[EffectiveFrom, EffectiveTo]`; fallback `0%` + warning flag | Calculation accuracy | Confirm |
| **GAP-08** | Credit-limit check (BQ-10) | Receivables module doesn't exist yet | Explicitly state in warning copy that prior outstanding balance is not yet included | Transparency | Already consistent w/ BQ-10 |
| **GAP-09** | `SalesProductSku.Unit` vs `EnteredUnit` | Unit mismatch conversion rule undefined (e.g., `Quintal` ordered against `₹30/kg` SKU) | Always store/convert selling rate relative to `SalesProductSku.Unit` (or multiply ×100 when converting `kg ↔ quintal`) | **Financial correctness** | **Yes** |
| **GAP-10** | `GET /api/v1/sales/orders` endpoint | No listing screen defined | Confirm backend API baseline only (no new UI page in Flow 02) | Scope boundary | **Yes** |
| **GAP-11** | Draft retention | Expiry/cleanup policy for abandoned drafts not defined | Soft-delete/exclude Drafts from submitted list; keep for reopening | Data hygiene | **Yes** |
| **GAP-12** | Print / `Download File` button | Server PDF library vs browser `PrintPortal` | Reuse `PrintPortal` + `window.print()` (matching Flow 01) | Zero new dependencies | **Yes** |
| **GAP-13** | Authorization baseline | New endpoints fail `AuthorizationIntentAuditTests` unless declared | Require `[Authorize]` + `[RequirePermission]` + update baseline (`165→177`, `143→155`, `Undeclared: 0`) | Security gate | Mandatory (engineering) |

---

## 21. Open Decisions Register (Deliverable 5)

Please confirm each item before implementation begins (none of these alter locked `BQ-01`–`BQ-18`):

1. **OD-01 — PDF download (`GAP-12`):** Reuse browser `PrintPortal` / `window.print()` (matching Flow 01) — or add a server-side PDF library?
2. **OD-02 — SKU management UI (`GAP-01`):** API-only initially (manage/seed via API), or add a minimal `Sales Product SKUs` UI screen for `FpcAdmin`?
3. **OD-03 — Draft retention (`GAP-11`):** Keep Drafts indefinitely (soft-deletable, excluded from submitted lists), or add auto-expiry later?
4. **OD-04 — Table column splits (`GAP-02`–`GAP-05`):** Keep exact screenshot column counts, or adopt the proposed split columns (`Quantity` | `Unit`, `Taxable Amount`, `GST %` | `GST Amt`, `Line Total`)?
5. **OD-05 — Rate conversion when `EnteredUnit ≠ SalesProductSku.Unit` (`GAP-09`):** Convert rate automatically (e.g., `₹30/kg` → `₹3,000/quintal`), or restrict `EnteredUnit` to match the SKU's base unit?
6. **OD-06 — `OrderDate` vs `InvoiceDate` (`GAP-06`):** Confirm removing separate `InvoiceDate` column and using `DueDate = OrderDate.AddDays(PaymentTermsDays)`.
7. **OD-07 — `GET /api/v1/sales/orders` (`GAP-10`):** Confirm API-only baseline (no new Sales Orders listing page in this phase).

---

## 22. Acceptance Criteria

- All 18 locked decisions (`BQ-01`–`BQ-18`) honored verbatim.
- Zero changes to existing Flow 01, Buyers (no `Record Sale` shortcut), Stores, or Commodities behavior.
- Every new API endpoint has `[Authorize]` + `[RequirePermission]`; `AuthorizationIntentAuditTests` passes with **`Undeclared: 0`**.
- RLS enabled & forced on all 4 new tables; cross-tenant requests return `404`.
- Zero unnecessary `useEffect`; consolidated typed `useState`; reusable styles from `src/styles/` (zero hardcoded hex literals); shared components only.
- `npm run build`, `vitest run`, `dotnet build`, and `dotnet test` pass with 0 errors.
