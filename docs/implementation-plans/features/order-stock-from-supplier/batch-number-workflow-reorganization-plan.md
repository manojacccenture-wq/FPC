# Flow 03 — Batch Number Workflow Reorganization Implementation Plan

**Feature:** Order Stock from Supplier (Flow 03 — F15–F19)  
**Plan Path:** `D:\Manoj_Space\projects\FPC\docs\implementation-plans\features\order-stock-from-supplier\batch-number-workflow-reorganization-plan.md`  
**Status:** Analysis & Planning Only (Awaiting User Approval — Zero Code/DB Changes Applied)  
**Inspected On:** 2026-12-18 (against local `FPC`, `FPC Backend`, and `fpc_management_dev`)

---

## 1. Executive Summary

Currently, the FPC **Order Stock from Supplier (Flow 03)** module captures actual supplier batch numbers, expiry dates, and available supplier stock **up front inside Input Product Catalogue Management** (`/fpc/procurement/input-catalogue/manage` via `AddBatchModal.tsx` -> `POST /api/v1/supplier-procurement/input-products/{id}/batches`), and forces **Purchase Order creation** (`PurchaseCataloguePage.tsx`, `ValidateCartAsync`, `CreatePurchaseOrderAsync`) to reserve those pre-entered `InputProductBatch` rows before an order can even be placed.

Then, during **Goods Receipt** (`/fpc/procurement/purchase-orders` -> `ReceiveGoodsModal.tsx` -> `GoodsReceiptService.CreateReceiptAsync`), the receiving employee is **not given any batch number or expiry date input**; instead, the backend copies `BatchNumber` and `ExpiryDate` from the pre-PO reservation (`PurchaseOrderStockAllocation` -> `InputProductBatch`).

This reverses real agricultural supply-chain reality: an FPC rarely knows the supplier's manufacturing batch number or expiry date when registering an input product or placing a Purchase Order, and a supplier often delivers a different batch, splits one PO line across multiple batches, or delivers partially across multiple challans.

**Target End-to-End Reorganization:**
1. **Product Catalogue Management** stops capturing supplier delivery batch numbers (`+ Batch` / `AddBatchModal` removed) and instead stores **product-level tracking configuration** (`IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked` on `InputProduct`).
2. **Purchase Order Catalogue & Creation** stops requiring pre-PO `InputProductBatch` stock or creating `PurchaseOrderStockAllocation` rows; active `InputProduct`s linked to active `Supplier`s (`UnitPrice > 0`) can be ordered freely without pre-PO batch assumptions.
3. **Goods Receipt (`ReceiveGoodsModal` + `GoodsReceiptService`)** becomes the **authoritative entry point** for supplier-delivered `BatchNumber`, optional/configurable `ExpiryDate` and `ManufacturingDate`, and per-batch accepted/rejected/damaged quantities—supporting **single batch, multi-batch per PO line, partial deliveries, subsequent deliveries, and non-batch-tracked products**.
4. **Normalized Persistence & Inventory Posting** adds a 1-to-many `GoodsReceiptLineBatch` (`goods_receipt_line_batches`) table and links each accepted batch slice directly into existing store inventory (`StoreInputBatch`, `StoreInputBatchLedger`, `InventoryStockLedger`, `InventoryStockBalances`) while keeping Flow 04 (**Farmer Order Products**) FEFO allocation working seamlessly.
5. **Backward-Compatible Historical Preservation** retains legacy `input_product_batches`, `purchase_order_stock_allocations`, and `goods_receipt_lines.batch_number` data non-destructively while backfilling unlinked historical receipts and keeping read paths compatible.

---

## 2. Current Batch Workflow

The current verified data flow across Frontend -> Backend -> PostgreSQL operates backwards from physical reality:

```text
[1] Manage Input Catalogue (/fpc/procurement/input-catalogue/manage)
    └─ AddBatchModal -> POST /api/v1/supplier-procurement/input-products/{id}/batches
       └─ Writes input_product_batches (BatchNumber, ExpiryDate, AvailableQuantity, optional SupplierId)
                    │
                    ▼
[2] PO Catalogue & Cart (/fpc/procurement/input-catalogue)
    └─ GET /api/v1/supplier-procurement/catalogue & POST .../catalogue/validate-cart
       └─ Queries input_product_batches minus active purchase_order_stock_allocations
       └─ ProductCard displays "Batch: ..." / "Exp: ..." and disables Add if AvailableQuantity <= 0
       └─ cartSlice clamps cart quantity to AvailableQuantity
                    │
                    ▼
[3] Create Purchase Order (/fpc/procurement/purchase-orders/new)
    └─ POST /api/v1/supplier-procurement/purchase-orders
       └─ PurchaseOrderService.CreatePurchaseOrderAsync checks totalAvailableToOrder >= Quantity
          (Throws 409 Conflict INSUFFICIENT_SUPPLIER_STOCK if pre-PO batches are missing/insufficient)
       └─ Creates PurchaseOrderStockAllocation rows reserving InputProductBatch records
                    │
                    ▼
[4] Goods Receipt (/fpc/procurement/purchase-orders -> Receive Goods & Inward Stock)
    └─ ReceiveGoodsModal submits Challan No., Receiving Officer, Inspector, Notes,
       ReceivingNow, AcceptedQuantity, RejectedQuantity, DamagedQuantity, RejectionReason
       (NO batchNumber, NO expiryDate, NO multi-batch breakdown in request)
    └─ GoodsReceiptService.CreateReceiptAsync:
       └─ Consumes PurchaseOrderStockAllocation -> InputProductBatch
       └─ Copies pre-PO InputProductBatch.BatchNumber & ExpiryDate onto StoreInputBatch
       └─ Writes ONLY firstBatchNumber onto GoodsReceiptLine.BatchNumber
       └─ Deducts InputProductBatch.AvailableQuantity
       └─ Calls StockPostingService.PostInwardAsync -> InventoryStockLedger + InventoryStockBalances
       └─ BUG/GAP: If lineAllocations.Count == 0, acceptedSlicesForLine is empty -> NO StoreInputBatch created!
```

---

## 3. Current Frontend Analysis

### 3.1 Inventory of Every Batch-Related / Pre-PO Stock-Coupled Field & Control

