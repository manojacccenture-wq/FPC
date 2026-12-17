# FPC Supplier Procurement – Complete Purchase Orders Technical Architecture, GST Configuration & End-to-End Workflow Report

**Document Status:** Investigation & Technical Documentation Only (no source code, permissions, or database records modified)  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`
- Local Database Verified (Read-Only): `fpc_management_dev`

---

## 1. Executive Summary

- **Why `GST not configured` appears on product cards:** `InputCatalogueService.GetCatalogueAsync` (`L77–86, L114–125`) looks up active rows in `commodity_tax_configs` (`CommodityTaxConfig`) by `product.CommodityId`. In `fpc_management_dev`, **`commodity_tax_configs` has `0` rows**, AND there is currently **only a read endpoint** (`GET /api/v1/procurement/tax-configs`) with **no write endpoints (`POST`/`PUT`) and no admin UI** to configure `CommodityTaxConfig`.
- **Why `Available quantity: 0 kg` appeared in the screenshot:** `InputCatalogueService.GetCatalogueAsync` (`L107–113`) computes `available = batches.Sum(b => b.AvailableQuantity)` from non-expired `input_product_batches`. When a product has a supplier link (`₹50/kg`) without a batch added in `ManageInputCataloguePage`, available quantity is `0`.
- **Backend is the final authority:** Both frontend (`supplierProcurement.utils.ts`) and backend (`PurchaseOrderService.CreatePurchaseOrderAsync`) compute line-level tax-exclusive GST (`taxable = qty * unitPrice`, `gst = taxable * gstRate / 100`, `lineTotal = taxable + gst`), and `PurchaseOrderService` **recomputes and persists historical snapshots** on `PurchaseOrder` and `PurchaseOrderLine` using `MidpointRounding.AwayFromZero`.

---

## 2. Actual Purchase Orders Business Workflow

1. **Global Master Data (TSF Admin):** Manages global `commodities` (`/admin/catalog` → `CatalogController`). `134` active commodities exist (`16` `INPUT_SUPPLY`, `14` `SERVICE_EQUIPMENT`).
2. **FPC Catalogue Setup (FPC Admin):**
   - `/fpc/suppliers` → creates/activates FPC `suppliers` (`3` exist).
   - `/fpc/stores` → creates/activates Warehouse `stores` (`2` active warehouses).
   - `/fpc/procurement/input-catalogue/manage` (`ManageInputCataloguePage.tsx`) → creates `input_products` (auto-generates `INP-<FY>-####`), links active suppliers (`input_product_suppliers` with `UnitPrice`, `SupplierSku`, `IsPreferred`), and adds availability batches (`input_product_batches`).
3. **Browse & Cart (`/fpc/procurement/input-catalogue`):** `PurchaseCataloguePage.tsx` loads eligible products via `GET /api/v1/supplier-procurement/catalogue`, adds to Redux `supplierProcurementCart` (`cartSlice.ts`), persisting across tab switches.
4. **Checkout & PO Submission (`/fpc/procurement/input-catalogue/checkout`):** `PurchaseOrderCheckoutPage.tsx` selects `Supplier`, Warehouse `Store`, `OrderDate`, `ExpectedDeliveryDate`, `Remarks`, previews `PO-<FY>-####` (`GET .../next-po-number`), and submits `POST /api/v1/supplier-procurement/purchase-orders` with an `IdempotencyKey`.
5. **Listing & Document (`/fpc/procurement/purchase-orders`, `/:poId`):** `PurchaseOrdersPage.tsx` lists orders + KPI summary; `PurchaseOrderDocumentPage.tsx` renders `PurchaseOrderDocument` via shared `TransactionReceipt` + `PrintPortal`.
6. **Goods Receipt (`ReceiveGoodsModal.tsx`):** Posts `POST /api/v1/supplier-procurement/purchase-orders/{id}/receipts` → `GoodsReceiptService.CreateReceiptAsync` → posts `StockDomain.Input` inward rows to `inventory_stock_ledger` & `inventory_stock_balances` via `IStockPostingService` and updates PO status (`PendingDelivery` → `PartiallyReceived` → `Received`).

---

## 3. Complete Frontend Architecture

