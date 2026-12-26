# Farmer Product Screen — Complete Implementation Plan

> **Document Status:** Planning Only (Approval Required Before Coding)  
> **Prepared Date:** 2026-12-22  
> **Target Route:** `/fpc/inventory/farmer-products`  
> **Reference Screenshot:** `C:/Users/LHS/.gemini/antigravity/brain/323e4995-7037-4a28-86f0-b5ff4553147d/.user_uploaded/media_1797924626625_b6309f21.jpg`  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Database Inspected (Read-Only):** Local PostgreSQL `fpc_management_dev` (`localhost:5432`)

> [!IMPORTANT]
> **Strict Scope Notice:** This document is strictly an investigation and implementation plan. No frontend source files, backend source files, database records, migrations, API contracts, packages, or authorization policies have been modified. Implementation must not start until explicit approval and resolution of the business decisions in [Section 21](#21-risks-and-unresolved-business-decisions).

---

## 1. Executive Summary

### Goal
Upgrade the existing **Farmer Products Inventory** screen at `/fpc/inventory/farmer-products` (`InventoryItemsPage.tsx`) so that it matches the supplied reference screenshot accurately while integrating end-to-end with the existing React 19 / RTK Query frontend, ASP.NET Core (.NET 10) backend, and PostgreSQL (`fpc_management_dev`) database.

### Legend Used Throughout This Plan
- **CONFIRMED** — Directly verified in live source files, EF Core configurations, or read-only PostgreSQL catalog queries.
- **PROPOSED** — Recommended target architecture/changes awaiting explicit user approval.
- **GAP** — Missing or mismatched functionality between the reference screenshot and the current implementation.
- **DECISION** — Unresolved business rule or architectural ambiguity requiring user confirmation before coding.
- **ASSUMPTION** — Working assumption explicitly called out and linked to a decision where relevant.

### Key Architectural Findings (CONFIRMED)
1. **The Inventory module already exists** with active, uncommitted work from the recently completed Commodity Inventory implementation (migrations `20261221122300_AddInventoryModule` and `20261222061019_AddCommodityInventorySettings` are already applied in `fpc_management_dev`). All existing uncommitted changes must be preserved.
2. **Authoritative stock source is already established** (`docs/commodity-inventory-scope.md`):
   - `inventory_stock_balances` (`stock_domain = 'Input'`) for on-hand and reserved quantities per `(fpc_id, store_id, stock_domain, item_ref_id, unit)`.
   - `inventory_stock_ledger` (`stock_domain = 'Input'`) for immutable movement history and daily IN/OUT counts.
   - `stock_reservations` for active reservations (currently Produce-focused in `GetOverviewAsync`).
   - `store_input_batches` (already tracks `original_unit_cost` maintained as a weighted average purchase cost exclusive of GST during Goods Receipt in `GoodsReceiptService.cs`).
   - WIP tables `inventory_items`, `inventory_item_stocks`, and `inventory_movements` are retained in the database but are **not** read or written by the Inventory module.
3. **Current `GetItemsAsync` for `FarmerProduct` already joins `inventory_stock_balances` (`StockDomain.Input`) with `input_products` and `fpcs`**, despite the outdated frontend subtitle claiming `"legacy stock balances and reservations"`. However, it hardcodes `ValuationRatePerKg = null`, `StockValue = null`, `ReorderLevelKg = null`, and `IsLowStock = false`, and returns **only** `PagedResult<InventoryItemDto>` without KPI summaries, unit-group breakdowns, supplier names, pending receipts, category/supplier/unit/date-range filters, or stock-status filtering.
4. **`StockMovementModal.tsx` currently supports `StockDomain.Produce` (Commodities) only** — it calls `useGetInventoryCommoditiesQuery` and posts `quantityKg` to `/api/v1/inventory/stock-in`, `/stock-out`, and `/transfers`. Manual stock movements for Farmer Products (`StockDomain.Input`) are not yet supported on the backend or frontend.
5. **All 22 inspected tenant-scoped PostgreSQL tables have both `rls_enabled = true` AND `rls_forced = true`** with `fpc_tenant_isolation_policy` (`FOR ALL`). Only global tables (`commodities`, `commodity_tax_configs`) have RLS disabled, as intended.
6. **Direct conflict with existing test in `InventoryModule.test.tsx`**: `InventoryPageTabs` intentionally renders **5 tabs** (`Overview`, `Godowns`, `Transfers`, `Movements`, `Adjustments`) and an existing test explicitly asserts that `Commodity` and `Farmer products` tabs are **not** rendered. The reference screenshot shows **all 7 pills** (`Overview`, `Commodity`, `Farmer products`, `Godowns`, `Transfers`, `Movements`, `Adjustments`). This requires explicit confirmation ([DEC-01](#21-risks-and-unresolved-business-decisions)).

---

## 2. Reference Screenshot UI Breakdown

Based directly on `media_1797924626625_b6309f21.jpg` (`Farmer Products Inventory`):

| Region | Exact Screenshot Content | Layout / Visual Notes |
|---|---|---|
| **Shell / Breadcrumb** | `Inventory / Farmer Products Inventory` *(sidebar already shows `Inventory` parent with `Commodity` & `Farmer Product` sub-items in live app)* | Do **not** redesign the app shell, sidebar, or header. |
| **Top Sub-Navigation Pills (7)** | `Overview` · `Commodity` · **`Farmer products`** *(active: dark green `#0F4C36` / `var(--color-forest-600)`, white text)* · `Godowns` · `Transfers` · `Movements` · `Adjustments` | Horizontal rounded pill bar (`8px` radius, soft mint inactive `var(--color-forest-100)`). |
| **Page Header** | Eyebrow: `INVENTORY MANAGEMENT`<br>Title: `Farmer Products Inventory`<br>Subtitle: `Manage seeds, fertilisers, pesticides and agricultural equipment.` | Matches existing `.inventory-page-eyebrow`, `.inventory-page-title`, `.inventory-page-subtitle`. |
| **KPI Summary Row (6 cards)** | 1. `Total products` — `12` — `Unit-aware`<br>2. `Low stock` — `2 products` — `Unit-aware`<br>3. `Pending receipts` — `2` — `Unit-aware`<br>4. `Stock IN today` — `120 bags` — `Unit-aware`<br>5. `Stock OUT today` — `35 bags` — `Unit-aware`<br>6. `Inventory value` — `₹4,86,250` — `Unit-aware` | 6-column equal grid (`.inventory-stat-grid--six` already exists in `inventory.css`, responsive to 3 cols ≤1300px, 1 col ≤640px). |
| **Unit-Group Breakdown Row (3 cards)** | 1. `Seeds · kg` / `Only compatible stock` / `Paddy Seed MTU-1010 775 kg`, `Maize Hybrid Seed 59 kg`<br>2. `Inputs · bags` / `Only bagged inputs` / `Urea 401 · Vermicompost 258`, `DAP fertiliser 120 bags`<br>3. `Other units` / `Litres · units · nos · kits · packs` / `Neem pesticide 40 L · Sprayer 45 units`, `Hand weeder 60 · Tarpaulin 80 nos` | 3-column equal grid (`.inventory-insight-grid` already exists in `inventory.css`). Never sums incompatible units together. |
| **Search & Filter Bar** | Single card row containing:<br>• `Search product / SKU` text input (`placeholder="Urea, INP-003..."`)<br>• `Category ▾`<br>• `Godown ▾`<br>• `Status ▾`<br>• `Supplier ▾`<br>• `Unit ▾`<br>• `Date range ▾`<br>• Reset icon button (`↻`, soft mint square/rounded button on right) | White rounded card (`.inventory-filter-row` exists in `inventory.css`; compact single-row alignment needed on desktop). |
| **Register Table Card** | Title: `Farmer products register`<br>Subtitle: `12 products · each unit remains separate`<br>**11 Columns:** `SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` (`View`) | Sample statuses: `Active`, `Low stock`.<br>Sample units: `kg`, `bag`, `litre`, `unit`, `nos`, `kit`, `pack`.<br>Sample categories: `Seeds`, `Fertiliser`, `Soil health`, `Pesticide`, `Equipment`.<br>Note: `Soil health` is **not** in existing `InputProductCategory` enum ([DEC-09](#21-risks-and-unresolved-business-decisions)). |
| **Footer Row Below Table** | Caption: `Filtered results: 12 products. If no products match, clear filters; each ledger keeps its own unit.`<br>Buttons: `Stock movement` (soft mint secondary) · `Supplier receipts` (dark green primary) | Plus server-side pagination control inside/below table card (preserving existing shared `Pagination` component). |

---

## 3. Current Frontend Architecture and Implementation (CONFIRMED)

### Module Layout (`D:\Manoj_Space\projects\FPC\src\features\inventory\`)
| File | Status | Current Responsibility |
|---|---|---|
| `pages/InventoryOverviewPage.tsx` (602 lines) | CONFIRMED | Overview dashboard; renders `InventoryPageTabs` (5 tabs), KPIs, `farmerProductsByUnit` breakdown, trend, godown distribution, recent operations, quick actions. |
| `pages/CommodityInventoryPage.tsx` (1057 lines) | CONFIRMED | Commodity Inventory reference implementation: 7 inner tabs, 6 KPIs (`.inventory-stat-grid--six`), 3 insight panels (`.inventory-insight-grid`), 11-column register, CSV export, `CommoditySettingsModal`, `StockMovementModal`. |
| `pages/InventoryItemsPage.tsx` (396 lines) | CONFIRMED | Current `/fpc/inventory/farmer-products` page. Has consolidated `ItemFiltersState` (`search`, `storeId`, `status`) and `ItemUiState` (`viewItem`, `adjustmentOpen`, `transferOpen`, `historyOpen`). Zero `useEffect`. Uses `useDebouncedValue`, `usePaginationState`, `useGetInventoryItemsQuery`, `useGetStoresQuery`. Lacks KPIs, unit cards, 4 of 6 filters, reset button, reorder/supplier/purchase-value columns, bottom action buttons, and sorting. |
| `components/InventoryPageTabs.tsx` (48 lines) | CONFIRMED | Renders 5 pills: `Overview`, `Godowns`, `Transfers`, `Movements`, `Adjustments`. Intentionally omits `Commodity` and `Farmer products` with comment noting sidebar placement. |
| `components/StockMovementModal.tsx` (320 lines) | CONFIRMED | Modal for `adjust` / `stock-in` / `stock-out` / `transfer`. **Hardcoded to Commodities (`StockDomain.Produce`)**: calls `useGetInventoryCommoditiesQuery` and sends `quantityKg`. |
| `components/MovementHistoryModal.tsx` (83 lines) | CONFIRMED | Read-only modal showing `useGetInventoryMovementsQuery({ pageNumber: 1, pageSize: 50 })` across both Produce and Input domains. |
| `components/MovementDetailsModal.tsx` (58 lines) | CONFIRMED | Read-only detail modal for one `InventoryMovementDto`. |
| `components/CommoditySettingsModal.tsx` | CONFIRMED | Reusable pattern for nullable valuation rate & reorder level editing (`PUT /inventory/commodities/{id}/settings`). |
| `api/inventoryApi.ts` (198 lines) | CONFIRMED | RTK Query endpoints injected into `baseApi`, using `TAG_TYPES.Stock` and `toSortQueryParams`. |
| `types/inventory.types.ts` (239 lines) | CONFIRMED | Exact TypeScript mirrors of backend DTOs (`InventoryItemDto`, `InventoryOverviewDto`, `InventoryCommodityRegisterDto`, `InventoryMovementDto`). |
| `utils/inventoryFormat.ts` (24 lines) | CONFIRMED | `formatInventoryQuantity` (`en-IN`, max 3 decimals), `formatInventoryDateTime` (`en-IN`), `inventoryMovementTone`. |
| `InventoryModule.test.tsx` (285 lines) | CONFIRMED | Vitest + RTL tests asserting sidebar nesting, 5-tab `InventoryPageTabs` (explicitly asserting `Commodity` and `Farmer products` tabs absent!), and Commodity Inventory 7 tabs / 6 KPIs / 11 columns. |

### Shared Assets & Routing Confirmed for Reuse
- **Routes** (`src/roles/fpc-admin/routing/index.tsx`):
  - `inventory` → `<InventoryOverviewPage />` (`PermissionGuard(['inventory:view'])`)
  - `inventory/commodity` → `<CommodityInventoryPage />` (`PermissionGuard(['inventory:view'])`)
  - `inventory/farmer-products` → `<InventoryItemsPage itemType="FarmerProduct" />` (`PermissionGuard(['inventory:view'])`)
  - `stores` → `<StoreManagementPage />` (`RoleGuard(['FpcAdmin'])`)
  - `procurement/purchase-orders` → `<PurchaseOrdersPage />` (`PermissionGuard(['supplier_procurement:view'])`)
  - `procurement/input-catalogue/manage` → `<ManageInputCataloguePage />` (`PermissionGuard(['supplier_procurement:create'])`)
  - `procurement/farmer-orders` → `<FarmerCataloguePage />` (`PermissionGuard(['farmer_sale:view'])`)
- **Sidebar** (`src/shared/layout/navigation.config.ts`): `fpc-inventory-group` already nests `Commodity` and `Farmer Product` under `Inventory`.
- **Styles** (`src/styles/components/inventory.css`, 808 lines): Already defines `.inventory-page`, `.inventory-tabs`, `.inventory-tab`, `.inventory-page-eyebrow/title/subtitle`, `.inventory-stat-grid--six`, `.inventory-insight-grid`, `.inventory-filter-row`, `.inventory-table-card`, `.inventory-table`, `.inventory-status.is-active/.is-inactive/.is-low`, `.inventory-pill-button.is-soft/.is-solid/.is-outline`, `.inventory-detail-list`, and responsive breakpoints (`1300px`, `1100px`, `900px`, `640px`).
- **Shared Components** (`src/shared/components/index.ts`): `Button`, `Input`, `Select`, `Modal`, `Pagination`, `Alert`, `DatePicker`, `EntityLookupSelect`, `Badge`, `StatusBadge`.
- **Supplier Lookup Component**: `src/features/business-partners/components/lookup/SupplierLookupSelect.tsx` — server-side searchable, lazy-loaded supplier selector supporting `variant="directory"` (`GET /api/v1/suppliers/lookup`) with `allowClear`, `clearLabel="All suppliers"`.
- **Shared Hooks**: `useDebouncedValue`, `usePaginationState` (zero `useEffect`, synchronous reset to page 1).
- **Shared Utilities**: `formatIndianCurrency` (`src/shared/utils/money.ts`, supports `{ stripZeroDecimals: true }` for `₹4,86,250`-style display).
- **Procurement Constants** (`src/features/supplier-procurement/constants/catalogueCategories.ts`):
  - `INPUT_PRODUCT_CATEGORIES` / `INPUT_CATEGORY_LABELS`: `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs` (`"Farming Inputs"`).
  - `INPUT_UNITS`: `['kg', 'bag', 'litre', 'unit', 'nos', 'kit', 'pack']` — **exact 1:1 match** with all 7 units in the reference screenshot.

---

## 4. Current Backend Architecture and Implementation (CONFIRMED)

### Layering & Key Files
- **Controller:** `src/Fpc.Api/Controllers/V1/InventoryController.cs` (`[Route("api/v1/inventory")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`)
  - Read endpoints (`GET overview`, `GET commodities`, `GET commodities/export`, `GET items`, `GET movements`): `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]` (read-only for `TsfAdmin`, tenant-scoped for `FpcAdmin`).
  - Write endpoints (`PUT commodities/{commodityId:guid}/settings`, `POST stock-in`, `POST stock-out`, `POST transfers`): `[RequirePermission(Permissions.Inventory.Update)]` (no `[AllowCrossTenant]`; `InventoryService.ResolveTargetFpcIdForWrite()` rejects `TsfAdmin` with `ForbiddenException`).
- **Application Contracts:**
  - `src/Fpc.Application/Features/Inventory/IInventoryService.cs`
  - `src/Fpc.Application/Features/Inventory/InventoryDtos.cs`
  - `src/Fpc.Application/Features/SharedEngines/SharedEngineContracts.cs` (`IStockPostingService`: `PostInwardAsync`, `PostOutwardAsync`, `PostReversalAsync`, `PostTransferAsync`; `INumberSequenceService`)
- **Domain Entities:**
  - `src/Fpc.Domain/Entities/InventoryEntities.cs` (`InventoryCommoditySetting`, plus WIP `InventoryItem`, `InventoryItemStock`, `InventoryMovement`)
  - `src/Fpc.Domain/Entities/SharedFoundationEntities.cs` (`InventoryStockBalance`, `InventoryStockLedger`)
  - `src/Fpc.Domain/Entities/SupplierProcurementEntities.cs` (`InputProduct`, `InputProductSupplier`, `InputProductBatch`, `PurchaseOrder`, `PurchaseOrderLine`, `GoodsReceipt`, `GoodsReceiptLine`, `GoodsReceiptLineBatch`)
  - `src/Fpc.Domain/Entities/FarmerPurchaseSupportEntities.cs` (`StoreInputBatch` — incl. `OriginalUnitCost`! — `StoreInputBatchLedger`, `InputProductFarmerPrice`, `FarmerPurchaseLineBatchAllocation`)
  - `src/Fpc.Domain/Enums/SupplierProcurementEnums.cs` (`PurchaseOrderStatus`: `PendingDelivery`, `PartiallyReceived`, `Received`, `Cancelled`; `InputProductCategory`: `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`)
- **Infrastructure Implementation:**
  - `src/Fpc.Infrastructure/Features/Inventory/InventoryService.cs` (1827 lines)
  - `src/Fpc.Infrastructure/Features/SharedEngines/SharedEngineServices.cs` (`StockPostingService`)
  - `src/Fpc.Infrastructure/Features/SupplierProcurement/GoodsReceiptService.cs` — **CONFIRMED**: maintains `StoreInputBatch.OriginalUnitCost` as weighted average unit cost (exclusive of GST, from PO line) on inward receipt (lines 427–473) and posts `InventoryStockLedger` via `_stockPostingService.PostInwardAsync(...)` (`StockDomain.Input`, `ReferenceType = "GOODS_RECEIPT"`).
  - `src/Fpc.Infrastructure/Features/FarmerPurchases/FarmerPurchaseService.Workflows.cs` — **CONFIRMED**: calls `_stockPosting.PostOutwardAsync` and `_stockPosting.PostReversalAsync` for `StockDomain.Input`.
  - `src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs` & `PurchaseOrderService.cs` — **CONFIRMED**: use centralized `SortProfile<T>` + `ToPagedResultAsync(...)`.
  - **Note on `InventoryService.cs`:** Uses raw parameterized SQL CTEs for `GetCommoditiesAsync` and manual `switch` sorting for `GetItemsAsync` and `GetMovementsAsync` (not `SortProfile<T>`). Both validate allowed sort fields and throw `ValidationException` on invalid values.

### Exact Behavior of Current `InventoryService.GetItemsAsync` (`FarmerProduct`)
Lines 868–938 of `InventoryService.cs`:
1. Queries `inventory_stock_balances` filtered by `StockDomain == StockDomain.Input`, optional `scopeFpcId`, optional `filter.StoreId`.
2. Groups by `(FpcId, ItemRefId, Unit)` summing `OnHandQuantity` and `ReservedQuantity`.
3. Inner-joins `input_products` and `fpcs` (**Note:** products with zero rows in `inventory_stock_balances` are currently excluded — only products that have balance rows appear!).
4. Filters only by `Search` (name/SKU) and `IsActive`.
5. Maps `ValuationRatePerKg = null`, `StockValue = null`, `ReorderLevelKg = null`, `IsLowStock = false`, `IsOutOfStock = row.OnHand <= 0m`.
6. Calls `PopulateItemStocksAsync` to attach godown breakdown (`Stocks[]`).
7. **Does not** return `Supplier`, `PendingReceipts`, `PurchaseValue`, `ReorderLevel`, `StockInToday`, `StockOutToday`, `TotalInventoryValue`, `LowStockCount`, or `FarmerProductsByUnit`.

### Exact Behavior of Current `InventoryService.GetOverviewAsync` for Input Metrics
- Computes `farmerByUnit` grouping `input_stock_balances` into buckets: `"KG"`, `"BAGS"`, `"OTHER UNITS"` (lines 289–317). **Reusable bucket helper!**
- Computes `farmerStockInToday` and `farmerStockOutToday` from `inventory_stock_ledger` (`StockDomain == Input`) for Indian today (`Asia/Kolkata`) — **note:** sums `EnteredQuantity` across potentially mixed units into a single decimal while reporting `FarmerProductUnit = distinctInputUnitList.Count == 1 ? distinctInputUnitList[0] : "units"` (lines 361–375, 448).
- Hardcodes `LowStockFarmerProductCount = 0`, `FarmerProductLowStockConfigured = false`, `FarmerProductInventoryValue = null` (lines 435–436, 444).
- Does **not** filter out `ReferenceType == "MANUAL_TRANSFER"` when computing `inputTodayRows` (unlike produce `trendQuery` at line 323!).

---

## 5. Existing PostgreSQL Schema Analysis (CONFIRMED — Read-Only Inspection)

Inspected directly against `fpc_management_dev` (`localhost:5432`, user `fpc_app_user`). Latest applied migrations:
- `20261222061019_AddCommodityInventorySettings`
- `20261221122300_AddInventoryModule`
- `20261221111212_AddStoreCodeSequenceTable`
- `20261220160603_PurchaseAuditFixesAndExpiredWriteOffs`

| Table | Purpose | Key Columns & Relationships | RLS (Enabled / Forced) | Current Usage & Gaps for Farmer Products |
|---|---|---|---|---|
| `inventory_stock_balances` | **Authoritative stock balance** per `(fpc_id, store_id, stock_domain, item_ref_id, unit)` | `on_hand_quantity`, `reserved_quantity`; FK → `stores`, `commodities`; unique `uq_inventory_stock_balances_key`; covering idx `ix_inventory_stock_balances_fpc_domain_item` | `t / t` | Active source for `StockDomain.Input`. No reorder/cost columns. |
| `inventory_stock_ledger` | **Authoritative immutable movement ledger** | `stock_domain`, `item_ref_id`, `commodity_id`, `unit`, `entered_quantity`, `entered_unit`, `base_quantity_kg`, `movement_type`, `reference_type`, `reference_id`, `reference_number`, `remarks`, `posted_at_utc`; covering idx `ix_inventory_stock_ledger_fpc_domain_posted` | `t / t` | Active source for daily IN/OUT & history. Should exclude `MANUAL_TRANSFER` from daily IN/OUT totals once Input transfers exist. |
| `input_products` | FPC-scoped Farmer Product master | `id`, `fpc_id`, `commodity_id`, `name`, `category`, `pack_description`, `unit`, `sku` (auto-gen `INP-YYYY-####`), `is_active`, `is_batch_tracked`, `is_expiry_tracked`, `is_manufacturing_date_tracked`, `farmer_approval_status`, `created_at_utc`, `last_modified_at_utc`, `is_deleted` | `t / t` | **Gap:** No `reorder_level` column; no `valuation_rate` column. |
| `input_product_suppliers` | Product ↔ Supplier offers (M:N) | `fpc_id`, `input_product_id`, `supplier_id`, `supplier_sku`, `unit_price` (`numeric(18,4)`), `is_preferred` | `t / t` | Supports multiple suppliers per product (`is_preferred` boolean; **no DB unique partial constraint** guaranteeing at most 1 preferred supplier per product!). |
| `store_input_batches` | Store-level input batch & **cost** ledger | 26 cols incl. `fpc_id`, `store_id`, `input_product_id`, `commodity_id`, `unit`, `supplier_id`, `batch_number`, `expiry_date`, `manufacturing_date`, `received_quantity`, `issued_quantity`, `returned_saleable_quantity`, `remaining_quantity`, **`original_unit_cost`** (`numeric`), `source_goods_receipt_id`, `is_active` | `t / t` | **Key asset:** `original_unit_cost` holds weighted-avg purchase unit cost (excl. GST) from GRN/PO line! Nullable for legacy/non-GRN rows. Indexes include `ix_store_input_batches_lookup`, `ix_store_input_batches_supplier`. |
| `store_input_batch_ledger` | Append-only batch movement trail | `store_input_batch_id`, `movement_type`, `quantity`, `remaining_quantity_after`, `posted_at_utc` | `t / t` | Batch-level audit trail (useful in product `View` detail modal/drawer if batch breakdown is desired). |
| `purchase_orders` | Supplier PO headers | `fpc_id`, `po_number`, `supplier_id`, `supplier_name_snapshot`, `store_id`, `order_date`, `expected_delivery_date`, `status` (`PendingDelivery`, `PartiallyReceived`, `Received`, `Cancelled`), `subtotal_amount`, `gst_amount`, `grand_total_amount` | `t / t` | **Key asset for `Pending receipts` KPI**: count of POs where `status IN ('PendingDelivery', 'PartiallyReceived')` (pending business decision [DEC-02](#21-risks-and-unresolved-business-decisions)). Indexed on `(fpc_id, status, order_date)`. |
| `purchase_order_lines` | Supplier PO line items | `purchase_order_id`, `input_product_id`, `commodity_id`, `quantity`, `received_quantity`, `accepted_quantity`, `rejected_quantity`, `unit_price`, `unit` | `t / t` | Useful if `Pending receipts` counts unreceived PO lines or for `last PO unit_price` fallback. |
| `goods_receipts` / `goods_receipt_lines` / `goods_receipt_line_batches` | GRN headers, lines & batch QC | `purchase_order_id`, `supplier_id`, `store_id`, `delivery_challan_number`, `inspection_status` (`PendingInspection`, `Completed`, `PartiallyAccepted`), `received_at_utc` | `t / t` | Target workflow for the `Supplier receipts` button. |
| `inventory_commodity_settings` | Per-FPC Commodity valuation & reorder | `fpc_id`, `commodity_id`, `valuation_rate_per_kg`, `reorder_level_kg` | `t / t` | Reference pattern for proposed `inventory_farmer_product_settings` (if [DEC-04](#21-risks-and-unresolved-business-decisions) chooses separate settings table). |
| `input_product_farmer_prices` | Farmer selling price (GST-inclusive) | `fpc_id`, `input_product_id`, `store_id`, `effective_inclusive_price` | `t / t` | **DO NOT USE** for Inventory `Purchase value` — that is farmer selling price, not purchase cost! |
| `suppliers` / `business_partners` | Supplier master & legal identity | Linked via `input_product_suppliers.supplier_id`, `purchase_orders.supplier_id`, `store_input_batches.supplier_id` | `t / t` | Authoritative source for Supplier filter dropdown and table `Supplier` column. |
| `stores` | FPC Godowns / Warehouses | `id`, `fpc_id`, `store_name`, `store_code`, `status` | `t / t` | Authoritative source for Godown filter dropdown and stock breakdown. |
| `stock_reservations` | Active stock reservations | `stock_domain`, `status` | `t / t` | Currently used by Produce sales; `inventory_stock_balances.reserved_quantity` stores the aggregated reserved figure per balance row. |
| `commodities` / `commodity_tax_configs` | Global commodity & GST master | Global shared catalog | `f / f` | Intentionally global (no RLS). Referenced by `input_products.commodity_id`. |
| `inventory_items` / `inventory_item_stocks` / `inventory_movements` | Legacy/WIP tables | Retained untouched from earlier migration | `t / t` | **Unused by Inventory module** (`docs/commodity-inventory-scope.md`). Do not read or write. |
| `store_inventory_summaries` | Per-store summary snapshot | `store_id`, `total_skus`, `low_stock_count` | `t / t` | Used by Store Management delete-guard/summary; not authoritative for Farmer Products register. |

---

## 6. Existing APIs and Services Available for Reuse (CONFIRMED)

| Endpoint / Service | Auth / Permission | Reuse Role |
|---|---|---|
| `GET /api/v1/inventory/items?itemType=FarmerProduct` | `inventory:view` + `[AllowCrossTenant]` | Existing endpoint (keep backward-compatible or add dedicated `GET /api/v1/inventory/farmer-products` register endpoint matching `GET /api/v1/inventory/commodities` pattern — see [Section 16](#16-api-changes-and-requestresponse-contracts)). |
| `GET /api/v1/inventory/overview` | `inventory:view` + `[AllowCrossTenant]` | Already returns `farmerProductsByUnit`, `farmerStockInToday`, `farmerStockOutToday`, `totalFarmerProducts`. Can share helper logic with new Farmer Products register summary. |
| `GET /api/v1/inventory/movements` | `inventory:view` + `[AllowCrossTenant]` | Already filters by `itemType=FarmerProduct`, `itemId`, `storeId`, `movementType`, `search`, `sortBy`. Directly reused by `MovementHistoryModal` & per-product movement history! |
| `GET /api/v1/stores` (`useGetStoresQuery`) | `store:view` (via `FpcAdmin`) | Populates `Godown ▾` dropdown filter. |
| `GET /api/v1/suppliers/lookup` (`SupplierLookupSelect variant="directory"`) | `supplier:view` | Populates `Supplier ▾` server-side searchable infinite-scroll filter. |
| `GET /api/v1/supplier-procurement/purchase-orders` | `supplier_procurement:view` | Destination workflow for `Supplier receipts` button (`/fpc/procurement/purchase-orders`). |
| `GET /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | `supplier_procurement:view` | Existing per-PO receipt history. |
| `IStockPostingService` (`PostInwardAsync`, `PostOutwardAsync`, `PostTransferAsync`) | Internal service | **Must be reused** for any manual Input stock movement/transfer so `inventory_stock_balances` and `inventory_stock_ledger` stay atomic and idempotent. |
| `INumberSequenceService` | Internal service | Already generates `STIN`, `STOUT`, `TRF` sequence numbers for `InventoryService`. |
| `SortProfile<T>` / `ToPagedResultAsync` | Internal helper | Existing centralized sorting & pagination infrastructure in `Fpc.Application/Common/Pagination/`. |
| `formatIndianCurrency` & `formatInventoryQuantity` | Frontend utils | INR formatting (`₹4,86,250`) and `en-IN` quantity formatting (max 3 decimals). |

---

## 7. UI-to-API-to-Database Mapping (10-Part End-to-End Map)

| # | UI Element | User Action | State / Filter | Frontend Component | API Endpoint | Backend Controller / Service | DB Tables & Columns | Response Fields | Display Format & Edge Cases |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Top 7 Sub-Nav Pills** | Click pill | Route or modal state | `InventoryPageTabs` | None (navigation/modal) | N/A | N/A | N/A | `Overview`→`/fpc/inventory`, `Commodity`→`/fpc/inventory/commodity`, `Farmer products`→active, `Godowns`→`/fpc/stores`, `Transfers`/`Movements`/`Adjustments`→modals. *(See [DEC-01](#21-risks-and-unresolved-business-decisions))* |
| 2 | **KPI: Total products** | View (updates on filter) | `filters` | `InventoryStatCard` | `GET /api/v1/inventory/farmer-products` | `InventoryController` → `InventoryService` | `inventory_stock_balances` (`Input`) + `input_products` | `summary.totalProducts` | Integer (`12`), hint `Unit-aware`. Zero → `0`. |
| 3 | **KPI: Low stock** | View (click optionally filters `status=LowStock`) | `filters.stockStatus` | `InventoryStatCard` | Same | Same | `inventory_stock_balances` + `inventory_farmer_product_settings.reorder_level` *(proposed)* | `summary.lowStockCount`, `summary.reorderConfiguredCount`, `summary.reorderNotConfiguredCount` | `2 products` or `Not configured` if 0 products have reorder set (never fake `0`). |
| 4 | **KPI: Pending receipts** | View (click optionally navigates to POs) | `filters.storeId`, `filters.supplierId` | `InventoryStatCard` | Same | Same | `purchase_orders` (`status IN ('PendingDelivery','PartiallyReceived')`) *(per [DEC-02](#21-risks-and-unresolved-business-decisions))* | `summary.pendingReceiptsCount` | Integer (`2`), hint `Unit-aware`. Respects active `storeId`/`supplierId` if selected. |
| 5 | **KPI: Stock IN today** | View | `filters.storeId` | `InventoryStatCard` | Same | Same | `inventory_stock_ledger` (`stock_domain='Input'`, IST today, excl. `MANUAL_TRANSFER`) | `summary.stockInTodayByUnit[]` | Single unit → `120 bags`; mixed units → dominant/multi-unit caption or modal breakdown (per [DEC-03](#21-risks-and-unresolved-business-decisions)). |
| 6 | **KPI: Stock OUT today** | View | `filters.storeId` | `InventoryStatCard` | Same | Same | `inventory_stock_ledger` (`stock_domain='Input'`, IST today, `movement_type='Outward'`, excl. `MANUAL_TRANSFER`) | `summary.stockOutTodayByUnit[]` | Same unit-honesty rule as Stock IN today. |
| 7 | **KPI: Inventory value** | View | `filters` | `InventoryStatCard` | Same | Same | `store_input_batches` (`remaining_quantity * original_unit_cost`) + optional `inventory_farmer_product_settings.valuation_rate` *(per [DEC-04](#21-risks-and-unresolved-business-decisions))* | `summary.totalInventoryValue`, `summary.valuationPartial`, `summary.unconfiguredValuationCount` | `formatIndianCurrency(val, { stripZeroDecimals: true })` → `₹4,86,250`. If none configured → `Not configured`; if partial → shows value + `Partial` hint. |
| 8 | **3 Unit-Group Cards** (`Seeds · kg`, `Inputs · bags`, `Other units`) | View | `filters` | `FarmerProductUnitCards` | Same | Same | `inventory_stock_balances` (`Input`) grouped by unit bucket (`KG`, `BAGS`, `OTHER UNITS`) + `input_products.name` | `unitGroups[]` | Never adds incompatible units across buckets. Shows top product quantities (e.g., `Paddy Seed MTU-1010 775 kg`) + `No stock` empty state. |
| 9 | **Search input** | Type text (debounced 300ms) | `filters.search` | `Input` (inside filter bar) | Same (`?search=...`) | Same | `input_products.name`, `input_products.sku` (`ILIKE` / `lower() LIKE`) | Filtered `items[]`, `totalCount` | Resets to page 1. Placeholder: `Urea, INP-003...`. |
| 10 | **6 Filter dropdowns + Reset (`↻`)** | Select option / click Reset | `filters.{category, storeId, stockStatus, supplierId, unit, dateFrom, dateTo}` | `Select`, `SupplierLookupSelect`, `DatePicker` (range) | Same | Same | `input_products.category`, `inventory_stock_balances.store_id`, `input_products.unit`, `input_product_suppliers.supplier_id`, `inventory_stock_ledger.posted_at_utc` | Filtered `items[]`, `summary`, `unitGroups` | Reset clears all filters & resets page to 1. Date range semantics confirmed in [DEC-06](#21-risks-and-unresolved-business-decisions). |
| 11 | **11-Column Register Table** | Sort / paginate / click `View` | `paginationParams` + `ui.viewProductId` | `FarmerProductsTable` | Same | Same | `input_products`, `inventory_stock_balances`, `store_input_batches`, `input_product_suppliers`, `suppliers`, `inventory_farmer_product_settings` | `items[]` (see Section 16) | Columns: `SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` (`View`). Null values display `—` or `Not configured`. |
| 12 | **Row Action: `View`** | Click `View` | `ui.selectedProduct` | `FarmerProductDetailModal` | `GET /api/v1/inventory/farmer-products/{inputProductId}` *(proposed)* + `GET /api/v1/inventory/movements?itemType=FarmerProduct&itemId=...` | `InventoryController` → `InventoryService` | `input_products`, `inventory_stock_balances`, `stores`, `store_input_batches`, `input_product_suppliers`, `inventory_stock_ledger` | Product metadata, godown stock breakdown, batch/cost list, suppliers, recent movements, optional reorder/valuation edit *(per [DEC-07](#21-risks-and-unresolved-business-decisions))* | Read-only for users without `inventory:update` and for `TsfAdmin`. |
| 13 | **Footer Caption + 2 Action Buttons** | Click `Stock movement` or `Supplier receipts` | `ui.stockModalOpen` or route navigate | Footer action bar | `Stock movement`: opens `StockMovementModal` (`stockDomain='Input'`); `Supplier receipts`: navigates to `/fpc/procurement/purchase-orders` | `POST /api/v1/inventory/stock-in` / `stock-out` / `transfers` *(extended for Input)* or PO page | `inventory_stock_balances`, `inventory_stock_ledger` (via `IStockPostingService`) | `InventoryMovementDto` or PO list | `Stock movement` disabled/hidden if user lacks `inventory:update` or is `TsfAdmin`. `Supplier receipts` hidden/disabled if user lacks `supplier_procurement:view`. |

---

## 8. Identified Implementation Gaps

| Gap ID | Area | Current State (CONFIRMED) | Required by Screenshot / Architecture | Severity |
|---|---|---|---|---|
| **GAP-01** | **KPI Cards (6)** | `InventoryItemsPage.tsx` has **0** KPI cards. | 6 unit-aware cards: `Total products`, `Low stock`, `Pending receipts`, `Stock IN today`, `Stock OUT today`, `Inventory value`. | High |
| **GAP-02** | **Unit-Group Breakdown Cards (3)** | Not rendered on `InventoryItemsPage.tsx` (only on `InventoryOverviewPage.tsx`). | 3 cards: `Seeds · kg`, `Inputs · bags`, `Other units`. | High |
| **GAP-03** | **Filter Bar** | Only 3 controls (`Search`, `Godown`, `Status`) + `Refresh` button. | `Search product / SKU` + 6 dropdowns (`Category`, `Godown`, `Status`, `Supplier`, `Unit`, `Date range`) + Reset icon button (`↻`). | High |
| **GAP-04** | **Table Columns & Labels** | `Code`, `Item`, `Category`, `Godown`, `On hand`, `Reserved`, `Available`, `Valuation rate`, `Stock value`, `Status`, `Actions`. | `SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` (`View`). Title `Farmer products register` + subtitle `N products · each unit remains separate`. | High |
| **GAP-05** | **Reorder Level & Low Stock** | `GetItemsAsync` hardcodes `ReorderLevelKg = null`, `IsLowStock = false`; no reorder column exists on `input_products` or a settings table. | Per-product reorder threshold (in the product's own unit, NOT `_kg`!) driving `Reorder` column, `Low stock` KPI, and `Low stock` status pill/filter. | High |
| **GAP-06** | **Purchase Value Valuation** | `GetItemsAsync` hardcodes `StockValue = null`; `GetOverviewAsync` hardcodes `FarmerProductInventoryValue = null`. | Must compute from authoritative purchase cost (`store_input_batches.original_unit_cost`) and/or nullable configured fallback rate — never from `input_product_farmer_prices` (selling price). | High |
| **GAP-07** | **Supplier Column & Filter** | `InventoryItemDto` has no supplier info; `GetItemsAsync` does not join `input_product_suppliers` / `suppliers`. | `Supplier` column and `Supplier ▾` filter dropdown (server-side lookup via `SupplierLookupSelect`). | High |
| **GAP-08** | **Pending Receipts KPI** | Not returned by any Inventory endpoint. | Count of pending supplier POs / unreceived GRNs (see [DEC-02](#21-risks-and-unresolved-business-decisions)). | Medium |
| **GAP-09** | **Input Stock Movement (Manual IN/OUT/Transfer)** | `StockMovementModal.tsx` and backend `PostStockIn/Out/TransferAsync` are **Produce-only** (`StockDomain.Produce`, `quantityKg`). | Footer button `Stock movement` must allow Input stock IN/OUT/Transfer safely via `IStockPostingService` with unit-aware quantity — **or** show read-only Input movements modal if manual Input adjustments are disallowed ([DEC-08](#21-risks-and-unresolved-business-decisions)). | High |
| **GAP-10** | **Daily Input IN/OUT Unit Safety** | `GetOverviewAsync` sums `EnteredQuantity` across mixed Input units and doesn't exclude `MANUAL_TRANSFER`. | Must return unit-grouped daily IN/OUT totals and exclude internal godown transfers. | Medium |
| **GAP-11** | **Footer Caption & Action Buttons** | Absent on `InventoryItemsPage.tsx`. | Caption (`Filtered results: N products...`) + `Stock movement` (soft mint) + `Supplier receipts` (dark green). | Medium |
| **GAP-12** | **Top 7 Sub-Nav Pills** | `InventoryPageTabs` renders 5 pills (tested by `InventoryModule.test.tsx`). | Screenshot shows 7 pills including `Commodity` & `Farmer products` active pill. Needs [DEC-01](#21-risks-and-unresolved-business-decisions). | Medium |
| **GAP-13** | **Outdated Subtitle** | Says `"Read-only farmer product stock backed by legacy stock balances and reservations."` | Screenshot: `"Manage seeds, fertilisers, pesticides and agricultural equipment."` | Low |
| **GAP-14** | **Category Taxonomy Mismatch** | `InputProductCategory` has 6 values (`Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`). | Screenshot displays `Soil health` (Vermicompost, Organic Compost). Needs [DEC-09](#21-risks-and-unresolved-business-decisions). | Low |
| **GAP-15** | **Server-Side Sorting** | `InventoryItemsPage.tsx` does not pass `sortBy`/`sortDirection` or render sortable column headers; `GetItemsAsync` lacks sort keys for `available`, `reserved`, `purchaseValue`, `reorder`, `supplier`, `status`. | Add sortable headers backed by `usePaginationState` + backend allowlisted sort expressions. | Medium |
| **GAP-16** | **Products With Zero Stock Rows** | `GetItemsAsync` inner-joins `inventory_stock_balances`, so newly created active `input_products` with 0 stock never appear. | Clarify in [DEC-10](#21-risks-and-unresolved-business-decisions) whether zero-stock catalog products should appear with `0` Available / `Out of stock`. | Medium |

---

## 9. Proposed Frontend Architecture (PROPOSED)

### Principles (Strict Compliance)
- **Zero `useEffect`**: All data fetching via RTK Query; debouncing via `useDebouncedValue`; derived values via `useMemo`; page reset synchronously inside filter/sort handlers (`usePaginationState`).
- **Consolidated state objects**: Keep a **single** `filters` state object (`FarmerProductFiltersState`) and a **single** `ui` state object (`FarmerProductUiState`) — matching `CommodityInventoryPage.tsx` and `InventoryItemsPage.tsx`.
- **Centralized styles only**: Add minimal new classes directly to `src/styles/components/inventory.css` using existing CSS variables (`--color-forest-*`, `--color-primary`, `--color-secondary`, `--color-default`, `--color-border-subtle`, `--color-warning-soft`, `--color-success-soft`). Do **not** create a new CSS folder or duplicate styles.
- **Reuse existing components**: Reuse `InventoryPageTabs` (per [DEC-01](#21-risks-and-unresolved-business-decisions)), `Input`, `Select`, `DatePicker`, `SupplierLookupSelect`, `Pagination`, `Modal`, `Button`, `MovementHistoryModal`, `StockMovementModal`, `formatIndianCurrency`, `formatInventoryQuantity`.
- **Modularity**: Split UI into focused, small components inside `src/features/inventory/components/farmer-products/` so `FarmerProductsInventoryPage` (or upgraded `InventoryItemsPage`) stays readable and maintainable.

### Component Tree
```text
InventoryItemsPage (when itemType === 'FarmerProduct' → delegates to FarmerProductsInventoryPage)
├── InventoryPageTabs (7 pills per DEC-01, activeKey="farmer-products")
├── Page Header (eyebrow + title + subtitle)
├── FarmerProductKpiGrid (6 cards using .inventory-stat-grid--six)
├── FarmerProductUnitCards (3 unit-group cards using .inventory-insight-grid)
├── FarmerProductFilterBar (.inventory-filter-row: search + 6 filters + reset icon button)
├── FarmerProductsTableCard
│   ├── Header ("Farmer products register" + "N products · each unit remains separate")
│   ├── 11-column sortable table (SKU, Product, Category, Available, Reserved, Unit, Purchase value, Reorder, Supplier, Status, Actions)
│   └── Pagination (shared Pagination component)
├── Footer Bar (filtered count caption + "Stock movement" + "Supplier receipts")
├── FarmerProductDetailModal (opened on "View"; godown stock, batches/costs, suppliers, recent movements, optional reorder/rate editor)
├── FarmerProductSettingsModal (optional if DEC-07 allows inline/modal reorder & valuation rate editing)
├── StockMovementModal (extended with optional stockDomain='Input' mode if DEC-08 allows manual Input movements)
└── MovementHistoryModal (scoped option for itemType='FarmerProduct')
```

### Consolidated State Shape
```ts
interface FarmerProductFiltersState {
  search: string;
  category: '' | InputProductCategory;
  storeId: string;
  stockStatus: '' | 'Active' | 'LowStock' | 'OutOfStock' | 'Inactive' | 'ReorderNotConfigured';
  supplierId: string;
  selectedSupplierFallback: EntityLookupOption<SupplierLookupResultItem> | null;
  unit: string;
  dateFrom: string; // YYYY-MM-DD
  dateTo: string;   // YYYY-MM-DD
}

interface FarmerProductUiState {
  selectedProductId: string | null;
  settingsProduct: InventoryFarmerProductRowDto | null;
  stockModalMode: StockMovementMode | null;
  historyOpen: boolean;
  error: string | null;
}
```

### Unit-Group Bucketing Rule (Mirrors Backend `InventoryService.cs` lines 289–295)
1. **Card 1 — `Seeds · kg`**: `unit` normalized in `{"KG", "KGS", "KILOGRAM", "KILOGRAMS"}` (hint: `Only compatible stock`).
2. **Card 2 — `Inputs · bags`**: `unit` normalized in `{"BAG", "BAGS"}` (hint: `Only bagged inputs`).
3. **Card 3 — `Other units`**: All other units (`litre`, `unit`, `nos`, `kit`, `pack`, etc.; hint: `Litres · units · nos · kits · packs`).
*(Never sum quantities across incompatible units.)*

---

## 10. Proposed Backend Architecture (PROPOSED)

### Clean Architecture Alignment
- **Thin Controller** (`InventoryController.cs`): Only binds query/body params, applies `[RequirePermission(...)]` / `[AllowCrossTenant]`, passes `CancellationToken ct`, and returns `Success(...)`.
- **Application Layer** (`Fpc.Application/Features/Inventory/`):
  - New DTOs in `InventoryDtos.cs` (or new `FarmerProductInventoryDtos.cs` to keep files cohesive).
  - Extend `IInventoryService` with:
    - `GetFarmerProductsAsync(InventoryFarmerProductFilterRequest filter, CancellationToken ct)`
    - `GetFarmerProductDetailAsync(Guid inputProductId, Guid? storeId, Guid? fpcId, CancellationToken ct)`
    - *(Conditional on DEC-04 / DEC-07)* `UpdateFarmerProductSettingsAsync(Guid inputProductId, UpdateFarmerProductSettingsRequest request, CancellationToken ct)`
    - *(Conditional on DEC-08)* Extend `PostStockInAsync` / `PostStockOutAsync` / `PostTransferAsync` (or add dedicated Input endpoints) to accept `StockDomain.Input` + `InputProductId` + `Unit` while calling the existing `IStockPostingService`!
- **Infrastructure Layer** (`Fpc.Infrastructure/Features/Inventory/`):
  - Extract a partial class `InventoryService.FarmerProducts.cs` (so `InventoryService.cs`, already 1827 lines, does not bloat further!).
  - Follow the **exact same single-query CTE pattern** proven in `BuildCommodityRegisterSql` (parameterized `DbCommand`, **zero** SQL string interpolation of user inputs, **zero** N+1 queries) **or** a single EF Core projection query — parameterized CTE is strongly recommended here because `summary`, `unitGroups`, `pendingReceipts`, and paged `items` require multi-table conditional aggregation across `inventory_stock_balances`, `store_input_batches`, `input_product_suppliers`, `purchase_orders`, and `inventory_stock_ledger`.
  - Reuse shared `ResolveScopeFpcIdForRead`, `ResolveTargetFpcIdForWrite`, `IndianDayStartUtc`, `ResolveDescending`, `AddParameters`, and `IStockPostingService`.
  - **Fix minor existing bug in `GetOverviewAsync`**: exclude `ReferenceType == "MANUAL_TRANSFER"` when summing `inputTodayRows` (line 362) so future Input godown transfers do not inflate daily IN/OUT KPIs.

### Purchase Value Calculation Pipeline (Recommended — Pending DEC-04)
For each `(fpc_id, input_product_id, unit)` (filtered by `storeId` if selected):
1. **Primary source (actual batch cost):** From active `store_input_batches` where `remaining_quantity > 0` and `original_unit_cost IS NOT NULL`:
   - `batch_valued_qty = SUM(remaining_quantity)`
   - `batch_value = SUM(remaining_quantity * original_unit_cost)`
   - `weighted_avg_cost = batch_value / batch_valued_qty`
2. **Fallback (only if `batch_value` missing for product or `on_hand > batch_valued_qty`):**
   - Option A *(strict — matches Commodity Inventory policy)*: Report `null` (`"Not configured"`) unless `inventory_farmer_product_settings.valuation_rate` is explicitly set.
   - Option B *(pragmatic)*: Use `inventory_farmer_product_settings.valuation_rate` if set, else `store_input_batches` weighted average cost, else preferred `input_product_suppliers.unit_price` labeled with a cost-basis badge (`Batch cost` / `Manual rate` / `Supplier rate`).
3. **Never** use `input_product_farmer_prices.effective_inclusive_price` (that is the farmer selling price, not purchase value).
4. Always track `valuationPartial` and `unconfiguredValuationCount` in `summary` so partial sums are transparently labeled.

### Supplier Resolution Rule (Pending DEC-05)
For each `input_product_id`:
1. Prefer `input_product_suppliers` row where `is_preferred = true AND is_deleted = false` (ordered deterministically by `last_modified_at_utc DESC NULLS LAST, created_at_utc DESC, id`).
2. Else fallback to the most recent `goods_receipts` / `purchase_orders` supplier for that product.
3. Else fallback to any active `input_product_suppliers` row.
4. Also expose `supplierCount` so UI can display e.g. `IFFCO` or `IFFCO +1` when multiple suppliers exist.

---

## 11. Proposed Database Changes (If Necessary)

> [!NOTE]
> The **read register, 6 KPIs (except Reorder/Low Stock & manual valuation fallback), 3 unit-group cards, supplier column/filter, category/godown/unit/date filters, pending receipts, and batch-cost Purchase value** can all be built with **zero schema changes** using existing tables (`input_products`, `input_product_suppliers`, `store_input_batches`, `inventory_stock_balances`, `inventory_stock_ledger`, `purchase_orders`, `suppliers`, `stores`).

### Optional Additive Migration (Only If DEC-04 Confirms Editable Reorder Level / Manual Valuation Rate)
Mirror `inventory_commodity_settings` (`20261222061019_AddCommodityInventorySettings.cs`) **1:1**:

- **New Table:** `public.inventory_farmer_product_settings`
  - `id uuid PRIMARY KEY`
  - `fpc_id uuid NOT NULL` (FK → `fpcs.id`, `ON DELETE RESTRICT`)
  - `input_product_id uuid NOT NULL` (FK → `input_products.id`, `ON DELETE RESTRICT`)
  - `reorder_level numeric(18,3) NULL` (in product's own unit — **never** named `_kg`!)
  - `valuation_rate numeric(18,2) NULL` (INR per product unit; optional manual fallback when batch cost absent)
  - Audit + soft-delete columns (`created_at_utc`, `created_by_user_id`, `last_modified_at_utc`, `last_modified_by_user_id`, `is_deleted`, `concurrency_token`)
  - **Check Constraint:** `ck_inventory_farmer_product_settings_non_negative`: `(valuation_rate IS NULL OR valuation_rate >= 0) AND (reorder_level IS NULL OR reorder_level >= 0)`
  - **Unique Partial Index:** `ux_inventory_farmer_product_settings_fpc_product` on `(fpc_id, input_product_id) WHERE is_deleted = false`
  - **RLS Policy (Mandatory):** `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, `CREATE POLICY fpc_tenant_isolation_policy ON public.inventory_farmer_product_settings FOR ALL ...` (exact same policy template as `inventory_commodity_settings`).
  - **Down Migration:** `NO FORCE`, drop policy, drop table (fully reversible, zero impact on existing tables).

### Optional Performance / Integrity Indexes (Only After Measuring With `EXPLAIN ANALYZE`)
- Partial unique index on `input_product_suppliers(fpc_id, input_product_id) WHERE is_preferred = true AND is_deleted = false` *(only after auditing local dev data for existing duplicates — prevents ambiguous preferred suppliers)*.
- Composite index on `input_product_suppliers(fpc_id, supplier_id, input_product_id) WHERE is_deleted = false` to accelerate `Supplier ▾` filtering.
- *(Note: `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches`, and `purchase_orders` already have strong covering/composite indexes confirmed in Section 5.)*

---

## 12. Authorization and Tenant Isolation Plan

| Concern | Enforcement Mechanism |
|---|---|
| **Global Auth Gate** | `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` on `InventoryController` (existing). |
| **Read Permission** | `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]` on `GET /api/v1/inventory/farmer-products` and `GET /api/v1/inventory/farmer-products/{inputProductId}` (matches `GET commodities` and `GET items`). |
| **Write Permission** | `[RequirePermission(Permissions.Inventory.Update)]` **without** `[AllowCrossTenant]` on settings update and manual stock operations; `ResolveTargetFpcIdForWrite()` explicitly throws `ForbiddenException` for `TsfAdmin` (read-only). |
| **Frontend Guards** | Route keeps `<PermissionGuard requiredPermissions={['inventory:view']}>`. `Stock movement` and settings edit buttons gated by `useHasPermission('inventory:update')` and non-`TsfAdmin`. `Supplier receipts` button gated by `useHasPermission('supplier_procurement:view')` (or shown disabled with tooltip). |
| **Tenant Isolation & RLS** | Every query scopes by `ResolveScopeFpcIdForRead(filter.FpcId)` (ignores `filter.FpcId` for `FpcAdmin`!) AND runs inside PostgreSQL forced RLS (`fpc_tenant_isolation_policy`) on all 22 tables. Cross-tenant writes are impossible both at service layer and DB layer. |
| **Cross-Tenant Entity Validation** | On detail/settings/movement requests, verify `inputProductId` and `storeId` belong to the resolved `fpcId` before any read/write. |
| **Zero PII Exposure** | Farmer Products Inventory exposes only business names of suppliers/stores/products — no Aadhaar, PAN, phone, email, or bank details. |

---

## 13. Performance Optimization Plan

1. **Server-Side Pagination, Search, Filtering, and Sorting**: Never load all products into Redux/browser memory. Default page size `10` (or `12` / `20`, configurable via existing `Pagination` component).
2. **Single-Pass SQL Aggregation (Zero N+1)**:
   - Execute `summary` + `unitGroups` + paged `rows` via parameterized CTEs (`inventory_stock_balances`, `input_products`, `store_input_batches`, `input_product_suppliers`, `suppliers`, `inventory_farmer_product_settings`).
   - Run `COUNT` / `SUM` KPI aggregations on the server, never on the client.
   - Fetch `godownStocks`, `batches`, and `recentMovements` for the **detail modal only** (lazy on `View` click, not eagerly for every row!).
3. **Debounce Search Input**: Keep `useDebouncedValue(filters.search, 300)` to prevent request storms while typing.
4. **Supplier Lookup Lazy-Loading**: Reuse `SupplierLookupSelect` (paged `20` items per scroll) instead of fetching all suppliers upfront.
5. **Covering Indexes Already Present**:
   - `ix_inventory_stock_balances_fpc_domain_item` includes `(store_id, commodity_id, unit, on_hand_quantity, reserved_quantity)`.
   - `ix_inventory_stock_ledger_fpc_domain_posted` includes `(store_id, item_ref_id, movement_type, base_quantity_kg, entered_quantity, reference_type)`.
   - `ix_purchase_orders_fpc_status_date` covers `PendingDelivery`/`PartiallyReceived` counts.
   - `ix_store_input_batches_lookup` covers batch cost lookups.
6. **Verify Query Plans**: Run `EXPLAIN (ANALYZE, BUFFERS)` on the new register SQL against `fpc_management_dev` during implementation to confirm index scans and <50ms query time.
7. **RTK Query Tag Invalidation**: Provide granular tags `{ type: TAG_TYPES.Stock, id: 'INVENTORY_FARMER_PRODUCTS' }` and invalidate it when goods receipts, farmer purchases, reversals, or manual input movements succeed (`purchaseOrdersApi`, `farmerPurchasesApi`, `inventoryApi`).

---

## 14. Component-Level Implementation Checklist

### Frontend Components
- [ ] `InventoryPageTabs` — *(Conditional on DEC-01)* Support optional 7-tab mode (`showDomainTabs` prop) or update to all 7 pills + update tests.
- [ ] `FarmerProductKpiGrid` — New small component rendering the 6 KPI cards (`Total products`, `Low stock`, `Pending receipts`, `Stock IN today`, `Stock OUT today`, `Inventory value`) with `Unit-aware` hints, loading skeletons, and `Not configured` / `Partial` states.
- [ ] `FarmerProductUnitCards` — New small component rendering the 3 unit-group breakdown cards (`Seeds · kg`, `Inputs · bags`, `Other units`).
- [ ] `FarmerProductFilterBar` — New component housing `Search product / SKU`, `Category`, `Godown`, `Status`, `Supplier` (`SupplierLookupSelect`), `Unit`, `Date range`, and Reset icon button (`↻`).
- [ ] `FarmerProductsTable` — New 11-column sortable table (`SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` → `View`) with loading, empty, and error states.
- [ ] `FarmerProductDetailModal` — Enhanced `View` modal (godown breakdown, supplier offers, active batches & weighted-avg cost, recent movements, optional edit button for reorder/rate).
- [ ] `FarmerProductSettingsModal` — *(Conditional on DEC-07)* Reuses `CommoditySettingsModal` pattern for nullable `reorderLevel` (product unit) & optional `valuationRate`.
- [ ] `StockMovementModal` — *(Conditional on DEC-08)* Extend with `stockDomain?: 'Produce' | 'Input'` so Farmer Product manual Stock IN/OUT/Transfer reuses the same modal safely with unit-aware quantity labels.

---

## 15. File-by-File Implementation Checklist

### Frontend (`D:\Manoj_Space\projects\FPC`)
| Path | Action | Responsibility | Reason |
|---|---|---|---|
| `src/shared/api/endpoints/inventory.endpoints.ts` | Modify | Add `FARMER_PRODUCTS`, `FARMER_PRODUCT_DETAIL(id)`, `FARMER_PRODUCT_SETTINGS(id)` (if approved). | Centralized endpoint registry. |
| `src/features/inventory/types/inventory.types.ts` | Modify | Add `InventoryFarmerProductFilterParams`, `InventoryFarmerProductRowDto`, `InventoryFarmerProductSummaryDto`, `InventoryFarmerProductRegisterDto`, `InventoryFarmerProductDetailDto`, `UpdateInventoryFarmerProductSettingsRequest`. | Exact TypeScript contracts matching backend DTOs. |
| `src/features/inventory/api/inventoryApi.ts` | Modify | Add `getInventoryFarmerProducts`, `getInventoryFarmerProductDetail`, `updateInventoryFarmerProductSettings` (if approved); add `'INVENTORY_FARMER_PRODUCTS'` to `invalidatesInventory`. | RTK Query data layer & cache consistency. |
| `src/features/inventory/components/InventoryPageTabs.tsx` | Modify *(DEC-01)* | Support 7 pills (`Overview`, `Commodity`, `Farmer products`, `Godowns`, `Transfers`, `Movements`, `Adjustments`). | Reference screenshot parity. |
| `src/features/inventory/components/farmer-products/FarmerProductKpiGrid.tsx` | New | 6 KPI cards. | Reference screenshot parity; modularity. |
| `src/features/inventory/components/farmer-products/FarmerProductUnitCards.tsx` | New | 3 unit-group breakdown cards. | Reference screenshot parity; unit isolation. |
| `src/features/inventory/components/farmer-products/FarmerProductFilterBar.tsx` | New | Search + 6 filters + Reset button. | Reference screenshot parity; reuses `SupplierLookupSelect`. |
| `src/features/inventory/components/farmer-products/FarmerProductsTable.tsx` | New | 11-column sortable register table + footer caption + action buttons. | Reference screenshot parity. |
| `src/features/inventory/components/farmer-products/FarmerProductDetailModal.tsx` | New | Product detail drawer/modal on `View` action. | Complete read/detail experience. |
| `src/features/inventory/components/farmer-products/FarmerProductSettingsModal.tsx` | New *(DEC-07)* | Edit nullable `reorderLevel` & optional `valuationRate`. | Mirror `CommoditySettingsModal.tsx`. |
| `src/features/inventory/components/StockMovementModal.tsx` | Modify *(DEC-08)* | Optional `stockDomain="Input"` mode with dynamic product list & unit label. | Reuse existing modal without duplication. |
| `src/features/inventory/pages/InventoryItemsPage.tsx` | Modify | Upgrade `FarmerProduct` view to compose the new components with zero `useEffect` and consolidated state. | Preserve route & existing props contract. |
| `src/styles/components/inventory.css` | Modify | Add minimal utility classes for compact 7-control filter row, unit-group breakdown cards matching screenshot, reset icon button, footer action bar, and product detail batch table. | Centralized styling; reuse design tokens. |
| `src/features/inventory/InventoryModule.test.tsx` | Modify | Add unit/RTL tests for Farmer Products KPIs, 3 unit cards, filters, reset, 11 columns, `View` modal, and footer buttons; update `InventoryPageTabs` assertion per DEC-01. | Automated regression coverage. |

### Backend (`D:\Manoj_Space\projects\FPC Backend`)
| Path | Action | Responsibility | Reason |
|---|---|---|---|
| `src/Fpc.Domain/Entities/InventoryEntities.cs` | Modify *(DEC-04)* | Add `InventoryFarmerProductSetting` entity (`IMustHaveTenant`, `IAuditableEntity`, `ISoftDeletableAudit`). | Nullable per-FPC reorder & valuation fallback. |
| `src/Fpc.Infrastructure/Persistence/Configurations/InventoryConfigurations.cs` | Modify *(DEC-04)* | Add EF config + check constraints + unique partial index for `inventory_farmer_product_settings`. | Schema integrity. |
| `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs` & `IFpcDbContext.cs` | Modify *(DEC-04)* | Expose `DbSet<InventoryFarmerProductSetting>`. | EF Core access. |
| `src/Fpc.Infrastructure/Migrations/<timestamp>_AddFarmerProductInventorySettings.cs` | New *(DEC-04)* | Additive reversible migration with `ENABLE`/`FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy`. | Multi-tenant security parity with Commodity settings. |
| `src/Fpc.Application/Features/Inventory/InventoryDtos.cs` | Modify | Add Farmer Products register, summary, unit-bucket, detail, and settings DTOs (and optional `StockDomain`/`InputProductId` support on manual stock requests per DEC-08). | Explicit API contracts. |
| `src/Fpc.Application/Features/Inventory/IInventoryService.cs` | Modify | Add `GetFarmerProductsAsync`, `GetFarmerProductDetailAsync`, `UpdateFarmerProductSettingsAsync` (DEC-04). | Service contract. |
| `src/Fpc.Infrastructure/Features/Inventory/InventoryService.FarmerProducts.cs` | New | Parameterized SQL CTE register query, KPI summary, unit buckets, pending receipts, batch-cost valuation, supplier resolution, detail query, settings upsert. | Keep `InventoryService.cs` clean & modular. |
| `src/Fpc.Infrastructure/Features/Inventory/InventoryService.cs` | Modify | Exclude `MANUAL_TRANSFER` from `inputTodayRows` in `GetOverviewAsync`; *(DEC-08)* handle `StockDomain.Input` in `PostStockIn/Out/TransferAsync`. | Correct daily IN/OUT counts & Input manual movements. |
| `src/Fpc.Api/Controllers/V1/InventoryController.cs` | Modify | Add `GET farmer-products`, `GET farmer-products/{inputProductId:guid}`, `PUT farmer-products/{inputProductId:guid}/settings` *(DEC-04)*. Keep existing `GET items` untouched for backward compatibility. | Thin controller with strict permissions. |
| `tests/Fpc.Tests/Features/Inventory/InventoryServiceTests.cs` | Modify | Add tests for register filtering, unit buckets, pending receipts, batch cost valuation, missing settings (`Not configured`), supplier priority, tenant isolation, `TsfAdmin` read-only. | Automated backend verification. |
| `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` | Verify | Ensure new endpoints pass explicit authorization intent audit. | Fail-closed security gate. |

---

## 16. API Changes and Request/Response Contracts (PROPOSED)

> Existing `GET /api/v1/inventory/items?itemType=FarmerProduct` remains **100% intact and backward-compatible**.

### 1. `GET /api/v1/inventory/farmer-products`
- **Auth:** `Permissions.Inventory.View` + `[AllowCrossTenant]`
- **Query Parameters:**
  - `search?: string` (matches `input_products.name` or `input_products.sku`)
  - `category?: string` (`Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`)
  - `storeId?: guid`
  - `stockStatus?: string` (`Active`, `LowStock`, `OutOfStock`, `Inactive`, `ReorderNotConfigured`)
  - `supplierId?: guid`
  - `unit?: string` (`kg`, `bag`, `litre`, `unit`, `nos`, `kit`, `pack`)
  - `dateFrom?: date` (`YYYY-MM-DD`, IST)
  - `dateTo?: date` (`YYYY-MM-DD`, IST)
  - `fpcId?: guid` (TsfAdmin only; ignored for FpcAdmin)
  - `pageNumber: int = 1`, `pageSize: int = 10` (clamped `1..100`)
  - `sortBy?: string` (`sku`, `name`, `category`, `available`, `reserved`, `unit`, `purchaseValue`, `reorderLevel`, `supplier`, `status`, `updatedAt`)
  - `sortDirection?: 'asc' | 'desc'`
- **Response (`ApiResponse<InventoryFarmerProductRegisterDto>`):**
```json
{
  "data": {
    "items": [
      {
        "inputProductId": "0195...",
        "fpcId": "0195...",
        "sku": "INP-2026-0001",
        "name": "Paddy Seed MTU-1010",
        "category": "Seeds",
        "unit": "kg",
        "availableQuantity": 775,
        "reservedQuantity": 0,
        "onHandQuantity": 775,
        "purchaseValue": 38750.00,
        "costBasis": "BatchCost",
        "unitCost": 50.00,
        "reorderLevel": 200,
        "supplierId": "0195...",
        "supplierName": "GreenGrow",
        "supplierCount": 1,
        "isActive": true,
        "isLowStock": false,
        "isOutOfStock": false,
        "stockStatus": "Active",
        "godownCount": 2,
        "lastMovementAtUtc": "2026-12-22T08:10:00Z"
      }
    ],
    "totalCount": 12,
    "pageNumber": 1,
    "pageSize": 10,
    "totalPages": 2,
    "hasPreviousPage": false,
    "hasNextPage": true,
    "firstItemIndex": 1,
    "lastItemIndex": 10,
    "summary": {
      "totalProducts": 12,
      "lowStockCount": 2,
      "outOfStockCount": 0,
      "pendingReceiptsCount": 2,
      "stockInTodayByUnit": [{ "unit": "bag", "quantity": 120 }],
      "stockOutTodayByUnit": [{ "unit": "bag", "quantity": 35 }],
      "totalInventoryValue": 486250.00,
      "valuationPartial": false,
      "unconfiguredValuationCount": 0,
      "reorderConfiguredCount": 12,
      "reorderNotConfiguredCount": 0
    },
    "unitGroups": [
      {
        "unit": "KG",
        "title": "Seeds · kg",
        "subtitle": "Only compatible stock",
        "totalQuantity": 834,
        "items": [
          { "inputProductId": "0195...", "name": "Paddy Seed MTU-1010", "quantity": 775, "unit": "kg" },
          { "inputProductId": "0195...", "name": "Maize Hybrid Seed", "quantity": 59, "unit": "kg" }
        ]
      }
    ],
    "availableUnits": ["kg", "bag", "litre", "unit", "nos", "kit", "pack"]
  }
}
```

### 2. `GET /api/v1/inventory/farmer-products/{inputProductId:guid}`
- **Auth:** `Permissions.Inventory.View` + `[AllowCrossTenant]`
- **Query:** `storeId?: guid`, `fpcId?: guid`
- **Returns:** Product metadata, `isBatchTracked`/`isExpiryTracked`/`isManufacturingDateTracked`, godown stock rows (`Stocks[]`), active store input batches (batch number, supplier, expiry, remaining qty, `originalUnitCost`), linked suppliers (`supplierName`, `unitPrice`, `isPreferred`), configured `reorderLevel`/`valuationRate`, and last 10 ledger movements.

### 3. `PUT /api/v1/inventory/farmer-products/{inputProductId:guid}/settings` *(Conditional on DEC-04 / DEC-07)*
- **Auth:** `Permissions.Inventory.Update` (NO `[AllowCrossTenant]`)
- **Request:** `{ "reorderLevel": 200.000 | null, "valuationRate": 50.00 | null }`
- **Validation:** `[Range(0, 100000000)]`; `null` explicitly clears the setting.

### 4. Manual Stock Endpoints *(Conditional on DEC-08)*
Either extend `ManualStockInRequest`/`Out`/`Transfer` with optional `stockDomain` (`"Produce"` default for backward compatibility) + `inputProductId` + `unit`, **or** add dedicated `POST /api/v1/inventory/farmer-products/{stock-in|stock-out|transfers}` routes delegating to `IStockPostingService` with `StockDomain.Input`. Keep `CommodityId` required only when `StockDomain == Produce`.

---

## 17. Validation and Error-Handling Strategy

- **Backend Allowlist Validation:** Invalid `sortBy`, `sortDirection`, `stockStatus`, `category`, or inverted `dateFrom > dateTo` return HTTP `400 Bad Request` (`ValidationException` mapped to standard ProblemDetails with `correlationId` and field key).
- **Entity / Tenant Validation:** Unknown or cross-tenant `inputProductId` / `storeId` return HTTP `404` / `400` without leaking existence across tenants.
- **TsfAdmin Write Block:** Returns HTTP `403 Forbidden`.
- **Null/Unconfigured Values:** Missing valuation cost or reorder threshold **never** coerce to `0` — display `Not configured` or `—` consistently across KPIs, table cells, and detail modal.
- **Frontend Error Handling:** Display inline `.inventory-form-error` / `Alert` with retry action (no fake empty state on API failure; no raw JSON/stack traces).
- **Filter Reset Safety:** Clearing filters resets all 7 filter fields plus resets `pageNumber` to `1` synchronously.
- **Quantity Protection:** Manual Stock OUT/Transfer (if enabled per DEC-08) always passes `ProtectReservedStock: true` to `IStockPostingService` and uses an idempotency key.

---

## 18. Testing Strategy

### Frontend (`Vitest` + `Testing Library`)
- Render 6 KPI cards with formatted INR (`₹4,86,250`) and `Not configured` / `Partial` variants.
- Render 3 unit-group breakdown cards without cross-unit summing.
- Render search + 6 filter dropdowns + reset button; verify changing any filter calls query with exact params and resets page to `1`; verify Reset clears all filters.
- Render all 11 exact table columns (`SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions`).
- Verify sorting toggle calls backend with `sortBy` / `sortDirection`.
- Verify `View` opens `FarmerProductDetailModal` with godown/batch/supplier details.
- Verify `Stock movement` and `Supplier receipts` buttons respect `inventory:update` and `supplier_procurement:view` permissions (hidden/disabled for `TsfAdmin` or read-only user).
- Verify zero `useEffect` usage in new/modified Farmer Product files.

### Backend (`xUnit` in `Fpc.Tests`)
- Register query returns accurate `Available = OnHand - Reserved`, `LowStock`, `OutOfStock`, `Active`, `Inactive` counts.
- Unit-group bucketing keeps `kg`, `bag`, and `Other units` strictly separate.
- `Purchase value` computes from `store_input_batches.original_unit_cost` (never `input_product_farmer_prices`), flags `valuationPartial` / `Not configured` when missing.
- `Pending receipts` counts only matching tenant POs with pending/partial status (filtered by `storeId`/`supplierId` when provided).
- Supplier resolution prefers `is_preferred = true` deterministically; `supplierId` filter returns all products linked to that supplier.
- Daily `Stock IN today` / `Stock OUT today` respect `Asia/Kolkata` day boundaries and exclude `MANUAL_TRANSFER`.
- Cross-tenant isolation: FPC A cannot see FPC B's products, settings, batches, or POs; `TsfAdmin` gets read-only access and `403` on writes.
- Invalid `sortBy`/`category`/`stockStatus`/`dateFrom > dateTo` return `ValidationException` (HTTP 400).
- `AuthorizationIntentAuditTests` passes for all new endpoints.

### Database (`fpc_management_dev`)
- If optional migration is approved: verify migration applies cleanly, rolls back cleanly, `relrowsecurity = t`, `relforcerowsecurity = t`, and `fpc_tenant_isolation_policy` exists on `inventory_farmer_product_settings`.
- Verify check constraints reject negative `reorder_level` or `valuation_rate`.
- Run `EXPLAIN (ANALYZE, BUFFERS)` on the register SQL to verify index usage and no sequential scans on large tables.
- Confirm zero reads/writes against legacy WIP tables (`inventory_items`, `inventory_item_stocks`, `inventory_movements`).

---

## 19. Regression Testing Strategy

Must verify **no regressions** across:
1. **`InventoryOverviewPage` (`/fpc/inventory`)** — verify `GetOverviewAsync` daily Input IN/OUT stays accurate (and now excludes transfers) and `InventoryPageTabs` behavior aligns with [DEC-01](#21-risks-and-unresolved-business-decisions).
2. **`CommodityInventoryPage` (`/fpc/inventory/commodity`)** — all 7 inner tabs, 6 KPIs, 11 columns, CSV export, `CommoditySettingsModal`, and `StockMovementModal` (default `Produce` mode) continue working unchanged.
3. **`GET /api/v1/inventory/items`** — backward-compatible response shape for any existing callers (including `home-tour` demo mocks).
4. **Flow 03 Supplier Procurement (`/fpc/procurement/purchase-orders`)** — Goods Receipt inward posting still updates `inventory_stock_balances`, `inventory_stock_ledger`, and `store_input_batches.original_unit_cost`, and invalidates Farmer Products inventory view.
5. **Flow 04 Farmer Order Products (`/fpc/procurement/farmer-orders`)** — Farmer purchase outward posting and reversal still update `inventory_stock_balances` and `inventory_stock_ledger`.
6. **Existing `InventoryModule.test.tsx`** — all existing tests pass (updating tab assertion only if DEC-01 approves 7 tabs globally).

---

## 20. Implementation Sequence and Dependencies

1. **Gate — User Approvals:** Confirm [DEC-01 through DEC-10](#21-risks-and-unresolved-business-decisions) below.
2. **Phase 1 — Database (only if DEC-04 approves `inventory_farmer_product_settings`):** Add entity, EF config, `DbSet`, reversible migration with forced RLS, apply locally to `fpc_management_dev`, verify constraints & RLS.
3. **Phase 2 — Backend Contracts & Service:** Add DTOs, `InventoryService.FarmerProducts.cs`, fix `MANUAL_TRANSFER` exclusion in `GetOverviewAsync`, extend `IStockPostingService` caller if DEC-08 enables manual Input movements, add `InventoryController` endpoints.
4. **Phase 3 — Backend Tests & Query Plan Check:** Add xUnit tests in `InventoryServiceTests.cs`, run `dotnet test`, verify `AuthorizationIntentAuditTests`, run `EXPLAIN ANALYZE` on register SQL.
5. **Phase 4 — Frontend API, Types & Centralized Styles:** Update `inventory.endpoints.ts`, `inventory.types.ts`, `inventoryApi.ts`, and `src/styles/components/inventory.css`.
6. **Phase 5 — Frontend Components & Page Integration:** Build `FarmerProductKpiGrid`, `FarmerProductUnitCards`, `FarmerProductFilterBar`, `FarmerProductsTable`, `FarmerProductDetailModal`, optional `FarmerProductSettingsModal`, extend `StockMovementModal` (if DEC-08), wire into `InventoryItemsPage.tsx` (and `InventoryPageTabs` per DEC-01).
7. **Phase 6 — Frontend Tests, Build & Manual Verification:** Add Vitest tests, run ESLint + `npm run build` + `dotnet build`, verify screen side-by-side against reference screenshot in browser, confirm zero console/network errors.

---

## 21. Risks and Unresolved Business Decisions

### Unresolved Business Decisions (Approval Required Before Coding)

| ID | Decision Needed | Options | Recommended Default |
|---|---|---|---|
| **DEC-01** | **Top 7 Sub-Nav Pills vs Existing 5 Tabs:** Existing `InventoryPageTabs` intentionally omits `Commodity` & `Farmer products` (explicitly tested by `InventoryModule.test.tsx`). Reference screenshot shows all 7 pills. | **A:** Show all 7 pills on **Farmer Products only** (zero impact on Overview tests).<br>**B:** Show all 7 pills across `Overview`, `Commodity`, and `Farmer products` (update `InventoryModule.test.tsx`). | **B** for visual consistency across Inventory sub-pages — requires approval to update existing test assertion. |
| **DEC-02** | **`Pending receipts` KPI Definition:** | **A:** Count of POs with `status IN ('PendingDelivery','PartiallyReceived')`.<br>**B:** Count of unreceived `purchase_order_lines` (`quantity > received_quantity`).<br>**C:** Count of `goods_receipts` with `inspection_status = 'PendingInspection'`. | **A** (matches Supplier Procurement PO workflow terminology and `ix_purchase_orders_fpc_status_date` index). |
| **DEC-03** | **Mixed-Unit `Stock IN today` / `Stock OUT today` KPIs:** Screenshot shows `120 bags` / `35 bags`. What when today has BOTH `kg` and `bag` movements? | **A:** Show primary/largest unit value + `+N more units` hint with full unit breakdown tooltip/hover.<br>**B:** Always show unit-wise lines inside the KPI card (e.g. `120 bags · 50 kg`).<br>**C:** Single unit when uniform, `Mixed units` otherwise (matches `Overview` fallback). | **A** (compact like screenshot while never summing incompatible units!). |
| **DEC-04** | **Reorder Level & Purchase Value Source:** Add `inventory_farmer_product_settings` table (mirroring `inventory_commodity_settings`)? | **A:** Use `store_input_batches.original_unit_cost` for Purchase value + add `inventory_farmer_product_settings` table (forced RLS) for nullable `reorder_level` & optional fallback `valuation_rate`.<br>**B:** Zero schema changes (no Reorder editing yet; `Reorder` = `Not configured`, `Purchase value` strictly from `store_input_batches`). | **A** (delivers complete screenshot parity cleanly, mirroring Commodity Inventory architecture). |
| **DEC-05** | **Multiple Suppliers Per Product:** One `input_product` can link to multiple suppliers. | **A:** Show `is_preferred` supplier (fallback latest GRN/PO, then first active link); append `+N` badge when multiple exist.<br>**B:** Comma-separated list. | **A** (clean table cell width + deterministic sort). |
| **DEC-06** | **`Date range ▾` Filter Semantics:** | **A:** Filters products that have **at least one `inventory_stock_ledger` movement** in range (and scopes IN/OUT summary to range).<br>**B:** Filters products by `last_modified_at_utc`/`created_at_utc`.<br>**C:** Presets (`Today`, `Last 7 days`, `Last 30 days`, `This FY`, `Custom`). | **A** with presets from **C** (most useful for inventory operations). |
| **DEC-07** | **`View` Action & Reorder Editing UX:** | **A:** Modal/drawer (`FarmerProductDetailModal`) with godown breakdown, batch/cost table, suppliers, recent movements, and an `Edit reorder/rate` action (for `inventory:update`).<br>**B:** Read-only modal only.<br>**C:** Dedicated route `/fpc/inventory/farmer-products/:id`. | **A** (keeps user on the register, matches `CommodityInventoryPage` modal pattern). |
| **DEC-08** | **`Stock movement` Footer Button:** Currently manual stock IN/OUT/Transfer endpoints are Produce-only. | **A:** Extend `StockMovementModal` + backend endpoints for `StockDomain.Input` (via `IStockPostingService`, preserving batch integrity warning or optional batch note).<br>**B:** Open `MovementHistoryModal` filtered to `FarmerProduct` (read-only history; all Input changes remain exclusively via Goods Receipt / Farmer Purchase). | **B** if batch-level consistency with `store_input_batches` must never be bypassed by manual adjustments; **A** only if manual Input adjustments are approved with batch policy defined. |
| **DEC-09** | **Category `"Soil health"` in Screenshot:** Existing `InputProductCategory` enum has `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`. | **A:** Keep existing 6 enum values only (no DB/enum change).<br>**B:** Add `SoilHealth` to `InputProductCategory` enum + frontend labels. | **A** unless Soil health is required as a distinct product category across Flow 03/04 too. |
| **DEC-10** | **Zero-Stock Active Input Products:** | **A:** Include all active `input_products` (LEFT JOIN `inventory_stock_balances`) so zero-stock items show `0` / `Out of stock`.<br>**B:** Keep current INNER JOIN (only products that have balance rows appear). | **A** when `storeId` is unset (so newly added catalog products are visible immediately), `B` when filtering by a specific godown (mirrors `CommodityInventoryPage` behavior!). |

### Key Risks & Mitigations
| Risk | Mitigation |
|---|---|
| **Manual Input Stock Adjustment Desyncs `store_input_batches`** | If DEC-08 chooses **A**, manual Input IN/OUT/Transfer must explicitly specify how `store_input_batches` is updated (or warn/block batch-tracked products from manual unbatched adjustments). Default **B** avoids desync completely. |
| **Accidental Mixing of Incompatible Units** | Never sum `kg` + `bag` + `litre` + `unit` in backend or frontend. Bucket strictly via `KG`, `BAGS`, `OTHER UNITS`. |
| **Duplicate `is_preferred = true` Supplier Links** | Audit `input_product_suppliers` before adding optional partial unique index; use deterministic `ORDER BY` tie-breaker in query. |
| **Uncommitted Work Collision** | Both repos have uncommitted Inventory edits (`CommodityInventoryPage.tsx`, `InventoryService.cs`, `inventory.css`). Edit cleanly on top without reverting/reformatting unrelated lines. |
| **Using Selling Price as Purchase Value** | Explicitly forbid joining `input_product_farmer_prices` for Inventory valuation; document clearly in code comments and unit tests. |

---

## 22. Final Acceptance Criteria

- [ ] `/fpc/inventory/farmer-products` visually matches the reference screenshot: 7 sub-nav pills *(per DEC-01)*, header, 6 KPI cards, 3 unit-group breakdown cards, search + 6 dropdown filters + reset button, `Farmer products register` 11-column table, footer caption, and `Stock movement` / `Supplier receipts` buttons.
- [ ] All KPIs, unit cards, and table rows are driven by live backend APIs backed by PostgreSQL (`inventory_stock_balances`, `inventory_stock_ledger`, `input_products`, `store_input_batches`, `input_product_suppliers`, `purchase_orders`, and optional `inventory_farmer_product_settings`).
- [ ] Zero cross-unit quantity summation anywhere in UI or API.
- [ ] Unconfigured reorder levels or valuation costs display `Not configured` / `—` (never fake `0`).
- [ ] Purchase value never uses `input_product_farmer_prices` (farmer selling price).
- [ ] Server-side pagination, search, filtering, and sorting work with zero N+1 queries and <50ms target DB execution time verified via `EXPLAIN ANALYZE`.
- [ ] Forced PostgreSQL RLS, `inventory:view` / `inventory:update` permission checks, and `TsfAdmin` read-only enforcement pass all security tests (`AuthorizationIntentAuditTests`).
- [ ] Zero `useEffect` in new/upgraded Farmer Products React components; consolidated `filters` & `ui` state objects; all styling inside `src/styles/components/inventory.css`.
- [ ] Zero regressions on Inventory Overview, Commodity Inventory, Flow 03 Purchase Orders/Goods Receipt, and Flow 04 Farmer Input Orders.
- [ ] Frontend build (`npm run build`), ESLint, Vitest tests, backend build (`dotnet build`), and xUnit tests (`dotnet test`) all pass cleanly.