| # | Component / File Path | Field / Symbol | Current Purpose | API Request / Source Mapping | Validation | Currently Mandatory | Where Displayed | Backend Endpoint |
|---|---|---|---|---|---|---|---|---|
| 1 | `src/features/supplier-procurement/components/manage/AddBatchModal.tsx` | `supplierId` | Optional supplier tag for pre-PO catalogue batch | `AddInputProductBatchRequest.supplierId` | Optional GUID (`''` mapped to `null`) | No | Modal `<Select>`; `ManageInputCataloguePage` `batches` column | `POST /api/v1/supplier-procurement/input-products/{id}/batches` |
| 2 | `AddBatchModal.tsx` + `src/features/supplier-procurement/schemas/inputCatalogue.schema.ts` | `batchNumber` | Pre-PO manufacturer/supplier batch entry in catalogue | `AddInputProductBatchRequest.batchNumber` | `z.string().trim().min(1).max(80)` (`addBatchSchema`) | **Yes** | `ManageInputCataloguePage` `batches` column (`b.batchNumber`); disabled when editing | `POST /api/v1/supplier-procurement/input-products/{id}/batches` |
| 3 | `AddBatchModal.tsx` + `inputCatalogue.schema.ts` | `availableQuantity` | Pre-PO supplier stock ceiling used to gate PO ordering | `AddInputProductBatchRequest.availableQuantity` | `z.number().min(0)` (`addBatchSchema`) | **Yes** (`>= 0`) | `ManageInputCataloguePage` `batches` column (`Available: X`) | `POST /api/v1/supplier-procurement/input-products/{id}/batches` |
| 4 | `AddBatchModal.tsx` + `inputCatalogue.schema.ts` | `expiryDate` | Pre-PO expiry date | `AddInputProductBatchRequest.expiryDate` | Optional ISO date string (`'' -> null`) | No | `ManageInputCataloguePage` `batches` column (`Exp: ...`) | `POST /api/v1/supplier-procurement/input-products/{id}/batches` |
| 5 | `src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx` | `'batches'` column & `+ Batch` action & delete batch button | Displays pre-PO batches and deletes unreserved batches | `InputProductDto.batches` (`InputProductBatchDto[]`); `useRemoveInputProductBatchMutation` | N/A | N/A | `ManageInputCataloguePage` table (`Batches & Availability`) | `GET .../input-products`, `DELETE .../input-products/{id}/batches/{batchId}` |
| 6 | `src/shared/components/ProductCard.tsx` + `src/shared/components/StockAvailabilityLabel.tsx` | `batchNumber`, `expiryDate`, `availableQuantity` | Displays first FEFO batch & expiry on PO catalogue card and **disables ordering when `availableQuantity <= 0`** | `CatalogueItemDto.batchNumber`, `.expiryDate`, `.availableQuantity` | `QuantityStepper` `max={Math.floor(availableQuantity)}` | **Blocks PO Add** if `<= 0` | `PurchaseCataloguePage` -> `CatalogueGrid` -> `ProductCard` | `GET /api/v1/supplier-procurement/catalogue` |
| 7 | `src/features/supplier-procurement/hooks/useCart.ts` + `src/features/supplier-procurement/store/cartSlice.ts` | `availableQuantity` inside `CartItemState` | Persists & clamps PO cart quantities to pre-PO catalogue batch availability | `CatalogueItemDto.availableQuantity`, `ValidatedCartItemDto` (`applyValidatedCart`) | `clampQuantity(qty, availableQuantity)` silently caps or drops cart item | **Blocks/Clamps Cart** | `PurchaseCataloguePage` (`CartPanel`), `PurchaseOrderCheckoutPage` | `POST /api/v1/supplier-procurement/catalogue/validate-cart` |
| 8 | `src/shared/components/CartPanel.tsx` | `CartPanelLine.availableQuantity` | Caps cart sidebar `QuantityStepper` `max` | Passed from `PurchaseCataloguePage` `liveCartItems` | `max={Math.floor(line.availableQuantity)}` | **Caps PO qty** | `PurchaseCataloguePage` right rail `Your Order Cart` | Read from Redux + `validate-cart` |
| 9 | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderDocumentPage.tsx` | `line.batchNumber` in `receiptColumns` -> `LINE INSPECTION DETAILS` | Currently `receiptColumns` renders `Rec / Acc / Rej / Dmg` **without rendering `batchNumber` or `expiryDate`** | `GoodsReceiptLineDto.batchNumber` (already in TS type, unused in UI) | N/A | No | Currently omitted in `PurchaseOrderDocumentPage.tsx` receipt history table | `GET /api/v1/supplier-procurement/purchase-orders/{id}/document` |
| 10 | `src/features/farmer-purchases/components/manage/StoreBatchIntakeModal.tsx` | `batchNumber`, `expiryDate`, `quantity`, `storeId`, `inputProductId` | **Flow 04** manual/opening `store_input_batches` intake on `/fpc/procurement/farmer-orders/manage` (`Store Stock & Batches` tab) | `CreateStoreInputBatchRequest` | `batchNumber` non-empty, `quantity > 0` | **Yes** | `FarmerPricingAndApprovalsPage` -> `StoreBatchIntakeModal` | `POST /api/v1/farmer-purchases/store-batches` |

### 3.2 Frontend Components & Locations That Assume Pre-GR Batch Availability
1. `src/features/supplier-procurement/api/purchaseOrdersApi.ts`: defines `addInputProductBatch` and `removeInputProductBatch` mutations invalidating `'InputProduct'`, `'InputCatalogue'`, `'InputCatalogueDetail'`.
2. `src/features/supplier-procurement/types/supplierProcurement.types.ts`:
   - `CatalogueItemDto` embeds `availableQuantity`, `availabilityLabel`, `batchNumber`, `expiryDate`.
   - `CatalogueProductDetailDto` embeds `batches`, `totalAvailableToOrder`.
   - `InputProductDto` embeds `batches: InputProductBatchDto[]`; lacks product tracking booleans (`isBatchTracked`, `isExpiryTracked`, `isManufacturingDateTracked`).
   - `CartItemState` embeds `availableQuantity` as an order cap.
   - `ReceivableLineDto` lacks `isBatchTracked`, `isExpiryTracked`, `isManufacturingDateTracked`.
   - `CreateGoodsReceiptLineRequest` lacks `batches[]` (batch number, expiry date, manufacturing date, per-batch quantities).
   - `GoodsReceiptLineDto` only has scalar `batchNumber?: string | null` and lacks `batches?: GoodsReceiptLineBatchDto[]`.
3. `src/features/supplier-procurement/components/receipt/ReceiveGoodsModal.tsx`, `src/features/supplier-procurement/hooks/useReceiveGoodsForm.ts`, and `src/features/supplier-procurement/schemas/goodsReceipt.schema.ts`: collect line-level quantities and quality inspection breakdown without any batch rows, expiry date, or tracking checks.
4. `src/features/supplier-procurement/SupplierProcurement.test.tsx`: imports `addBatchSchema`, tests `cartSlice` quantity clamping to `availableQuantity`, and renders `ProductCard` with `batchNumber` / `expiryDate`.

---

## 4. Current Backend Analysis

### 4.1 Complete Flow Trace (`Catalogue -> PO -> GR -> Inventory Posting -> Stock Ledger -> Stock Balance`)

| Stage | Backend Entry Points | Current Behavior Verified in Source |
|---|---|---|
| **1. Catalogue Management** | `SupplierProcurementController.GetInputProducts`, `CreateInputProduct`, `UpdateInputProduct`, `AddInputProductBatch`, `RemoveInputProductBatch`; `InputCatalogueService` | `CreateInputProductAsync` / `UpdateInputProductAsync` persist `InputProduct` (`Name`, `Category`, `PackDescription`, `Unit`, auto-generated `Sku = INP-{FY}-{Seq}`, `IsActive`). **No batch/expiry tracking flags exist.** `AddBatchAsync` creates/updates `InputProductBatch` (`BatchNumber`, `ExpiryDate`, `AvailableQuantity`, optional `SupplierId`) using PostgreSQL advisory lock `stock-input:{fpc}:{prod}`. `RemoveBatchAsync` blocks deletion if any active `PurchaseOrderStockAllocation` exists. |
| **2. PO Catalogue & Cart Validation** | `SupplierProcurementController.GetCatalogue`, `GetCatalogueProduct`, `ValidateCart`; `InputCatalogueService`, `InputStockAllocationHelper` | `GetCatalogueAsync` & `ValidateCartAsync` call `InputStockAllocationHelper.FilterEligibleBatches(...)` on `InputProductBatch` (requiring `AvailableQuantity > 0`, `ExpiryDate == null \|\| ExpiryDate >= today`), subtract active `PurchaseOrderStockAllocation` reservations via `ComputeAvailableToOrder(...)`, and surface `firstBatch.BatchNumber`, `firstBatch.ExpiryDate`, and `availableQuantity`. `ValidateCartAsync` clamps cart quantities to `availableQuantity` or returns `OUT_OF_STOCK` / `QUANTITY_REDUCED`. |
| **3. Purchase Order Creation & Cancellation** | `SupplierProcurementController.CreatePurchaseOrder`, `CancelPurchaseOrder`, `GetReceivableLines`; `PurchaseOrderService` | `CreatePurchaseOrderAsync` acquires sorted product locks (`AcquireSortedProductLocksAsync`), loads `InputProductBatch` + active allocations, throws `ConflictException("...available for ordering...", "INSUFFICIENT_SUPPLIER_STOCK")` when `totalAvailableToOrder < l.Quantity`, and inserts `PurchaseOrderStockAllocation` rows reserving FEFO batches! `CancelPurchaseOrderAsync` (lines 798–823) releases remaining unconsumed `PurchaseOrderStockAllocation` rows (`Status = Released`). `GetReceivableLinesAsync` projects `PurchaseOrderLine` into `ReceivableLineDto` without any product tracking flags. |
| **4. Goods Receipt & Inventory Posting** | `SupplierProcurementController.CreateGoodsReceipt`, `GetGoodsReceipts`; `GoodsReceiptService`, `StockPostingService` | `CreateReceiptAsync` runs under execution strategy + DB transaction (`AcquireAdvisoryLockAsync` on `po-lifecycle:{fpc}:{po}`, sorted product locks, store batch locks `store-batch:{fpc}:{store}:{prod}`). Validates Challan uniqueness (`uq_goods_receipts_order_challan`), idempotency (`IdempotencyKey` + `ComputeReceiptPayloadHash`), and `accepted + rejected == receivingNow` with `damaged <= rejected`.<br>**Batch defect (lines 216–321):** Allocates `acceptedNow` from `PurchaseOrderStockAllocation -> InputProductBatch`, deducts `InputProductBatch.AvailableQuantity`, upserts `StoreInputBatch` (creating `StoreInputBatchLedger` `Inward` with `ReferenceType = "GOODS_RECEIPT"`), sets `GoodsReceiptLine.BatchNumber = firstBatchNumber` (scalar, truncated to first allocation if multiple), and calls `_stockPostingService.PostInwardAsync(...)` (`ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receipt.Id`, `LineId = receiptLine.Id`) which updates `InventoryStockBalances` (`StockDomain.Input`) and inserts `InventoryStockLedger`. |
| **5. Flow 04 Consumption (Cross-Feature Consumer)** | `FarmerPurchaseService.Workflows.cs` (`CreateAsync`), `FarmerPurchaseService.Management.cs` (`AddStoreBatchAsync`) | **Critical discovery:** `FarmerPurchaseService.CreateAsync` (lines 204–260) queries `StoreInputBatches` (`RemainingQuantity > 0`, unexpired) AND `InventoryStockBalances` (`StockDomain.Input`), then enforces `available = Math.Min(eligibleBatches.Sum(b => b.RemainingQuantity), balanceCap)` and creates `FarmerPurchaseLineBatchAllocation` + `StoreInputBatchLedger` (`Outward`) in FEFO order! **Therefore, every accepted Flow 03 Goods Receipt MUST produce valid `StoreInputBatch` + `StoreInputBatchLedger` + `InventoryStockLedger` + `InventoryStockBalances` records so Flow 04 can sell the received inventory.** |

### 4.2 Existing Batch Storage Level Summary
Currently, batch information is split anomalously across **three** levels:
1. **Product Catalogue / Pre-PO Supplier Level (`input_product_batches`, `purchase_order_stock_allocations`)**: Wrongly stores supplier batch numbers & reservations *before* ordering.
2. **Goods Receipt Line Level (`goods_receipt_lines.batch_number`)**: Stores only a single nullable `varchar(80)` string with no expiry/manufacturing dates and no 1-to-many batch breakdown.
3. **Store Inventory Level (`store_input_batches`, `store_input_batch_ledger`)**: Already has solid store-level batch & FEFO tracking (used by Flow 04), **but** currently gets its `BatchNumber` and `ExpiryDate` from pre-PO `InputProductBatch` instead of actual Goods Receipt input, and has `SourceInputProductBatchId` tying back to the wrong origin.

---

## 5. Actual PostgreSQL Schema Analysis (`fpc_management_dev`)

Inspected directly via read-only `psql` transaction (`BEGIN READ ONLY; SET LOCAL app.is_tsf_admin = 'true'`) against `localhost:5432/fpc_management_dev`.

### 5.1 Table Row Counts (Current Local Data Snapshot)

| Table Name | Row Count | Notes Verified in DB |
|---|---:|---|
| `input_products` | 11 | Product master rows across FPCs |
| `input_product_suppliers` | 9 | Supplier links with `unit_price` and `supplier_sku` |
| `input_product_batches` | 6 | Pre-PO batches (`BATCH-PAD-01`, `BATCH-2026-2027`, `BATCH 2026-2027`, `Batch_2026_27`, `BATCH -2026-2027`, `BATCH-CONC-01`) |
| `purchase_orders` | 11 | Supplier POs |
| `purchase_order_lines` | 11 | PO lines |
| `purchase_order_stock_allocations` | 6 | 2 `Consumed`, 3 `Active`, 1 `Released` |
| `goods_receipts` | 8 | Challans `DC-53476`, `DC_53567`, `DC-678`, `DC-787`, `DC-879`, `DC-786`, `DC-5678`, `DC-CONC-101` |
| `goods_receipt_lines` | 8 | **3** have `batch_number` (`BATCH-PAD-01` x2, `BATCH-CONC-01` x1); **5** have `batch_number = NULL` |
| `store_input_batches` | 5 | **Only 1** linked to a GR (`BATCH-CONC-01`, `source_goods_receipt_id` populated); **4** manually created (`source_goods_receipt_id = NULL`) |
| `store_input_batch_ledger` | 9 | Store batch inward/outward movements |
| `inventory_stock_balances` | 8 | Aggregate store balances |
| `inventory_stock_ledger` | 20 | Aggregate stock ledger movements |

### 5.2 Keys, Batch/Expiry Columns, Constraints, Indexes, and RLS

Every inspected table below has **PostgreSQL Row-Level Security enabled and forced** (`relrowsecurity = true`, `relforcerowsecurity = true`) via policy `fpc_tenant_isolation_policy` (`((fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid) OR (current_setting('app.is_tsf_admin', true) = 'true'))`).

1. **`input_products`**
   - PK: `pk_input_products` (`id`)
   - FKs: `fpc_id` -> `fpcs(id)` (Restrict), `commodity_id` -> `commodities(id)` (Restrict)
   - Indexes: `uq_input_products_fpc_sku` (`fpc_id, sku WHERE is_deleted = false AND sku <> ''`), `ix_input_products_fpc_category_active`, `ix_input_products_commodity_active`
   - Batch/Expiry columns: **None currently.**

2. **`input_product_suppliers`**
   - PK: `id`; FKs: `input_product_id` -> `input_products(id)` (Cascade), `supplier_id` -> `suppliers(id)` (Restrict)
   - Check: `ck_input_product_suppliers_unit_price_positive` (`unit_price > 0`)
   - Unique Index: `uq_input_product_suppliers_product_supplier` (`fpc_id, input_product_id, supplier_id WHERE is_deleted = false`)

3. **`input_product_batches`** *(Legacy Pre-PO Batch Table)*
   - PK: `pk_input_product_batches` (`id`)
   - FKs: `input_product_id` -> `input_products(id)` (Cascade), `supplier_id` -> `suppliers(id)` (Restrict, nullable)
   - Batch/Expiry columns: `batch_number` (`varchar(80)`, NOT NULL), `expiry_date` (`date`, nullable), `available_quantity` (`numeric(18,3)`, NOT NULL)
   - Check: `ck_input_product_batches_qty_non_negative` (`available_quantity >= 0`)
   - Unique Index: `uq_input_product_batches_product_batch` (`fpc_id, input_product_id, batch_number WHERE is_deleted = false`)
   - Index: `ix_input_product_batches_fpc_product_supplier`

4. **`purchase_order_stock_allocations`** *(Legacy Pre-PO Reservation Table)*
   - PK: `pk_purchase_order_stock_allocations` (`id`)
   - FKs: `purchase_order_id`, `purchase_order_line_id`, `input_product_id`, `input_product_batch_id`, `fpc_id`
   - Check: `ck_po_stock_allocations_quantities`, `ck_po_stock_allocations_status` (`Active`, `PartiallyConsumed`, `Consumed`, `Released`)
   - Unique Index: `uq_po_stock_allocations_line_batch` (`purchase_order_line_id, input_product_batch_id WHERE is_deleted = false`)

5. **`purchase_orders` & `purchase_order_lines`**
   - PKs: `pk_purchase_orders` (`id`), `pk_purchase_order_lines` (`id`)
   - Key Checks: `ck_purchase_order_lines_values` (`quantity > 0 AND unit_price > 0 AND received_quantity >= 0 AND received_quantity <= quantity`), `ck_purchase_order_lines_inspection` (`accepted_quantity + rejected_quantity = received_quantity`)
   - Batch columns: **None** (correct for POs).

6. **`goods_receipts` & `goods_receipt_lines`**
   - PKs: `pk_goods_receipts` (`id`), `pk_goods_receipt_lines` (`id`)
   - FKs on `goods_receipts`: `purchase_order_id` -> `purchase_orders(id)`, `supplier_id` -> `suppliers(id)`, `store_id` -> `stores(id)`
   - Unique Indexes on `goods_receipts`: `uq_goods_receipts_order_challan` (`fpc_id, purchase_order_id, delivery_challan_number WHERE is_deleted = false`), `uq_goods_receipts_fpc_idempotency` (`fpc_id, idempotency_key WHERE idempotency_key IS NOT NULL AND is_deleted = false`)
   - FKs on `goods_receipt_lines`: `goods_receipt_id` -> `goods_receipts(id)` (Cascade), `purchase_order_line_id` -> `purchase_order_lines(id)` (Restrict)
   - Checks on `goods_receipt_lines`: `ck_goods_receipt_lines_qty_positive` (`received_quantity > 0`), `ck_goods_receipt_lines_inspection` (`accepted_quantity >= 0 AND rejected_quantity >= 0 AND damaged_quantity >= 0 AND damaged_quantity <= rejected_quantity AND accepted_quantity + rejected_quantity = received_quantity`)
   - Batch/Expiry columns on `goods_receipt_lines`: `batch_number` (`varchar(80)`, nullable); **no `expiry_date`, no `manufacturing_date`, and no child `goods_receipt_line_batches` table.**

7. **`store_input_batches` & `store_input_batch_ledger`**
   - PKs: `pk_store_input_batches` (`id`), `pk_store_input_batch_ledger` (`id`)
   - FKs on `store_input_batches`: `fpc_id`, `store_id`, `input_product_id`, `commodity_id`
   - Traceability columns: `source_input_product_batch_id` (`uuid?`), `source_goods_receipt_id` (`uuid?`), `source_goods_receipt_line_id` (`uuid?`)
   - Batch/Expiry columns: `batch_number` (`varchar(80)`, NOT NULL), `expiry_date` (`date`, nullable)
   - Checks on `store_input_batches`:
     - `ck_store_input_batches_balance`: `received_quantity >= 0 AND issued_quantity >= 0 AND returned_saleable_quantity >= 0 AND remaining_quantity >= 0 AND remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity`
     - `ck_store_input_batches_batch_non_empty`: `length(trim(batch_number)) > 0`
   - Unique Indexes:
     - `uq_store_input_batches_key`: `(fpc_id, store_id, input_product_id, unit, batch_number, COALESCE(expiry_date, '0001-01-01'::date)) WHERE is_deleted = false`
     - `uq_store_input_batch_ledger_ref`: `(fpc_id, reference_type, reference_id, line_id, store_input_batch_id, movement_type)`

8. **`inventory_stock_ledger` & `inventory_stock_balances`**
   - Tenant-scoped `(fpc_id, store_id, stock_domain, item_ref_id, commodity_id, unit)` aggregate stock ledger (`StockDomain = Input`) and balance table updated by `StockPostingService.PostInwardAsync`. Batch granularity lives cleanly in `store_input_batches` + `store_input_batch_ledger`.

---

## 6. Current Batch Ownership

| Attribute | Current Owner | Should Own? | Defect |
|---|---|---|---|
| Supplier delivery `BatchNumber`, `ExpiryDate`, `AvailableQuantity` | `InputProductBatch` (Catalogue Management) | **No** | Entered prematurely in catalogue; cannot reflect actual supplier delivery batch or multiple batches per delivery |
| Pre-PO Batch Reservation | `PurchaseOrderStockAllocation` | **No** | Blocks PO creation when pre-PO batches don't exist or run out (`INSUFFICIENT_SUPPLIER_STOCK`) |
| Received Consignment Batch Breakdown | Missing (only scalar `GoodsReceiptLine.BatchNumber`) | **Yes (`GoodsReceiptLineBatch`)** | Cannot record multiple batches per PO line, expiry dates, manufacturing dates, or per-batch inspection splits |
| Store On-Hand Batch Stock | `StoreInputBatch` + `StoreInputBatchLedger` | **Yes** | Populated cleanly at Store level, **except** currently fed from pre-PO `InputProductBatch` and skipped completely when `lineAllocations.Count == 0` |
| Product Batch/Expiry Requirement Rules | Missing | **Yes (`InputProduct`)** | No flag distinguishes batch-tracked vs non-batch-tracked products or whether expiry/manufacturing dates are required |

---

## 7. Problems in the Existing Design

1. **Catalogue Requires Delivery Batch Up Front:** FPC Admins must fabricate a placeholder batch (e.g., `BATCH-2026-2027`) in `ManageInputCataloguePage` before a product can even be ordered.
2. **PO Creation Blocked by Supplier Stock Gate:** `CreatePurchaseOrderAsync` rejects valid POs with `409 INSUFFICIENT_SUPPLIER_STOCK` unless pre-PO batch quantities exist in `input_product_batches`, and `ProductCard` disables `Add` when `availableQuantity <= 0`.
3. **Zero Batch Entry During Goods Receipt:** `ReceiveGoodsModal` has no batch number, expiry date, or manufacturing date inputs. When a supplier delivers a different batch from the placeholder batch (the normal case), it cannot be recorded.
4. **Silent Failure to Populate Store Batches (`lineAllocations.Count == 0`):** In `GoodsReceiptService.CreateReceiptAsync` (lines 216–321), `acceptedSlicesForLine` is only populated when iterating `lineAllocations`. When a PO has no pre-PO `PurchaseOrderStockAllocation` (observed across 5 historical POs in `fpc_management_dev`), accepted goods update `InventoryStockBalances`, **skip `StoreInputBatch`**, leave `goods_receipt_lines.batch_number = NULL`, and become unsellable in Flow 04!
5. **1-to-1 Line Limit Breaks Multi-Batch Deliveries:** `GoodsReceiptLine` stores a single `string? BatchNumber` (`firstBatchNumber`) and no `ExpiryDate`. Receiving 12 bags as 7 bags of `B1` + 5 bags of `B2` on one challan cannot be represented or queried.
6. **Pre-Expiry & Supplier Traceability Gap:** `GoodsReceiptService` does not store `SupplierId` or `SourceGoodsReceiptLineBatchId` on `StoreInputBatch`, and `GoodsReceiptLine` drops `ExpiryDate`.
7. **Receipt History Omits Batch Details:** `PurchaseOrderDocumentPage.tsx` `receiptColumns` ignores `GoodsReceiptLineDto.batchNumber`.

---

## 8. Correct Batch Lifecycle

```text
[Stage 1: Catalogue Setup] (/fpc/procurement/input-catalogue/manage)
   InputProduct configuration ONLY:
   ├─ Commodity, Name, Category, Pack, Unit, Auto-SKU (INP-FY-SEQ)
   ├─ Tracking flags: IsBatchTracked, IsExpiryTracked, IsManufacturingDateTracked
   └─ Supplier links (InputProductSupplier: Supplier, SupplierSku, UnitPrice, IsPreferred)
   ❌ NO delivery BatchNumber, NO ExpiryDate, NO pre-PO AvailableQuantity cap

