# Farmer Products Inventory — Updated Consolidated Implementation Plan

> **Document Status:** Consolidated Final Plan — Planning Only (Implementation Approval Pending)  
> **Updated Date:** 2026-12-22  
> **Supersedes:** [farmer-product-screen-implementation-plan.md](./farmer-product-screen-implementation-plan.md) *(preserved unchanged)*  
> **Target Route:** `/fpc/inventory/farmer-products`  
> **Reference Screenshot:** `C:/Users/LHS/.gemini/antigravity/brain/323e4995-7037-4a28-86f0-b5ff4553147d/.user_uploaded/media_1797924626625_b6309f21.jpg`  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Database Scope:** Local Development Only — PostgreSQL `fpc_management_dev` (`localhost:5432`)

> [!IMPORTANT]
> **Strict Scope & Approval Notice:**  
> This document is strictly for architecture consolidation and implementation planning. **No frontend source files, backend source files, database records, migrations, API contracts, configuration, packages, or authorization policies were modified during this update.**  
> All ten business decisions (`DEC-01` through `DEC-10`) are **APPROVED and FINAL** and are treated as fixed requirements throughout this plan. **Implementation must wait for a separate explicit implementation approval.** Do not run production migrations, touch production databases, or deploy anything.

---

## Status Legend

- **CONFIRMED** — Directly verified in live source files, EF Core configurations, applied migrations, Git status, or read-only PostgreSQL catalog queries.
- **APPROVED** — Finalized business decision confirmed by the user (`DEC-01`–`DEC-10`). Do not reopen.
- **PROPOSED** — Target implementation artifact/change to be executed once implementation is approved.
- **GAP** — Difference between the current codebase and the approved target design.
- **TECH-CLARIFICATION** — Narrow engineering detail to verify during implementation without reopening any approved business decision.

---

## 1. Executive Summary

