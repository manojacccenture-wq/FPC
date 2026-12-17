# Supplier Procurement – Zero Data Investigation, Data Requirements & Pagination Reuse Implementation Plan

**Status:** Investigation & Planning Only (no source-code or DB changes made for zero-data/pagination)  
**Target Feature:** Order Stock from Supplier (Flow 03)  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`

---

## A. Current-State Findings

### 1. Why `GET /api/v1/supplier-procurement/catalogue` returns 0 records
- **Endpoint & Service:** `SupplierProcurementController.GetCatalogue` (`src/Fpc.Api/Controllers/V1/SupplierProcurementController.cs`) → `InputCatalogueService.GetCatalogueAsync` (`src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs:27–129`).
- **Query filter:**
  ```csharp
  _dbContext.InputProducts
      .AsNoTracking()
      .Where(p => p.FpcId == fpcId && !p.IsDeleted && p.IsActive)
  ```
- **Live PostgreSQL evidence (`fpc_management_dev`, queried read-only):**
  - `commodities` (active, non-deleted): **134** rows
  - `suppliers` (non-deleted): **3** rows
  - `stores` (non-deleted): **4** rows
  - `commodity_tax_configs`: **0** rows
  - `input_products` (non-deleted): **0** rows
  - `input_product_suppliers` (non-deleted): **0** rows
  - `input_product_batches` (non-deleted): **0** rows
- **Root cause:** The query, tenant filter (`fpcId`), soft-delete check, and RLS policies are working properly. `GET /catalogue` returns `totalCount: 0` solely because **zero FPC-scoped `input_products` exist in PostgreSQL**. Global `commodities` (134 rows) do **not** automatically populate `input_products`; an FPC must define its own `input_products` linked to a global `Commodity`, link one or more `suppliers` via `input_product_suppliers` (with unit price & supplier SKU), and optionally add availability batches via `input_product_batches`.

### 2. Why `GET /api/v1/supplier-procurement/purchase-orders` returns 0 records
- **Endpoint & Service:** `SupplierProcurementController.GetPurchaseOrders` → `PurchaseOrderService.GetPurchaseOrdersAsync` (`src/Fpc.Infrastructure/Features/SupplierProcurement/PurchaseOrderService.cs:257–286`), using `BuildFilteredQuery(fpcId, filter)` (`o => o.FpcId == fpcId && !o.IsDeleted`).
- **Live PostgreSQL evidence:**
  - `purchase_orders` (non-deleted): **0** rows
  - `purchase_order_lines`: **0** rows
- **Root cause:** No purchase orders have ever been created yet because the catalogue is empty (`input_products = 0`), so no products can be added to the cart to submit a PO. There is no query defect or RLS blockage.

### 3. Capability Matrix (Current Application Support)

| Capability | Classification | Evidence |
|---|---|---|
| Global Commodity master (`commodities`) | **Already implemented & usable** (TSF Admin) | 134 active rows in DB |
| Suppliers (`suppliers`) & Stores (`stores`) | **Already implemented & usable** (FPC Admin) | 3 suppliers, 4 stores in DB |
| Create/Update FPC `input_products` | **Backend implemented, Frontend UI missing** | `POST/PUT /api/v1/supplier-procurement/input-products` (`SupplierProcurementController.cs:156–170`) |
| Link `input_products` to `suppliers` + unit price | **Backend implemented, Frontend UI missing** | `POST /api/v1/supplier-procurement/input-products/{id}/suppliers` (`:177–182`) |
| Add `input_product_batches` (availability/expiry) | **Backend implemented, Frontend UI missing** | `POST /api/v1/supplier-procurement/input-products/{id}/batches` (`:188–193`) |
| Commodity GST rate config (`commodity_tax_configs`) | **Requires prerequisite master data / UI** | 0 rows in `commodity_tax_configs` (orders still work with unconfigured-tax warning, or GST defaults to 0%) |
| Browse catalogue → Cart → Checkout → Submit PO → List POs → Receive Goods | **Already implemented end-to-end** | Blocked only by missing `input_products` + `input_product_suppliers` data |

---

## B. Data Dependency Map

```text
1. Global Commodity (commodities — TSF Admin, 134 exist)
   └── 1b. Optional Tax Config (commodity_tax_configs — 0 exist)
2. FPC Store (stores — FPC Admin, 4 exist)
3. FPC Supplier (suppliers + business_partners — FPC Admin, 3 exist)
4. FPC Input Product (input_products — references CommodityId, sets Name, Category, Unit, PackDescription, Sku, IsBatchTracked)
   ├── 5. Supplier Link & Price (input_product_suppliers — references InputProductId + SupplierId, sets UnitPrice, SupplierSku)
   └── 6. Optional Batch / Availability (input_product_batches — references InputProductId, sets BatchNumber, ExpiryDate, AvailableQuantity)