[Stage 2: Order Stock from Supplier] (/fpc/procurement/input-catalogue -> /new)
   PurchaseOrder + PurchaseOrderLine:
   ├─ Any active InputProduct with >= 1 active Supplier link can be ordered in any valid quantity
   ├─ Creates PO + PO Lines (Ordered Qty, Tax, Totals)
   └─ ❌ NO PurchaseOrderStockAllocation created; NO batch numbers needed

[Stage 3: Physical Goods Receipt] (/fpc/procurement/purchase-orders -> ReceiveGoodsModal)
   FPC Receiving Officer records actual supplier delivery:
   ├─ Challan No., Receiving Officer, Inspector Name, Inspection Notes
   ├─ Per PO Line receiving > 0:
   │   ├─ If product.IsBatchTracked == true -> 1..N GoodsReceiptLineBatch rows:
   │   │     { BatchNumber*, ExpiryDate (if/optional tracked), ManufacturingDate?,
   │   │       ReceivedQuantity*, AcceptedQuantity, RejectedQuantity, DamagedQuantity, RejectionReason }
   │   └─ If product.IsBatchTracked == false -> Single line inspection breakdown
   │        (system creates non-batch GoodsReceiptLineBatch without asking user for BatchNumber)
   └─ Sum of child batch ReceivedQuantity == PO Line receivingNow
      Sum of Accepted + Rejected == Received per batch and per PO line

