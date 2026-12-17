# FPC Database & Backend Architecture Plan: Global Commodity Master & Cross-FPC Analytics Readiness

**Document ID:** `09-global-commodity-and-cross-fpc-analytics-readiness-plan.md`  
**Status:** Proposed — Pending User Review & Approval (**Plan Only; No Code or Database Changes Made**)  
**Repositories Evaluated:**
- Backend: `D:\Manoj_Space\projects\FPC Backend`
- Frontend: `D:\Manoj_Space\projects\FPC`
- Local Database Inspected (Read-Only): `fpc_management_dev` (`PostgreSQL 18`)

**Strict Scope:** Prepares PostgreSQL schemas, relationships, constraints, historical snapshots, indexes, backend validation, and RLS patterns for future cross-FPC analytics. **Does NOT build any dashboard, reporting UI, analytics API, production migration, or deployment.**

---

## 1. Existing Architecture Assessment

### 1.1 Verified Core Strengths (Preserved As-Is)
- **Single Global Commodity Master (`commodities`):** Defined in [`BusinessCatalogEntities.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Domain/Entities/BusinessCatalogEntities.cs#L157-L179) and configured in [`BusinessCatalogConfigurations.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Persistence/Configurations/BusinessCatalogConfigurations.cs#L79-L139). Enforces unique `code` (`uq_commodities_code`), `normalized_name` (`uq_commodities_normalized_name`), `exact_name` (`uq_commodities_exact_name`), checked `item_kind` (`PRODUCE`, `PROCESSED_PRODUCT`, `LIVESTOCK_PRODUCT`, `INPUT_SUPPLY`, `SERVICE_EQUIPMENT`), and `legacy_aliases` (`gin` index). Owned solely by TSF Admin.
- **Centralized GST Master (`commodity_tax_configs`):** Foreign-keyed strictly to `commodities.id` (`ON DELETE RESTRICT`), with separate `cgst_rate_percent`, `sgst_rate_percent`, `igst_rate_percent`, `gst_rate_percent`, date windows, and advisory-lock overlap checks via `ICommodityTaxService` and `TaxCalculationHelper`.
- **Two-Tier Product Separation (`FPC Local Identity` → `Global CommodityId`):**
  - **Flow 03 (`input_products`):** Stores FPC-local `name`, `category`, `pack_description`, `unit`, tenant `sku`, supplier links (`input_product_suppliers`), and batches (`input_product_batches`), while referencing `commodities.id` via `commodity_id`.
  - **Flow 02 (`sales_product_skus`):** Stores FPC-local `sku`, `grade_label`, `unit`, `selling_rate`, referencing `commodities.id` via `commodity_id` (unique per `(fpc_id, commodity_id, grade_label)`).
- **Flow 01 & Flow 02 Line Attribution:** Both `purchase_voucher_lines` and `sales_order_lines` already carry `commodity_id` (`FK -> commodities.id ON DELETE RESTRICT`) directly on every transaction line alongside GST rate/amount snapshots.
- **Tenant Isolation:** All 13 tenant tables (`input_products`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `purchase_vouchers`, `purchase_voucher_lines`, `sales_product_skus`, `sales_orders`, `sales_order_lines`, `inventory_stock_ledger`, `inventory_stock_balances`, `stock_reservations`) enforce PostgreSQL RLS policy `fpc_tenant_isolation_policy`.

### 1.2 Verified Architectural Gaps Blocking Straightforward Cross-FPC Analytics

| Gap ID | Exact Location in Current Code & DB | Impact on Future Cross-FPC Reporting & Integrity |
|---|---|---|
| **GAP-01** | `purchase_order_lines` ([`SupplierProcurementEntities.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Domain/Entities/SupplierProcurementEntities.cs#L125-L154), [`SupplierProcurementConfigurations.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Persistence/Configurations/SupplierProcurementConfigurations.cs#L132-L166)) | **No direct `commodity_id` column or commodity snapshot.** Cross-FPC procurement queries must join tenant-scoped `input_products`. If `InputProduct.CommodityId` changes later, historical PO lines are silently re-attributed to the wrong commodity. |
| **GAP-02** | `inventory_stock_balances` & `inventory_stock_ledger` ([`SharedFoundationEntities.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Domain/Entities/SharedFoundationEntities.cs#L35-L69), [`SharedFoundationConfigurations.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Persistence/Configurations/SharedFoundationConfigurations.cs#L59-L115)) | **`inventory_stock_balances` has NO `commodity_id`** (`item_ref_id` is polymorphic: `CommodityId` for `Produce` vs `InputProduct.Id` for `Input`). **`inventory_stock_ledger.commodity_id` is nullable with NO FK (`commodities.id`) and NO index.** Cross-FPC stock aggregation across `Produce` and `Input` domains cannot query by `commodity_id` consistently. |
| **GAP-03** | `InputCatalogueService.CreateInputProductAsync` & `UpdateInputProductAsync` ([`InputCatalogueService.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs#L240-L360)) | **(a)** Backend does **not** validate `Commodity.ItemKind` (`INPUT_SUPPLY` / `SERVICE_EQUIPMENT`), unlike `ProcurementService` and `SalesProductSkuService` which enforce `PRODUCE`. **(b)** `UpdateInputProductAsync` allows mutating `CommodityId` even after `PurchaseOrderLine`, `GoodsReceipt`, or stock ledger rows exist. |
| **GAP-04** | `input_products` ([`SupplierProcurementConfigurations.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Persistence/Configurations/SupplierProcurementConfigurations.cs#L7-L31)) | Only `(fpc_id, sku)` is unique. No tenant duplicate-variant guard prevents an FPC from creating identical active duplicates (`same fpc_id + commodity_id + name + pack_description + unit`), whereas different brands/packs (e.g., `"IFFCO Urea 45kg"` vs `"Kribhco Urea 45kg"`) remain legitimately allowed. |
| **GAP-05** | PostgreSQL indexes across transaction, stock, and catalog tables | Existing indexes are `fpc_id`-leading (single-tenant OLTP). `purchase_voucher_lines` has `ix_purchase_voucher_lines_commodity_id` (single column); `sales_order_lines` has `ix_sales_order_lines_commodity_id` (single column); `input_products` has `ix_input_products_commodity_id`; `purchase_order_lines`, `inventory_stock_balances`, and `inventory_stock_ledger` lack `commodity_id` indexes entirely. |
| **GAP-06** | `StockPostingRequest` & `PurchaseVoucherLine` / `SalesOrderLine` snapshots | `PurchaseVoucherLine` and `SalesOrderLine` have `CommodityId` and `CommodityNameSnapshot` (`ProductNameSnapshot`), but not `CommodityCodeSnapshot` (while `InputProduct` / `PurchaseOrderLine` only snapshot local `ProductNameSnapshot`). Standardizing `CommodityCodeSnapshot` + `CommodityNameSnapshot` makes historical reporting immune even to TSF Admin commodity display-name renames. |

---

## 2. Database Relationship Diagrams

### 2.1 Current Schema Relationships (Highlighting Gaps)

```mermaid
erDiagram
    COMMODITIES ||--o{ COMMODITY_TAX_CONFIGS : "commodity_id (FK)"
    COMMODITIES ||--o{ INPUT_PRODUCTS : "commodity_id (FK)"
    COMMODITIES ||--o{ SALES_PRODUCT_SKUS : "commodity_id (FK)"
    COMMODITIES ||--o{ PURCHASE_VOUCHER_LINES : "commodity_id (FK)"
    COMMODITIES ||--o{ SALES_ORDER_LINES : "commodity_id (FK)"
    COMMODITIES ||--o{ STOCK_RESERVATIONS : "commodity_id (FK)"

    INPUT_PRODUCTS ||--o{ PURCHASE_ORDER_LINES : "input_product_id (NO commodity_id!)"
    SALES_PRODUCT_SKUS ||--o{ SALES_ORDER_LINES : "sales_product_sku_id"
    PURCHASE_ORDER_LINES ||--o{ GOODS_RECEIPT_LINES : "purchase_order_line_id"

    STORES ||--o{ INVENTORY_STOCK_BALANCES : "store_id (NO commodity_id!)"
    STORES ||--o{ INVENTORY_STOCK_LEDGER : "store_id (commodity_id nullable, NO FK!)"
```

### 2.2 Target Database Relationships (Analytics-Ready)

```mermaid
erDiagram
    COMMODITIES ||--o{ COMMODITY_TAX_CONFIGS : "commodity_id (FK Restrict)"
    COMMODITIES ||--o{ INPUT_PRODUCTS : "commodity_id (FK Restrict, immutable post-txn)"
    COMMODITIES ||--o{ SALES_PRODUCT_SKUS : "commodity_id (FK Restrict, immutable)"
    COMMODITIES ||--o{ PURCHASE_VOUCHER_LINES : "commodity_id (FK Restrict + snapshots)"
    COMMODITIES ||--o{ PURCHASE_ORDER_LINES : "commodity_id (NEW FK Restrict + snapshots)"
    COMMODITIES ||--o{ SALES_ORDER_LINES : "commodity_id (FK Restrict + snapshots)"
    COMMODITIES ||--o{ INVENTORY_STOCK_LEDGER : "commodity_id (FK Restrict NOT NULL, indexed)"
    COMMODITIES ||--o{ INVENTORY_STOCK_BALANCES : "commodity_id (NEW FK Restrict NOT NULL, indexed)"
    COMMODITIES ||--o{ STOCK_RESERVATIONS : "commodity_id (FK Restrict)"

    INPUT_PRODUCTS ||--o{ PURCHASE_ORDER_LINES : "input_product_id (Local Product Identity)"
    SALES_PRODUCT_SKUS ||--o{ SALES_ORDER_LINES : "sales_product_sku_id (Local SKU Identity)"
    PURCHASE_ORDER_LINES ||--o{ GOODS_RECEIPT_LINES : "purchase_order_line_id"
```

---

## 3. Exact Tables, Columns, Constraints & Indexes — Impact Matrix

For **every** proposed change, the rationale, migration impact, existing-data impact, and API/UI impact are documented below.

### 3.1 Schema & Column Changes (Phase B — Mandatory Database Preparation)

| Table | Proposed Column Change | Why Needed & Problem Solved | EF Migration? | Existing Records Affected? | Existing APIs / UI Affected? |
|---|---|---|---|---|---|
| **`purchase_order_lines`** | Add `commodity_id` (`uuid`, NOT NULL after backfill)<br>Add `commodity_code_snapshot` (`varchar(80)`, NOT NULL, default `''`)<br>Add `commodity_name_snapshot` (`varchar(180)`, NOT NULL, default `''`) | Solves **GAP-01** & **GAP-06**: Decouples historical Flow 03 PO lines from future edits/renames and lets cross-FPC analytics query `purchase_order_lines` directly by `commodity_id`. | **Yes** (Additive) | Yes — `1` existing row (`01a27ecd-aa5a-79e7-953f-e3a9c660ef0c`) backfilled from `input_products` + `commodities`. | Backend internal line creation; `PurchaseOrderLineDto` can optionally expose them with default values without breaking existing UI. |
| **`inventory_stock_balances`** | Add `commodity_id` (`uuid`, NOT NULL after backfill) | Solves **GAP-02**: Eliminates polymorphic `item_ref_id` barriers when aggregating cross-FPC on-hand/reserved stock across `StockDomain.Produce` (`item_ref_id = commodity_id`) and `StockDomain.Input` (`item_ref_id = input_products.id`). Preserves existing unique key `(fpc_id, store_id, stock_domain, item_ref_id, unit)` untouched so input products remain tracked independently by brand/pack. | **Yes** (Additive) | Yes — `4` existing rows (`Produce` domain) backfilled directly from `item_ref_id` (`= commodity_id`); future `Input` rows populated via `input_products.commodity_id`. | `StockPostingService` populates `CommodityId` on upsert. Existing APIs remain unchanged. |
| **`inventory_stock_ledger`** | Alter `commodity_id` (`uuid`, **NOT NULL** after verification/backfill) + add explicit FK `fk_inventory_stock_ledger_commodities_commodity_id` (`Restrict`) | Solves **GAP-02**: Guarantees every stock movement (Produce or Input) is referentially linked to `commodities.id`. Prevents orphaned stock movements. | **Yes** (Constraint + NOT NULL) | Verified `0` rows currently have `commodity_id IS NULL`; backfill SQL safely checks `Produce`/`Input` before tightening NOT NULL. | `StockPostingRequest.CommodityId` becomes `Guid` (required, not `Guid?`) so callers cannot accidentally pass `null`. |
| **`purchase_voucher_lines`** | Add `commodity_code_snapshot` (`varchar(80)`, NOT NULL, default `''`) *(Optional consistency enhancement; `commodity_id` & `commodity_name_snapshot` already exist)* | Solves **GAP-06**: Consistent historical commodity code snapshot across Flow 01, Flow 02, and Flow 03 even if `Commodity.Code` or `DisplayName` changes. | **Yes** (Additive) | Yes — `6` existing rows backfilled from `commodities.code`. | Optional trailing defaults on DTOs if needed; zero breaking UI impact. |
| **`sales_order_lines`** | Add `commodity_code_snapshot` (`varchar(80)`, NOT NULL, default `''`) & `commodity_name_snapshot` (`varchar(180)`, NOT NULL, default `''`) *(Optional consistency enhancement; `commodity_id` & `ProductNameSnapshot` already exist)* | Solves **GAP-06**: Separates immutable canonical `CommodityNameSnapshot` from `ProductNameSnapshot` across flows. | **Yes** (Additive) | Yes — `6` existing rows backfilled from `commodities`. | Zero breaking API/UI impact. |

---

### 3.2 Foreign Keys & Constraints

| Object Name | Table & Definition | Justification & Impact |
|---|---|---|
| **`fk_purchase_order_lines_commodities_commodity_id`** | `FOREIGN KEY (commodity_id) REFERENCES commodities(id) ON DELETE RESTRICT` | Prevents deleting any global commodity referenced by PO history; matches `purchase_voucher_lines` and `sales_order_lines`. |
| **`fk_inventory_stock_balances_commodities_commodity_id`** | `FOREIGN KEY (commodity_id) REFERENCES commodities(id) ON DELETE RESTRICT` | Ensures every store balance row belongs to a valid global commodity across both `Produce` and `Input` domains. |
| **`fk_inventory_stock_ledger_commodities_commodity_id`** | `FOREIGN KEY (commodity_id) REFERENCES commodities(id) ON DELETE RESTRICT` | Closes missing referential integrity on `inventory_stock_ledger.commodity_id`. |
| **`uq_input_products_fpc_commodity_variant`** *(Filtered Unique Index)* | `CREATE UNIQUE INDEX uq_input_products_fpc_commodity_variant ON input_products (fpc_id, commodity_id, lower(btrim(name)), lower(btrim(pack_description)), lower(btrim(unit))) WHERE is_deleted = false` | Prevents accidental exact duplicate active Input Products inside the **same FPC** while **explicitly allowing**:<br>1. Different FPCs naming products differently (`Paddy` vs `Paddy Seeds`) under the same `CommodityId`.<br>2. Same FPC having multiple distinct brand names or pack sizes (e.g. `"IFFCO Urea 45kg"` and `"Kribhco Urea 50kg"` or `"Nano Urea 500ml"`) under the same `CommodityId`. |

---

### 3.3 Justified Indexes for Future Cross-FPC Analytics (Phase C)

Every proposed index targets concrete future aggregation queries without duplicating existing indexes:

| Proposed Index Name | Table & Columns (`Filter` / `INCLUDE` if applicable) | Query Pattern Justified | Replaces / Complements Existing Index |
|---|---|---|---|
| **`ix_purchase_order_lines_commodity_fpc`** | `(commodity_id, fpc_id)` `WHERE is_deleted = false` | Cross-FPC Input PO spend, quantity, CGST/SGST/IGST totals by Global Commodity & FPC. | Replaces missing `commodity_id` index on `purchase_order_lines`. |
| **`ix_purchase_voucher_lines_commodity_fpc`** | `(commodity_id, fpc_id)` `INCLUDE (normalized_quantity_kg, taxable_amount, gst_amount, line_total_amount)` `WHERE is_deleted = false` | Cross-FPC Farmer Produce purchase volume (kg), taxable value, and GST by Global Commodity & FPC via Index-Only Scan. | Supersedes existing narrow single-column `ix_purchase_voucher_lines_commodity_id` (drop single-column redundancy or keep cleanly replaced). |
| **`ix_sales_order_lines_commodity_fpc`** | `(commodity_id, fpc_id)` `INCLUDE (base_quantity_kg, taxable_amount, gst_amount, line_total_amount)` `WHERE is_deleted = false` | Cross-FPC Buyer sales volume (kg), revenue, and GST by Global Commodity & FPC. | Supersedes single-column `ix_sales_order_lines_commodity_id`. |
| **`ix_inventory_stock_balances_commodity_domain`** | `(commodity_id, stock_domain, fpc_id, unit)` `INCLUDE (on_hand_quantity, reserved_quantity)` | Instant cross-FPC on-hand & available stock rollups grouped by Global Commodity and domain (`Produce` vs `Input`). | Complements existing tenant OLTP unique index `uq_inventory_stock_balances_key (fpc_id, store_id, stock_domain, item_ref_id, unit)`. |
| **`ix_inventory_stock_ledger_commodity_domain_date`** | `(commodity_id, stock_domain, movement_type, posted_at_utc)` `INCLUDE (fpc_id, store_id, entered_quantity, base_quantity_kg)` | Time-series stock inward/outward movement analytics by Global Commodity across FPCs. | Complements existing tenant `ix_inventory_stock_ledger_item (fpc_id, store_id, stock_domain, item_ref_id)`. |
| **`ix_input_products_commodity_active`** | `(commodity_id, fpc_id, is_active)` `WHERE is_deleted = false` | Finding all FPCs and local brand/pack products offering a given Global Commodity. | Complements/replaces single-column `ix_input_products_commodity_id`. |
| **`ix_purchase_orders_order_date`** | `(order_date, fpc_id, status)` `WHERE is_deleted = false` | Cross-FPC date-range & status filtering when joining `purchase_order_lines` for period comparisons. | Complements tenant-leading `ix_purchase_orders_fpc_status_date`. |
| **`ix_purchase_vouchers_date_status`** | `(purchase_date, fpc_id, status)` `WHERE is_deleted = false` | Cross-FPC period filtering for Approved Produce Vouchers (`status = 'Approved'`). | Complements tenant-leading `ix_purchase_vouchers_status_date`. |
| **`ix_sales_orders_date_status`** | `(order_date, fpc_id, status)` `WHERE is_deleted = false` | Cross-FPC period filtering for submitted Sales Orders (`status <> 'Draft'`). | Complements tenant-leading `ix_sales_orders_fpc_status_date`. |

*Note:* Existing `uq_commodities_code`, `ix_commodity_tax_configs_lookup`, `uq_sales_product_skus_fpc_commodity_grade`, and `ix_stock_reservations_availability` are already well-aligned and require **no** changes.

---

## 4. Historical Data Audit & Backfill Strategy

### 4.1 Read-Only Audit Findings on Local `fpc_management_dev`
Inspection of all 13 transaction, catalog, and stock tables in `fpc_management_dev` confirms:
- `purchase_vouchers` / `purchase_voucher_lines`: **6 rows** (all valid `commodity_id`).
- `purchase_orders` / `purchase_order_lines`: **1 row** (`PO-2026-0001` line referencing `input_product_id = 01a27eac-ad67-7fa5-a63c-313bcdd26eef` → `PADDY_SEED`).
- `goods_receipts` / `goods_receipt_lines`: **0 rows**.
- `sales_product_skus`: **3 rows** (0 wrong `item_kind`, all `PRODUCE`).
- `sales_orders` / `sales_order_lines`: **6 rows**.
- `input_products`: **3 rows** (`0` wrong `item_kind`, `0` exact duplicate `(fpc_id, commodity_id, name, pack, unit)` conflicts).
- `inventory_stock_ledger`: **4 rows** (`0` rows with `commodity_id IS NULL`, all `Produce`).
- `inventory_stock_balances`: **4 rows** (`0` `Input` rows yet, all 4 `Produce` where `item_ref_id` = `commodities.id`).

### 4.2 Idempotent Backfill SQL Strategy (Inside Migration `Up()`, Before Enabling NOT NULL & FKs)
Even though `fpc_management_dev` is currently clean, staging/other dev snapshots may contain legacy or `Input` stock rows. Each migration step must backfill defensively **before** enforcing `NOT NULL` or adding `FOREIGN KEY` constraints:

1. **Step 1 (`purchase_order_lines`):**
   ```sql
   UPDATE purchase_order_lines pol
   SET commodity_id = ip.commodity_id,
       commodity_code_snapshot = c.code,
       commodity_name_snapshot = c.display_name
   FROM input_products ip
   JOIN commodities c ON c.id = ip.commodity_id
   WHERE pol.input_product_id = ip.id
     AND pol.commodity_id IS NULL;
   ```
   *(Followed by fail-fast `DO $$` check raising an exception if any `purchase_order_lines` row still has `commodity_id IS NULL`.)*

2. **Step 2 (`inventory_stock_balances`):**
   ```sql
   -- Produce balances: item_ref_id IS commodity_id
   UPDATE inventory_stock_balances b
   SET commodity_id = b.item_ref_id
   WHERE b.stock_domain = 'Produce'
     AND b.commodity_id IS NULL;

   -- Input balances: item_ref_id IS input_products.id
   UPDATE inventory_stock_balances b
   SET commodity_id = ip.commodity_id
   FROM input_products ip
   WHERE b.stock_domain = 'Input'
     AND b.item_ref_id = ip.id
     AND b.commodity_id IS NULL;
   ```
   *(Followed by fail-fast validation verifying `NOT EXISTS` any orphan `commodity_id IS NULL` or non-existent `commodities.id` before setting `ALTER COLUMN commodity_id SET NOT NULL` and adding FK.)*

3. **Step 3 (`inventory_stock_ledger`):**
   ```sql
   UPDATE inventory_stock_ledger l
   SET commodity_id = l.item_ref_id
   WHERE l.stock_domain = 'Produce' AND l.commodity_id IS NULL;

   UPDATE inventory_stock_ledger l
   SET commodity_id = ip.commodity_id
   FROM input_products ip
   WHERE l.stock_domain = 'Input' AND l.item_ref_id = ip.id AND l.commodity_id IS NULL;
   ```
   *(Verify `0` NULL rows remain before tightening `commodity_id` to `NOT NULL` and adding FK.)*

4. **Step 4 (`purchase_voucher_lines` & `sales_order_lines` code/name snapshots):**
   ```sql
   UPDATE purchase_voucher_lines l
   SET commodity_code_snapshot = c.code
   FROM commodities c
   WHERE l.commodity_id = c.id AND l.commodity_code_snapshot = '';

   UPDATE sales_order_lines l
   SET commodity_code_snapshot = c.code,
       commodity_name_snapshot = c.display_name
   FROM commodities c
   WHERE l.commodity_id = c.id AND (l.commodity_code_snapshot = '' OR l.commodity_name_snapshot = '');
   ```

5. **Step 5 (Pre-Index Duplicate Audit for `input_products`):**
   - Before creating `uq_input_products_fpc_commodity_variant`, check for duplicate `(fpc_id, commodity_id, lower(btrim(name)), lower(btrim(pack_description)), lower(btrim(unit)))` where `is_deleted = false`. Currently `0` duplicates exist in `fpc_management_dev`; include a `DO $$` diagnostic error message listing conflicting IDs if encountered on another DB rather than silently deleting rows.

---

## 5. EF Core Entity, Configuration & Backend Service Changes

### 5.1 EF Core Entities & Configurations (Phase B)
- **`SupplierProcurementEntities.cs` & `SupplierProcurementConfigurations.cs`:**
  - `PurchaseOrderLine`: add `Guid CommodityId`, `string CommodityCodeSnapshot`, `string CommodityNameSnapshot`, plus navigation `Commodity Commodity { get; set; } = null!;`. Configure `DeleteBehavior.Restrict`, max lengths `80`/`180`, and index `ix_purchase_order_lines_commodity_fpc`.
  - `InputProductConfiguration`: add filtered unique index `uq_input_products_fpc_commodity_variant` and composite index `ix_input_products_commodity_active`.
- **`SharedFoundationEntities.cs` & `SharedFoundationConfigurations.cs`:**
  - `InventoryStockBalance`: add `Guid CommodityId` + navigation `Commodity Commodity { get; set; } = null!;`; add FK (`Restrict`) and index `ix_inventory_stock_balances_commodity_domain`.
  - `InventoryStockLedger`: change `Guid? CommodityId` → `Guid CommodityId` + navigation `Commodity Commodity { get; set; } = null!;`; add FK (`Restrict`) and index `ix_inventory_stock_ledger_commodity_domain_date`.
- **`ProcurementEntities.cs`, `SalesEntities.cs` & their Configurations:**
  - Add `CommodityCodeSnapshot` (on both) and `CommodityNameSnapshot` (on `SalesOrderLine`), plus updated `CommodityId`-first composite analytics indexes with `.IncludeProperties(...)` via Npgsql EF Core `.HasIndex(...).IncludeProperties(...)` (and verify EF Core global query filters on all new `Commodity` navigations — note `Commodity` has `!IsDeleted`, while line entities already have `IsTenantFilterBypassed || FpcId == CurrentTenantFpcId && !IsDeleted` via `FpcDbContext.OnModelCreating`).

### 5.2 Backend Validation & Service Changes (Phase A + Phase B)

1. **Phase A — `ItemKind` Validation (`InputCatalogueService.cs` & `SalesProductSkuService.cs`):**
   - Extract a shared helper or constant check in [`InputCatalogueService.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs#L240-L360) (`ValidateInputCommodityAsync`):
     - Require `!c.IsDeleted && c.IsActive` **and** `c.ItemKind` in `{ CommodityItemKinds.InputSupply, CommodityItemKinds.ServiceEquipment }`.
     - If violated, throw `ValidationException("CommodityId", "Input products can only link to active Agri-Input or Equipment/Service commodities.")`.
   - Confirm `SalesProductSkuService.CreateSkuAsync` (`L76-77`) already enforces `CommodityItemKinds.Produce` (note: check `!c.IsDeleted` automatically applied via global query filter; consider whether future processed products `PROCESSED_PRODUCT` should be explicitly confirmed with business rules later).
2. **Phase A — `CommodityId` Immutability Once Transactions/Stock Exist (`InputCatalogueService.UpdateInputProductAsync`):**
   - In `UpdateInputProductAsync` (`L322-360`), if `request.CommodityId != product.CommodityId`, check:
     ```csharp
     var hasHistory = await _dbContext.PurchaseOrderLines.AsNoTracking().AnyAsync(l => l.InputProductId == id && l.FpcId == fpcId && !l.IsDeleted, ct)
         || await _dbContext.InventoryStockLedger.AsNoTracking().AnyAsync(l => l.FpcId == fpcId && l.StockDomain == StockDomain.Input && l.ItemRefId == id, ct);
     if (hasHistory)
         throw new ConflictException(
             "Global Commodity cannot be changed after purchase orders or inventory transactions exist. Deactivate this product and create a new Input Product instead.",
             "INPUT_PRODUCT_COMMODITY_LOCKED");
     ```
   - Notice renaming `Name`, updating `PackDescription`, `Unit` (if desired/unused), `Category`, or toggling `IsActive = false` remains **fully allowed** without breaking historical attribution!
3. **Phase A — Tenant Duplicate-Variant Protection (`InputCatalogueService`):**
   - In `CreateInputProductAsync` and `UpdateInputProductAsync`, check `.AnyAsync(p => p.FpcId == fpcId && !p.IsDeleted && p.Id != id && p.CommodityId == commodity.Id && p.Name.ToLower() == name.ToLower() && p.PackDescription.ToLower() == pack.ToLower() && p.Unit.ToLower() == unit.ToLower(), ct)` and throw a user-friendly `ConflictException` (`INPUT_PRODUCT_DUPLICATE_VARIANT`) matching the filtered DB unique index.
4. **Phase B — Populate New Snapshot & `CommodityId` Columns in Services:**
   - `PurchaseOrderService.cs`: populate `CommodityId`, `CommodityCodeSnapshot`, `CommodityNameSnapshot` on every `PurchaseOrderLine` (loading `InputProduct.Commodity` cleanly inside `ComputeOrderTaxSnapshotAsync`).
   - `GoodsReceiptService.cs` & `SharedEngineServices.cs` (`StockPostingService`): change `StockPostingRequest.CommodityId` from `Guid?` to `Guid` (required, validate `!= Guid.Empty`), populate `InventoryStockBalance.CommodityId` when inserting/updating `InventoryStockBalance`, and persist `InventoryStockLedger.CommodityId`.
   - `ProcurementService.cs` (`SaveDraftAsync`) & `SalesOrderService.cs`: populate `CommodityCodeSnapshot` (and `CommodityNameSnapshot` on `SalesOrderLine`).
   - Update `Fpc.Tests` existing unit tests (`SupplierProcurementTests`, `ProcurementFoundationTests`, `SalesOrderTests`) where `StockPostingRequest` is constructed so `CommodityId` passes `Guid` instead of `null`.

---

## 6. Security, RLS & Authorization Architecture

- **PostgreSQL RLS Untouched (`fpc_tenant_isolation_policy`):**
  - Every tenant table (`purchase_order_lines`, `inventory_stock_balances`, `inventory_stock_ledger`, `input_products`, `sales_order_lines`, `purchase_voucher_lines`) **keeps** `fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true'` enabled and forced for `fpc_app_user`.
- **Single-Tenant Writes vs Future TSF Admin Cross-FPC Reads:**
  - Verified in [`TenantResolutionMiddleware.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Api/Middleware/TenantResolutionMiddleware.cs#L65-L99) and [`TenantSessionDbConnectionInterceptor.cs`](file:///D:/Manoj_Space/projects/FPC%20Backend/src/Fpc.Infrastructure/Persistence/Interceptors/TenantSessionDbConnectionInterceptor.cs#L39-L100):
    - FPC users **never** get `IsTsfAdmin` or `BypassTenantFilter`; PostgreSQL RLS strictly isolates them to their server-assigned `FpcId`.
    - Future TSF Admin cross-FPC analytics endpoints (to be added in Phase C later) MUST require `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, `[RequirePermission(Permissions.TsfAdmin.*)]`, and `[AllowCrossTenant]`, executing only read-only `.AsNoTracking()` aggregations so `app.is_tsf_admin = 'true'` and `IsTenantFilterBypassed` are scoped strictly to authorized TSF Admin read endpoints.
- **No `PendingModelChangesWarning` Suppression:** All schema changes are captured cleanly in additive EF Core migrations applied first to `fpc_management_dev`, leaving production untouched until explicit deployment approval.

---

## 7. API & DTO Compatibility Assessment

- **Zero Breaking Changes to Existing Endpoints or Frontend UI:**
  - Existing request contracts (`CreateInputProductRequest`, `UpdateInputProductRequest`, `CreatePurchaseOrderRequest`, `SavePurchaseVoucherDraftRequestDto`, `CreateSalesOrderRequest`) keep identical parameters.
  - Existing response DTOs (`PurchaseOrderLineDto`, `PurchaseVoucherLineDto`, `SalesOrderLineDto`) keep every existing property; optional trailing defaulted `CommodityId` / `CommodityCodeSnapshot` / `CommodityNameSnapshot` properties can be exposed cleanly without altering existing UI components.
  - Only change on `UpdateInputProductAsync`: attempting to reassign `CommodityId` *after* POs or stock movements exist now returns `HTTP 409 Conflict` (`INPUT_PRODUCT_COMMODITY_LOCKED`), which frontend `InputProductFormModal` / `useApiErrorHandler` already renders cleanly in `<Alert tone="danger">`. *(Optionally disable the Global Commodity `<Select>` with helper text in `InputProductFormModal` when locked if `hasTransactions` is later surfaced as a boolean flag on `InputProductDto`, keeping UI changes minimal.)*

---

## 8. Migration Sequence, Rollback Strategy & Verification Plan

### 8.1 Recommended Implementation Order
1. **Phase A (Application Validation & Integrity — Zero Migration):**
   - Implement `ItemKind` enforcement in `InputCatalogueService`, `CommodityId` immutability check on `UpdateInputProductAsync` when POs/receipts/stock exist, duplicate-variant protection, and non-null `CommodityId` guard in `StockPostingService`.
   - Run unit tests verifying all rejection rules (`ValidationException` / `ConflictException`).
2. **Phase B (Historical Snapshot & `CommodityId` Schema Alignment — Additive Migration 1):**
   - Update `PurchaseOrderLine`, `InventoryStockBalance`, `InventoryStockLedger`, `PurchaseVoucherLine`, `SalesOrderLine` entities + configurations + services (`PurchaseOrderService`, `GoodsReceiptService`, `StockPostingService`, `ProcurementService`, `SalesOrderService`).
   - Generate EF Core migration `AddCommodityIdentitySnapshotsAndStockFk` **containing backfill SQL before `NOT NULL` / FK constraints**, verify no `PendingModelChangesWarning`, and apply to **local `fpc_management_dev` only**.
3. **Phase C (Analytics Composite Indexes — Additive Migration 2, or combined cleanly after verification):**
   - Add the justified `CommodityId`-leading & date-leading composite `INCLUDE` indexes across the 6 analytics tables.
   - Generate EF Core migration `AddCrossFpcCommodityAnalyticsIndexes`, apply to local `fpc_management_dev`, and verify PostgreSQL `EXPLAIN` plans use the new indexes for cross-FPC `GROUP BY commodity_id` queries under `SET LOCAL app.is_tsf_admin = 'true'`.

### 8.2 Rollback Strategy
- Migrations use additive columns, additive constraints, and indexes (no column drops or destructive table rewrites).
- Every `Up()` includes pre-constraint validation (`DO $$`) so a partial/corrupt dataset aborts cleanly inside PostgreSQL's transactional DDL before altering constraints.
- `Down()` safely drops new indexes, FKs, and newly added columns (`purchase_order_lines.commodity_id`, `inventory_stock_balances.commodity_id`, etc.) and reverts `inventory_stock_ledger.commodity_id` nullability without touching business rows.

### 8.3 Mandatory Verification Matrix (Mapped to Section 8 Requirements)

| Verification Scenario | How Verified (Unit / Integration / PostgreSQL Test) |
|---|---|
| Multiple FPCs use different local names (`Paddy`, `Paddy Seeds`, `Local Paddy Seed`) for the same `CommodityId` | Multi-tenant DB test creating 3 FPCs with distinct `InputProduct.Name` pointing to `PADDY_SEED`; confirm all 3 succeed and aggregate cleanly by `CommodityId`. |
| Grouping products, PO lines, sales, and inventory by `CommodityId` | SQL/EF cross-tenant query with `app.is_tsf_admin = 'true'` confirming totals group identically across differing local names. |
| Renaming `InputProduct.Name` preserves historical commodity identity | Update `InputProduct.Name` after PO creation; assert `PurchaseOrderLine.CommodityId`, `CommodityCodeSnapshot`, `CommodityNameSnapshot`, and `ProductNameSnapshot` remain historically accurate. |
| Changing `InputProduct.CommodityId` after POs/receipts/stock exist is blocked | Unit + DB test asserting `UpdateInputProductAsync` throws `ConflictException (INPUT_PRODUCT_COMMODITY_LOCKED)`, while creating a new `InputProduct` for another `CommodityId` succeeds. |
| Historical POs retain original commodity identity | Query `purchase_order_lines` before/after product deactivation or rename; verify `commodity_id` FK & snapshots match original purchase. |
| Aggregating inventory by `CommodityId` across `Produce` and `Input` domains | Unit + DB test posting `Produce` inward (`PurchaseVoucher`) and `Input` inward (`GoodsReceipt`) into `inventory_stock_balances` & `inventory_stock_ledger`; verify single `GROUP BY commodity_id, stock_domain` query returns accurate totals. |
| Centralized GST continues resolving strictly via `CommodityId` | Existing & expanded `CommodityTaxServiceTests` confirming 3 differently named FPC products referencing the same `CommodityId` resolve identical CGST/SGST/IGST rules. |
| Tenant isolation & RLS preserved | PostgreSQL RLS integration test confirming FPC A session sees `0` rows from FPC B across `input_products`, `purchase_order_lines`, `inventory_stock_balances`, `inventory_stock_ledger`, while TSF Admin `[AllowCrossTenant]` read-only session sees aggregated multi-FPC totals. |
| Authorization audit & clean startup | `AuthorizationIntentAuditTests` passes with zero undeclared endpoints; `dotnet ef migrations has-pending-model-changes` exits `0`; `Fpc.Api` starts with zero EF Core warnings. |

---

## 9. Mandatory Now vs Optional Future Analytics Enhancements

- **Mandatory Now (Phase A + Phase B + Core Phase C Indexes):**
  - `ItemKind` enforcement & `CommodityId` immutability post-transaction (`InputCatalogueService`).
  - `uq_input_products_fpc_commodity_variant` duplicate protection.
  - Direct `CommodityId` + code/name snapshots on `purchase_order_lines` and `inventory_stock_balances`, plus `NOT NULL` FK on `inventory_stock_ledger.commodity_id`.
  - `CommodityId`-leading indexes on `purchase_order_lines`, `purchase_voucher_lines`, `sales_order_lines`, `inventory_stock_balances`, `inventory_stock_ledger`, and `input_products`.
- **Optional Future Enhancements (Defer Until Dashboard Phase):**
  - Materialized summary tables / PostgreSQL `MATERIALIZED VIEW`s (`mv_commodity_monthly_fpc_summary`) if row counts scale into millions across hundreds of FPCs.
  - Unit normalization table for `StockDomain.Input` cross-FPC volume aggregation (currently Input items intentionally support heterogeneous units like `kg`, `bag`, `litre`, `bottle`, `unit`, so cross-FPC Input stock dashboards should initially group by `(commodity_id, unit)` alongside monetary value).
  - TSF Admin cross-tenant Analytics Controller, DTOs, and React Dashboard pages (`/admin/analytics` / `/admin/dashboard`).