7. Purchase Order (purchase_orders + purchase_order_lines — created by FPC Admin via Checkout, allocates PO-<FY>-#### via fpc_document_sequences)
8. Goods Receipt (goods_receipts + goods_receipt_lines — posts StockDomain.Input to inventory_stock_ledger & inventory_stock_balances)
```

---

## C. Data Creation Strategy

1. **Global `commodities` & `commodity_tax_configs`:** Managed by **TSF Admin** (already exists for commodities; 134 rows present).
2. **`suppliers` & `stores`:** Managed by **FPC Admin** via existing `/fpc/suppliers` and `/fpc/stores` screens (3 suppliers and 4 stores already exist).
3. **`input_products`, `input_product_suppliers`, `input_product_batches`:** Should be managed by **FPC Admin** via a new **Input Catalogue Maintenance** UI wired to the **already-implemented backend APIs** (`POST/PUT /api/v1/supplier-procurement/input-products`, `.../suppliers`, `.../batches`). Manual SQL insertion is **not** recommended as a workflow.
4. **Controlled Local Dev Seed (Optional):** For immediate local testing only, add an idempotent, Development-environment-only seeder in `DbInitializer` (or a controlled dev seed step) that seeds sample `input_products`, `input_product_suppliers`, and `input_product_batches` only when `Environment.IsDevelopment()` and `input_products` count is 0. Never mix dev seed data into production.
5. **`purchase_orders` & `goods_receipts`:** Generated exclusively through the application workflow (`PurchaseCataloguePage` → `PurchaseOrderCheckoutPage` → `PurchaseOrdersPage` → `ReceiveGoodsModal`).

---

## D. API Implementation Gaps

- **Catalogue Maintenance (Backend already complete):**
  - `GET /api/v1/supplier-procurement/input-products` (`SupplierProcurement.View`)
  - `POST /api/v1/supplier-procurement/input-products` (`SupplierProcurement.Create`)
  - `PUT /api/v1/supplier-procurement/input-products/{id}` (`SupplierProcurement.Create`)
  - `POST /api/v1/supplier-procurement/input-products/{id}/suppliers` (`SupplierProcurement.Create`)
  - `POST /api/v1/supplier-procurement/input-products/{id}/batches` (`SupplierProcurement.Create`)
- **Missing Backend APIs (Nice-to-have / Maintenance completeness):**
  - `DELETE /api/v1/supplier-procurement/input-products/{id}/suppliers/{linkId}` (or `PUT` to update supplier price without recreating link) — currently only `POST .../suppliers` exists.
  - `PUT/DELETE` for `input_product_batches` if FPC Admin needs to adjust/deactivate batches in UI.
  - All new endpoints must use `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, explicit `[RequirePermission(Permissions.SupplierProcurement.Create)]`, and update `AuthorizationIntentAuditTests`.

---

## E. Pagination Reuse Assessment

### 1. Backend Pagination Audit
- **Shared DTO reused:** Both `InputCatalogueService.GetCatalogueAsync` and `PurchaseOrderService.GetPurchaseOrdersAsync` return `PagedResult<T>` (`src/Fpc.Application/Common/Models/PagedResult.cs`).
- **Behavior verified:**
  - `PagedResult<T>` computes `TotalPages`, `HasPreviousPage`, `HasNextPage`, `FirstItemIndex` (`TotalCount == 0 ? 0 : ...`), and `LastItemIndex` (`TotalCount == 0 ? 0 : ...`) identically for both endpoints.
  - Both services clamp `page = Math.Max(1, filter.PageNumber)` and `pageSize = Math.Clamp(filter.PageSize, 1, 100)`.
  - Both apply tenant isolation (`p.FpcId == fpcId` / `o.FpcId == fpcId`), soft-delete (`!IsDeleted`), and search/category/status filters **before** `CountAsync(ct)` and **before** deterministic `OrderBy(...)` + `.Skip((page - 1) * pageSize).Take(pageSize)`.
- **Minor duplication:** Neither service uses a shared `PaginationRequest` base class or `IQueryable<T>.ToPagedResultAsync(...)` extension (each repeats `Math.Max(1, filter.PageNumber)`, `Math.Clamp(filter.PageSize, 1, 100)`, `CountAsync`, `Skip`, `Take`). However, the logic and output contract (`PagedResult<T>`) are 100% consistent.
- **Conclusion:** Empty responses (`items: []`, `totalCount: 0`, `firstItemIndex: 0`, `lastItemIndex: 0`) are **accurate `PagedResult<T>.Empty` outputs** for 0 matching records, **not** a pagination defect.

### 2. Frontend Pagination Audit
- **Shared UI component reused:** Both `PurchaseCataloguePage.tsx` (line 149) and `PurchaseOrdersPage.tsx` (line 154) reuse the shared `<Pagination />` component (`src/shared/components/Pagination.tsx`) and shared `PagedResult<T>` / `PaginationParams` RTK Query types.
- **Hook difference:** Both pages consolidate filters into typed state hooks in `src/features/supplier-procurement/hooks/useCatalogueFilters.ts` (`useCatalogueFilters` with `pageSize: 24`, `usePurchaseOrderFilters` with `pageSize: 10`), resetting `page: 1` on search/filter change, rather than calling `usePaginationState` separately. This is clean and intentional because filter resets must atomically reset `page: 1` inside the same state object.

---

## F. Frontend Implementation Plan

1. **RTK Query Endpoints (`src/shared/api/endpoints/supplierProcurement.endpoints.ts` & `purchaseOrdersApi.ts`):**
   - Add `getInputProducts`, `createInputProduct`, `updateInputProduct`, `linkInputProductSupplier`, `addInputProductBatch` mutations/queries invalidating `TAG_TYPES.PurchaseOrder` / catalogue tags.
2. **Input Catalogue Management UI (`src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx` + modal/form components):**
   - Route: `/fpc/procurement/input-catalogue/manage` (accessible via a `Manage Catalogue` button in `PurchaseCataloguePage` header).
   - Reuse existing `Modal`, `FormField`, `Input`, `Select`, `Button`, `Table`, `Pagination`, `useFpcForm`, `useApiErrorHandler`, and `React Hook Form + Zod`.
   - Allow FPC Admin to:
     1. Create/edit an `InputProduct` (selecting an active global `Commodity` from existing `/api/v1/catalog/commodities/paged`, choosing `Category`, `Unit`, `PackDescription`, `Sku`, `IsBatchTracked`).
     2. Link one or more existing FPC `Suppliers` (`GET /api/v1/suppliers`) with `UnitPrice` and `SupplierSku`.
     3. Add `InputProductBatch` records (`BatchNumber`, `ExpiryDate`, `AvailableQuantity`).

---

## G. Backend Implementation Plan

1. Keep existing `InputCatalogueService`, `PurchaseOrderService`, and `SupplierProcurementController` intact.
2. Optionally add `UpdateInputProductSupplier` (`PUT /api/v1/supplier-procurement/input-products/{id}/suppliers/{linkId}`) and `UpdateInputProductBatch` (`PUT /api/v1/supplier-procurement/input-products/{id}/batches/{batchId}`) with `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(Permissions.SupplierProcurement.Create)]`, updating `AuthorizationIntentAuditTests.cs`.
3. Optionally extract a small shared `IQueryable<T>.ToPagedResultAsync(int pageNumber, int pageSize, ...)` helper in `Fpc.Infrastructure` only if desired during a broader cleanup (not required for correctness).

---

## H. Database Requirements

- **No schema changes or new migrations are required** for the catalogue/PO zero-data issue; all 7 Flow 03 tables (`input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`) already exist with RLS enabled and forced.
- **Controlled Local Dev Seed (only if approved):** Seed 4–6 sample `input_products`, `input_product_suppliers` (linked to existing local `suppliers`), and `input_product_batches` in `Development` mode only when `input_products` is empty.

---

## I. Phased Implementation Checklist

- [ ] **Phase 1 (Decision):** Confirm whether to add Development-only seed data for immediate UI testing, build the `ManageInputCataloguePage` UI, or both.
- [ ] **Phase 2 (Backend - Optional):** Add supplier-link update/delete & batch update endpoints if full CRUD is required; update `AuthorizationIntentAuditTests`.
- [ ] **Phase 3 (Frontend):** Add RTK Query hooks for `input-products`, build `ManageInputCataloguePage` + Zod schemas reusing shared `FormField`/`Select`/`Input`/`Modal`/`Pagination`, and add the `Manage Catalogue` action button to `PurchaseCataloguePage`.
- [ ] **Phase 4 (Verification):** Create an Input Product + Supplier Link + Batch through the UI → verify it appears in `/fpc/procurement/input-catalogue` → add to cart → submit PO → verify it appears in `/fpc/procurement/purchase-orders` with accurate pagination.

---

## J. Risks & Unresolved Questions

1. **Confirmed:** Zero data is caused by `input_products = 0`, `input_product_suppliers = 0`, `purchase_orders = 0` in PostgreSQL — not by a query, tenant, RLS, or pagination bug.
2. **Confirmed:** `commodity_tax_configs` currently has `0` rows locally; POs will show the unconfigured-tax warning (0% GST) until TSF/admin tax rates are seeded/configured.
3. **Decision needed:** Should we proceed with building the FPC Admin **Manage Input Catalogue** UI (`ManageInputCataloguePage`), adding a **Development-only** sample seeder, or both?