[Stage 4: Atomic Confirmation & Inventory Posting] (GoodsReceiptService.CreateReceiptAsync)
   Single PostgreSQL transaction under advisory locks:
   ├─ Persists GoodsReceipt + GoodsReceiptLine + GoodsReceiptLineBatch rows
   ├─ Updates PurchaseOrderLine (Received/Accepted/Rejected) & PO Status (PartiallyReceived / Received)
   ├─ For each batch with AcceptedQuantity > 0:
   │   ├─ Upserts StoreInputBatch (FpcId, StoreId, SupplierId, InputProductId, CommodityId,
   │   │   Unit, BatchNumber, ManufacturingDate, ExpiryDate, SourceGoodsReceiptId,
   │   │   SourceGoodsReceiptLineId, SourceGoodsReceiptLineBatchId)
   │   └─ Appends StoreInputBatchLedger (Inward, ReferenceType = "GOODS_RECEIPT")
   ├─ Calls IStockPostingService.PostInwardAsync -> InventoryStockLedger + InventoryStockBalances
   └─ Flow 04 (FarmerPurchases) allocates StoreInputBatch in FEFO order with full traceability!
```

---

## 9. Catalogue Management Changes

### 9.1 Frontend Changes (`/fpc/procurement/input-catalogue/manage`)
1. **Remove Batch Entry & Pre-PO Batch UI:**
   - Remove `+ Batch` action button, `AddBatchModal` modal state & import, and Edit/Remove batch buttons (`useRemoveInputProductBatchMutation`) from `ManageInputCataloguePage.tsx`.
   - Deprecate/delete `src/features/supplier-procurement/components/manage/AddBatchModal.tsx` (or keep isolated only if a migration audit needs historical read, recommended clean removal since Manage Screen must not enter batches).
   - Remove `addBatchSchema` from `src/features/supplier-procurement/schemas/inputCatalogue.schema.ts` (and update `SupplierProcurement.test.tsx`).
   - Replace the `Batches & Availability` column (`id: 'batches'`) in `ManageInputCataloguePage.tsx` with:
     - **Tracking Config** badge column (e.g., `Batch Tracked` + `Expiry Tracked` badges, or `Non-Batch`), AND/OR read-only **Store Stock** count (if sourced from `StoreInputBatch`/stock balance) plus a muted legacy note only if historical pre-GR batches exist (optional).
2. **Add Product-Level Tracking Flags in `InputProductFormModal.tsx`:**
   - Add two clean toggle/checkbox controls (using existing form control components in `src/shared/components`) under a `Tracking Configuration` sub-row:
     - `isBatchTracked` (`Track batch numbers on goods receipt`, default **`true`** for Seeds/Fertiliser/Pesticide, toggleable `false` for equipment/tools/consumables).
     - `isExpiryTracked` (`Track expiry date`, disabled/`false` if `isBatchTracked` is `false` OR independent? Recommend: allow `isExpiryTracked` independently if needed, or auto-enable `Batch` when `Expiry` is required — see Decision BD-01).
     - Optional `isManufacturingDateTracked` (default `false`; if `false`, Goods Receipt still offers manufacturing date as optional or hides it when not configured — see Decision BD-01).
   - Preserve all existing fields in `InputProductFormModal.tsx`: `commodityId`, `name`, `category`, `unit`, `packDescription`, readonly auto-`SKU` display on edit, `isActive`.
3. **Retain Supplier Link Configuration (`LinkSupplierModal.tsx`) Completely Unchanged:**
   - `Supplier`, `Supplier SKU`, `Unit Price`, `IsPreferred` remain 100% intact.

### 9.2 Backend Changes (Catalogue Management)
- `InputCatalogueService.CreateInputProductAsync` & `UpdateInputProductAsync`: persist `IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked`. (Rule: if an `InputProduct` already has active `StoreInputBatch` inventory with `RemainingQuantity > 0`, block flipping `IsBatchTracked` between `true` and `false` or warn — prevents Flow 04 FEFO/unbatched stock mismatch.)
- `AddBatchAsync` / `RemoveBatchAsync` & controller endpoints `POST .../input-products/{id}/batches`, `DELETE .../input-products/{id}/batches/{batchId}`: mark `[Obsolete]` and either disable/return `410 Gone` (`FEATURE_RETIRED` per Decision BD-02) once Goods Receipt rollout is complete. Keep historical `Batches` readable on `InputProductDto` / `GET` if any audit trail needs them, or stop querying `input_product_batches` in PO ordering completely.

---

## 10. Purchase Order Workflow Changes

### 10.1 Frontend PO Catalogue & Cart
1. **`ProductCard.tsx` (`src/shared/components/ProductCard.tsx`):**
   - Stop displaying supplier `Batch: ...` and `Exp: ...` metadata lines on procurement catalogue cards.
   - Remove the ordering block `disabled={outOfStock || ...}` and `max={Math.floor(product.availableQuantity)}` cap derived from `input_product_batches`.
   - Instead of `StockAvailabilityLabel` showing supplier pre-PO batch count, either:
     - Show supplier link status badge (`Preferred: {supplierName}` / `{supplierCount} supplier(s)`), AND/OR optional `Store On Hand` informational label (`In FPC store: X kg`) using an explicit prop so users never confuse supplier orderability with FPC store stock.
   - Ensure **any active product with at least 1 active supplier link (`UnitPrice > 0`) can be added to the PO cart in any positive quantity**!
2. **`cartSlice.ts` & `CartPanel.tsx` & `useCart.ts`:**
   - Remove `availableQuantity` clamping in `clampQuantity()` inside `src/features/supplier-procurement/store/cartSlice.ts` (validate `Number.isFinite(qty) && qty > 0`, capped only at a sanity limit such as `999999` or omitted).
   - Update `CartPanel.tsx` so `QuantityStepper` `max` is no longer tied to `availableQuantity`.
   - Update `PurchaseCataloguePage.tsx` `liveCartItems` merge so it refreshes live pricing/GST/tracking info without zeroing out items when supplier `availableQuantity === 0`.

### 10.2 Backend PO Validation, Creation & Cancellation (`InputCatalogueService.cs` & `PurchaseOrderService.cs`)
1. **`InputCatalogueService.GetCatalogueAsync`, `GetCatalogueProductAsync`, `ValidateCartAsync`:**
   - Stop querying `InputProductBatch` and `PurchaseOrderStockAllocation` to filter or clamp orderable products!
   - A product is orderable (`IsValid = true`) whenever:
     - `InputProduct` exists, `!IsDeleted`, `IsActive == true`
     - At least one active `InputProductSupplier` exists with `!IsDeleted`, `UnitPrice > 0`, active `Supplier`.
   - **Preserve** GST rate resolution, supply type (`IntraState`/`InterState`), price sync, and supplier selection validation in `ValidateCartAsync`.
2. **`PurchaseOrderService.CreatePurchaseOrderAsync`:**
   - **Remove** the `totalAvailableToOrder < l.Quantity` (`INSUFFICIENT_SUPPLIER_STOCK`) validation block (lines 382–432) and **stop inserting** `PurchaseOrderStockAllocation` records.
   - Keep sorted `InputProduct` existence/active check, `InputProductSupplier` check, tax snapshot calculation, PO number sequence generation (`PO-{FY}-{Seq}`), idempotency key deduplication, and `AuditLog`.
3. **`PurchaseOrderService.CancelPurchaseOrderAsync`:**
   - Keep cleanup loop over `PurchaseOrderStockAllocations` **strictly guarded for legacy POs only** (`if (po.StockAllocations.Any(...))`) so previously created POs with historical allocations still release cleanly when cancelled, while newly created POs (with 0 allocations) cancel seamlessly.
4. **`PurchaseOrderService.GetReceivableLinesAsync`:**
   - Include `InputProduct.IsBatchTracked`, `InputProduct.IsExpiryTracked`, `InputProduct.IsManufacturingDateTracked` in `ReceivableLineDto` so `ReceiveGoodsModal` knows immediately which lines require batch number and expiry/manufacturing date entry.

---

## 11. Goods Receipt UI Changes

### 11.1 Layout & UX Preservation Strategy (Referencing `ReceiveGoodsModal.tsx` & Uploaded Screenshot)
Preserve every element of the current **Receive Goods & Inward Stock · PO-YYYY-XXXX** modal:
- Header (`SUPPLIER`, `DELIVERY WAREHOUSE`).
- Top 4 metadata fields: `Delivery Challan / Invoice No. *`, `Receiving Officer`, `Quality Inspector Name`, `Warehouse Bay / Inspection Notes (Optional)`.
- Main `ReceiveQuantityTable` (`PRODUCT NAME`, `ORDERED`, `RECEIVED`, `REMAINING`, `RECEIVING NOW *`) + `Receive All Remaining Outstanding` shortcut button.
- Reuse existing CSS tokens and `.sp-receive-*` classes in `src/styles/components/supplier-procurement.css`, extending minimally with `.sp-batch-card`, `.sp-batch-row`, `.sp-batch-grid`.

### 11.2 Targeted Per-Line Batch Entry Enhancement
Immediately below/inside the active-line inspection area for every PO line where `receivingNow > 0`:
- **When `line.isBatchTracked === true` (default for batch-tracked goods):**
  - By default, pre-populate **1 batch row** linked to `receivingNow` (so **Scenario A — single batch** takes zero extra clicks beyond typing `Batch Number *` and optional `Expiry Date`!).
  - Render a compact **Batch & Quality Breakdown (`N batch(es)`)** sub-panel with `+ Add Batch` button:
    - Each batch row (`useFieldArray` nested under `lines[i].batches`) contains:
      1. `Batch Number *` (text input, trimmed, max 80 chars, required)
      2. `Expiry Date` (`DatePicker`, required if `line.isExpiryTracked`, optional otherwise)
      3. `Mfg. Date` (`DatePicker`, shown/optional if `line.isManufacturingDateTracked` or expandable optional field; `<= today` and `<= expiryDate`)
      4. `Batch Qty *` (`receivedQuantity` for this batch; if only 1 batch row exists, stays synchronized automatically with `receivingNow` or vice-versa; if >= 2 batch rows exist, shows live running badge `Allocated: X / {receivingNow} {unit}` in red if mismatch)
      5. `Accepted`, `Rejected`, `Damaged`, and `Rejection Reason` (inline inside the batch row or collapsed by default with `Full Accept` auto-fill = `Batch Qty` when `Rejected = 0`, matching existing single-line UX!).
      6. `Remove` trash button (shown when `batches.length > 1`).
- **When `line.isBatchTracked === false` (Scenario E — non-batch-tracked tools/equipment):**
  - Hide `Batch Number`, `Expiry Date`, `Mfg. Date`, and `+ Add Batch` completely!
  - Display a subtle pill: `Non-batch product — stocked directly by quantity` and retain the exact existing `Quality Inspection Breakdown` (`Accepted`, `Rejected`, `Damaged`, `Rejection Reason`).

### 11.3 Pre-Confirmation Display & Receipt History Display
- **Pre-Confirmation Validation Summary:** Existing modal alert block displays clear row-level errors (e.g., missing batch number, duplicate `(batchNumber, expiryDate)` within the same PO line in one challan, batch sum != `receivingNow`, expired date warning/block per policy).
- **Receipt History UI (`PurchaseOrderDocumentPage.tsx`):**
  - Update `receiptColumns` -> `LINE INSPECTION DETAILS` to render each received batch chip under the product line:
    `B-2026-091 · Exp 31 Dec 2027 · Rec 7 / Acc 6 / Rej 1 kg`
  - **Keep Printable PO Document (`PurchaseOrderDocumentPage`) Clean:** Only the `Goods Receipts & Inspection History` section shows received batches; the original PO line items table stays batch-free.

---

## 12. Backend API Changes

All endpoints remain under `[Route("api/v1/supplier-procurement")]` with `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` and explicit `[RequirePermission(...)]` attributes.

| Endpoint | Method | Permission | Change Summary |
|---|---|---|---|
| `GET /catalogue` | `GET` | `supplier_procurement:view` | Return all active `InputProduct`s linked to active suppliers (`UnitPrice > 0`). Remove `InputProductBatch` stock filtering/caps. Expose tracking flags (`IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked`) and optional `StoreOnHandQuantity` info. |
| `GET /catalogue/{productId}` | `GET` | `supplier_procurement:view` | Remove pre-PO `Batches` requirement; return tracking config, linked `Suppliers`, and `StoreAvailability` (`StoreInputBatch` + `InventoryStockBalances`). |
| `POST /catalogue/validate-cart` | `POST` | `supplier_procurement:view` | Validate active product + active supplier pricing/GST; remove `InputProductBatch` clamping (`OUT_OF_STOCK` / `QUANTITY_REDUCED`). |
| `POST /purchase-orders` | `POST` | `supplier_procurement:create` | Remove `INSUFFICIENT_SUPPLIER_STOCK` check & `PurchaseOrderStockAllocation` creation. |
| `GET /purchase-orders/{id}/receivable-lines` | `GET` | `supplier_procurement:view` | Include `IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked` on each `ReceivableLineDto`. |
| `POST /purchase-orders/{id}/receipts` | `POST` | `supplier_procurement:receive` | Accept optional/required `Batches[]` per `CreateGoodsReceiptLineRequest`; validate per `InputProduct` tracking flags; persist `GoodsReceiptLineBatch` rows; upsert `StoreInputBatch` + `StoreInputBatchLedger` directly from received accepted batches; post inward stock. |
| `GET /purchase-orders/{id}/receipts` & `GET /purchase-orders/{id}/document` | `GET` | `supplier_procurement:view` | Return `Batches: IReadOnlyList<GoodsReceiptLineBatchDto>` on each `GoodsReceiptLineDto` (plus backward-compatible `BatchNumber` summary). |
| `GET /input-products`, `POST /input-products`, `PUT /input-products/{id}` | `GET/POST/PUT` | `View` / `Create` | Add `IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked` properties. |
| `POST /input-products/{id}/batches` & `DELETE /input-products/{id}/batches/{batchId}` | `POST/DELETE` | `Create` | **Retire / Deprecate** (return `410 Gone` / feature-retired error so stale clients cannot create pre-PO catalogue batches — Decision BD-02). |
| *(Optional New Query Endpoint)* `GET /store-batches` or reuse `GET /api/v1/farmer-purchases/store-batches` | `GET` | `View` | Reuse existing `FarmerPurchasesController` `/api/v1/farmer-purchases/store-batches` (or expose read-only proxy under inventory/store view) — **do NOT build a duplicate batch listing endpoint** if existing one serves Store Management / Inventory view. |

---

## 13. DTO and Validation Changes

### 13.1 Backend DTOs (`Fpc.Application/Features/SupplierProcurement/SupplierProcurementContractsAndDtos.cs`)
- **`InputProductDto`, `CreateInputProductRequest`, `UpdateInputProductRequest`:**
  - Add `bool IsBatchTracked = true`, `bool IsExpiryTracked = false`, `bool IsManufacturingDateTracked = false`.
- **`CatalogueItemDto`, `CatalogueProductDetailDto`:**
  - Remove pre-PO dependency on `BatchNumber`, `ExpiryDate`, `AvailableQuantity` as stock ceiling (keep nullable/deprecated `0` or mark deprecated fields cleanly during transition, add `bool IsBatchTracked`, `bool IsExpiryTracked`, `bool IsManufacturingDateTracked`, `int LinkedSupplierCount`, `decimal? StoreOnHandQuantity`).
- **`ReceivableLineDto`:**
  - Add `bool IsBatchTracked`, `bool IsExpiryTracked`, `bool IsManufacturingDateTracked`.
- **`CreateGoodsReceiptBatchRequest` (New Record):**
  ```csharp
  public sealed record CreateGoodsReceiptBatchRequest(
      string? BatchNumber,
      DateOnly? ExpiryDate,
      DateOnly? ManufacturingDate,
      decimal ReceivedQuantity,
      decimal? AcceptedQuantity = null,
      decimal? RejectedQuantity = null,
      decimal? DamagedQuantity = null,
      string? RejectionReason = null);
  ```
- **`CreateGoodsReceiptLineRequest`:**
  - Add `IReadOnlyList<CreateGoodsReceiptBatchRequest>? Batches = null` alongside existing scalar fields (`AcceptedQuantity`, `RejectedQuantity`, `DamagedQuantity`, `RejectionReason`) for Scenario E (`IsBatchTracked = false`) and API callers.
- **`GoodsReceiptLineBatchDto` (New Record) & `GoodsReceiptLineDto`:**
  - `GoodsReceiptLineBatchDto`: `(Guid Id, string? BatchNumber, DateOnly? ManufacturingDate, DateOnly? ExpiryDate, decimal ReceivedQuantity, decimal AcceptedQuantity, decimal RejectedQuantity, decimal DamagedQuantity, string? RejectionReason, Guid? StoreInputBatchId)`.
  - `GoodsReceiptLineDto`: add `IReadOnlyList<GoodsReceiptLineBatchDto> Batches` (retaining `string? BatchNumber` as single batch or comma-joined summary for backward compatibility).
- **`GoodsReceiptResultLineDto`:**
  - Add `int BatchCount` and `IReadOnlyList<GoodsReceiptLineBatchDto> Batches`.

### 13.2 Backend & Centralized Batch Validation Rules
Extract a reusable static/domain validation helper (`InputBatchValidationHelper` or `BatchValidationHelper` in `Fpc.Infrastructure/Features/SharedEngines/` so Flow 03 Goods Receipt and Flow 04 `FarmerPurchaseService.AddStoreBatchAsync` share identical sanitization & date rules without duplication):
1. **Batch Number Normalization & Validation:**
   - Trim whitespace; reject length > 80.
   - If `product.IsBatchTracked`: `BatchNumber` is **required** (non-empty after trim). If `Batches` list is supplied, every batch entry must have a non-empty normalized `BatchNumber` and `ReceivedQuantity > 0`. Also support 1-to-N batch rows summing strictly to `line.ReceivingNow` (`Math.Abs(sum - line.ReceivingNow) == 0` after 3-decimal rounding).
   - If `!product.IsBatchTracked`: `BatchNumber` must be empty/`null` (or rejected if non-empty to prevent accidental batch entry, or ignored—recommended `null` for clean UX).
2. **Duplicate Batch Guard Within Single Receipt Line:**
   - Two entries on the same `PurchaseOrderLineId` within the same Goods Receipt must not share the same `(NormalizedBatchNumber, ExpiryDate)`. (Different PO lines or subsequent challans *may* reference the same batch number—e.g. supplier delivers more of the same batch in Delivery #2, upserting/incrementing the same `StoreInputBatch`!)
3. **Date Validations:**
   - `ManufacturingDate` (if provided) <= today (`FinancialYearHelper.GetIndianToday()`) — unless backdated challans allow past mfg dates (`ManufacturingDate <= receivedDate`).
   - `ExpiryDate` (if `product.IsExpiryTracked`): **required**; must satisfy `ExpiryDate >= ManufacturingDate` (if both provided).
   - Expiry vs Receipt Date policy (`ExpiryDate < today`): reject unless overridden or explicitly allowed for inspection/rejection (see Decision BD-04).
4. **Per-Batch Inspection Math:**
   - Within every batch row: `AcceptedQuantity >= 0`, `RejectedQuantity >= 0`, `DamagedQuantity >= 0`, `DamagedQuantity <= RejectedQuantity`, `AcceptedQuantity + RejectedQuantity == ReceivedQuantity`.
   - Line aggregate totals equal the exact sum of batch rows (`Line.Accepted = Sum(Batch.Accepted)`, `Line.Rejected = Sum(Batch.Rejected)`, `Line.Damaged = Sum(Batch.Damaged)`).
5. **Idempotency Hash Update (`ComputeReceiptPayloadHash`):**
   - **Critical:** Include `Batches` (`BatchNumber` uppercase/trimmed, `ExpiryDate`, `ManufacturingDate`, `ReceivedQuantity`, `Accepted`, `Rejected`, `Damaged`, `Reason`) in `GoodsReceiptService.ComputeReceiptPayloadHash` so retrying with the same `IdempotencyKey` and *different* batch numbers throws `409 Conflict` (`IDEMPOTENCY_KEY_REUSED`), while true network retries replay cleanly!

### 13.3 Frontend Schemas (`src/features/supplier-procurement/schemas/`)
- **`inputCatalogue.schema.ts`:** Add `isBatchTracked: z.boolean()`, `isExpiryTracked: z.boolean()`, `isManufacturingDateTracked: z.boolean()` to `inputProductSchema`. Remove `addBatchSchema`.
- **`goodsReceipt.schema.ts`:** Rewrite `goodsReceiptSchema` using nested `batches: z.array(goodsReceiptBatchSchema)` per line item with `superRefine` validating tracking flags (`isBatchTracked` -> `batchNumber.trim().length >= 1`; `isExpiryTracked` -> valid `expiryDate`; `expiry >= manufacturing`; batch qty sum == `receivingNow` when active; `accepted + rejected == receivedQuantity`; no duplicate `(batchNumber, expiryDate)` within the same PO line).

---

## 14. Entity and Relationship Changes

### 14.1 Entity Updates (`Fpc.Domain/Entities/`)

1. **`InputProduct` (`SupplierProcurementEntities.cs`):**
   - Add:
     - `public bool IsBatchTracked { get; set; } = true;`
     - `public bool IsExpiryTracked { get; set; } = false;`
     - `public bool IsManufacturingDateTracked { get; set; } = false;`

2. **`GoodsReceiptLine` (`SupplierProcurementEntities.cs`):**
   - Add navigation: `public ICollection<GoodsReceiptLineBatch> Batches { get; set; } = new List<GoodsReceiptLineBatch>();`
   - Retain `public string? BatchNumber { get; set; }` (nullable; populated for single-batch receipts or comma summary `B1, B2` truncated safely, or kept for legacy compatibility).

3. **New Entity: `GoodsReceiptLineBatch` (`SupplierProcurementEntities.cs`):**
   - Inherits `TenantAuditableEntity` (`Id`, `FpcId`, audit & soft-delete fields, `ConcurrencyToken`).
   - Columns & FKs:
     - `GoodsReceiptId` (`Guid`, FK -> `GoodsReceipt.Id`, `Cascade`)
     - `GoodsReceiptLineId` (`Guid`, FK -> `GoodsReceiptLine.Id`, `Cascade`)
     - `PurchaseOrderLineId` (`Guid`, FK -> `PurchaseOrderLine.Id`, `Restrict`)
     - `InputProductId` (`Guid`, FK -> `InputProduct.Id`, `Restrict`)
     - `SupplierId` (`Guid`, FK -> `Supplier.Id`, `Restrict`)
     - `StoreId` (`Guid`, FK -> `Store.Id`, `Restrict`)
     - `StoreInputBatchId` (`Guid?`, FK -> `StoreInputBatch.Id`, `Restrict`) — nullable when `AcceptedQuantity == 0` (entire batch rejected) or `!IsBatchTracked` if unbatched.
     - `BatchNumber` (`string?`, `MaxLength(80)`) — required at DB check level when `is_batch_tracked` or allowed null for non-batch-tracked row (`batch_number IS NULL OR length(trim(batch_number)) > 0`).
     - `ManufacturingDate` (`DateOnly?`, `date`)
     - `ExpiryDate` (`DateOnly?`, `date`)
     - `ReceivedQuantity` (`decimal(18,3)`, `> 0`)
     - `AcceptedQuantity` (`decimal(18,3)`, `>= 0`)
     - `RejectedQuantity` (`decimal(18,3)`, `>= 0`)
     - `DamagedQuantity` (`decimal(18,3)`, `>= 0`)
     - `RejectionReason` (`string?`, `MaxLength(500)`)
   - Table name: `goods_receipt_line_batches` (RLS enabled & forced via `fpc_tenant_isolation_policy`!).
   - Indexes:
     - `ix_gr_line_batches_receipt_line` on `(goods_receipt_line_id)`
     - `ix_gr_line_batches_fpc_product_batch` on `(fpc_id, input_product_id, batch_number)` WHERE `is_deleted = false`
     - `ix_gr_line_batches_store_batch` on `(store_input_batch_id)` WHERE `store_input_batch_id IS NOT NULL`

4. **`StoreInputBatch` (`FarmerPurchaseSupportEntities.cs` & `FarmerPurchaseSupportConfigurations.cs`):**
   - Add traceability & tracking columns:
     - `public Guid? SupplierId { get; set; }` (FK -> `Suppliers.Id`, `Restrict`) + navigation `Supplier`
     - `public DateOnly? ManufacturingDate { get; set; }` (`date`)
     - `public Guid? SourceGoodsReceiptLineBatchId { get; set; }` (FK -> `GoodsReceiptLineBatch.Id`, `Restrict`)
     - `public bool IsBatchTracked { get; set; } = true;`
   - Keep `SourceGoodsReceiptId` & `SourceGoodsReceiptLineId` populated on every Flow 03 receipt!
   - Keep `SourceInputProductBatchId` nullable/legacy (`NULL` for all new Flow 03 receipts).
   - Handle non-batch-tracked products cleanly (see §15 & Decision BD-03).

5. **`InventoryStockLedger` (Optional/Verification Check):**
   - Note: `InventoryStockLedger` operates at `(FpcId, StoreId, StockDomain.Input, ItemRefId=InputProductId, CommodityId, Unit)` level with `ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = ReceiptId`, `LineId = GoodsReceiptLineId`. Batch-level ledger entries are recorded in `StoreInputBatchLedger` (`store_input_batch_ledger`) which links `StoreInputBatchId` -> `GoodsReceiptLineBatch` -> `GoodsReceipt` -> `SupplierId` -> `PurchaseOrder`. **We do NOT alter `InventoryStockBalances` granularity** (no per-batch rows in `inventory_stock_balances`), preserving Flow 02 / Flow 03 / Flow 04 shared balance semantics cleanly.

### 14.2 Updated ER Relationship Diagram

```text
InputProduct (IsBatchTracked, IsExpiryTracked, IsManufacturingDateTracked)
  └──< InputProductSupplier (Supplier, UnitPrice, SupplierSku)
  └──< PurchaseOrderLine
         └──< GoodsReceiptLine (Aggregates per PO line in 1 Challan)
                └──< GoodsReceiptLineBatch (1..N supplier-delivered batches)
                       │  SupplierId, StoreId, InputProductId, BatchNumber, MfgDate, ExpiryDate,
                       │  Received/Accepted/Rejected/Damaged Qty
                       └──> StoreInputBatch (Accepted > 0)
                              ├──> StoreInputBatchLedger (Inward / Outward / Reversal)
                              └──< FarmerPurchaseLineBatchAllocation (Flow 04 FEFO sales)