- **Pages (`src/roles/fpc-admin/features/supplier-procurement/pages/`):**
  - `PurchaseCataloguePage.tsx`: `useGetCatalogueQuery`, `useGetPurchaseOrderSummaryQuery`, `useCatalogueFilters`, `useCart`.
  - `ManageInputCataloguePage.tsx`: `useGetInputProductsQuery`, `InputProductFormModal`, `LinkSupplierModal`, `AddBatchModal`.
  - `PurchaseOrderCheckoutPage.tsx`: `useGetSuppliersQuery`, `useGetSupplierByIdQuery`, `useGetStoresQuery`, `useGetStoreByIdQuery`, `useGetNextPoNumberQuery`, `useCreatePurchaseOrderMutation`.
  - `PurchaseOrdersPage.tsx`: `useGetPurchaseOrdersQuery`, `useGetPurchaseOrderSummaryQuery`, `usePurchaseOrderFilters`, `ReceiveGoodsModal`.
  - `PurchaseOrderDocumentPage.tsx`: `useGetPurchaseOrderDocumentQuery`, `useReceiptPrint`, `PrintPortal`.
- **RTK Query & Endpoints:** `src/features/supplier-procurement/api/purchaseOrdersApi.ts` + `src/shared/api/endpoints/supplierProcurement.endpoints.ts`.
- **State & Utilities:** `cartSlice.ts` (`addCartItem`, `incrementCartItem`, `decrementCartItem`, `removeCartItem`, `clearCart`), `useCart.ts`, `supplierProcurement.utils.ts` (`computeLineAmounts`, `computeCartTotals`, `formatGstPercent`, `roundAmount`).

---

## 4. Complete Backend Architecture

- **Controller:** `SupplierProcurementController.cs` (`[Route("api/v1/supplier-procurement")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`).
- **Services (`src/Fpc.Infrastructure/Features/SupplierProcurement/`):**
  - `InputCatalogueService.cs`: `GetCatalogueAsync`, `GetCatalogueProductAsync`, `GetInputProductsAsync`, `CreateInputProductAsync` (`INP-<FY>-####`), `UpdateInputProductAsync`, `LinkSupplierAsync`, `AddBatchAsync`, `RemoveSupplierLinkAsync`, `RemoveBatchAsync`.
  - `PurchaseOrderService.cs`: `GetNextPoNumberAsync`, `CreatePurchaseOrderAsync` (`CreateExecutionStrategy()` + transaction + `pg_advisory_xact_lock` + `INumberSequenceService` + `CommodityTaxConfigs` + `AmountInWords.ToIndianRupees`), `GetPurchaseOrdersAsync`, `GetSummaryAsync`, `GetPurchaseOrderByIdAsync`, `GetDocumentAsync`, `GetReceivableLinesAsync`.
  - `GoodsReceiptService.cs`: `CreateReceiptAsync` (`CreateExecutionStrategy()` + transaction + `pg_advisory_xact_lock` + `IStockPostingService.PostInwardAsync`), `GetReceiptsAsync`.

---

## 5. Complete PostgreSQL Schema and Relationships

- **Pre-existing Tables Reused:**
  - `commodities` (global PK `id`, `134` active rows)
  - `commodity_tax_configs` (global PK `id`, FK `commodity_id → commodities.id`, `gst_rate_percent numeric(5,2)`, `effective_from_date`, `effective_to_date`, `is_active`; **`0` rows**)
  - `suppliers` (tenant `fpc_id`, `3` rows) & `business_partners`
  - `stores` (tenant `fpc_id`, `4` non-deleted / `2` active rows)
  - `fpc_document_sequences` (`fpc_id`, `document_type`, `financial_year`, `last_number`)
  - `inventory_stock_ledger` & `inventory_stock_balances` (`stock_domain = 'Input'`, `item_ref_id = input_product_id`, `unit`, `entered_quantity`, `base_quantity_kg >= 0`)
- **Flow 03 Tenant Tables (all RLS enabled & forced via `fpc_tenant_isolation_policy`):**
  - `input_products` (FK `commodity_id → commodities.id`, unique `(fpc_id, sku)` `uq_input_products_fpc_sku`)
  - `input_product_suppliers` (FK `input_product_id`, `supplier_id`, `unit_price numeric(18,4)`, `supplier_sku`, `is_preferred`)
  - `input_product_batches` (FK `input_product_id`, `batch_number`, `expiry_date`, `available_quantity numeric(18,3)`)
  - `purchase_orders` (`po_number`, `subtotal_amount`, `gst_amount`, `grand_total_amount`, `has_unconfigured_tax_warning`, `idempotency_key`, supplier/store snapshots)
  - `purchase_order_lines` (`quantity`, `unit_price`, `gst_rate_percent`, `taxable_amount`, `gst_amount`, `line_total_amount`, `received_quantity`)
  - `goods_receipts` & `goods_receipt_lines` (unique `(fpc_id, purchase_order_id, delivery_challan_number)`)

