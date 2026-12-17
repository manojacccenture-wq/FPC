# Flow 03 – Supplier Procurement: Re-Investigation & Implementation Plan (Version 1.1)

**Document Status:** Investigation & Planning Only (no source code, migrations, or DB records modified by this task)  
**Target Feature:** Order Stock from Supplier (Flow 03 – F15–F19)  
**Previous Version (Preserved Unchanged):** `docs/implementation-plans/features/order-stock-from-supplier/supplier-procurement-zero-data-and-pagination-implementation-plan.md`  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`
- Local Database Verified (Read-Only): `fpc_management_dev`

---

## 1. Executive Summary

Re-investigation of both repositories and fresh read-only queries against `fpc_management_dev` confirm that **both `GET /api/v1/supplier-procurement/catalogue` and `GET /api/v1/supplier-procurement/purchase-orders` are functioning as designed**. They return `totalCount: 0` solely because **zero `input_products`, `input_product_suppliers`, `input_product_batches`, and `purchase_orders` rows exist in PostgreSQL**, whereas global `commodities` (134), FPC `suppliers` (3), and FPC `stores` (4 non-deleted, 2 active) exist.

Version 1.1 corrects and refines several findings from v1.0:
1. **LinkSupplier & AddBatch are already upserts:** `InputCatalogueService.LinkSupplierAsync` (`L317–342`) and `AddBatchAsync` (`L355–379`) already update existing supplier prices and batches rather than rejecting duplicates. Only **deactivate/remove** endpoints for supplier links and batches are missing (plus `AuditLog` entries on catalogue mutations).
2. **Frontend API constants & `getInputProducts` already exist:** `SUPPLIER_PROCUREMENT_ENDPOINTS` (`src/shared/api/endpoints/supplierProcurement.endpoints.ts:18–24`) already declares all 4 input-product endpoint URLs, and `purchaseOrdersApi.ts` (`L178–193`) already exposes `getInputProducts` / `useGetInputProductsQuery` — only the 4 mutations and `ManageInputCataloguePage` UI are missing.
3. **Sidebar double-active highlight fix is already implemented:** `AppSidebar.tsx`, `navigation.config.ts`, and `navigation.types.ts` use `findActiveSubItem` longest-prefix matching with `activePaths: ['/fpc/procurement/input-catalogue']`.
4. **Test coverage gap:** `SupplierProcurementTests.cs` (10 passing unit/service tests) covers permissions and `StockPostingService`, **not** `InputCatalogueService` CRUD, `PurchaseOrderService`, or PostgreSQL RLS on the 7 Flow 03 tables.

---

## 2. Previous Version Findings and Corrections (v1.0 → v1.1)

| Area | Previous finding (v1.0) | New verification (v1.1) | Classification | Evidence | Version 1.1 improvement |
|---|---|---|---|---|---|
| **Catalogue zero data** | `input_products = 0`, `input_product_suppliers = 0`, `input_product_batches = 0` | Re-verified live in `fpc_management_dev`: `commodities=134`, `suppliers=3`, `stores=4 (2 active)`, `input_products=0` | **Confirmed** | Read-only SQL on `fpc_management_dev`; `InputCatalogueService.cs:27–66` | Verified total vs non-deleted vs active vs tenant counts; ruled out RLS/filter bugs |
| **Purchase Orders zero data** | `purchase_orders = 0` because catalogue is empty | Re-verified `purchase_orders=0`, `purchase_order_lines=0`, `goods_receipts=0`, `goods_receipt_lines=0` | **Confirmed** | Read-only SQL; `PurchaseOrderService.cs:257–286`, `378–405` | Verified `BuildFilteredQuery` has no hidden status/date exclusions when `status=All` |
| **Input product API** | Backend CRUD exists; `PUT/DELETE` supplier link missing | `GET/POST/PUT /input-products` & `POST .../suppliers`, `POST .../batches` exist; `LinkSupplierAsync` & `AddBatchAsync` are already upserts | **Partially confirmed** | `InputCatalogueService.cs:221–380`; `SupplierProcurementController.cs:146–197` | Do **not** add `PUT .../suppliers/{linkId}` (upsert already works); add only `DELETE .../suppliers/{linkId}` & `DELETE .../batches/{batchId}` if needed + `AuditLog` |
| **Supplier links** | Thought `PUT` needed for price updates | `LinkSupplierAsync` (`L317`) finds existing link by `SupplierId` and updates `UnitPrice` & `IsPreferred` | **Incorrect (v1.0)** | `InputCatalogueService.cs:308–343` | Reuse existing `POST /input-products/{id}/suppliers` for both link and price edit |
| **Batch management** | Thought `PUT` needed for batch updates | `AddBatchAsync` (`L355–379`) upserts by `BatchNumber` (case-insensitive) | **Partially confirmed** | `InputCatalogueService.cs:345–380` | Only `DELETE .../batches/{batchId}` needed if batch removal is required |
| **Frontend management UI** | Proposed `ManageInputCataloguePage` + all RTK hooks | `SUPPLIER_PROCUREMENT_ENDPOINTS` (`L18–24`) and `useGetInputProductsQuery` (`purchaseOrdersApi.ts:181`) already exist; mutations & page missing | **Partially confirmed** | `supplierProcurement.endpoints.ts:18–24`; `purchaseOrdersApi.ts:178–193` | Wire only the 4 missing mutations (`createInputProduct`, `updateInputProduct`, `linkInputProductSupplier`, `addInputProductBatch`) + `ManageInputCataloguePage` |
| **Pagination** | Both endpoints share `PagedResult<T>` & `<Pagination />` | Confirmed; `PurchaseCataloguePage` hides `<Pagination />` when `totalPages <= 1`, `PurchaseOrdersPage` hides when `totalCount === 0` | **Confirmed** | `PagedResult.cs:1–32`; `PurchaseCataloguePage.tsx:148–159`; `PurchaseOrdersPage.tsx:153–165` | Keep as-is; no unnecessary abstraction |
| **Sidebar navigation** | Fixed double-highlight via `activePaths` + longest-prefix | Verified in `AppSidebar.tsx:59–76, 378–425`, `navigation.config.ts:132–137`, `navigation.types.ts:3–11` | **Confirmed** | Source inspection; `npm run build` passed | Documented exact route behavior for `/manage` child route |
| **Authorization** | All endpoints use `AuthenticatedOnly` + `RequirePermission` | Confirmed all 16 endpoints on `SupplierProcurementController` use `SupplierProcurement.View|Create|Receive`; `AuthorizationIntentAuditTests` passes | **Confirmed** | `SupplierProcurementController.cs:10–197`; `Permissions.cs:138–143, 170` | Note `Commodity.IsActive` check & `AuditLog` gap on catalogue writes |
| **Database / RLS** | All 7 tables exist with RLS enabled & forced | Verified via `pg_tables` & `pg_policies` on `fpc_management_dev` | **Confirmed** | Read-only SQL `pg_tables`, `pg_policies` | No schema change needed |
| **Testing** | Not audited in detail in v1.0 | `SupplierProcurement.test.tsx` (11/11) & `SupplierProcurementTests.cs` (10/10) pass, but backend tests lack service/RLS integration tests | **Missing** | `SupplierProcurementTests.cs:21–190` | Add integration tests for `InputCatalogueService`, `PurchaseOrderService`, and RLS |

---

## 3. Current Frontend State
- **Feature Folder (`D:\Manoj_Space\projects\FPC\src\features\supplier-procurement\`):**
  - `api/purchaseOrdersApi.ts`: Exposes `useGetCatalogueQuery`, `useGetCatalogueProductQuery`, `useGetNextPoNumberQuery`, `useCreatePurchaseOrderMutation`, `useGetPurchaseOrdersQuery`, `useGetPurchaseOrderSummaryQuery`, `useGetPurchaseOrderByIdQuery`, `useGetPurchaseOrderDocumentQuery`, `useGetReceivableLinesQuery`, `useCreateGoodsReceiptMutation`, `useGetGoodsReceiptsQuery`, and `useGetInputProductsQuery` (`L178–193`). Missing mutations: `createInputProduct`, `updateInputProduct`, `linkInputProductSupplier`, `addInputProductBatch`.
  - `hooks/useCatalogueFilters.ts`: Consolidates `CatalogueFiltersState` (`search`, `category`, `page`, `pageSize: 24`) and `PurchaseOrdersFiltersState` (`search`, `status`, `page`, `pageSize: 10`), resetting `page: 1` on filter changes.
  - `store/cartSlice.ts`: Redux cart state persists across tab switches.
  - **Pages (`src\roles\fpc-admin\features\supplier-procurement\pages\`):** `PurchaseCataloguePage.tsx`, `PurchaseOrderCheckoutPage.tsx`, `PurchaseOrderDocumentPage.tsx`, `PurchaseOrdersPage.tsx`. No `ManageInputCataloguePage.tsx` exists yet.
  - **Routing (`src\roles\fpc-admin\routing\index.tsx:318–347`):** All 4 routes exist under `/fpc/procurement/*` inside `RoleGuard(['FpcAdmin'])`.

---

## 4. Current Backend State
- **Controller (`D:\Manoj_Space\projects\FPC Backend\src\Fpc.Api\Controllers\V1\SupplierProcurementController.cs`):** 16 active endpoints (`L28–197`).
- **Services (`D:\Manoj_Space\projects\FPC Backend\src\Fpc.Infrastructure\Features\SupplierProcurement\`):**
  - `InputCatalogueService.cs`: Implements `GetCatalogueAsync`, `GetCatalogueProductAsync`, `GetInputProductsAsync`, `CreateInputProductAsync`, `UpdateInputProductAsync`, `LinkSupplierAsync` (upsert), `AddBatchAsync` (upsert).
  - `PurchaseOrderService.cs`: Implements `GetNextPoNumberAsync`, `CreatePurchaseOrderAsync`, `GetPurchaseOrdersAsync`, `GetSummaryAsync`, `GetPurchaseOrderByIdAsync`, `GetDocumentAsync`, `GetReceivableLinesAsync`.
  - `GoodsReceiptService.cs`: Implements `CreateReceiptAsync`, `GetReceiptsAsync` using `IStockPostingService` (`StockDomain.Input`).

---

## 5. Database Verification (Read-Only Evidence)

**Database:** `fpc_management_dev` (PostgreSQL, queried via `psql` with `SET app.is_tsf_admin = 'true';` read-only)

### Table Counts Query & Observed Output
```sql
SET app.is_tsf_admin = 'true';
SELECT 'commodities|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) || '|active_non_del=' || count(*) FILTER (WHERE is_deleted=false AND is_active=true) FROM commodities;
SELECT 'commodity_tax_configs|total=' || count(*) || '|active=' || count(*) FILTER (WHERE is_active=true) FROM commodity_tax_configs;
SELECT 'suppliers|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) || '|active_non_del=' || count(*) FILTER (WHERE is_deleted=false AND status='Active') || '|tenants=' || count(DISTINCT fpc_id) FROM suppliers;
SELECT 'stores|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) || '|active_non_del=' || count(*) FILTER (WHERE is_deleted=false AND status='Active') || '|tenants=' || count(DISTINCT fpc_id) FROM stores;
SELECT 'input_products|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) FROM input_products;
SELECT 'input_product_suppliers|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) FROM input_product_suppliers;
SELECT 'input_product_batches|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) FROM input_product_batches;
SELECT 'purchase_orders|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) FROM purchase_orders;
SELECT 'purchase_order_lines|total=' || count(*) FROM purchase_order_lines;
SELECT 'goods_receipts|total=' || count(*) || '|non_del=' || count(*) FILTER (WHERE is_deleted=false) FROM goods_receipts;
SELECT 'goods_receipt_lines|total=' || count(*) FROM goods_receipt_lines;
```

| Table | Total | Non-Deleted | Active & Non-Deleted | Distinct Tenants (`fpc_id`) |
|---|---:|---:|---:|---:|
| `commodities` | 134 | 134 | 134 | Global |
| `commodity_tax_configs` | 0 | N/A | 0 | Global |
| `suppliers` | 3 | 3 | 3 | 1 |
| `stores` | 5 | 4 | 2 | 1 |
| `input_products` | 0 | 0 | 0 | 0 |
| `input_product_suppliers` | 0 | 0 | N/A | 0 |
| `input_product_batches` | 0 | 0 | N/A | 0 |
| `purchase_orders` | 0 | 0 | N/A | 0 |
| `purchase_order_lines` | 0 | N/A | N/A | 0 |
| `goods_receipts` | 0 | 0 | N/A | 0 |
| `goods_receipt_lines` | 0 | N/A | N/A | 0 |

### RLS & Policy Verification
All 7 Flow 03 tables plus `inventory_stock_ledger` and `inventory_stock_balances` have `rowsecurity = true` (`pg_tables`) and `fpc_tenant_isolation_policy` (`FOR ALL`) in `pg_policies`.

---

## 6. Catalogue Zero-Data Root Cause
- **Query (`InputCatalogueService.cs:34–55`):** Filters `InputProducts` by `p.FpcId == fpcId && !p.IsDeleted && p.IsActive`, plus optional `Category`, `Search`, and `SupplierId`.
- **Conclusion:** Zero results are caused **exclusively** by `input_products` having `0` rows in PostgreSQL. Tenant filtering, soft-delete, active status, and RLS are all functioning properly.

---

## 7. Purchase Orders Zero-Data Root Cause
- **Query (`PurchaseOrderService.cs:257–286, 378–405`):** `BuildFilteredQuery(fpcId, filter)` filters `PurchaseOrders` by `o.FpcId == fpcId && !o.IsDeleted` with no hidden default status/date filters when `status=All`.
- **Conclusion:** Zero results are caused **exclusively** by `purchase_orders` having `0` rows because no products exist in the catalogue to place orders.

---

## 8. Input Catalogue Management Requirements
To allow an FPC Admin to populate and manage the catalogue through the UI without SQL:
1. Create an `InputProduct` (selecting active global `Commodity`, `Category`, `Unit`, `PackDescription`, `Sku`).
2. Edit an existing `InputProduct` (including `IsActive` toggle).
3. Link one or more active FPC `Suppliers` (`UnitPrice > 0`, `SupplierSku`, `IsPreferred`) — **already supported as an upsert by `POST .../suppliers`**.
4. Add/update optional `InputProductBatch` (`BatchNumber`, `ExpiryDate`, `AvailableQuantity >= 0`) — **already supported as an upsert by `POST .../batches`**.
5. View existing supplier links and batches per product — **already returned by `GET /input-products` (`MapInputProduct`, `L393–405`)**.

---

## 9. API Completeness and Authorization Matrix

All endpoints live on `SupplierProcurementController` (`[Route("api/v1/supplier-procurement")]`, class-level `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`):

| API Route | HTTP | Action | Policy | Permission | Tenant Validation | Audit Log |
|---|---|---|---|---|---|---|
| `/catalogue` | `GET` | `GetCatalogue` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/catalogue/{productId}` | `GET` | `GetCatalogueProduct` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/next-po-number` | `GET` | `GetNextPoNumber` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` | N/A |
| `/purchase-orders` | `POST` | `CreatePurchaseOrder` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Create` | `RequireFpcId()` + RLS | Yes |
| `/purchase-orders` | `GET` | `GetPurchaseOrders` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/purchase-orders/summary` | `GET` | `GetPurchaseOrderSummary` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/purchase-orders/{id}` | `GET` | `GetPurchaseOrderById` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/purchase-orders/{id}/document` | `GET` | `GetPurchaseOrderDocument` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/purchase-orders/{id}/receivable-lines` | `GET` | `GetReceivableLines` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/purchase-orders/{id}/receipts` | `POST` | `CreateGoodsReceipt` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Receive` | `RequireFpcId()` + RLS | Yes |
| `/purchase-orders/{id}/receipts` | `GET` | `GetGoodsReceipts` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/input-products` | `GET` | `GetInputProducts` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.View` | `RequireFpcId()` + RLS | N/A |
| `/input-products` | `POST` | `CreateInputProduct` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Create` | `RequireFpcId()` + RLS | Missing (minor) |
| `/input-products/{id}` | `PUT` | `UpdateInputProduct` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Create` | `RequireFpcId()` + RLS | Missing (minor) |
| `/input-products/{id}/suppliers` | `POST` | `LinkInputProductSupplier` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Create` | `RequireFpcId()` + RLS | Missing (minor) |
| `/input-products/{id}/batches` | `POST` | `AddInputProductBatch` | `AuthenticatedOnly` | `Permissions.SupplierProcurement.Create` | `RequireFpcId()` + RLS | Missing (minor) |

**Permission Wiring Verified:**
- `Permissions.cs:138–143, 170`: `SupplierProcurement.View` (`supplier_procurement:view`), `Create` (`supplier_procurement:create`), `Receive` (`supplier_procurement:receive`), with `Create` & `Receive` in `IsFpcAdminOnlyPermission`.
- `DbInitializer.cs:38, 103–105`: `TsfAdmin` gets `View` only; `FpcAdmin` gets all 3.
- `AuthHelpers.cs:38` & `AuthService.Workflows.cs:318`: `TsfAdmin` allow-listed for `View` only.

---

## 10. Pagination Verification
- **Backend (`PagedResult<T>` in `PagedResult.cs:7–32`):**
  - Both `GetCatalogueAsync` and `GetPurchaseOrdersAsync` clamp `page = Math.Max(1, filter.PageNumber)` and `pageSize = Math.Clamp(filter.PageSize, 1, 100)`, apply tenant/soft-delete/search/filter **before** `CountAsync(ct)`, use deterministic `OrderBy` + `.Skip((page - 1) * pageSize).Take(pageSize)`, and return accurate `FirstItemIndex = 0`, `LastItemIndex = 0` when empty.
  - Extracting a `ToPagedResultAsync` extension is optional and **not** required for correctness.
- **Frontend:**
  - Both `PurchaseCataloguePage.tsx` (`L148–159`) and `PurchaseOrdersPage.tsx` (`L153–165`) reuse `<Pagination />` (`src/shared/components/Pagination.tsx`), `PagedResult<T>`, and consolidated filter state (`useCatalogueFilters` / `usePurchaseOrderFilters`). Pagination does not clear Redux cart state.

---

## 11. Navigation Verification
- `navigation.types.ts:3–11` supports `activePaths?: string[]`.
- `navigation.config.ts:130–137` places `Purchase Orders` (`/fpc/procurement/purchase-orders`) with `activePaths: ['/fpc/procurement/input-catalogue']`.
- `AppSidebar.tsx:59–76, 378–425` uses `findActiveSubItem` longest-prefix matching (`isSubRouteActive`). Because `/fpc/procurement/input-catalogue/manage` starts with `/fpc/procurement/input-catalogue/`, it will automatically highlight **only** `Purchase Orders` (not `Produce Purchases`), including on direct URL navigation and refresh.

---

## 12. UI Component Reuse Matrix
| UI Need | Existing Shared Component / Hook to Reuse | New Component Needed? |
|---|---|---|
| Page header & back action | `PageHeader`, `Button` | No |
| Product list table & pagination | `Table`, `Pagination`, `StatusBadge`, `Badge` | No |
| Create/Edit Product, Link Supplier, Add Batch modals | `Modal`, `FormField`, `Input`, `Select`, `useFpcForm`, `useApiErrorHandler` | Feature-level modal/form wrappers only |
| Commodity & Supplier dropdowns | Existing `/api/v1/catalog/commodities/paged` & `/api/v1/suppliers` RTK queries | No |
| Styling | `src/styles/components/supplier-procurement.css` | No new styles folder |

---

## 13. Missing Components and APIs
- **Frontend:**
  1. `createInputProduct`, `updateInputProduct`, `linkInputProductSupplier`, `addInputProductBatch` mutations in `purchaseOrdersApi.ts` (invalidating `{ type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' }` and `{ type: TAG_TYPES.PurchaseOrder, id: 'LIST' }`).
  2. Zod validation schema (`inputCatalogue.schema.ts`) & `ManageInputCataloguePage.tsx` at route `/fpc/procurement/input-catalogue/manage`.
  3. `Manage Catalogue` button on `PurchaseCataloguePage.tsx` header actions.
- **Backend (Optional / Low Priority):**
  1. `DELETE /api/v1/supplier-procurement/input-products/{id}/suppliers/{linkId}` and `DELETE /api/v1/supplier-procurement/input-products/{id}/batches/{batchId}` (soft-delete).
  2. Enforce `c.IsActive` when linking a `Commodity` in `CreateInputProductAsync`/`UpdateInputProductAsync`.
  3. Add `AuditLog` entries on catalogue write operations.

---

## 14. Tenant Isolation and RLS Assessment
- All 7 Flow 03 tables enforce `fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid` via PostgreSQL RLS (`ENABLE` + `FORCE`) and EF Core `RequireFpcId()`.
- Cross-tenant writes are blocked by `Supplier`/`Store`/`InputProduct` `FpcId == fpcId` checks in services.

---

## 15. Business Rules and Data Dependencies
1. `Commodity` (global, active) → 2. `InputProduct` (tenant-scoped, unique `Sku` per FPC) → 3. `InputProductSupplier` (links active tenant `Supplier` with `UnitPrice > 0`) → 4. Optional `InputProductBatch` (`AvailableQuantity >= 0`) → 5. `PurchaseOrder` → 6. `GoodsReceipt` (`StockDomain.Input`).

---

## 16. Actual Blockers
1. **Zero `input_products` & `input_product_suppliers` rows in `fpc_management_dev`**, combined with **no frontend UI** to create/manage them.

---

## 17. Recommended Improvements (Minimal Safe Path)
1. Build `ManageInputCataloguePage.tsx` + 4 RTK Query mutations using existing backend endpoints (`/api/v1/supplier-procurement/input-products*`).
2. Add a `Manage Catalogue` button to `PurchaseCataloguePage.tsx`.
3. Optionally add Development-only sample seeding in `DbInitializer` (only if explicitly approved for local dev testing) and `DELETE` endpoints for supplier links/batches.

---

## 18. Phased Implementation Plan
- **Phase 1 (Frontend API & Schemas):** Add the 4 mutations to `purchaseOrdersApi.ts` and Zod schemas (`inputCatalogue.schema.ts`).
- **Phase 2 (Frontend UI):** Build `ManageInputCataloguePage.tsx` + route `/fpc/procurement/input-catalogue/manage` + `Manage Catalogue` button on `PurchaseCataloguePage.tsx`, reusing `Modal`, `FormField`, `Input`, `Select`, `Table`, `Pagination`, and consolidated typed filter state (no `useEffect`).
- **Phase 3 (Optional Backend Polish):** Add `c.IsActive` check, `AuditLog` writes, and soft-delete endpoints for supplier links/batches + update `AuthorizationIntentAuditTests.cs`.
- **Phase 4 (Verification):** Create an Input Product, link a Supplier, add a Batch in UI → confirm it appears in `/fpc/procurement/input-catalogue` → submit a PO → confirm it appears in `/fpc/procurement/purchase-orders` with accurate pagination.

---

## 19. Testing and Acceptance Criteria
- **Existing tests executed during this investigation:**
  - `npx vitest run src/features/supplier-procurement/SupplierProcurement.test.tsx`: **11/11 passed**
  - `dotnet test "D:\Manoj_Space\projects\FPC Backend\tests\Fpc.Tests\Fpc.Tests.csproj" --no-build --filter "SupplierProcurementTests"`: **10/10 passed**
- **Required new tests after implementation:**
  - Frontend tests for `ManageInputCataloguePage` forms/validation and RTK Query cache invalidation.
  - Backend integration tests for `InputCatalogueService` CRUD, `PurchaseOrderService`, and PostgreSQL RLS isolation on the 7 Flow 03 tables.

---

## 20. Risks and Unresolved Decisions
1. **Decision required:** Proceed with **Frontend `ManageInputCataloguePage` UI only**, **Development-only seed data**, or **both**?
2. **Optional backend endpoints:** Confirm whether soft-delete endpoints for supplier links and batches (`DELETE .../suppliers/{linkId}` and `DELETE .../batches/{batchId}`) should be included in the next implementation step.
3. **Tax configuration (`commodity_tax_configs = 0`):** Confirm whether default GST rows should be configured/seeded for input commodities locally, or whether 0% with the unconfigured-tax warning is acceptable for initial testing.