GoodsReceiptLine (AcceptedNow > 0)
  └──> StockPostingService.PostInwardAsync -> InventoryStockLedger + InventoryStockBalances
```

---

## 15. Inventory Integration (Flow 03 + Flow 04 Compatibility)

1. **Accepted Stock Only:** Only `AcceptedQuantity > 0` enters usable inventory (`StoreInputBatch` and `InventoryStockBalances`), strictly matching existing business rules (`RejectedQuantity` and `DamagedQuantity` are persisted for audit on `GoodsReceiptLineBatch` and `GoodsReceiptLine` without increasing inventory).
2. **Upsert Rule for `StoreInputBatch` on Subsequent Deliveries (`Scenario D`):**
   - Unique key `uq_store_input_batches_key` is `(fpc_id, store_id, input_product_id, unit, batch_number, COALESCE(expiry_date, '0001-01-01')) WHERE is_deleted = false`.
   - If the same FPC + Store + Product + Unit delivers **more units of the same `(BatchNumber, ExpiryDate)`** across two partial deliveries (even from the same or different PO), `GoodsReceiptService` looks up the existing `StoreInputBatch`, increments `ReceivedQuantity += batchAccepted` and `RemainingQuantity += batchAccepted` (preserving `ck_store_input_batches_balance`), updates `ManufacturingDate` if unset, sets `IsActive = true`, and appends a new `StoreInputBatchLedger` `Inward` row (`ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receipt.Id`, `LineId = receiptLine.Id`, `StoreInputBatchId = batch.Id`).
   - Notice: `uq_store_input_batch_ledger_ref` `(fpc_id, reference_type, reference_id, line_id, store_input_batch_id, movement_type)` uniquely allows **one inward ledger row per distinct `StoreInputBatchId` per `GoodsReceiptLine`**! Wait — what if a user mistakenly sends two identical `(BatchNumber, ExpiryDate)` splits under the same `GoodsReceiptLine`? Our duplicate-batch validation (§13.2 rule 2) prevents that cleanly in one challan line, guaranteeing `uq_store_input_batch_ledger_ref` never collides!
   - Also check: what if Delivery #2 has the **same `BatchNumber`** and **same `ExpiryDate`** from a **different `SupplierId`**? Decision BD-05 addresses whether `SupplierId` should be part of `uq_store_input_batches_key` or kept traceably via `GoodsReceiptLineBatch` + initial `StoreInputBatch.SupplierId`. (Recommended: keep `(fpc_id, store_id, input_product_id, unit, batch_number, COALESCE(expiry_date, '0001-01-01'))` unified at store level unless different suppliers with identical batch strings need distinct FIFO buckets, OR include `COALESCE(supplier_id, '00000000-...')` — documented in BD-05.)
3. **Non-Batch-Tracked Products (`Scenario E`) vs Flow 04 `FarmerPurchaseService.CreateAsync`:**
   - Remember **verified code** in `FarmerPurchaseService.Workflows.cs` (lines 204–260): Flow 04 computes `available = Math.Min(eligibleBatches.Sum(b => b.RemainingQuantity), balanceCap)` where `eligibleBatches` comes from `StoreInputBatches`!
   - Furthermore, `ck_store_input_batches_batch_non_empty` currently enforces `length(trim(batch_number)) > 0`.
   - **Cleanest unified solution (zero breakage to Flow 04):**
     - For a product with `IsBatchTracked == false`: UI asks for **zero batch input**, `GoodsReceiptLineBatch.BatchNumber` is saved as `null`, and `GoodsReceiptService` posts accepted quantity into a single store unbatched bucket `StoreInputBatch` with `BatchNumber = "NON-BATCHED"` (or `"GENERAL"`), `IsBatchTracked = false`, `ExpiryDate = null` (or relax `ck_store_input_batches_batch_non_empty` only if using `NULL`, though `"NON-BATCHED"` with `IsBatchTracked = false` preserves Flow 04 `StoreInputBatch` FEFO/quantity reconciliation AND `ck_store_input_batches_batch_non_empty` with zero special cases in Farmer Purchases!).
     - Even better: UI displays `Non-batched stock` instead of `"NON-BATCHED"` when `StoreInputBatch.IsBatchTracked == false`.
4. **Aggregate Stock Posting (`StockPostingService.PostInwardAsync`):**
   - When `lineAccepted > 0`, `GoodsReceiptService` continues calling `_stockPostingService.PostInwardAsync` ONCE per `GoodsReceiptLine` (`ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receipt.Id`, `LineId = receiptLine.Id`), preserving `uq_inventory_stock_ledger_reference` idempotency and updating `InventoryStockBalances`.

---

## 16. Multiple-Batch Handling (Scenario B)

- **Scenario:** PO Line #1 orders `20 bag` of DAP Fertiliser. Supplier delivers `12 bag` as batch `DAP-26A` (Exp `2028-06-30`) and `8 bag` as batch `DAP-26B` (Exp `2028-09-30`) under one Challan `DC-9001` (`ReceivingNow = 20 bag`).
- **UI Behavior:** User enters `ReceivingNow = 20` in `ReceiveQuantityTable`, types `DAP-26A` (`Qty = 12`), clicks `+ Add Batch`, types `DAP-26B` (`Qty = 8`). Per-batch Accepted/Rejected/Damaged defaults to `Accepted = Qty`, `Rejected = 0`, editable per batch (e.g., 1 damaged bag in `DAP-26B` -> `Accepted = 7, Rejected = 1, Damaged = 1`).
- **API Payload:**
  ```json
  {
    "purchaseOrderLineId": "<poLineId>",
    "receivingNow": 20,
    "batches": [
      { "batchNumber": "DAP-26A", "expiryDate": "2028-06-30", "receivedQuantity": 12, "acceptedQuantity": 12, "rejectedQuantity": 0, "damagedQuantity": 0 },
      { "batchNumber": "DAP-26B", "expiryDate": "2028-09-30", "receivedQuantity": 8,  "acceptedQuantity": 7,  "rejectedQuantity": 1, "damagedQuantity": 1, "rejectionReason": "Torn bag" }
    ]
  }
  ```
- **Backend Result:**
  - 1 `GoodsReceiptLine` (`Received = 20`, `Accepted = 19`, `Rejected = 1`, `Damaged = 1`, `BatchNumber = "DAP-26A, DAP-26B"` summary).
  - 2 `GoodsReceiptLineBatch` rows (`DAP-26A`, `DAP-26B`).
  - 2 `StoreInputBatch` rows (`DAP-26A` qty `12`, `DAP-26B` qty `7`) + 2 `StoreInputBatchLedger` `Inward` rows.
  - 1 `InventoryStockLedger` `Inward` row (`19 bag`) and `InventoryStockBalance.OnHandQuantity += 19`.
  - PO Line status: `ReceivedQuantity = 20`, `RemainingQuantity = 0`, PO Status -> `Received`.

---

## 17. Partial-Delivery Handling (Scenarios C & D)

- **Partial Delivery (`Scenario C`):**
  - PO Line orders `20 bag`. Delivery #1 (`DC-101`) arrives with `8 bag` of batch `B-01`.
  - `GoodsReceiptLine` records `8`; 1 `GoodsReceiptLineBatch` records `B-01` (`8`); `PurchaseOrderLine.ReceivedQuantity = 8` (`RemainingQuantity = 12`); `PurchaseOrder.Status = PartiallyReceived`. `StoreInputBatch` receives `8` under `B-01`.
- **Subsequent Delivery (`Scenario D`):**
  - Days later, Delivery #2 (`DC-102`) arrives with remaining `12 bag` of batch `B-02` (different batch & expiry).
  - `GetReceivableLinesAsync` shows `Ordered: 20`, `Received: 8`, `Remaining: 12`.
  - User enters `ReceivingNow = 12` and batch `B-02` (`12`).
  - Backend creates Receipt #2 (`DC-102`), new `GoodsReceiptLine` + `GoodsReceiptLineBatch` (`B-02`), new `StoreInputBatch` (`B-02`, qty `12`) + `StoreInputBatchLedger` + `InventoryStockLedger`.
  - `PurchaseOrderLine.ReceivedQuantity = 20`, `RemainingQuantity = 0`, `PurchaseOrder.Status = Received`.
  - `GetReceiptsAsync` / `PurchaseOrderDocumentPage` lists **both** receipts independently with their exact batches (`B-01` on `DC-101`, `B-02` on `DC-102`).

---

## 18. Expiry-Date & Manufacturing-Date Handling

1. **Catalogue Config (`InputProduct`):**
   - `IsExpiryTracked = true`: `ReceiveGoodsModal` renders `Expiry Date *` as required and validates non-null date.
   - `IsExpiryTracked = false`: `Expiry Date` input remains available as **optional** on batch-tracked lines (for suppliers that happen to print one) unless disabled.
   - `IsManufacturingDateTracked`: optional/configurable `Mfg. Date` field; validated `Mfg. Date <= Expiry Date` whenever both are provided.
2. **FEFO Compatibility:** Storing `ExpiryDate` on `GoodsReceiptLineBatch` -> `StoreInputBatch` ensures existing Flow 04 FEFO ordering (`OrderBy(b => b.ExpiryDate == null ? 1 : 0).ThenBy(b => b.ExpiryDate)` in `FarmerPurchaseService.Workflows.cs`) immediately prioritizes earliest-expiring supplier batches without changing Flow 04 logic.
3. **Expired Goods on Arrival:** Default rule: if `ExpiryDate < today` on goods being **accepted** (`AcceptedQuantity > 0`), block with `ValidationException("ExpiryDate", "Cannot accept expired batch stock into warehouse inventory.")` (while optionally allowing `AcceptedQuantity = 0, RejectedQuantity = ReceivedQuantity` so expired deliveries can be formally rejected on the GR record — see Decision BD-04).

---

## 19. Historical Data Migration & Backward Compatibility Strategy

Based on verified `fpc_management_dev` counts (`6` `input_product_batches`, `6` `purchase_order_stock_allocations`, `8` `goods_receipts`, `8` `goods_receipt_lines` [5 with NULL `batch_number`], `5` `store_input_batches`):

1. **Additive Migration Only — Zero Destructive Drops:**
   - **Do NOT drop** `input_product_batches`, `purchase_order_stock_allocations`, `goods_receipt_lines.batch_number`, or `store_input_batches.source_input_product_batch_id` in this migration. Keep them read-only / legacy-compatible so historical audit queries and EF models never lose data.
2. **Backfill `InputProduct` Defaults:**
   - Add `is_batch_tracked` (`boolean DEFAULT true NOT NULL`), `is_expiry_tracked` (`boolean DEFAULT false NOT NULL`), `is_manufacturing_date_tracked` (`boolean DEFAULT false NOT NULL`) to `input_products`. Existing 11 rows safely default to `is_batch_tracked = true`.
3. **Backfill Historical `goods_receipt_lines` -> `goods_receipt_line_batches`:**
   - For the existing 8 `goods_receipt_lines` rows, idempotently insert 1 `goods_receipt_line_batches` row each:
     - Join `goods_receipts` (`gr`), `purchase_order_lines` (`pol`) to populate `fpc_id`, `goods_receipt_id`, `goods_receipt_line_id`, `purchase_order_line_id`, `input_product_id`, `supplier_id`, `store_id`, `received_quantity`, `accepted_quantity`, `rejected_quantity`, `damaged_quantity`, `rejection_reason`, `batch_number = NULLIF(TRIM(grl.batch_number), '')`.
     - Populate `expiry_date` and `store_input_batch_id` by matching existing `store_input_batches` via `source_goods_receipt_line_id` (and falling back to `purchase_order_stock_allocations -> input_product_batches` for `expiry_date` if matched).
4. **Reconcile Legacy Missing `StoreInputBatch` Rows for 5 Unlinked Historical GRs:**
   - Notice in `fpc_management_dev`, 5 historical `goods_receipt_lines` have `batch_number = NULL` and NO `store_input_batches` row despite `accepted_quantity > 0`. In Phase B migration / reconciliation script, audit whether those historical GRs have remaining balance in `inventory_stock_balances` and backfill legacy `StoreInputBatch` rows (`BatchNumber = 'LEGACY-GR-' || substr(grl.id::text, 1, 8)`, `IsBatchTracked = false`) ONLY when no active `StoreInputBatch` covers that store product's balance (verified safely via read-only reconciliation check before execution!).
5. **Releasing Pending Pre-PO Reservations Safely:**
   - Existing `Active` rows (`3` in `fpc_management_dev`) in `purchase_order_stock_allocations`: mark as `Released` when cancelling/cleaning legacy POs, or keep `GoodsReceiptService` releasing any remaining legacy allocations without blocking batch entry!

---

## 20. Authorization & Tenant Isolation

1. **Permissions Unchanged & Strict:**
   - `Permissions.SupplierProcurement.View` (`supplier_procurement:view`): TSF Admin (read-only) + FPC Admin.
   - `Permissions.SupplierProcurement.Create` (`supplier_procurement:create`): FPC Admin only (`CreateInputProduct`, `UpdateInputProduct`, `CreatePurchaseOrder`, `CancelPurchaseOrder`).
   - `Permissions.SupplierProcurement.Receive` (`supplier_procurement:receive`): FPC Admin only (`CreateGoodsReceipt`).
2. **PostgreSQL RLS & Multi-Tenancy:**
   - `goods_receipt_line_batches` MUST include `fpc_id uuid NOT NULL` and execute `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and create `fpc_tenant_isolation_policy` matching existing Flow 03 tables.
   - Every query and insert validates `_tenantContext.FpcId` (`RequireFpcId()`) and cross-checks FK tenant ownership (`PurchaseOrder.FpcId == fpcId`, `Supplier.FpcId == fpcId`, `Store.FpcId == fpcId`, `InputProduct.FpcId == fpcId`).