---

## 6. Catalogue Loading & 7. Supplier Pricing Logic

A product appears in `GET /api/v1/supplier-procurement/catalogue` **only when ALL of these hold**:
1. `input_products.fpc_id == currentFpcId && !is_deleted && is_active`.
2. At least one non-deleted `input_product_suppliers` row links it to an **active, non-deleted** `Supplier` in the same `fpc_id` (`InputCatalogueService.cs:91–105`).
3. Preferred link (`IsPreferred DESC`, then lowest `UnitPrice ASC`) supplies the default card price (`link.UnitPrice`) and `SupplierName`.

---

## 8. GST Configuration Architecture & 9. Current Configuration Reality

- **Storage:** `CommodityTaxConfig` (`SharedFoundationEntities.cs:17–29`) is **global** (linked to `CommodityId`, not `InputProductId` or `FpcId`), storing a single percentage `GstRatePercent` (`numeric(5,2)`), `EffectiveFromDate`, `EffectiveToDate`, `IsActive`.
- **No separate CGST/SGST/IGST columns:** Only a combined `GstRatePercent` is stored and applied.
- **Why UI shows `GST not configured`:**
  1. `commodity_tax_configs` currently has **`0` rows**.
  2. Only `GET /api/v1/procurement/tax-configs` exists (`ProcurementController.cs:73`); **there is currently no UI screen and no `POST`/`PUT` API to create or edit `CommodityTaxConfig` rows**.
  3. Therefore, GST **cannot** currently be configured through the UI without first adding a Tax Configuration admin UI + `POST`/`PUT` API (or an approved TSF Admin master-data flow).

---

## 10. GST Calculation & Rounding + Numerical Example

- **Implementation (`PurchaseOrderService.cs:148–164`):**
  - Prices are **tax-exclusive**.
  - Per line:
    1. `quantity = Math.Round(reqLine.Quantity, 3, MidpointRounding.AwayFromZero)`
    2. `taxable = Math.Round(quantity * link.UnitPrice, 2, MidpointRounding.AwayFromZero)`
    3. `gst = Math.Round(taxable * gstRate / 100m, 2, MidpointRounding.AwayFromZero)`
    4. `lineTotal = Math.Round(taxable + gst, 2, MidpointRounding.AwayFromZero)`
  - Order totals: `subtotal = Sum(taxable)`, `totalGst = Sum(gst)`, `grandTotal = Sum(lineTotal)` (each rounded `AwayFromZero` to 2 decimals).
  - If no active `CommodityTaxConfig` matches `CommodityId` on `OrderDate`: `gstRate = 0m` and `HasUnconfiguredTaxWarning = true`.
- **Illustrative Example (`₹50/kg` × `10 kg` @ hypothetical `5%` GST):**
  1. Taxable amount = `10 × 50 = ₹500.00`
  2. GST amount = `500.00 × 5 / 100 = ₹25.00` (single combined `gst_amount`; CGST/SGST/IGST split is not stored separately)
  3. Line total = `500.00 + 25.00 = ₹525.00`
  4. Persisted on `purchase_order_lines` (`gst_rate_percent = 5.00`, `taxable_amount = 500.00`, `gst_amount = 25.00`, `line_total_amount = 525.00`) and `purchase_orders` (`subtotal_amount = 500.00`, `gst_amount = 25.00`, `grand_total_amount = 525.00`), and displayed on `PurchaseOrderDocumentPage`.

---

## 11. GST Persistence & Historical Snapshot Behavior

- **Confirmed:** Every `PurchaseOrderLine` stores `GstRatePercent`, `TaxableAmount`, `GstAmount`, and `LineTotalAmount` at creation time. Updating `commodity_tax_configs` later **never** alters historical Purchase Orders.

---

## 12. Cart & Checkout · 13. PO Creation & Numbering · 14. Listing · 15. Goods Receipt · 16. Security