### Objective
Upgrade the existing **Farmer Products Inventory** screen at `/fpc/inventory/farmer-products` (`InventoryItemsPage.tsx`) to match the approved reference design (`media_1797924626625_b6309f21.jpg`) while integrating cleanly with the existing React 19 / RTK Query frontend, ASP.NET Core (.NET 10, C# 14) backend, and PostgreSQL (`fpc_management_dev`) database.

### Approved Core Outcomes
- **Seven globally consistent inventory navigation tabs** across Inventory Overview, Commodity Inventory, and Farmer Products Inventory (`DEC-01`).
- **Six unit-aware KPI summary cards** (`Total products`, `Low stock`, `Pending receipts`, `Stock IN today` / period IN, `Stock OUT today` / period OUT, `Inventory value`) with primary-unit display + `+N more units` breakdown (`DEC-02`, `DEC-03`, `DEC-06`).
- **Three separate unit-group breakdown cards** (`Seeds · kg`, `Inputs · bags`, `Other units`) — zero cross-unit quantity summation anywhere in SQL or React.
- **Complete filter bar** (`Search product / SKU`, `Category`, `Godown`, `Status`, `Supplier`, `Unit`, `Date range` with IST presets `Today`, `Last 7 days`, `Last 30 days`, `This FY`, `Custom`, and Reset button) using existing six `InputProductCategory` values (`DEC-06`, `DEC-09`).
- **Eleven-column sortable, server-paginated register** (`SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` → `View`) showing all active Input Products globally (including zero-stock) when no godown is selected, and godown-scoped applicable stock when a godown is selected (`DEC-05`, `DEC-10`).
- **Batch-cost-based Purchase Valuation** using `store_input_batches.original_unit_cost` (exclusive of GST) — **never** `input_product_farmer_prices.effective_inclusive_price` — with transparent `Not configured` / partial-valuation handling.
- **New `inventory_farmer_product_settings` table** (additive local migration with forced tenant RLS mirroring `inventory_commodity_settings`) storing nullable `reorder_level` and optional nullable `valuation_rate` (`DEC-04`).
- **Detail modal (`View`) with settings editing** for authorized non-`TsfAdmin` users (`DEC-07`).
- **Strictly read-only Farmer Product movement history** (`DEC-08`) — no manual Farmer Product Stock IN, Stock OUT, or Transfer operations or endpoints; Goods Receipt and Farmer Purchase remain the sole authoritative writers for `StockDomain.Input`.
- **Full backward compatibility** for `GET /api/v1/inventory/items?itemType=FarmerProduct` and zero regressions to Commodity Inventory, Inventory Overview, Flow 03 Purchase Orders/Goods Receipt, and Flow 04 Farmer Input Orders.

---

## 2. Approved Decision Register (All Final — APPROVED)

| ID | Topic | Approved Choice | Status | Mandatory Implementation Requirement |
|---|---|---|---|---|
| **DEC-01** | Global inventory navigation tabs | **B — Seven tabs globally** | **APPROVED** | Show all seven tabs (`Overview`, `Commodity`, `Farmer products`, `Godowns`, `Transfers`, `Movements`, `Adjustments`) consistently across Overview, Commodity, and Farmer Products via `InventoryPageTabs`. Update existing `InventoryModule.test.tsx` assertions accordingly. |
| **DEC-02** | `Pending receipts` KPI definition | **A — Pending/partial POs** | **APPROVED** | Count `purchase_orders` (tenant-scoped, `is_deleted = false`) where `status IN ('PendingDelivery', 'PartiallyReceived')`, respecting `storeId` and `supplierId` filters when selected. |
| **DEC-03** | Mixed-unit KPI display | **A — Primary unit + additional units** | **APPROVED** | Display the primary/largest movement unit value in the KPI card (e.g., `120 bags`), plus `+N more units` indicator when multiple units exist, with the complete unit breakdown accessible via tooltip/hover. Never sum incompatible units. |
| **DEC-04** | Reorder & optional valuation storage | **A — New settings table** | **APPROVED** | Add `public.inventory_farmer_product_settings` with nullable `reorder_level` (in product's own unit) and optional nullable `valuation_rate`, audit/soft-delete columns, check constraints, unique active `(fpc_id, input_product_id)` index, FKs (`ON DELETE RESTRICT`), and **forced PostgreSQL RLS**. |
| **DEC-05** | Multiple suppliers per product | **A — Preferred supplier +N** | **APPROVED** | Resolve display supplier deterministically: (1) `is_preferred = true`, (2) latest relevant GRN/PO supplier, (3) first active supplier link. Display `+N` when additional linked suppliers exist. |
| **DEC-06** | `Date range` filter semantics & presets | **A + C — Movement filter with presets** | **APPROVED** | Filter products having **at least one** `inventory_stock_ledger` (`StockDomain.Input`) movement inside the selected IST date range. Scope period IN/OUT KPI summaries to that selected range (defaulting to IST Today when no range is selected). Support presets: `Today`, `Last 7 days`, `Last 30 days`, `This FY`, and `Custom`. |
| **DEC-07** | `View` action & settings editing UX | **A — Detail modal + edit settings** | **APPROVED** | Open `FarmerProductDetailModal` showing product metadata, godown stock, batch/cost details, linked suppliers, and recent movements. Provide `Edit settings` (opening `FarmerProductSettingsModal` or inline view inside the modal) exclusively for users with `inventory:update` and non-`TsfAdmin`. |
| **DEC-08** | `Stock movement` footer action & Input writes | **B — Read-only movement history** | **APPROVED** | Do **not** introduce manual Farmer Product Stock IN, Stock OUT, or Transfer APIs or UI operations. Clicking `Stock movement` opens read-only movement history filtered to `itemType=FarmerProduct` from `inventory_stock_ledger`. Goods Receipt and Farmer Purchase remain the sole writers for Input stock. |
| **DEC-09** | Product categories | **A — Existing six categories** | **APPROVED** | Retain the exact six `InputProductCategory` enum values (`Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `FarmingInputs`). Do **not** add `SoilHealth` or modify the enum to match screenshot sample wording. |
| **DEC-10** | Zero-stock active Input Products | **A globally, B for a selected godown** | **APPROVED** | When `storeId` is **not** selected, LEFT JOIN all active `input_products` so zero-stock products appear with `0` Available and `Out of stock` status. When a specific `storeId` **is** selected, follow Commodity Inventory behavior and show only products with applicable stock records (`on_hand > 0` or `reserved > 0` in that godown). |

---

## 3. Confirmed Architecture & Source-Code Findings

### 3.1 Repository State & Uncommitted Work Audit (CONFIRMED)
Both repositories currently contain **active uncommitted work** from the Commodity Inventory implementation (`20261221122300_AddInventoryModule` and `20261222061019_AddCommodityInventorySettings` are already applied in local `fpc_management_dev`).

- **Frontend (`D:\Manoj_Space\projects\FPC`):** `11` modified/deleted tracked files (`+1227 / -883` lines) + `3` untracked files:
  - Modified: `src/features/home-tour/demo/demoApiBackend.ts`, `src/features/inventory/InventoryModule.test.tsx`, `src/features/inventory/api/inventoryApi.ts`, `src/features/inventory/components/StockMovementModal.tsx`, `src/features/inventory/pages/InventoryItemsPage.tsx`, `src/features/inventory/pages/InventoryOverviewPage.tsx`, `src/features/inventory/types/inventory.types.ts`, `src/roles/fpc-admin/routing/index.tsx`, `src/shared/api/endpoints/inventory.endpoints.ts`, `src/styles/components/inventory.css`.
  - Deleted: `src/features/inventory/components/InventoryItemModal.tsx`.
  - Untracked: `src/features/inventory/components/CommoditySettingsModal.tsx`, `src/features/inventory/components/MovementDetailsModal.tsx`, `src/features/inventory/pages/CommodityInventoryPage.tsx`.
- **Backend (`D:\Manoj_Space\projects\FPC Backend`):** `16` modified tracked files (`+2908 / -899` lines) + `4` untracked items:
  - Modified: `InventoryController.cs`, `IFpcDbContext.cs`, `IInventoryService.cs`, `InventoryDtos.cs`, `SharedEngineContracts.cs`, `InventoryEntities.cs`, `SharedFoundationEntities.cs`, `InventoryService.cs`, `SharedEngineServices.cs`, `FpcDbContextModelSnapshot.cs`, `InventoryConfigurations.cs`, `SharedFoundationConfigurations.cs`, `FpcDbContext.cs`, `InventoryServiceTests.cs`, `AuthorizationIntentAuditTests.cs`, `HealthAndCatalogSecurityTests.cs`.
  - Untracked: `docs/commodity-inventory-scope.md`, `src/Fpc.Infrastructure/Migrations/20261222061019_AddCommodityInventorySettings.cs` (+ `.Designer.cs`), `.tmp-qa/`.
- **Mandatory Guard:** Never reset, clean, stash, checkout, overwrite, or revert any of these changes. Do not modify applied migrations (`20261221122300_AddInventoryModule` or `20261222061019_AddCommodityInventorySettings`). Note CRLF/LF warnings in Git; make narrowly scoped edits only.

### 3.2 Authoritative Stock & Cost Source of Truth (CONFIRMED)
From `docs/commodity-inventory-scope.md` and live source inspection:
1. **`inventory_stock_balances`** — authoritative on-hand & reserved stock per `(fpc_id, store_id, stock_domain, item_ref_id, unit)`. Use `stock_domain = 'Input'` for Farmer Products.
2. **`inventory_stock_ledger`** — authoritative immutable movement ledger (`stock_domain = 'Input'`, written via `IStockPostingService` from Goods Receipt `GOODS_RECEIPT` and Farmer Purchase `FARMER_PURCHASE` / `FARMER_PURCHASE_REVERSAL`).
3. **`stock_reservations`** — authoritative active reservation records (currently populated for Produce; Input `reserved_quantity` is read from `inventory_stock_balances.reserved_quantity`).
4. **`store_input_batches`** — authoritative store-level batch inventory & **weighted-average purchase cost**. `GoodsReceiptService.cs` (lines 427–473) already computes and maintains `original_unit_cost` (exclusive of GST, sourced from PO line) on inward receipt.
5. **Retained WIP tables (DO NOT READ, WRITE, MODIFY, OR DROP):** `inventory_items`, `inventory_item_stocks`, `inventory_movements`.
6. **Forbidden cost source for inventory valuation:** `input_product_farmer_prices.effective_inclusive_price` (farmer selling price, GST-inclusive — **never** purchase cost).

### 3.3 Existing Subtle Bug Identified (CONFIRMED)
- In `InventoryService.cs` lines 361–375 (`GetOverviewAsync`), `inputTodayRows` does **not** exclude `l.ReferenceType == "MANUAL_TRANSFER"` (unlike `trendQuery` at line 323), and sums `EnteredQuantity` across potentially mixed units into a single scalar. This must be corrected in Phase 3 without altering existing Produce metrics.

---

## 4. Existing Frontend Assessment (CONFIRMED)

| File | Current State | Assessment for Updated Plan |
|---|---|---|
| `src/features/inventory/pages/InventoryItemsPage.tsx` (396 lines) | Renders 5-tab `InventoryPageTabs` (missing `activeKey`), outdated subtitle (`"legacy stock balances"`), 3 filters (`Search`, `Godown`, `Status`) + `Refresh`, 11 old columns (`Code`, `Item`, `Category`, `Godown`, `On hand`, `Reserved`, `Available`, `Valuation rate`, `Stock value`, `Status`, `Actions`), basic `View` modal, zero KPIs, zero unit cards, zero footer buttons. Uses consolidated `ItemFiltersState` / `ItemUiState` and zero `useEffect`. | Upgrade `FarmerProduct` view to compose the new modular components under `components/farmer-products/`, passing `activeKey="farmer-products"`. |
| `src/features/inventory/pages/InventoryOverviewPage.tsx` (602 lines) | Renders `InventoryPageTabs activeKey="overview"` (5 pills). Reads `overview.farmerProductLowStockConfigured` and `overview.lowStockFarmerProductCount` (lines 229–237) and `overview.farmerProductsByUnit`. | Update `handleTabNavigate` for 7-tab `InventoryPageTabs` (`commodity`, `farmer-products`). Sync overview Input low-stock/valuation reads once `inventory_farmer_product_settings` exists. |
| `src/features/inventory/pages/CommodityInventoryPage.tsx` (1057 lines) | Starts directly with `<div className="inventory-page">` and header (line 557) — **does NOT currently render `InventoryPageTabs`!** Has its own inner `role="tablist"` (`aria-label="Commodity inventory sections"`, line 792) with 7 tabs (`Register`, `Stock IN`, `Stock OUT`, `Transfers`, `Movements`, `Valuation`, `Reorder`). | Per **`DEC-01`**, mount `<InventoryPageTabs activeKey="commodity" onNavigate={handleTabNavigate} />` above the header (line 557), preserving the existing inner 7-tab bar and all Commodity behavior unchanged. |
| `src/features/inventory/components/InventoryPageTabs.tsx` (48 lines) | Renders 5 pills (`Overview`, `Godowns`, `Transfers`, `Movements`, `Adjustments`); comment explicitly says `Commodity` and `Farmer Product` are excluded. | Per **`DEC-01`**, expand to all **7** pills (`Overview`, `Commodity`, `Farmer products`, `Godowns`, `Transfers`, `Movements`, `Adjustments`) with `aria-label="Inventory sections"`. |
| `src/features/inventory/components/MovementHistoryModal.tsx` (83 lines) | Fetches `useGetInventoryMovementsQuery({ pageNumber: 1, pageSize: 50 })` without `itemType` prop or pagination. | Extend with optional `itemType?: InventoryItemType`, `title`, `description`, and pagination support so Farmer Products opens a scoped, read-only Input movement history modal (`DEC-08`). |
| `src/features/inventory/components/MovementDetailsModal.tsx` (58 lines) | Displays one `InventoryMovementDto`. | Reuse as-is inside movement history drilldown if needed. |
| `src/features/inventory/components/StockMovementModal.tsx` (320 lines) | Hardcoded to `StockDomain.Produce` (`useGetInventoryCommoditiesQuery`, `quantityKg`). | **DO NOT modify for Input stock (`DEC-08`)!** Keep strictly Produce-only. |
| `src/features/inventory/components/CommoditySettingsModal.tsx` | Clean modal pattern for nullable valuation rate & reorder level with `PUT /inventory/commodities/{id}/settings`. | Mirror UX pattern in new `FarmerProductSettingsModal.tsx` (`DEC-04`, `DEC-07`). |
| `src/features/inventory/api/inventoryApi.ts` (198 lines) | RTK Query endpoints on `baseApi`, using `TAG_TYPES.Stock` and `toSortQueryParams`. | Add Farmer Product register, detail, and settings endpoints + `'INVENTORY_FARMER_PRODUCTS'` cache tag. Keep `getInventoryItems` untouched. |
| `src/features/inventory/types/inventory.types.ts` (239 lines) | Mirrors backend DTOs. | Add Farmer Products DTOs; keep existing types unchanged. |
| `src/features/inventory/utils/inventoryFormat.ts` (24 lines) | `formatInventoryQuantity` (`en-IN`, max 3 decimals), `formatInventoryDateTime`, `inventoryMovementTone`. | Reuse directly; add pure helper for unit-group label/primary-unit KPI formatting. |
| `src/features/inventory/InventoryModule.test.tsx` (285 lines) | Lines 233–236 assert 5 tabs (`Commodity` and `Farmer products` absent). Lines 247–256 assert Commodity's 7 inner tabs via `screen.getAllByRole('tab')`. | Update tab assertions per **`DEC-01`** using scoped `within(screen.getByRole('tablist', { name: '...' }))` queries so global vs inner tabs are tested unambiguously. Add full Farmer Products tests. |
| `src/styles/components/inventory.css` (808 lines) | Already defines `.inventory-page`, `.inventory-tabs/.inventory-tab`, `.inventory-stat-grid--six`, `.inventory-insight-grid`, `.inventory-filter-row`, `.inventory-table-card/.inventory-table`, `.inventory-status`, `.inventory-pill-button`, `.inventory-detail-list`, responsive breakpoints (`1300px`, `1100px`, `900px`, `640px`). | Add minimal targeted classes inside this existing centralized file only. |

### Reusable Assets Outside Inventory (CONFIRMED)
- `src/features/business-partners/components/lookup/SupplierLookupSelect.tsx` — server-side searchable, lazy-loaded supplier lookup (`variant="directory"`, `allowClear`, `clearLabel="All suppliers"`).
- `src/features/supplier-procurement/constants/catalogueCategories.ts` — exact `INPUT_PRODUCT_CATEGORIES` / `INPUT_CATEGORY_LABELS` (6 categories matching `DEC-09`) and `INPUT_UNITS` (`['kg', 'bag', 'litre', 'unit', 'nos', 'kit', 'pack']`).
- `src/shared/hooks/useDebouncedValue.ts` & `usePaginationState.ts` (zero `useEffect`, synchronous page-1 reset).
- `src/shared/utils/money.ts` (`formatIndianCurrency(value, { stripZeroDecimals: true })`).
- `src/shared/components/index.ts` (`Input`, `Select`, `DatePicker`, `Modal`, `Pagination`, `Button`, `Alert`, `Badge`, `StatusBadge`).
- `src/roles/fpc-admin/routing/index.tsx` — existing routes: `/fpc/inventory`, `/fpc/inventory/commodity`, `/fpc/inventory/farmer-products`, `/fpc/stores`, `/fpc/procurement/purchase-orders` (destination for `Supplier receipts`).

---

## 5. Existing Backend Assessment (CONFIRMED)

| Layer / File | Current State | Assessment |
|---|---|---|
| `src/Fpc.Api/Controllers/V1/InventoryController.cs` (128 lines) | `[Route("api/v1/inventory")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`. Reads have `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]`. Writes have `[RequirePermission(Permissions.Inventory.Update)]` (no `[AllowCrossTenant]`). | Add 3 new endpoints (`GET farmer-products`, `GET farmer-products/{inputProductId:guid}`, `PUT farmer-products/{inputProductId:guid}/settings`). **Keep `GET items` untouched.** **Do NOT add Input stock-in/out/transfer endpoints (`DEC-08`).** |
| `src/Fpc.Application/Common/Dates/FinancialYearHelper.cs` (97 lines) | Provides `GetIndianToday()`, `GetFinancialYearStartYear(DateOnly)`, `GetFinancialYearBounds(DateOnly)` (returns `01 April`–`31 March`), `IsWithinCurrentFinancialYear(...)`. | Reuse directly for IST day boundaries and **`This FY`** date preset (`DEC-06`)! |
| `src/Fpc.Application/Features/Inventory/IInventoryService.cs` & `InventoryDtos.cs` | Defines Produce register & settings DTOs, legacy `InventoryItemDto`, `InventoryMovementDto`, `InventoryOverviewDto`. | Extend with Farmer Products DTOs & 3 service methods. Keep existing contracts unchanged. |
| `src/Fpc.Infrastructure/Features/Inventory/InventoryService.cs` (1827 lines) | `GetItemsAsync` joins `inventory_stock_balances` (`Input`) + `input_products` + `fpcs` via **INNER JOIN** (hiding zero-stock products), hardcodes nulls for valuation/reorder/low-stock, omits supplier/pending receipts. `GetCommoditiesAsync` uses a clean parameterized SQL CTE pattern. | Keep `GetItemsAsync` untouched for compatibility. Place new Farmer Products logic in a cohesive partial file `InventoryService.FarmerProducts.cs`. Fix `MANUAL_TRANSFER` exclusion in `GetOverviewAsync` `inputTodayRows`. |
| `src/Fpc.Infrastructure/Features/SupplierProcurement/GoodsReceiptService.cs` | Maintains `StoreInputBatch.OriginalUnitCost` (weighted-average exclusive of GST, lines 427–473) and posts `StockDomain.Input` via `IStockPostingService.PostInwardAsync`. | **Leave unchanged.** Regression test only. |
| `src/Fpc.Infrastructure/Features/FarmerPurchases/FarmerPurchaseService.Workflows.cs` | Posts `StockDomain.Input` outward and reversal via `IStockPostingService`. | **Leave unchanged.** Regression test only. |
| `src/Fpc.Application/Common/Pagination/` | Centralized `SortProfile<T>` / `ToPagedResultAsync` used by Supplier Procurement services. | Use strict allowlisted SQL `ORDER BY` expressions matching `ResolveCommodityOrderBy` in `InventoryService.cs` (throws `ValidationException` HTTP 400 on invalid `sortBy` or `sortDirection`). |
| `src/Fpc.Application/Common/Security/Permissions.cs` | `Permissions.Inventory.View` (`inventory:view`), `Update` (`inventory:update`), `SupplierProcurement.View` (`supplier_procurement:view`). `IsFpcAdminOnlyPermission` guards mutations. | Reuse existing permissions — zero new permissions needed. |

---

## 6. PostgreSQL Schema Assessment (CONFIRMED — Read-Only Inspection)

Inspected directly on `fpc_management_dev` (`localhost:5432`, user `fpc_app_user`). Latest applied migrations:
- `20261222061019_AddCommodityInventorySettings`
- `20261221122300_AddInventoryModule`
- `20261221111212_AddStoreCodeSequenceTable`
- `20261220160603_PurchaseAuditFixesAndExpiredWriteOffs`

All **22 tenant-scoped tables** inspected have `rls_enabled = true` AND `rls_forced = true` with `fpc_tenant_isolation_policy` (`FOR ALL`). Global master tables (`commodities`, `commodity_tax_configs`) have RLS disabled by design.

| Table | Role in Farmer Products Inventory | RLS (Enabled / Forced) | Notable Columns & Existing Indexes |
|---|---|---|---|
| `inventory_stock_balances` | **Authoritative stock balance** (`stock_domain = 'Input'`) | `t / t` | `on_hand_quantity`, `reserved_quantity`, `unit`, `item_ref_id`, `store_id`. Unique `uq_inventory_stock_balances_key`; covering `ix_inventory_stock_balances_fpc_domain_item`. |
| `inventory_stock_ledger` | **Authoritative movement ledger** (`stock_domain = 'Input'`) | `t / t` | `entered_quantity`, `entered_unit`, `movement_type`, `reference_type`, `reference_number`, `remarks`, `posted_at_utc`. Covering `ix_inventory_stock_ledger_fpc_domain_posted`. |
| `stock_reservations` | Active reservations (existing authoritative table) | `t / t` | Aggregated `reserved_quantity` reflected on `inventory_stock_balances`. |
| `input_products` | Product master | `t / t` | `id`, `fpc_id`, `commodity_id`, `name`, `category` (6 enum values), `pack_description`, `unit`, `sku` (`INP-YYYY-####`), `is_active`, tracking flags, `is_deleted`. Unique `uq_input_products_fpc_sku`; `ix_input_products_fpc_category_active`. |
| `input_product_suppliers` | Product ↔ Supplier offers (M:N) | `t / t` | `input_product_id`, `supplier_id`, `unit_price`, `is_preferred`, `is_deleted`. **Note:** No unique partial index enforces single `is_preferred = true` per product (audit required in Phase 0/2). |
| `store_input_batches` | **Batch stock & purchase cost source** | `t / t` | 26 cols incl. `remaining_quantity`, **`original_unit_cost`** (weighted-avg purchase cost excl. GST), `batch_number`, `manufacturing_date`, `expiry_date`, `supplier_id`, `source_goods_receipt_id`, `unit`, `is_active`. `ix_store_input_batches_lookup`, `ix_store_input_batches_supplier`. |
| `store_input_batch_ledger` | Append-only batch movement trail | `t / t` | Audit trail for batch-level inward/outward/reversal. |
| `purchase_orders` | **Pending receipts KPI source (`DEC-02`)** | `t / t` | `status` (`PendingDelivery`, `PartiallyReceived`, `Received`, `Cancelled`), `store_id`, `supplier_id`, `order_date`. `ix_purchase_orders_fpc_status_date`. |
| `purchase_order_lines` | PO lines (supplier fallback context) | `t / t` | `input_product_id`, `quantity`, `received_quantity`, `unit_price`, `unit`. |
| `goods_receipts` / `goods_receipt_lines` / `goods_receipt_line_batches` | GRN records & supplier fallback (`DEC-05`) | `t / t` | `purchase_order_id`, `supplier_id`, `store_id`, `delivery_challan_number`, `received_at_utc`. |
| `suppliers` / `business_partners` | Supplier display name & lookup | `t / t` | Authoritative source for `Supplier` column & filter. |
| `stores` | Godowns / Warehouses | `t / t` | `id`, `store_name`, `store_code`, `status`. |
| `inventory_commodity_settings` | Reference pattern for `DEC-04` | `t / t` | `fpc_id`, `commodity_id`, `valuation_rate_per_kg`, `reorder_level_kg`, `concurrency_token`, soft-delete & audit fields. |
| `input_product_farmer_prices` | Farmer selling price (GST-inclusive) | `t / t` | **FORBIDDEN for Inventory Purchase Value.** |
| `inventory_items` / `inventory_item_stocks` / `inventory_movements` | Retained WIP tables | `t / t` | **DO NOT READ, WRITE, MODIFY, OR DROP.** |

---

## 7. Screenshot-to-Implementation Mapping

| Screenshot Region | Reference Content | Approved Live Behavior | Notes / Differences |
|---|---|---|---|
| **Top Navigation Bar** | 7 pills (`Overview`, `Commodity`, **`Farmer products`**, `Godowns`, `Transfers`, `Movements`, `Adjustments`) | **Exact 7 pills** rendered globally on Overview, Commodity, and Farmer Products (`DEC-01`). | Sidebar shell remains unchanged (existing `Inventory` parent + sub-items). |
| **Header** | Eyebrow `INVENTORY MANAGEMENT`, Title `Farmer Products Inventory`, Subtitle `Manage seeds, fertilisers, pesticides and agricultural equipment.` | Exact match (replaces outdated `"legacy stock balances"` subtitle). | Zero hardcoded sample counts. |
| **6 KPI Cards** | `Total products`, `Low stock`, `Pending receipts`, `Stock IN today`, `Stock OUT today`, `Inventory value` (hint `Unit-aware`) | Exact 6 cards driven by live `summary` DTO (`DEC-02`, `DEC-03`, `DEC-04`, `DEC-06`). | When custom `dateFrom`/`dateTo` is selected, IN/OUT card label dynamically reflects period (e.g. `Stock IN (7d)` / `Stock IN (period)`). Missing valuation → `Not configured`; partial → value + `Partial` hint. |
| **3 Unit-Group Cards** | `Seeds · kg` / `Inputs · bags` / `Other units` | Exact 3 cards driven by `unitGroups[]` from server. | Empty state when a bucket has no stock; never sums incompatible units. |
| **Search & Filter Bar** | `Search product / SKU`, `Category ▾`, `Godown ▾`, `Status ▾`, `Supplier ▾`, `Unit ▾`, `Date range ▾`, Reset `↻` | Single compact white card with all 7 controls + Reset button (`DEC-06`, `DEC-09`). | Category dropdown uses the 6 existing `InputProductCategory` values (no `Soil health`, `DEC-09`). |
| **Register Table Card** | Title `Farmer products register`, Subtitle `N products · each unit remains separate`, 11 cols: `SKU`, `Product`, `Category`, `Available`, `Reserved`, `Unit`, `Purchase value`, `Reorder`, `Supplier`, `Status`, `Actions` (`View`) | Exact 11 columns, server-side sorting & pagination (`DEC-05`, `DEC-10`). | Active products with 0 stock appear when no godown is selected; hidden when filtering by a godown with no stock. |
| **Footer Row** | Caption `Filtered results: N products. If no products match, clear filters; each ledger keeps its own unit.` + Buttons `Stock movement` (soft mint) & `Supplier receipts` (dark green) | Exact caption + 2 buttons (`DEC-08`): `Stock movement` → **read-only Input movement history modal**; `Supplier receipts` → `/fpc/procurement/purchase-orders` (gated by `supplier_procurement:view`). | Manual Input Stock IN/OUT/Transfer buttons are **not** shown. |

---

## 8. UI/UX Component Structure

```text
src/features/inventory/
├── components/
│   ├── InventoryPageTabs.tsx                      (Modified: 7 global pills, aria-label="Inventory sections")
│   ├── MovementHistoryModal.tsx                   (Modified: optional itemType filter + pagination + title/description)
│   ├── MovementDetailsModal.tsx                   (Reused unchanged)
│   ├── StockMovementModal.tsx                     (Unchanged — strictly Produce-only per DEC-08)
│   ├── CommoditySettingsModal.tsx                 (Unchanged — reference pattern)
│   └── farmer-products/
│       ├── FarmerProductKpiGrid.tsx               (New: 6 KPI cards + +N more units tooltip)
│       ├── FarmerProductUnitCards.tsx             (New: 3 unit-group breakdown cards)
│       ├── FarmerProductFilterBar.tsx             (New: search + 6 filters + date presets + reset)
│       ├── FarmerProductsTable.tsx                (New: 11-col sortable register + pagination + footer bar)
│       ├── FarmerProductDetailModal.tsx           (New: godown stock, batches/cost, suppliers, movements, Edit settings CTA)
│       └── FarmerProductSettingsModal.tsx         (New: nullable reorderLevel + optional valuationRate)
├── pages/
│   ├── InventoryOverviewPage.tsx                  (Modified: 7-tab handler wiring)
│   ├── CommodityInventoryPage.tsx                 (Modified: mount 7-tab InventoryPageTabs above header)
│   └── InventoryItemsPage.tsx                     (Modified: compose Farmer Products view, zero useEffect)
├── utils/
│   ├── inventoryFormat.ts                         (Reused unchanged)
│   └── farmerProductFormat.ts                     (New: pure helpers for date presets, unit-KPI formatting, category labels)
├── api/inventoryApi.ts                            (Modified: add 3 endpoints + cache tags)
└── types/inventory.types.ts                       (Modified: add Farmer Products DTOs)
```

---

## 9. KPI Definitions and Calculations (Exact Server Rules)

All KPIs respect the active `scopeFpcId` (tenant-isolated for `FpcAdmin`; optional cross-tenant `fpcId` for `TsfAdmin`) and active filters where noted.

| KPI | Exact Calculation | Filter Sensitivity | Edge Cases |
|---|---|---|---|
| **Total products** | `COUNT(*)` of rows in `filtered` CTE (same set as register table `totalCount`). | Respects all filters (incl. `storeId`, `category`, `supplierId`, `unit`, `stockStatus`, `search`, `dateFrom`/`dateTo`). | `0` when no matches. |
| **Low stock** | `COUNT(*)` in `filtered` where `on_hand > 0 AND reorder_level IS NOT NULL AND available <= reorder_level` *(where `available = GREATEST(on_hand - reserved, 0)` — or raw `on_hand - reserved <= reorder_level`, matching `CommodityInventoryPage` line 674)*. | Respects all active filters. | If `reorderConfiguredCount == 0` and `totalProducts > 0`, show **`Not configured`** (never fake `0 products`!). Also expose `outOfStockCount` in subtitle/hint if helpful. |
| **Pending receipts** | `COUNT(DISTINCT po.id)` from `purchase_orders po` where `po.is_deleted = false` AND `po.status IN ('PendingDelivery', 'PartiallyReceived')` (`DEC-02`). | Scoped by `fpc_id`, optional `storeId` (`po.store_id = @storeId`), optional `supplierId` (`po.supplier_id = @supplierId`). Not filtered by product SKU/category unless joined to `purchase_order_lines` *(see Tech Clarification TC-02)*. | `0` when none pending. |
| **Stock IN (period)** | From `inventory_stock_ledger` where `stock_domain = 'Input'` AND `movement_type IN ('Inward', 'Reversal')` AND `reference_type <> 'MANUAL_TRANSFER'` AND `posted_at_utc >= @periodStartUtc AND posted_at_utc < @periodEndExclusiveUtc`. Grouped by normalized `entered_unit` (`SUM(entered_quantity)`). | Scoped by `fpc_id`, optional `storeId`, optional `unit`, optional `dateFrom`/`dateTo` (defaults to **IST today** when no date range selected, `DEC-06`). | Primary unit = highest quantity unit (tie-break: alphabetical unit). Display `"{qty} {primaryUnit}"` + `"+N more units"` with hover/tooltip showing every unit (`DEC-03`). Zero rows → `0` (hint: `No inward movements`). |
| **Stock OUT (period)** | Same as Stock IN, except `movement_type = 'Outward' AND reference_type <> 'MANUAL_TRANSFER'`. | Same as Stock IN. | Same primary-unit + `+N more units` breakdown (`DEC-03`). |
| **Inventory value** | Sum of resolved `purchase_value` across `filtered` rows that have a valid purchase cost (see [Section 15](#15-batch-based-purchase-valuation)). | Respects all active filters. | If `totalProducts > 0` and `configuredValuationCount == 0` (with positive stock) → display **`Not configured`** (never `₹0`). If some stocked rows lack cost → show summed configured value + **`Partial · N unvalued`** hint. Format INR with `formatIndianCurrency(val, { stripZeroDecimals: true })`. |

---

## 10. Unit-Group Calculations (Zero Incompatible Unit Mixing)

Strict bucketing matching `InventoryService.cs` lines 289–295 (case-insensitive trimmed unit check):

| Card | Bucket Key | Matching Units | Card Subtitle | Contents |
|---|---|---|---|---|
| **1** | `KG` | `kg`, `kgs`, `kilogram`, `kilograms` | `Only compatible stock` | Top products (by quantity desc, name asc) + bucket sum **in `kg` only**. |
| **2** | `BAGS` | `bag`, `bags` | `Only bagged inputs` | Top products (by quantity desc, name asc) + bucket sum **in `bags` only**. |
| **3** | `OTHER_UNITS` | All other units (`litre`, `unit`, `nos`, `kit`, `pack`, etc.) | `Litres · units · nos · kits · packs` | **Never sum** `litre` + `unit` + `nos` + `kit` + `pack` together! Display individual product lines with each item's exact unit (`Neem pesticide 40 L · Sprayer 45 units`). `totalQuantity` is intentionally `null` for `OTHER_UNITS` (do not emit a meaningless mixed sum). |

> **Critical Correction vs Overview:** `InventoryOverviewPage` currently populates `TotalQuantity = g.Sum(x => x.Quantity)` for `"OTHER UNITS"`. In the new **Farmer Products** DTO, `OTHER_UNITS` will set `totalQuantity = null` and render per-unit sub-lines (`byUnit[]`) so mixed units are never added together even in the DTO.

---

## 11. Register Columns and Behaviour (Exact 11 Columns)

Card header: **`Farmer products register`**  
Subtitle: **`{totalCount} products · each unit remains separate`**

| # | Header | Data Source | Formatting / Null Rule | Sortable? (`sortBy`) |
|---|---|---|---|---|
| 1 | **SKU** | `input_products.sku` | Monospace/muted (`INP-2026-0001`). | Yes (`sku`) |
| 2 | **Product** | `input_products.name` | Strong primary text; optional subtle pack description title/tooltip. | Yes (`name`, default ASC) |
| 3 | **Category** | `input_products.category` | Mapped via `INPUT_CATEGORY_LABELS` (6 values only, `DEC-09`). | Yes (`category`) |
| 4 | **Available** | `GREATEST(on_hand - reserved, 0)` | `formatInventoryQuantity` (`en-IN`, max 3 decimals). `0` for zero-stock active product (`DEC-10`). | Yes (`available`) |
| 5 | **Reserved** | `reserved_quantity` | `formatInventoryQuantity`. | Yes (`reserved`) |
| 6 | **Unit** | Product/balance `unit` | Lowercase canonical unit (`kg`, `bag`, `litre`, `unit`, `nos`, `kit`, `pack`). | Yes (`unit`) |
| 7 | **Purchase value** | Batch cost / optional manual rate ([Section 15](#15-batch-based-purchase-valuation)) | `formatIndianCurrency(val, { stripZeroDecimals: true })`; if null → `Not configured` (muted); if partial → value + subtle `*` / tooltip (`Partial cost basis`). | Yes (`purchaseValue`, `NULLS LAST`) |
| 8 | **Reorder** | `inventory_farmer_product_settings.reorder_level` | `formatInventoryQuantity` (in product unit); if null → `Not configured`. | Yes (`reorderLevel`, `NULLS LAST`) |
| 9 | **Supplier** | Resolved supplier ([Section 14](#14-supplier-resolution-dec-05)) | `{supplierName}` or `{supplierName} +{supplierCount - 1}` when >1; `—` when none. | Yes (`supplier`, `NULLS LAST`) |
| 10 | **Status** | Derived status | Priority order: (1) `!is_active` → `Inactive` (`.is-inactive`), (2) `on_hand <= 0` → `Out of stock` (`.is-inactive`), (3) `reorder_level IS NOT NULL AND (on_hand - reserved) <= reorder_level` → `Low stock` (`.is-low`), (4) else → `Active` (`.is-active`). | Yes (`status`) |
| 11 | **Actions** | `View` link button | Opens `FarmerProductDetailModal` (`DEC-07`). No inline Stock IN/OUT/Transfer (`DEC-08`). | No |

---

## 12. Search, Filters, Sorting and Pagination

Single compact `.inventory-filter-row` card containing:
1. **Search product / SKU** (`Input`, debounced 300ms via `useDebouncedValue`, placeholder `"Urea, INP-003..."`) — matches `lower(name)` or `lower(sku)` (`LIKE '%...%'`).
2. **Category ▾** (`Select`) — `All categories` + exact 6 `INPUT_PRODUCT_CATEGORIES` (`DEC-09`).
3. **Godown ▾** (`Select`, searchable) — `All godowns` + active/all stores from `useGetStoresQuery`. Changing this switches `DEC-10` behavior automatically (global LEFT JOIN vs godown-scoped INNER stock filter).
4. **Status ▾** (`Select`) — `All statuses`, `Active`, `LowStock` (`Low stock`), `OutOfStock` (`Out of stock`), `Inactive`, `ReorderNotConfigured` (`Reorder not configured`).
5. **Supplier ▾** (`SupplierLookupSelect`, `variant="directory"`, `allowClear`, `clearLabel="All suppliers"`) — server-side searchable lazy-loaded lookup (20/page).
6. **Unit ▾** (`Select`) — `All units` + `INPUT_UNITS` (union with any distinct units returned in `availableUnits[]`).
7. **Date range ▾** (`Select` presets + conditional `Custom` `DatePicker` pair for `dateFrom` / `dateTo`) — see Section 13.
8. **Reset button (`↻`)** — clears all filters & date range synchronously and resets `pageNumber` to `1`.

**Pagination:** Shared `Pagination` component inside table card footer; default `pageSize = 10`, clamped server-side to `1..100`. Changing any filter or sort resets `pageNumber` to `1` synchronously via `usePaginationState`.

**Sorting:** Strict server-side allowlist (`sku`, `name`, `category`, `available`, `reserved`, `unit`, `purchaseValue`, `reorderLevel`, `supplier`, `status`, `updatedAt`) with deterministic tie-breakers (`fpc_id`, `input_product_id`, `unit`). Invalid `sortBy` or `sortDirection` throws `ValidationException` (HTTP `400`).

---

## 13. Date-Range Filtering & Indian Financial-Year Boundaries (`DEC-06`)

All calendar dates operate strictly in **IST (`Asia/Kolkata`)**, reusing `FinancialYearHelper` (`Fpc.Application/Common/Dates/FinancialYearHelper.cs`) and `IndianDayStartUtc(DateOnly)` (`InventoryService.cs` line 74):

| Preset | `dateFrom` (IST inclusive) | `dateTo` (IST inclusive) | Backend UTC Interval |
|---|---|---|---|
| **Default (no filter)** | `null` | `null` | Register shows **all matching products** (no movement filter). Period IN/OUT KPIs default to **IST today** (`[IndianDayStartUtc(today), IndianDayStartUtc(today + 1))`). |
| **Today** | `todayIst` | `todayIst` | `[IndianDayStartUtc(todayIst), IndianDayStartUtc(todayIst + 1))` |
| **Last 7 days** | `todayIst.AddDays(-6)` | `todayIst` | 7 calendar days inclusive |
| **Last 30 days** | `todayIst.AddDays(-29)` | `todayIst` | 30 calendar days inclusive |
| **This FY** | `FinancialYearHelper.GetFinancialYearBounds(todayIst).Start` (`01 Apr`) | `todayIst` *(capped to today; FY ends `31 Mar`)* | Current Indian FY to date |
| **Custom** | User `dateFrom` | User `dateTo` | Inclusive IST day range; if `dateFrom > dateTo`, return HTTP `400` (`ValidationException`). |

**When `dateFrom` or `dateTo` is provided:**
1. Register table filters to products having **at least one** `inventory_stock_ledger` row (`stock_domain = 'Input'`, `fpc_id = scopeFpcId`, optional `store_id = @storeId`) within the UTC interval (`EXISTS (...)`).
2. `summary.stockInByUnit[]` and `summary.stockOutByUnit[]` (excluding `MANUAL_TRANSFER`) are scoped to that exact same period.
3. KPI labels dynamically switch from `Stock IN today` / `Stock OUT today` to `Stock IN (period)` / `Stock OUT (period)` (or preset label, e.g., `Stock IN (7d)`).

---

## 14. Supplier Resolution (`DEC-05`)

Deterministic single-supplier selection per `input_product_id` in SQL (`LATERAL` / `ROW_NUMBER()` CTE, zero N+1):

1. **Priority 1 — Preferred active link:** `input_product_suppliers` (`is_deleted = false AND is_preferred = true`) joined to active non-deleted `suppliers`. If duplicate `is_preferred = true` rows exist, pick deterministically by `last_modified_at_utc DESC NULLS LAST, created_at_utc DESC, id DESC`.
2. **Priority 2 — Latest GRN / PO supplier:** Most recent non-deleted `goods_receipts` line for that product (`received_at_utc DESC, id DESC`), falling back to most recent non-cancelled non-deleted `purchase_orders` line (`order_date DESC, created_at_utc DESC, id DESC`).
3. **Priority 3 — First active link:** Any remaining non-deleted `input_product_suppliers` row ordered deterministically by `created_at_utc ASC, id ASC`.
4. **Additional count:** `supplierCount = COUNT(DISTINCT supplier_id)` across active `input_product_suppliers` rows for that product. UI renders `{supplierName}` when `supplierCount <= 1` and `{supplierName} +{supplierCount - 1}` when `supplierCount > 1`.
5. **Supplier filter (`?supplierId=...`):** Matches any product linked to `@supplierId` in `input_product_suppliers` OR received from `@supplierId` in `store_input_batches` (ensuring historical supplier stock still appears even if a link was later removed).

*Do not mutate or deduplicate existing `input_product_suppliers` rows silently.*

---

## 15. Batch-Based Purchase Valuation (`DEC-04` + Confirmed Rules)

### Authoritative Source Rule
- **Primary source:** `store_input_batches` where `is_deleted = false AND is_active = true AND remaining_quantity > 0` (filtered by `store_id = @storeId` when a godown is selected) AND `unit = balance_unit` *(strict unit compatibility guard!)*:
  - `batch_valued_qty = SUM(remaining_quantity) FILTER (WHERE original_unit_cost IS NOT NULL)`
  - `batch_value = SUM(remaining_quantity * original_unit_cost) FILTER (WHERE original_unit_cost IS NOT NULL)`
  - `weighted_avg_batch_cost = batch_value / batch_valued_qty` (when `batch_valued_qty > 0`).
- **Optional fallback source (`DEC-04`):** `inventory_farmer_product_settings.valuation_rate` (nullable INR per product unit, entered explicitly by authorized `FpcAdmin` user — **never** defaulted or populated from farmer selling prices).
- **FORBIDDEN source:** `input_product_farmer_prices.effective_inclusive_price` must **NEVER** be joined or read in Inventory valuation.

### Exact Per-Product Aggregation Formula
For a product with `on_hand_quantity` (in its unit):
1. If `on_hand_quantity <= 0`: `purchase_value = 0`, `cost_basis = 'ZeroStock'`, not counted as unconfigured.
2. Else if `batch_valued_qty >= on_hand_quantity` *(full batch cost coverage)*:
   - `purchase_value = ROUND(batch_value, 2)`
   - `cost_basis = 'BatchCost'`, `is_partial_cost = false`.
3. Else if `batch_valued_qty > 0` and `batch_valued_qty < on_hand_quantity` *(partial batch cost coverage)*:
   - If `settings.valuation_rate IS NOT NULL`:
     - `purchase_value = ROUND(batch_value + (on_hand_quantity - batch_valued_qty) * settings.valuation_rate, 2)`
     - `cost_basis = 'BatchPlusManualRate'`, `is_partial_cost = false`.
   - Else *(missing cost for uncovered qty)*:
     - `purchase_value = ROUND(batch_value, 2)` *(valued portion only)*
     - `cost_basis = 'PartialBatchCost'`, `is_partial_cost = true` (flagged in `unconfiguredValuationCount` / `valuationPartial`).
4. Else (`batch_valued_qty == 0` — no batch cost recorded):
   - If `settings.valuation_rate IS NOT NULL`:
     - `purchase_value = ROUND(on_hand_quantity * settings.valuation_rate, 2)`
     - `cost_basis = 'ManualRate'`, `is_partial_cost = false`.
   - Else:
     - `purchase_value = NULL` (UI displays **`Not configured`**, NEVER `₹0`!)
     - `cost_basis = 'NotConfigured'`, counted in `unconfiguredValuationCount`.

### Summary Rollup Rule
- `totalInventoryValue`: sum of non-null `purchase_value` across `filtered` stocked rows; `null` if stocked rows exist and **zero** have any cost (`configuredValuationCount == 0`).
- `valuationPartial`: `true` if any stocked row has `cost_basis IN ('PartialBatchCost', 'NotConfigured')` while at least one row has a configured value.

---

## 16. Reorder Configuration (`DEC-04`)

- Stored in `public.inventory_farmer_product_settings`:
  - `reorder_level numeric(18,3) NULL` — always interpreted in the linked `input_products.unit` (**never** named `_kg`).
  - `valuation_rate numeric(18,2) NULL` — optional manual INR/unit fallback when batch costs are absent.
- `null` explicitly means **Not configured** (never treated as `0`). Passing `null` in `PUT` clears the setting cleanly.
- No hardcoded defaults or seed values are inserted.
- Audit columns (`created_at_utc`, `created_by_user_id`, `last_modified_at_utc`, `last_modified_by_user_id`) and concurrency token match `InventoryCommoditySetting`.

---

## 17. Detail Modal Requirements (`DEC-07`)

Clicking **`View`** on a register row opens `FarmerProductDetailModal` (lazy-fetching `GET /api/v1/inventory/farmer-products/{inputProductId}` + optional `storeId`):
1. **Header:** Product Name, `SKU`, Category badge, Status pill (`Active`, `Low stock`, `Out of stock`, `Inactive`), Tracking flags (`Batch tracked`, `Expiry tracked`, `Mfg date tracked`).
2. **Stock & Settings Summary:** On hand, Reserved, Available, Unit, Reorder level (`Not configured` if null), Valuation rate / Cost basis, Purchase value.
   - **`Edit settings` button** (visible **only** if `useHasPermission('inventory:update') && !isTsfAdmin`) opens `FarmerProductSettingsModal` pre-populated with current nullable `reorderLevel` & `valuationRate`.
3. **Godown Stock Breakdown Table:** Godown name & code, On hand, Reserved, Available.
4. **Active Batches & Purchase Cost Table:** Batch number, Godown, Supplier, Expiry date, Remaining quantity, Unit cost (excl. GST), Line value — sourced from `store_input_batches`. Shows `"No batch records"` gracefully if empty.
5. **Linked Suppliers Table:** Supplier name, Preferred badge, Supplier SKU, Offer unit price, Status.
6. **Recent Movements (Last 10):** Read-only rows from `inventory_stock_ledger` (`StockDomain.Input`) with link to open full `MovementHistoryModal` filtered to that `inputProductId` (`DEC-08`).

---

## 18. Navigation Behaviour (`DEC-01` & `DEC-08`)

`InventoryPageTabs` displays **all seven pills globally** across `/fpc/inventory`, `/fpc/inventory/commodity`, and `/fpc/inventory/farmer-products`:

`Overview` | `Commodity` | `Farmer products` | `Godowns` | `Transfers` | `Movements` | `Adjustments`

| Pill | Active On | Click Action on Overview | Click Action on Commodity | Click Action on Farmer Products (`DEC-08` compliant) |
|---|---|---|---|---|
| **Overview** | `/fpc/inventory` | Stay | Navigate `/fpc/inventory` | Navigate `/fpc/inventory` |
| **Commodity** | `/fpc/inventory/commodity` | Navigate `/fpc/inventory/commodity` | Stay | Navigate `/fpc/inventory/commodity` |
| **Farmer products** | `/fpc/inventory/farmer-products` | Navigate `/fpc/inventory/farmer-products` | Navigate `/fpc/inventory/farmer-products` | Stay |
| **Godowns** | — | Navigate `/fpc/stores` | Navigate `/fpc/stores` | Navigate `/fpc/stores` |
| **Transfers** | — | Existing Produce `StockMovementModal(transfer)` | Switch inner tab to `transfers` | Navigate `/fpc/inventory/commodity` *(Produce-only — see TC-01)* |
| **Movements** | — | Open `MovementHistoryModal` (all domains) | Switch inner tab to `movements` | Open read-only `MovementHistoryModal(itemType='FarmerProduct')` |
| **Adjustments** | — | Existing Produce `StockMovementModal(adjust)` | Switch inner tab to `valuation` or open Produce adjust | Navigate `/fpc/inventory/commodity` *(Produce-only — see TC-01)* |

> **Accessibility Note:** Give `InventoryPageTabs` `aria-label="Inventory sections"` and keep Commodity's inner tab bar labeled `aria-label="Commodity inventory sections"` so screen readers and Vitest queries distinguish them cleanly.

---

## 19. Frontend Architecture & State Management

- **Stack:** React 19, TypeScript, Redux Toolkit / RTK Query, existing design system & Tailwind CSS + centralized `src/styles/components/inventory.css`. No new packages, no new state library.
- **Zero `useEffect`:** Use RTK Query hooks, `useDebouncedValue`, `usePaginationState`, `useMemo`, and synchronous event handlers only.
- **Consolidated State Objects:**
  - `FarmerProductFiltersState`: `{ search, category, storeId, stockStatus, supplierId, selectedSupplierFallback, unit, datePreset, dateFrom, dateTo }`.
  - `FarmerProductUiState`: `{ selectedProductId, settingsProduct, historyOpen, historyItemId, error }`.
- **Caching & Invalidation:**
  - Provide `{ type: TAG_TYPES.Stock, id: 'INVENTORY_FARMER_PRODUCTS' }` and `{ type: TAG_TYPES.Stock, id: \`INVENTORY_FP_${id}\` }`.
  - Invalidate `'INVENTORY_FARMER_PRODUCTS'` and `'INVENTORY_OVERVIEW'` after `updateInventoryFarmerProductSettings`, and verify `purchaseOrdersApi` (goods receipt) and `farmerPurchasesApi` (purchase/reversal) invalidate `TAG_TYPES.Stock` or `'INVENTORY_FARMER_PRODUCTS'` so stock refreshes automatically.
- **Strict Rules:** No hardcoded screenshot numbers; no global shell redesign; keep all error alerts inside existing `.inventory-form-error` / `Alert` infrastructure; responsive breakpoints matching `inventory.css`.

---

## 20. Backend Service Architecture

- **Controller (`InventoryController.cs`):** Thin endpoints delegating directly to `IInventoryService` with `CancellationToken ct`.
- **Partial Service (`Fpc.Infrastructure/Features/Inventory/InventoryService.FarmerProducts.cs`):**
  - Keeps `InventoryService.cs` from growing past 1827 lines.
  - Uses parameterized `DbCommand` CTE queries matching `BuildCommodityRegisterSql` (zero SQL string interpolation of user input, zero N+1 queries, single-pass aggregation for summary/unit-groups/rows).
  - Reuses `ResolveScopeFpcIdForRead`, `ResolveTargetFpcIdForWrite`, `IndianDayStartUtc`, `FinancialYearHelper`, `ResolveDescending`, `AddParameters`, and `MapLedgerRowsAsync`.
- **Daily Transfer Fix (`InventoryService.cs`):** In `GetOverviewAsync`, add `&& l.ReferenceType != ReferenceTypeManualTransfer` to `inputTodayQuery` (line 362) and optionally refresh `lowStockFarmerProductCount` / `farmerProductLowStockConfigured` / `farmerProductInventoryValue` from the shared helper.
- **Read-Only Guard (`DEC-08`):** `PostStockInAsync`, `PostStockOutAsync`, and `PostTransferAsync` remain strictly `StockDomain.Produce` — zero Input write methods added.

---

## 21. Database Schema & Migration Design (`DEC-04`, Local Dev Only)

> **Never modify `20261221122300_AddInventoryModule` or `20261222061019_AddCommodityInventorySettings`.**  
> Add **one new additive, reversible migration**: `AddFarmerProductInventorySettings`.

### Table: `public.inventory_farmer_product_settings`
Mirrors `public.inventory_commodity_settings` (`20261222061019_AddCommodityInventorySettings.cs`) verbatim:

| Column | Type | Nullable | Notes |
|---|---|---|---|
| `id` | `uuid` | NO | PK (`pk_inventory_farmer_product_settings`) |
| `fpc_id` | `uuid` | NO | FK → `public.fpcs(id)` (`ON DELETE RESTRICT`) |
| `input_product_id` | `uuid` | NO | FK → `public.input_products(id)` (`ON DELETE RESTRICT`) |
| `reorder_level` | `numeric(18,3)` | YES | In product's own unit (never `_kg`); null = Not configured |
| `valuation_rate` | `numeric(18,2)` | YES | Optional manual INR/unit fallback; null = Not configured |
| `created_at_utc` | `timestamptz` | NO | Audit |
| `created_by_user_id` | `uuid` | YES | Audit |
| `last_modified_at_utc` | `timestamptz` | YES | Audit |
| `last_modified_by_user_id` | `uuid` | YES | Audit |
| `is_deleted` | `boolean` | NO | Soft delete flag |
| `concurrency_token` | `bigint` | NO | EF Core `IsRowVersion()` concurrency token |

### Constraints, Indexes & Forced RLS SQL
- **Check Constraint:** `ck_inventory_farmer_product_settings_non_negative`: `(valuation_rate IS NULL OR valuation_rate >= 0) AND (reorder_level IS NULL OR reorder_level >= 0)`
- **Unique Partial Index:** `ux_inventory_farmer_product_settings_fpc_product` on `(fpc_id, input_product_id)` `WHERE is_deleted = false`
- **Lookup Index:** `ix_inventory_farmer_product_settings_input_product_id` on `(input_product_id)`
- **Optional Read Index *(only after Phase 0 duplicate/EXPLAIN check)*:** `ix_input_product_suppliers_fpc_supplier_product` on `(fpc_id, supplier_id, input_product_id) WHERE is_deleted = false`. *(Do NOT add unique partial index on `is_preferred` until local data is audited for duplicates!)*
- **RLS SQL (exact repo convention from `20261222061019_AddCommodityInventorySettings.cs`):**
```sql
ALTER TABLE public.inventory_farmer_product_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_farmer_product_settings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fpc_tenant_isolation_policy ON public.inventory_farmer_product_settings;
CREATE POLICY fpc_tenant_isolation_policy ON public.inventory_farmer_product_settings FOR ALL
    USING (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true')
    WITH CHECK (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid);
```
- **Down Migration:** Drop policy, `NO FORCE`, `DISABLE` RLS, drop `inventory_farmer_product_settings`. Fully reversible.

---

## 22. API Contracts & Response DTOs

> **Backward Compatibility:** `GET /api/v1/inventory/items?itemType=FarmerProduct` remains **100% unchanged**.  
> **No Manual Input Write APIs (`DEC-08`):** No `stock-in`, `stock-out`, or `transfers` endpoints for `StockDomain.Input`.

### 1. `GET /api/v1/inventory/farmer-products`
- **Auth:** `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]` (TsfAdmin read-only)
- **Query:** `search?`, `category?`, `storeId?`, `stockStatus?` (`Active|LowStock|OutOfStock|Inactive|ReorderNotConfigured`), `supplierId?`, `unit?`, `dateFrom?` (`YYYY-MM-DD`), `dateTo?` (`YYYY-MM-DD`), `fpcId?` (ignored for FpcAdmin), `pageNumber=1`, `pageSize=10` (clamped `1..100`), `sortBy?`, `sortDirection?` (`asc|desc`).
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
        "packDescription": "25 kg bag",
        "unit": "kg",
        "onHandQuantity": 775,
        "reservedQuantity": 0,
        "availableQuantity": 775,
        "purchaseValue": 38750.00,
        "unitCost": 50.00,
        "costBasis": "BatchCost",
        "isPartialCost": false,
        "reorderLevel": 200,
        "manualValuationRate": null,
        "supplierId": "0195...",
        "supplierName": "GreenGrow",
        "supplierCount": 2,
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
      "periodLabel": "Today",
      "isCustomDateRange": false,
      "stockInByUnit": [
        { "unit": "bag", "quantity": 120 },
        { "unit": "kg", "quantity": 40 }
      ],
      "stockOutByUnit": [
        { "unit": "bag", "quantity": 35 }
      ],
      "totalInventoryValue": 486250.00,
      "valuationPartial": false,
      "valuationConfiguredCount": 12,
      "unconfiguredValuationCount": 0,
      "reorderConfiguredCount": 12,
      "reorderNotConfiguredCount": 0
    },
    "unitGroups": [
      {
        "groupKey": "KG",
        "title": "Seeds · kg",
        "subtitle": "Only compatible stock",
        "unit": "kg",
        "totalQuantity": 834,
        "items": [
          { "inputProductId": "0195...", "name": "Paddy Seed MTU-1010", "quantity": 775, "unit": "kg" },
          { "inputProductId": "0195...", "name": "Maize Hybrid Seed", "quantity": 59, "unit": "kg" }
        ]
      },
      {
        "groupKey": "OTHER_UNITS",
        "title": "Other units",
        "subtitle": "Litres · units · nos · kits · packs",
        "unit": null,
        "totalQuantity": null,
        "items": [
          { "inputProductId": "0195...", "name": "Neem Pesticide", "quantity": 40, "unit": "litre" }
        ]
      }
    ],
    "availableUnits": ["kg", "bag", "litre", "unit", "nos", "kit", "pack"]
  }
}
```

### 2. `GET /api/v1/inventory/farmer-products/{inputProductId:guid}`
- **Auth:** `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]`
- **Query:** `storeId?`, `fpcId?` (ignored for FpcAdmin)
- **Response (`InventoryFarmerProductDetailDto`):** Product metadata, tracking flags, `stocks[]` (per godown), `batches[]` (active `store_input_batches`: batchNumber, storeName, supplierName, expiryDate, manufacturingDate, remainingQuantity, originalUnitCost, lineValue), `suppliers[]` (supplierId, supplierName, supplierSku, unitPrice, isPreferred), `reorderLevel`, `manualValuationRate`, `costBasis`, `purchaseValue`, `recentMovements[]` (last 10 `InventoryMovementDto`).

### 3. `PUT /api/v1/inventory/farmer-products/{inputProductId:guid}/settings`
- **Auth:** `[RequirePermission(Permissions.Inventory.Update)]` (NO `[AllowCrossTenant]`; `TsfAdmin` rejected with HTTP `403`).
- **Request:** `{ "reorderLevel": 200.000 | null, "valuationRate": 50.00 | null }` (`[Range(0, 100000000)]`)
- **Response (`InventoryFarmerProductSettingDto`):** `inputProductId`, `fpcId`, `sku`, `name`, `unit`, `reorderLevel`, `valuationRate`, `lastModifiedAtUtc`, `lastModifiedByUserId`.

### 4. Read-Only Movement History (Existing — Reused)
- `GET /api/v1/inventory/movements?itemType=FarmerProduct&itemId={id?}&storeId={id?}&pageNumber=1&pageSize=10`

---

## 23. Authorization & Tenant Isolation

- `InventoryController` keeps `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`.
- Reads enforce `Permissions.Inventory.View` + `[AllowCrossTenant]` (for `TsfAdmin` read-only); `ResolveScopeFpcIdForRead` ignores `filter.FpcId` for `FpcAdmin`.
- Settings write enforces `Permissions.Inventory.Update` (no `[AllowCrossTenant]`) and `ResolveTargetFpcIdForWrite()` throws `ForbiddenException` for `TsfAdmin`.
- All tenant tables (including new `inventory_farmer_product_settings`) enforce PostgreSQL `ENABLE` + `FORCE ROW LEVEL SECURITY` using `fpc_tenant_isolation_policy`.
- Detail and settings endpoints verify `inputProductId` and `storeId` belong to the caller's `fpcId` before any read/write.
- Frontend hides/disables `Edit settings` unless `useHasPermission('inventory:update') && !isTsfAdmin`. `Supplier receipts` respects `useHasPermission('supplier_procurement:view')`.
- Zero PII exposed (business names only).

---

## 24. Error Handling & Validation

- Invalid `sortBy`, `sortDirection`, `category`, `stockStatus`, or `dateFrom > dateTo` → HTTP `400` (`ValidationException`, ProblemDetails with `correlationId`).
- Missing/cross-tenant `inputProductId` → HTTP `404` (`EntityNotFoundException`).
- `TsfAdmin` calling `PUT settings` → HTTP `403` (`ForbiddenException`).
- Negative `reorderLevel` or `valuationRate` → HTTP `400` (API validation + DB check constraint defense-in-depth).
- Missing batch cost or reorder level → `null` / `Not configured` (never `0`).
- Frontend renders inline error alerts with Retry on API failures (never shows fake empty state on error, never exposes raw JSON or stack traces).

---

## 25. Performance & Query Optimization

- Server-side pagination, search, filtering, and sorting (no full-dataset loads in React/Redux).
- Single-pass parameterized SQL CTE for `filtered`, `summary`, `unitGroups`, and paged `items` (zero N+1 queries).
- Lazy detail loading on `View` click (godown breakdown, batches, suppliers, recent movements fetched per product only).
- 300ms search debounce (`useDebouncedValue`) + lazy `SupplierLookupSelect` (`20`/page).
- Leverage existing covering indexes (`ix_inventory_stock_balances_fpc_domain_item`, `ix_inventory_stock_ledger_fpc_domain_posted`, `ix_purchase_orders_fpc_status_date`, `ix_store_input_batches_lookup`).
- Verify query plans via `EXPLAIN (ANALYZE, BUFFERS)` on `fpc_management_dev` during Phase 3/4.

---

## 26. Exact File-Change Matrix

### Frontend (`D:\Manoj_Space\projects\FPC`)
| Path | Action | Responsibility | Dependencies |
|---|---|---|---|
| `src/shared/api/endpoints/inventory.endpoints.ts` | Modify | Add `FARMER_PRODUCTS`, `FARMER_PRODUCT_DETAIL(id)`, `FARMER_PRODUCT_SETTINGS(id)`. | Phase 1 |
| `src/features/inventory/types/inventory.types.ts` | Modify | Add Farmer Products DTOs & filter/settings types. | Phase 1 |
| `src/features/inventory/api/inventoryApi.ts` | Modify | Add `getInventoryFarmerProducts`, `getInventoryFarmerProductDetail`, `updateInventoryFarmerProductSettings`; add `'INVENTORY_FARMER_PRODUCTS'` tag. | Endpoints + types |
| `src/features/inventory/utils/farmerProductFormat.ts` | Create | Pure IST date preset helpers (`Today`, `Last 7d`, `Last 30d`, `This FY`), primary-unit + `+N more units` formatter, category label helper. | None |
| `src/features/inventory/components/InventoryPageTabs.tsx` | Modify | Expand to all **7** tabs globally (`DEC-01`) with `aria-label="Inventory sections"`. | `DEC-01` |
| `src/features/inventory/components/MovementHistoryModal.tsx` | Modify | Optional `itemType`, `itemId`, `title`, `description`, pagination for read-only Input history (`DEC-08`). | `DEC-08` |
| `src/features/inventory/components/farmer-products/FarmerProductKpiGrid.tsx` | Create | 6 KPI cards with `+N more units` tooltip & `Not configured` / `Partial` states. | `farmerProductFormat.ts` |
| `src/features/inventory/components/farmer-products/FarmerProductUnitCards.tsx` | Create | 3 unit-group breakdown cards (`Seeds · kg`, `Inputs · bags`, `Other units`). | Types |
| `src/features/inventory/components/farmer-products/FarmerProductFilterBar.tsx` | Create | Search + 6 filters (reusing `SupplierLookupSelect`, `DatePicker`, 6 categories) + Reset button. | `SupplierLookupSelect` |
| `src/features/inventory/components/farmer-products/FarmerProductsTable.tsx` | Create | 11-column sortable table + `Pagination` + footer caption + `Stock movement` & `Supplier receipts` buttons. | Types + utils |
| `src/features/inventory/components/farmer-products/FarmerProductDetailModal.tsx` | Create | Detail modal (godown, batches/cost, suppliers, movements, `Edit settings`). | `inventoryApi` |
| `src/features/inventory/components/farmer-products/FarmerProductSettingsModal.tsx` | Create | Nullable `reorderLevel` & `valuationRate` form mirroring `CommoditySettingsModal.tsx`. | `inventoryApi` |
| `src/features/inventory/pages/InventoryItemsPage.tsx` | Modify | Compose Farmer Products screen (zero `useEffect`, consolidated `filters`/`ui`, `activeKey="farmer-products"`). | New components |
| `src/features/inventory/pages/InventoryOverviewPage.tsx` | Modify | Wire 7-tab `handleTabNavigate` (`DEC-01`). | `InventoryPageTabs` |
| `src/features/inventory/pages/CommodityInventoryPage.tsx` | Modify | Mount `<InventoryPageTabs activeKey="commodity" ... />` above header (line 557); preserve inner 7 tabs. | `InventoryPageTabs` |
| `src/styles/components/inventory.css` | Modify | Add minimal centralized styles for filter bar, KPI `+N more units` hint, unit-group cards, footer action bar, detail batch table. | Design tokens |
| `src/features/inventory/InventoryModule.test.tsx` | Modify | Update 7-tab assertions (`DEC-01`) with scoped `tablist` queries + add full Farmer Products test suite. | UI complete |
| `src/features/supplier-procurement/api/purchaseOrdersApi.ts` | Verify | Confirm goods receipt invalidates `TAG_TYPES.Stock` (add `'INVENTORY_FARMER_PRODUCTS'` only if missing). | Phase 0 check |
| `src/features/farmer-purchases/api/*.ts` | Verify | Confirm farmer purchase/reversal invalidates `TAG_TYPES.Stock` (add only if missing). | Phase 0 check |
| `src/features/inventory/components/StockMovementModal.tsx` | **Do not modify** | Remains strictly Produce-only (`DEC-08`). | — |

### Backend (`D:\Manoj_Space\projects\FPC Backend`)
| Path | Action | Responsibility | Dependencies |
|---|---|---|---|
| `src/Fpc.Domain/Entities/InventoryEntities.cs` | Modify | Add `InventoryFarmerProductSetting`. | Phase 1 |
| `src/Fpc.Infrastructure/Persistence/Configurations/InventoryConfigurations.cs` | Modify | Configure `inventory_farmer_product_settings`, checks, indexes, FKs. | Entity |
| `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs` & `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs` | Modify | Add `DbSet<InventoryFarmerProductSetting>`. | Entity |
| `src/Fpc.Infrastructure/Migrations/<timestamp>_AddFarmerProductInventorySettings.cs` | Create | Additive reversible migration with forced RLS (`DEC-04`). | EF config |
| `src/Fpc.Application/Features/Inventory/InventoryDtos.cs` | Modify | Add Farmer Products register, summary, unit-group, detail, settings DTOs. | Phase 1 |
| `src/Fpc.Application/Features/Inventory/IInventoryService.cs` | Modify | Add `GetFarmerProductsAsync`, `GetFarmerProductDetailAsync`, `UpdateFarmerProductSettingsAsync`. | DTOs |
| `src/Fpc.Infrastructure/Features/Inventory/InventoryService.FarmerProducts.cs` | Create | Parameterized SQL CTE register, KPIs, unit groups, batch cost valuation, supplier resolution, pending receipts, detail, settings upsert. | Migration + DTOs |
| `src/Fpc.Infrastructure/Features/Inventory/InventoryService.cs` | Modify | Exclude `MANUAL_TRANSFER` from `inputTodayRows` in `GetOverviewAsync`; keep `GetItemsAsync` and Produce write methods untouched. | Phase 3 |
| `src/Fpc.Api/Controllers/V1/InventoryController.cs` | Modify | Add 3 new Farmer Products endpoints (no manual Input write endpoints). | Service |
| `tests/Fpc.Tests/Features/Inventory/InventoryServiceTests.cs` | Modify | Comprehensive Farmer Products tests (Section 27). | Phase 3 |
| `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` | Verify | Confirm new endpoints pass fail-closed auth audit. | Phase 3 |
| `src/Fpc.Infrastructure/Migrations/20261221122300_AddInventoryModule.cs` | **Do not modify** | Applied migration — immutable. | — |
| `src/Fpc.Infrastructure/Migrations/20261222061019_AddCommodityInventorySettings.cs` | **Do not modify** | Applied migration — immutable. | — |

---

## 27. Testing Matrix (Frontend, Backend, Database, Security & Regression)

| Category | Required Verification Cases |
|---|---|
| **Backend Unit / Integration** | Register accuracy (`Available = OnHand - Reserved`); zero-stock active products shown globally & hidden when `storeId` set (`DEC-10`); `LowStock` / `OutOfStock` / `Inactive` / `ReorderNotConfigured` statuses; batch-cost valuation from `store_input_batches.original_unit_cost` (**proving `input_product_farmer_prices` is ignored!**); missing cost → `NotConfigured` (never `₹0`); partial valuation flag; mixed units never summed; primary unit + extra unit counts (`DEC-03`); supplier priority (`is_preferred` → latest GRN/PO → first active) + duplicate preferred tie-break + `+N` count (`DEC-05`); pending receipts counts `PendingDelivery` & `PartiallyReceived` only (`DEC-02`); IST day boundaries & `This FY` (`01 Apr`–`today`) date-range filtering (`DEC-06`); `MANUAL_TRANSFER` excluded from daily Input IN/OUT; invalid `sortBy`/`sortDirection`/`category`/`stockStatus`/`dateFrom > dateTo` → HTTP `400`. |
| **Security & Isolation** | FPC A cannot read or update FPC B's products, batches, suppliers, POs, or settings; `TsfAdmin` gets read-only access on `GET` and HTTP `403` on `PUT settings`; `AuthorizationIntentAuditTests` passes; no manual Input stock-in/out/transfer routes exist (`DEC-08`). |
| **Database Verification** | Migration applies & rolls back cleanly on local `fpc_management_dev`; `relrowsecurity = true` & `relforcerowsecurity = true` & `fpc_tenant_isolation_policy` verified; negative `reorder_level` / `valuation_rate` rejected by check constraint; duplicate active `(fpc_id, input_product_id)` rejected; `EXPLAIN (ANALYZE, BUFFERS)` confirms index usage; zero reads/writes to WIP tables (`inventory_items`, `inventory_item_stocks`, `inventory_movements`). |
| **Frontend Tests (Vitest/RTL)** | 7 global tabs rendered across Overview, Commodity, and Farmer Products (`DEC-01`, scoped `tablist` assertions); 6 KPI cards incl. `+N more units` tooltip, `Not configured`, `Partial`; 3 unit cards without cross-unit summing; all 6 filters + presets + Reset button (synchronous page-1 reset); 11 exact columns & sorting params; `View` modal (godown, batches, suppliers, movements, `Edit settings` gated by permission & non-`TsfAdmin`); `Stock movement` opens read-only `MovementHistoryModal(itemType='FarmerProduct')` with zero manual Input write actions; `Supplier receipts` navigates to `/fpc/procurement/purchase-orders`; cache invalidation on settings save; zero `useEffect` in new/modified Farmer Products components. |
| **Regression Tests** | Inventory Overview (`GetOverviewAsync` + 7 tabs); Commodity Inventory (all 7 inner tabs, 6 KPIs, 11 cols, CSV export, `CommoditySettingsModal`, Produce `StockMovementModal`); `GET /api/v1/inventory/items?itemType=FarmerProduct` compatibility; Flow 03 Goods Receipt (still updates `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches.original_unit_cost`); Flow 04 Farmer Purchase & Reversal (still updates Input balances & ledger). |
| **Browser E2E Verification** | Authenticated testing against local backend + PostgreSQL with multiple godowns, mixed units, zero-stock product, configured/unconfigured reorder, batch cost valuation, multiple suppliers, date presets, all 7 tabs, side-by-side comparison against reference screenshot, zero console/network errors. *(Do not claim screenshot parity until completed.)* |

---

## 28. Risk and Mitigation Register (All 5 Critical Risks Addressed)

| Risk | Impact | Mandatory Mitigation & Restrictions | Required Verification Test |
|---|---|---|---|
| **Risk 1: Stock inconsistency** | Manual Input stock adjustments could modify `inventory_stock_balances` without updating `store_input_batches`, breaking batch tracking and cost accuracy. | Keep **`DEC-08`** strictly read-only. Do **not** add manual Input stock-in/out/transfer endpoints or UI. Leave `GoodsReceiptService` and `FarmerPurchaseService` as sole writers for `StockDomain.Input`. | Assert no manual Input write routes exist; run Goods Receipt & Farmer Purchase regression tests verifying `inventory_stock_balances`, `inventory_stock_ledger`, and `store_input_batches` remain consistent. |
| **Risk 2: Incorrect purchase valuation** | Using `input_product_farmer_prices` (selling price) would inflate/corrupt inventory purchase valuation. | Use `store_input_batches.original_unit_cost` (excl. GST) + optional explicit `inventory_farmer_product_settings.valuation_rate`. Never join `input_product_farmer_prices`. Missing costs return `null` / `Not configured` (never `0`). | Backend test sets a deliberately different `input_product_farmer_prices` value and proves `purchaseValue` uses `store_input_batches.original_unit_cost` only; tests missing-cost and partial-valuation states. |
| **Risk 3: Unit mixing** | Summing `kg` + `bag` + `litre` + `unit` + `nos` + `kit` + `pack` produces meaningless numbers. | Strict unit buckets (`KG`, `BAGS`, `OTHER_UNITS`). Set `totalQuantity = null` for `OTHER_UNITS`. KPIs pick deterministic primary unit + `+N more units` breakdown tooltip (`DEC-03`). Never sum across units in SQL or React. | Mixed-unit dataset test verifying SQL/DTO/UI never add incompatible units together and tooltip lists every unit accurately. |
| **Risk 4: Supplier ambiguity** | Products with multiple suppliers (or duplicate `is_preferred = true` rows) can yield nondeterministic display/sort results. | Strict 3-tier deterministic fallback (`is_preferred` → latest GRN/PO → first active link) with tie-breakers + `+N` badge (`DEC-05`). Do not alter existing supplier data; audit duplicates before proposing any unique partial index. | Test product with 0, 1, multiple, and duplicate-preferred suppliers; verify deterministic output and `supplierId` filter matches all linked suppliers. |
| **Risk 5: Overwriting existing uncommitted work** | Both repos have substantial uncommitted Commodity Inventory changes (`11` frontend files, `16` backend files, applied migrations). | Run Git status/diff audit before editing (Phase 0). Never reset, clean, stash, checkout, or revert. Make narrow edits only; avoid unrelated formatting/refactors; never edit applied migrations (`20261221122300_AddInventoryModule`, `20261222061019_AddCommodityInventorySettings`). | Review `git diff` after implementation to confirm every existing Commodity change is preserved and no unrelated lines changed. |

---

## 29. Implementation Phases & Dependencies

### Phase 0 — Existing Work & Repository Safety Audit *(Read-Only)*
- Confirm `git status` and `git diff` in both repos (already baselined in Section 3.1).
- Check `input_product_suppliers` for duplicate `is_preferred = true` rows and inspect `store_input_batches.original_unit_cost` coverage on local `fpc_management_dev` (with tenant session context set).
- Verify whether `purchaseOrdersApi.ts` and `farmerPurchasesApi` already invalidate `TAG_TYPES.Stock`.
- Confirm migration history matches Section 6.
- *Dependency:* None. *Gate:* Baseline recorded; zero modifications made.

### Phase 1 — Final Architecture & Contract Review
- Lock exact DTO property names, query parameter names, sort allowlist, and status priority (Sections 9–22).
- Resolve the two minor technical clarifications below (Section 30) without reopening `DEC-01`–`DEC-10`.
- *Dependency:* Phase 0 + separate user approval to start implementation.

### Phase 2 — Local Database Design & Migration
- Add `InventoryFarmerProductSetting`, EF configuration, `DbSet`, and new additive migration `AddFarmerProductInventorySettings` with forced RLS SQL (Section 21).
- Review generated SQL before applying; confirm zero changes to existing migrations or WIP tables.
- Apply **only** to local `fpc_management_dev`. Verify RLS, checks, FKs, and rollback.
- *Dependency:* Phase 1.

### Phase 3 — Backend Implementation
- Add DTOs, `IInventoryService` members, `InventoryService.FarmerProducts.cs` (single-pass parameterized CTE, unit groups, batch cost valuation, supplier resolution, pending receipts, date-range filter, sorting/pagination, detail, settings upsert).
- Add 3 `InventoryController` endpoints (no manual Input write endpoints).
- Fix `MANUAL_TRANSFER` exclusion in `GetOverviewAsync` `inputTodayRows`.
- Keep `GetItemsAsync` and Produce write endpoints untouched.
- *Dependency:* Phase 2.

### Phase 4 — Backend Testing, Security & Query Plans
- Add all xUnit cases from Section 27; verify `AuthorizationIntentAuditTests`; run `dotnet build` & `dotnet test`.
- Run `EXPLAIN (ANALYZE, BUFFERS)` on the register SQL against `fpc_management_dev`.
- Verify Goods Receipt and Farmer Purchase regressions pass.
- *Dependency:* Phase 3.

### Phase 5 — Frontend API & UI Implementation
- Update `inventory.endpoints.ts`, `inventory.types.ts`, `inventoryApi.ts`, `farmerProductFormat.ts`, and centralized `inventory.css`.
- Expand `InventoryPageTabs` to 7 global pills and mount on `CommodityInventoryPage` (preserving inner tabs) and `InventoryOverviewPage` / `InventoryItemsPage`.
- Extend `MovementHistoryModal` for read-only Input filtering.
- Build the 6 `components/farmer-products/*` components and wire into `InventoryItemsPage.tsx` (zero `useEffect`, consolidated state).
- Verify cache invalidation links in procurement/farmer-purchase APIs.
- *Dependency:* Phase 3 (Phase 4 preferred before final sign-off).

### Phase 6 — Frontend Testing & Regression
- Update `InventoryModule.test.tsx` (scoped 7-tab checks) and add comprehensive Farmer Products tests.
- Run ESLint, Vitest, and `npm run build`.
- *Dependency:* Phase 5.

### Phase 7 — End-to-End Browser Verification
- Test authenticated UI against local backend + `fpc_management_dev` using real workflows (multiple godowns, mixed units, zero-stock products, configured/unconfigured reorder, batch cost valuation, suppliers, date presets, all 7 tabs).
- Capture side-by-side verification against reference screenshot; verify zero console/network errors.
- *Dependency:* Phases 4 & 6.

### Phase 8 — Final Delivery Report
- Report exact modified/created files, migration details, implemented API endpoints, test/build results, browser verification evidence, remaining limitations, and any deviations.
- *Dependency:* Phase 7.

---

## 30. Technical Clarifications (Do NOT Reopen Approved Business Decisions)

These are narrow implementation details to confirm quickly before/during Phase 1 — **none** reopen `DEC-01`–`DEC-10`:

- **TC-01 — `Transfers` & `Adjustments` top pills when clicked from Farmer Products:** Under `DEC-01`, all 7 pills appear globally; under `DEC-08`, Farmer Products has no manual Input Transfer/Adjustment operations. Recommended default: clicking `Transfers` or `Adjustments` from Farmer Products navigates to `/fpc/inventory/commodity` (with a clear Produce-only context) rather than opening an Input stock modal.
- **TC-02 — `Pending receipts` KPI when `category` / `unit` / `search` filter is active:** Recommended default: `Pending receipts` scopes strictly by `fpc_id`, `storeId`, and `supplierId` (PO-level counts), while remaining unaffected by product-level text/category/unit filters so PO counts are not double-counted across multi-line POs.
- **TC-03 — Syncing `InventoryOverviewPage` Farmer Product low-stock & value KPIs:** `InventoryOverviewPage.tsx` (lines 229–237) already binds `overview.farmerProductLowStockConfigured` and `overview.lowStockFarmerProductCount`. Should Phase 3 also wire `GetOverviewAsync` to the new shared settings/batch-cost helper (recommended), or leave Overview counts untouched in this phase?

---

## 31. Final Acceptance Checklist

- [ ] **UI Parity:** Matches reference structure (7 global pills, header, 6 KPI cards, 3 unit cards, search + 6 filters + Reset, 11-col register, footer caption + 2 buttons) — verified in live browser before claiming parity.
- [ ] **Global 7 Tabs (`DEC-01`):** Displayed consistently on Overview, Commodity (above inner 7 tabs), and Farmer Products; `InventoryModule.test.tsx` passes.
- [ ] **Pending Receipts (`DEC-02`):** Counts `PendingDelivery` & `PartiallyReceived` POs only.
- [ ] **Unit Integrity (`DEC-03` & Risk 3):** Zero cross-unit summation in SQL, DTOs, or React; `OTHER_UNITS` emits `totalQuantity: null`; KPIs show primary unit + `+N more units` tooltip.
- [ ] **Settings Table (`DEC-04`):** `inventory_farmer_product_settings` created via new local additive migration with nullable `reorder_level`/`valuation_rate`, checks, unique active index, FKs, and forced RLS.
- [ ] **Supplier Resolution (`DEC-05` & Risk 4):** Deterministic priority (`is_preferred` → latest GRN/PO → first active) + `+N` badge.
- [ ] **Date Range (`DEC-06`):** Movement-based product filter + period-scoped IN/OUT summaries; presets `Today`, `Last 7 days`, `Last 30 days`, `This FY` (`01 Apr`–today IST), `Custom`.
- [ ] **Detail & Settings Modal (`DEC-07`):** Shows godown stock, batches/cost, suppliers, recent movements, and permission-gated settings edit.
- [ ] **Read-Only Movements (`DEC-08` & Risk 1):** Zero manual Input Stock IN/OUT/Transfer APIs or UI; `Stock movement` opens read-only Input movement history; Produce `StockMovementModal` untouched.
- [ ] **Categories (`DEC-09`):** Existing 6 `InputProductCategory` values only (no `SoilHealth`).
- [ ] **Zero-Stock Visibility (`DEC-10`):** Zero-stock active products shown globally; godown-scoped when `storeId` is selected.
- [ ] **Valuation Accuracy (Risk 2):** Uses `store_input_batches.original_unit_cost` (never `input_product_farmer_prices`); missing costs display `Not configured` / partial indicator (never `0`).
- [ ] **Security & Isolation:** Forced PostgreSQL RLS, `inventory:view`/`inventory:update` checks, `TsfAdmin` read-only (`403` on writes), `AuthorizationIntentAuditTests` green.
- [ ] **Compatibility & Regressions:** `GET /api/v1/inventory/items?itemType=FarmerProduct` unchanged; zero regressions in Inventory Overview, Commodity Inventory, Goods Receipt, and Farmer Purchase.
- [ ] **Code Hygiene & Safety:** Zero unnecessary `useEffect`; centralized `inventory.css`; zero hardcoded sample values; existing uncommitted work preserved (Risk 5); applied migrations untouched; local dev only (zero production changes).
- [ ] **Verification Complete:** `dotnet build`, `dotnet test`, ESLint, Vitest, `npm run build`, `EXPLAIN ANALYZE`, and live browser check all pass.