3. **Update Endpoint Authorization Audit Baseline (`EndpointAuthorizationAuditTests`):**
   - If any deprecated route changes or new endpoint is added, update audit tests accordingly while maintaining strict `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(...)]`.

---

## 21. Performance Considerations

1. **Single-Pass Loading in `GetCatalogueAsync`:**
   - Removing `InputProductBatch` + `PurchaseOrderStockAllocation` sub-aggregations eliminates 2 extra correlated DB queries per catalogue page load! Optional store stock info can use a single grouped projection on `InventoryStockBalances` (`StockDomain = Input`).
2. **Batched Goods Receipt Insertion:**
   - Inside `CreateReceiptAsync`, load `StoreInputBatches` for all incoming `(StoreId, InputProductIds)` in **one single `ToListAsync` query** under `AcquireStoreBatchLocksAsync`, match by `(InputProductId, Unit, NormalizedBatchNumber, ExpiryDate)` in memory, and commit all `GoodsReceipt`, `GoodsReceiptLine`, `GoodsReceiptLineBatch`, `StoreInputBatch`, `StoreInputBatchLedger`, and `InventoryStockLedger` records in **one atomic `SaveChangesAsync`** before transaction commit.
3. **Query Indexes:**
   - Existing `ix_store_input_batches_fefo` and `uq_store_input_batches_key` support O(log N) upsert/lookup; new `ix_gr_line_batches_fpc_product_batch` enables fast batch recall / supplier-batch traceability queries.