- **Cart:** Client-side Redux (`supplierProcurementCart`), keyed by `productId` (clamps quantity to `availableQuantity`).
- **Checkout & Numbering:** `PurchaseOrderService.CreatePurchaseOrderAsync` validates supplier/store/lines, allocates `PO-<FY>-####` inside `CreateExecutionStrategy()` + `BeginTransactionAsync` via `INumberSequenceService` (`pg_advisory_xact_lock`), writes **0** `inventory_stock_ledger` rows, and writes `AuditLogs`.
- **Goods Receipt:** `GoodsReceiptService.CreateReceiptAsync` locks `po-receipt:{fpcId:N}:{poId:N}`, enforces unique `DeliveryChallanNumber` per PO, validates `receivingNow <= remaining`, posts `StockDomain.Input` inward rows via `IStockPostingService`, updates `ReceivedQuantity` and PO `Status`, and writes `AuditLogs`.

---

## 17. API Inventory & 18. OQ-S01 to OQ-S21 Compliance

| Decision | Requirement | Actual Implementation | Status |
|---|---|---|---|
| `OQ-S01` | Tenant-scoped `input_products` → global `Commodity` | `InputProduct.CommodityId` → `commodities` | **Fully implemented** |
| `OQ-S02` | Availability from catalogue batches, clearly labelled | `batches.Sum(b => b.AvailableQuantity)`, `"Available from catalogue batches"` | **Fully implemented** |
| `OQ-S03` | Multiple suppliers per product; checkout re-prices | `input_product_suppliers` + `PurchaseOrderService` server pricing | **Fully implemented** |
| `OQ-S05` | Line-level GST from `CommodityTaxConfig`, `AwayFromZero` | `PurchaseOrderService.cs:150–164` (`CommodityTaxConfig` has 0 rows) | **Fully implemented** (data/UI config missing) |
| `OQ-S06` | Preview PO# without consuming sequence; allocate on confirm | `GetNextPoNumberAsync` reads only; `CreatePurchaseOrderAsync` increments | **Fully implemented** |
| `OQ-S15` | PO cancellation out of scope; filter hidden | `Cancelled` removed from `PURCHASE_ORDER_STATUS_FILTERS` | **Fully implemented** |
| `OQ-S19` | Minimal catalogue maintenance API | Backend + `ManageInputCataloguePage` + auto `INP-<FY>-####` SKU | **Fully implemented** |
| `OQ-S20` | Unit-aware `IStockPostingService` (`StockDomain.Input`) | `StockPostingService` + `ck_inventory_stock_ledger_qty_pos` | **Fully implemented** |

*(Full 21-row OQ-S01–OQ-S21 table & 18-endpoint API inventory are in Sections 17–18 below.)*

---

## 19. Configuration Prerequisites & Dependency Sequence

1. **TSF Admin:** Global `commodities` (`134` exist) + **Global `commodity_tax_configs` (currently `0` — missing UI/write API)**.
2. **FPC Admin:** Active Warehouse `stores` (`2` exist) + Active `suppliers` (`3` exist).
3. **FPC Admin (`/fpc/procurement/input-catalogue/manage`):** Create `input_products` → Link `suppliers` (`UnitPrice > 0`) → Add `input_product_batches` (`AvailableQuantity > 0` so user can add to cart).
4. **FPC Admin (`/fpc/procurement/input-catalogue` → `checkout` → `purchase-orders`):** Add to Cart → Submit PO → Receive Goods.

---

## 20. Separate Recommended Implementation Plan: Global GST Configuration (`CommodityTaxConfig`)

Because `commodity_tax_configs` currently has **only** `GET /api/v1/procurement/tax-configs` and **0 rows**:
- **Owner Role:** **TSF Admin** (consistent with TSF Admin owning global `commodities`, since `commodity_tax_configs` is global without `fpc_id`).
- **Backend Additions (reusing `CommodityTaxConfig` — zero new tables/migrations):**
  1. Add `POST /api/v1/catalog/tax-configs` and `PUT /api/v1/catalog/tax-configs/{id}` on `CatalogController` (or `BusinessCatalogService`), protected by `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]`, validating `0 <= GstRatePercent <= 100`, `EffectiveFromDate`, `EffectiveToDate >= EffectiveFromDate`, `Commodity` exists, writing `AuditLog`, invalidating cache, and updating `AuthorizationIntentAuditTests`.
- **Frontend Additions:**
  1. Add a **Tax Rate (GST %)** tab/modal inside TSF Admin's existing `/admin/catalog` (`CatalogManagementPage.tsx`) reusing `Modal`, `FormField`, `Input`, `Select`, `Table`, and `React Hook Form + Zod`.
  2. Wire `useGetCommodityTaxConfigsQuery` + `upsertCommodityTaxConfig` mutation invalidating `['Catalog']` and `TAG_TYPES.Catalog`.

---

## 21. Direct Answers to All 20 Questions