4. **Preventing N+1 on `GetReceiptsAsync` / `GetDocumentAsync`:**
   - Use `.Include(r => r.Lines).ThenInclude(l => l.Batches)` or `AsSplitQuery()` to load multi-batch breakdowns cleanly in 1 query.

---

## 22. Testing Strategy

1. **Backend Unit & Integration Tests (`tests/Fpc.Tests/Features/SupplierProcurementTests.cs` & RLS Tests):**
   - Refactor existing tests that seed `InputProductBatch` to create a PO; add new comprehensive test cases:
     - `CreateInputProduct` succeeds with `IsBatchTracked` flags and zero `InputProductBatch` rows.
     - `CreatePurchaseOrder` succeeds without any pre-PO `InputProductBatch` rows (no `INSUFFICIENT_SUPPLIER_STOCK`).
     - `CreateReceiptAsync`:
       - Scenario A: Single batch -> creates 1 `GoodsReceiptLineBatch`, 1 `StoreInputBatch`, 1 `StoreInputBatchLedger` (`Inward`), updates `InventoryStockBalances`.
       - Scenario B: One PO line split across 2 batches (with partial rejection on batch 2) -> creates 2 `GoodsReceiptLineBatch` rows, 2 distinct `StoreInputBatch` rows (`AcceptedQty` only), exact sum checks, aggregate `InventoryStockLedger`.
       - Scenario C & D: Partial delivery Challan 1 (`B-01`) + subsequent delivery Challan 2 (`B-02`, and another receipt reusing `B-01`) -> `StoreInputBatch` increments `B-01` & adds `B-02`, PO progresses `PendingDelivery -> PartiallyReceived -> Received`.
       - Scenario E: `IsBatchTracked == false` -> succeeds with null `GoodsReceiptLineBatch.BatchNumber` and stocks into unbatched `StoreInputBatch` so Flow 04 can still sell it!
       - Validation failure tests: missing `BatchNumber` when tracked, missing `ExpiryDate` when `IsExpiryTracked`, `Expiry < Mfg`, batch sum mismatch, duplicate batch in same PO line, `IDEMPOTENCY_KEY_REUSED` on changed batches, `IDEMPOTENCY` exact replay.
       - PostgreSQL RLS test verifying Tenant A cannot read or insert `goods_receipt_line_batches` belonging to Tenant B.