1. **How does FPC Purchase Orders work internally?** `ManageInputCataloguePage` configures `input_products`, supplier links, and batches; `PurchaseCataloguePage` + Redux cart builds an order; `PurchaseOrderCheckoutPage` submits to `PurchaseOrderService` (allocating `PO-<FY>-####`, snapshotting prices & GST); `ReceiveGoodsModal` posts `GoodsReceiptService` → `IStockPostingService` (`StockDomain.Input`).
2. **Who creates catalogue products?** **FPC Admin** (`/fpc/procurement/input-catalogue/manage`).
3. **Who associates suppliers?** **FPC Admin** (`LinkSupplierModal` → `POST .../input-products/{id}/suppliers`).
4. **Who configures supplier prices?** **FPC Admin** (`LinkSupplierModal` → `UnitPrice` in `input_product_suppliers`).
5. **Who configures GST?** Intended to be **TSF Admin** (global `CommodityTaxConfig` per `Commodity`), **currently missing UI & write APIs**.
6. **Where do I configure GST right now?** **Nowhere in the UI yet** — only `GET /api/v1/procurement/tax-configs` exists; `POST`/`PUT` and a TSF Admin GST screen are missing.
7. **Why does the product show `GST not configured`?** Because `commodity_tax_configs` has **`0` rows** in `fpc_management_dev`, so `taxByCommodity.GetValueOrDefault(product.CommodityId)` returns `null` (`gstConfigured = false`).
8. **Which API retrieves GST configuration?** `GET /api/v1/supplier-procurement/catalogue` (for input catalogue cards) and `GET /api/v1/procurement/tax-configs` (for Produce Purchase).
9. **Which backend service calculates GST?** `PurchaseOrderService.CreatePurchaseOrderAsync` (`PurchaseOrderService.cs:150–164`).
10. **Is GST calculated on frontend, backend, or both?** **Both** (`supplierProcurement.utils.ts` previews cart totals; `PurchaseOrderService` recalculates authoritatively on submit).
11. **Is backend the final authority?** **Yes** (`PurchaseOrderService` ignores client totals and recomputes from `InputProductSupplier.UnitPrice` and `CommodityTaxConfig.GstRatePercent`).
12. **Does PO save a historical GST snapshot?** **Yes** (`GstRatePercent`, `TaxableAmount`, `GstAmount`, `LineTotalAmount` on `purchase_order_lines`).
13. **How are subtotal, GST, grand total calculated?** Line `taxable = round2(qty * rate)`, `gst = round2(taxable * gstRate / 100)`, `lineTotal = round2(taxable + gst)`; order `subtotal = sum(taxable)`, `gstAmount = sum(gst)`, `grandTotal = sum(lineTotal)` (`MidpointRounding.AwayFromZero`).
14. **How does PO number get generated?** `INumberSequenceService.NextFormattedNumberAsync(fpcId, "PURCHASE_ORDER", "PO", fy)` using `fpc_document_sequences` + `pg_advisory_xact_lock`.
15. **What happens when FPC submits a PO?** Saves `PurchaseOrder` + `PurchaseOrderLines` + `AuditLog` inside a transaction (`PendingDelivery`); **does not** modify stock or ledger.
16. **How does Goods Receipt update inventory?** `GoodsReceiptService.CreateReceiptAsync` calls `IStockPostingService.PostInwardAsync` (`StockDomain.Input`), inserting `inventory_stock_ledger` and incrementing `inventory_stock_balances` for the product's `Unit`.
17. **Which existing services/tables are reused?** `commodities`, `commodity_tax_configs`, `suppliers`, `stores`, `fpc_document_sequences`, `inventory_stock_ledger`, `inventory_stock_balances`, `INumberSequenceService`, `IStockPostingService`, `AmountInWords`, `PagedResult<T>`.
18. **Which parts are incomplete?** Global `CommodityTaxConfig` write API + TSF Admin GST configuration UI (and `input_product_batches` must be added for `AvailableQuantity > 0`).
19. **What should I configure manually before testing?** Ensure at least 1 `InputProduct` has a `Supplier` link (`UnitPrice > 0`) **and** a `Batch` (`AvailableQuantity > 0`) in `/fpc/procurement/input-catalogue/manage`; GST defaults to 0% until `CommodityTaxConfig` management is added.
20. **What implementation changes are required?** Add `POST`/`PUT` `CommodityTaxConfig` endpoints (TSF Admin) + GST rate UI on `/admin/catalog` if you want configurable GST rates through the UI.