2. **Frontend Unit/Component Tests (`src/features/supplier-procurement/SupplierProcurement.test.tsx`):**
   - `goodsReceiptSchema` tests for single batch, multi-batch split, tracking-flag enforcement, and non-batch-tracked bypass.
   - `cartSlice` tests confirming unlimited valid ordering when `availableQuantity` stock ceiling is removed.
   - `ReceiveGoodsModal` / `ReceiveGoodsForm` component tests verifying `+ Add Batch`, batch qty sum mismatch error, and conditional batch fields based on `isBatchTracked`.
   - `PurchaseOrderDocumentPage` receipt history test verifying per-batch chips render.

---

## 23. Manual UI Test Scenarios

1. **Test 1 — Catalogue creation**
   - Navigate to `http://localhost:5173/fpc/procurement/input-catalogue/manage`.
   - Verify no `+ Batch` button or delivery batch inputs exist.
   - Create an Input Product (`Urea 45kg`, enable `Track Batch Numbers`) and link Supplier (`Utkal Agro`, rate `₹266/bag`).
   - **Expected:** Saves successfully with auto-SKU (`INP-FY-XXXX`) and zero batch number entry.
2. **Test 2 — Purchase Order creation**
   - Navigate to `http://localhost:5173/fpc/procurement/input-catalogue`, verify `Urea 45kg` does NOT show pre-PO `Batch`/`Exp` or `Out of stock`; add `20 bag` to cart and create PO at `/fpc/procurement/purchase-orders/new`.
   - **Expected:** PO `PO-YYYY-XXXX` creates (`Pending Delivery`) without knowing any batch number.
3. **Test 3 — Goods Receipt with one batch**
   - On `/fpc/procurement/purchase-orders`, open `Receive` on a `10 bag` PO -> `Receive Goods & Inward Stock`.
   - Enter Challan `DC-1001`, `Receiving Now = 10`, Batch `UREA-B01`, Expiry `2028-03-31`, `Accepted = 10` -> Confirm.
   - **Expected:** Receipt confirms cleanly; `PO` becomes `Received`; receipt history displays `UREA-B01 · Exp 31 Mar 2028 · Rec 10 / Acc 10`.
4. **Test 4 — Multiple batches**
   - Receive `20 bag` PO line as `Receiving Now = 20`: click `+ Add Batch`, enter `LOT-A` (`Qty 12`, `Acc 12`) and `LOT-B` (`Qty 8`, `Acc 7, Rej 1, Dmg 1`, Reason `Damaged seal`).
   - **Expected:** Saves both batches separately under one Goods Receipt; receipt history & `store_input_batches` show `LOT-A` (`12`) and `LOT-B` (`7`).
5. **Test 5 — Partial delivery**
   - Receive `8 bag` out of `20 bag` ordered with batch `PART-01`.
   - **Expected:** `8 bag` posted to inventory under `PART-01`, `PO` status becomes `Partially Received`, `Remaining = 12 bag`.
6. **Test 6 — Subsequent delivery**
   - Re-open `Receive` on the same PO; verify `Remaining = 12 bag`; receive `12 bag` under Challan `DC-1002` with batch `PART-02`.
   - **Expected:** Second receipt persists independently with `PART-02`; `PO` status becomes `Received`; both `DC-1001 (PART-01)` and `DC-1002 (PART-02)` show in Receipt History.
7. **Test 7 — Inventory verification**
   - Check `/fpc/procurement/farmer-orders/manage` (`Store Stock & Batches` tab) and DB tables `store_input_batches`, `store_input_batch_ledger`, `inventory_stock_ledger`, `inventory_stock_balances`.
   - **Expected:** Accepted quantities match `inventory_stock_balances`; `store_input_batches` holds distinct traceable rows linked to `supplier_id`, `source_goods_receipt_id`, and `source_goods_receipt_line_batch_id`.
8. **Test 8 — Non-batch-tracked product**
   - Create a product with `Track Batch Numbers = OFF` (e.g., `Hand Sprayer` under Equipment), place a PO, and open `Receive Goods & Inward Stock`.
   - **Expected:** Batch number & expiry inputs are NOT shown/required; receipt confirms and posts accepted stock directly to warehouse inventory.

---

## 24. Implementation Phases

1. **Phase 1 — Database & Domain Model:**
   - Add tracking booleans to `InputProduct`; create `GoodsReceiptLineBatch` entity & configuration (with RLS); add `SupplierId`, `ManufacturingDate`, `SourceGoodsReceiptLineBatchId`, `IsBatchTracked` to `StoreInputBatch`.
   - Generate additive EF Core migration (`AddGoodsReceiptBatchesAndProductTrackingConfig`) + backfill script + RLS SQL for `goods_receipt_line_batches`.
2. **Phase 2 — Backend Services, Validators & APIs:**
   - Create `BatchValidationHelper`; update `InputCatalogueService` (retire catalogue batch entry / decouple `GetCatalogueAsync` & `ValidateCartAsync`); update `PurchaseOrderService` (remove `INSUFFICIENT_SUPPLIER_STOCK` & `PurchaseOrderStockAllocation` creation, expose tracking flags on `ReceivableLineDto`); update `GoodsReceiptService` (multi-batch `CreateReceiptAsync`, updated `ComputeReceiptPayloadHash`, multi-batch DTO mapping in `GetReceiptsAsync` & `GetDocumentAsync`).
3. **Phase 3 — Frontend Catalogue & Purchase Order Reorganization:**
   - Update `supplierProcurement.types.ts` & `purchaseOrdersApi.ts`; add tracking toggles to `InputProductFormModal.tsx`; clean up `ManageInputCataloguePage.tsx` (remove `+ Batch` / `AddBatchModal` / `batches` edit column); remove stock cap & pre-PO batch display from `ProductCard.tsx`, `CartPanel.tsx`, `cartSlice.ts`, `PurchaseCataloguePage.tsx`.
4. **Phase 4 — Frontend Goods Receipt Multi-Batch UI & History:**
   - Update `goodsReceipt.schema.ts`, `useReceiveGoodsForm.ts`, modular `BatchBreakdownEditor` component inside `features/supplier-procurement/components/receipt/`, `ReceiveGoodsModal.tsx`, `PurchaseOrderDocumentPage.tsx`, and `supplier-procurement.css`.
5. **Phase 5 — Tests, Local DB Migration & E2E Verification:**
   - Update/add xUnit backend integration/RLS tests & Vitest frontend tests; apply migration cleanly on local `fpc_management_dev`; execute Scenarios 1–8 end-to-end.

---

## 25. Acceptance Criteria

- [ ] FPC Admin can create Input Products and link Suppliers without entering any batch number, expiry date, or pre-PO batch quantity.
- [ ] Purchase Orders can be created for any active linked Input Product regardless of supplier stock or prior batches.
- [ ] `Receive Goods & Inward Stock` captures supplier `BatchNumber`, optional/configurable `ExpiryDate` and `ManufacturingDate`, supports 1-to-N batch splits per PO line, and respects `IsBatchTracked = false` products without requiring a batch number.
- [ ] Partial deliveries (`PartiallyReceived`) and subsequent deliveries under different batches (`Received`) preserve independent receipt & batch traceability.
- [ ] Accepted quantities (and ONLY accepted quantities) update `StoreInputBatch`, `StoreInputBatchLedger`, `InventoryStockLedger`, and `InventoryStockBalances` atomically and idempotently, and remain immediately sellable in Flow 04.
- [ ] Historical `input_product_batches`, `purchase_order_stock_allocations`, and legacy `goods_receipt_lines` remain preserved cleanly with zero data loss and full PostgreSQL RLS enforcement on all new/modified tables.

---

## 26. Risks & Unresolved Business Decisions

### Technical Risks
1. **Flow 04 (`FarmerPurchases`) Non-Batch Stock Reconciliation:** If a non-batch-tracked item skipped `StoreInputBatch`, `FarmerPurchaseService.CreateAsync` would compute `0` available stock (`Math.Min(batchSum, balanceCap)`). **Mitigation in plan:** Use standardized unbatched bucket (`BatchNumber = "NON-BATCHED"`, `IsBatchTracked = false`) in `StoreInputBatch`.
2. **Legacy Historical `GoodsReceipt` Backfill Consistency:** 5 existing GRs in `fpc_management_dev` have `batch_number = NULL` and no `store_input_batches` row. **Mitigation:** Reconcile carefully against `inventory_stock_balances` before creating legacy store batch rows so store batch sums never exceed `InventoryStockBalances.OnHandQuantity`.
3. **Changing `IsBatchTracked` After Stock Exists:** Flipping a product from batch-tracked to non-batch-tracked while batches remain on hand creates split inventory buckets. **Mitigation:** Lock `IsBatchTracked` change when `StoreInputBatch.RemainingQuantity > 0`.

### Unresolved Business Decisions (Confirm Before Implementation)

| ID | Decision Topic | Options | Recommended Default |
|---|---|---|---|
| **BD-01** | **Product-Level Date Tracking Granularity** | **A.** Two flags (`IsBatchTracked`, `IsExpiryTracked`), with Manufacturing Date always optional on batch-tracked lines.<br>**B.** Three flags (`IsBatchTracked`, `IsExpiryTracked`, `IsManufacturingDateTracked`). | **Option A** (keep UI clean; Mfg. Date always optional) or **Option B** with `IsManufacturingDateTracked` defaulting to `false`. |
| **BD-02** | **Disposition of Old `/batches` Catalogue Endpoints & `Batches` Column** | **A.** Remove `+ Batch` / `AddBatchModal` from UI and return `410 Gone` on `POST/DELETE .../input-products/{id}/batches`; replace Manage table `Batches` column with Tracking + Store On-Hand.<br>**B.** Keep read-only `Legacy Batches` badge for audit only. | **Option A** (clean break on writes, preserve historical DB table read-only). |
| **BD-03** | **Quality Inspection UX for Multi-Batch Lines** | **A.** Each batch row carries its own `Accepted / Rejected / Damaged / Rejection Reason` (defaults to full `Accepted = Batch Qty`, expandable/inline).<br>**B.** Keep inspection only at PO-line level (not per batch). | **Option A** — essential because damaged/rejected units belong to a specific batch (`LOT-B` damaged must not deduct `LOT-A` stock). |
| **BD-04** | **Expired Goods Handling During Goods Receipt** | **A.** Allow recording an expired batch ONLY when `AcceptedQuantity == 0` (full rejection for audit trail), and block `AcceptedQuantity > 0` for `ExpiryDate < today`.<br>**B.** Allow accepting near-expiry / expired batches with a warning. | **Option A** — keeps `StoreInputBatch` clean while still documenting supplier delivery & rejection. |
| **BD-05** | **Store Batch Consolidation Across Different Suppliers** | **A.** Group `StoreInputBatch` by `(FpcId, StoreId, InputProductId, Unit, BatchNumber, ExpiryDate)` (keep initial/latest `SupplierId` + full per-receipt supplier history in `GoodsReceiptLineBatch`).<br>**B.** Include `SupplierId` inside the `uq_store_input_batches_key` unique index. | **Option A** (preserves existing unique index and Flow 04 FEFO cleanly, with full supplier traceability in `GoodsReceiptLineBatch`). |
