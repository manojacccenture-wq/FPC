# Critical Investigation: Commodity API 403 Forbidden & Supplier Procurement Architecture

**Document Status:** Investigation & Plan Only (no source code, permissions, or database records modified)  
**API Investigated:** `GET /api/v1/catalog/commodities/paged?pageNumber=1&pageSize=200&isActive=true`  
**Correlation ID:** `01a27e53345979a68c02ee804e036953`  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`

---

## 1. Executive Summary

- **Exact cause of HTTP 403:** `InputProductFormModal.tsx` (`L46`) called `useGetCommoditiesPagedQuery(...)` (`GET /api/v1/catalog/commodities/paged`), which in `CatalogController.cs:48` is guarded by `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]` (`"tsf:manage_fpc"`). An **FPC Admin** does not hold `"tsf:manage_fpc"`, so `PermissionAuthorizationHandler.HandleRequirementAsync` (`L63–65`) rejects the request with `403 FORBIDDEN`.
- **No duplicate Commodity implementation exists:** Supplier Procurement (`InputProduct`) references the existing global `commodities` table via `CommodityId` FK and did **not** create a second Commodity entity, table, service, or controller.
- **How Produce Purchase already solves this without 403:** `ProducePurchasePage.tsx` (`L59–65`) calls `useGetBusinessCatalogQuery()` (`GET /api/v1/catalog/fpc-business-activities` — `CatalogController.GetFpcBusinessCatalog`, `[AllowAnonymous]`), which returns all 134 active global commodities (`66` `PRODUCE`, `16` `INPUT_SUPPLY`, `14` `SERVICE_EQUIPMENT`, `27` `PROCESSED_PRODUCT`, `11` `LIVESTOCK_PRODUCT`).
- **Minimal recommended fix:** Switch `InputProductFormModal.tsx` from `useGetCommoditiesPagedQuery` to `useGetBusinessCatalogQuery()` (filtering `c.isActive && (c.itemKind === 'INPUT_SUPPLY' || c.itemKind === 'SERVICE_EQUIPMENT')` per `OQ-S01`). Zero backend security weakening, zero new endpoints, and zero migrations are required.

---

## 2. Existing Commodity Feature Architecture

- **Frontend:**
  - RTK Query API: `src/features/onboarding/api/businessCatalogApi.ts` (`useGetBusinessCatalogQuery`, `useGetCommoditiesPagedQuery`, `useCreateCommodityMutation`, `useUpdateCommodityMutation`)
  - Endpoint definitions: `src/shared/api/endpoints/catalog.endpoints.ts` (`ACTIVE_CATALOG = '/catalog/fpc-business-activities'`, `COMMODITIES_PAGED`)
  - TSF Admin management screen: `src/roles/tsf-admin/features/catalog/pages/CatalogManagementPage.tsx` (creates/updates global commodities, sectors, and activities using `useGetCommoditiesPagedQuery`).
  - FPC Admin consumer (Produce Purchase): `src/features/procurement/pages/ProducePurchasePage.tsx` (`L59–65`) uses `useGetBusinessCatalogQuery()`.
- **Backend:**
  - Controller: `src/Fpc.Api/Controllers/V1/CatalogController.cs`
  - Service: `src/Fpc.Infrastructure/Services/BusinessCatalogService.cs` (`GetActiveCatalogAsync`, `GetCommoditiesPagedAsync`)
  - Entities: `src/Fpc.Domain/Entities/BusinessCatalogEntities.cs` (`Commodity`, `Sector`, `BusinessActivity`, `SectorCommodity`, `BusinessActivityCommodity`, `FpcCommodity`)

---

## 3. Complete Commodity Frontend-to-Backend Data Flow

1. **TSF Admin Management Flow:** `CatalogManagementPage.tsx` → `useGetCommoditiesPagedQuery` → `GET /api/v1/catalog/commodities/paged` → `CatalogController.GetCommoditiesPaged` (`[RequirePermission("tsf:manage_fpc")]`) → `BusinessCatalogService.GetCommoditiesPagedAsync` → PostgreSQL `commodities`.
2. **FPC Admin Lookup Flow (Produce Purchase & Onboarding):** `ProducePurchasePage.tsx` → `useGetBusinessCatalogQuery` → `GET /api/v1/catalog/fpc-business-activities` → `CatalogController.GetFpcBusinessCatalog` (`[AllowAnonymous]`) → `BusinessCatalogService.GetActiveCatalogAsync` (Valkey 30m cache + DB) → PostgreSQL `sectors`, `business_activities`, `commodities`, `sector_commodities`, `business_activity_commodities`.

---

## 4. Commodity PostgreSQL Schema and Relationships

- `commodities` (**134** active non-deleted rows in `fpc_management_dev`): global master table (no `fpc_id` tenant column), with `id` (PK), `code`, `exact_name`, `display_name`, `normalized_name`, `item_kind` (`PRODUCE`, `INPUT_SUPPLY`, `SERVICE_EQUIPMENT`, `PROCESSED_PRODUCT`, `LIVESTOCK_PRODUCT`), `is_active`, `is_deleted`.
- `sector_commodities` & `business_activity_commodities`: global mappings.
- `fpc_commodities`: tenant-scoped onboarding selections linking an FPC to selected commodities.
- Read-only `fpc_management_dev` counts by `item_kind` (`is_deleted = false AND is_active = true`):
  - `INPUT_SUPPLY`: **16** | `SERVICE_EQUIPMENT`: **14** | `PRODUCE`: **66** | `PROCESSED_PRODUCT`: **27** | `LIVESTOCK_PRODUCT`: **11** (Total: **134**).

---

## 5. Exact 403 Authorization Investigation

- **Request:** `GET /api/v1/catalog/commodities/paged?pageNumber=1&pageSize=200&isActive=true` (Correlation ID: `01a27e53345979a68c02ee804e036953`).
- **Authentication:** User is authenticated as `FpcAdmin` (JWT valid; request passes authentication and reaches endpoint authorization).
- **Rejection Point:**
  1. `CatalogController.cs:48`: `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]` (`"tsf:manage_fpc"`).
  2. `PermissionAuthorizationHandler.cs:63–65`: checks `context.User.Claims.Any(c => c.Type == "permission" && c.Value == "tsf:manage_fpc")`.
  3. `FpcAdmin` canonical role does **not** include `"tsf:manage_fpc"` (which is strictly TSF Admin-only in `Permissions.cs:12`).
  4. Authorization fails → ASP.NET Core returns HTTP `403 FORBIDDEN` (`"You do not have permission to perform this operation."`).
- **Note on `CatalogController.cs:45, 59`:** Its XML comment and `includeInactive = _currentUserService.IsAuthenticated && _currentUserService.IsTsfAdmin` show it was originally designed for broader lookup, then locked to `Permissions.TsfAdmin.ManageFpc` during authorization hardening.

---

## 6. Existing Commodity Permission and Role Mapping

- `Permissions.TsfAdmin.ManageFpc` (`"tsf:manage_fpc"`): granted **only** to `TsfAdmin` — guards `GET /commodities/paged`, `GET /activities/paged`, `POST/PUT /commodities`, `POST/PUT /activities`.
- `GET /api/v1/catalog/fpc-business-activities`: `[AllowAnonymous]`, accessible to onboarding, `FpcAdmin`, and `TsfAdmin` without needing `"tsf:manage_fpc"`.

---

## 7. Supplier Procurement Frontend Implementation Status

| Feature / Screen | Status | File Path |
|---|---|---|
| Purchase Catalogue & Cart (`F15`) | **Fully implemented** (empty until products added) | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseCataloguePage.tsx` |
| Manage Input Catalogue (`OQ-S19`) | **Blocked by 403 on Commodity dropdown** | `src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx`, `InputProductFormModal.tsx` |
| Purchase Order Checkout (`F16`) | **Fully implemented** | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderCheckoutPage.tsx` |
| Purchase Orders Listing (`F18`) | **Fully implemented** | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrdersPage.tsx` |
| Purchase Order Document (`F17`) | **Fully implemented** | `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderDocumentPage.tsx` |
| Goods Receipt Modal (`F19`) | **Fully implemented** | `src/features/supplier-procurement/components/receipt/ReceiveGoodsModal.tsx` |

---

## 8. Supplier Procurement Backend Implementation Status

- **Controller:** `SupplierProcurementController.cs` (18 endpoints, all `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + explicit `[RequirePermission(Permissions.SupplierProcurement.*)]`).
- **Services:**
  - `InputCatalogueService.cs`: `GetCatalogueAsync`, `GetCatalogueProductAsync`, `GetInputProductsAsync`, `CreateInputProductAsync`, `UpdateInputProductAsync`, `LinkSupplierAsync` (upsert), `AddBatchAsync` (upsert), `RemoveSupplierLinkAsync`, `RemoveBatchAsync` — all enforce `RequireFpcId()`, active commodity/supplier checks, and write `AuditLogs`.
  - `PurchaseOrderService.cs`: `GetNextPoNumberAsync`, `CreatePurchaseOrderAsync`, `GetPurchaseOrdersAsync`, `GetSummaryAsync`, `GetPurchaseOrderByIdAsync`, `GetDocumentAsync`, `GetReceivableLinesAsync`.
  - `GoodsReceiptService.cs`: `CreateReceiptAsync`, `GetReceiptsAsync` → posts `StockDomain.Input` through `IStockPostingService`.

---

## 9. Supplier Procurement Database Implementation Status

- **Reused existing tables:** `commodities` (134), `commodity_tax_configs` (0), `suppliers` (3), `stores` (4 non-deleted / 2 active), `fpc_document_sequences`, `inventory_stock_ledger`, `inventory_stock_balances`, `audit_logs`.
- **Flow 03 tenant tables (all RLS enabled & forced, 0 rows currently):** `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`.

---

## 10. Commodity vs FPC Input Product Architectural Distinction

- **Global Commodity Master (`commodities`):** TSF Admin-owned shared classification (`Urea`, `DAP`, `Paddy Seed`, etc.). Never duplicated per FPC.
- **FPC-Specific Input Product (`input_products`):** Tenant-scoped purchasable SKU referencing `CommodityId`, adding FPC-specific `Category`, `Unit`, `PackDescription`, `Sku`, `input_product_suppliers` (supplier pricing & preferred supplier), and `input_product_batches` (batch/expiry/availability).

---

## 11. Existing Functionality Reused & 12. Duplication Check

- **Reused properly:** `commodities`, `suppliers`, `stores`, `commodity_tax_configs`, `IStockPostingService`, `INumberSequenceService`, `AmountInWords`, `PagedResult<T>`, `<Pagination />`, `<Table />`, `<Modal />`, `<TransactionReceipt />`, `PrintPortal`.
- **No duplicate Commodity entity/table/service/controller was created.** The only integration mistake was calling `useGetCommoditiesPagedQuery` (TSF Admin endpoint) instead of `useGetBusinessCatalogQuery` (shared FPC/public catalog endpoint) inside `InputProductFormModal.tsx`.

---

## 13. Approved OQ-S01 to OQ-S21 Compliance Assessment

- **`OQ-S01`:** Tenant-scoped `input_products` referencing global `Commodity` (`INPUT_SUPPLY`/`SERVICE_EQUIPMENT`) — **Compliant in backend**, frontend `InputProductFormModal` should filter `useGetBusinessCatalogQuery()` to `INPUT_SUPPLY` and `SERVICE_EQUIPMENT` (or offer a toggle if other active commodities are ever needed).
- **`OQ-S02`–`OQ-S21`:** Compliant across backend & frontend (including `OQ-S15` hidden `Cancelled` filter and `OQ-S20` unit-aware `IStockPostingService`).

---

## 14. Pagination Reuse Assessment

- Backend shares `PagedResult<T>` (`Fpc.Application/Common/Models/PagedResult.cs`) and `PaginationQuery` (`Fpc.Application/Common/Pagination/`).
- Frontend shares `<Pagination />` (`src/shared/components/Pagination.tsx`) and consolidated filter state (`useCatalogueFilters.ts`).

---

## 15. Root Causes & 16. Recommended Implementation Architecture

1. **Root Cause:** `InputProductFormModal.tsx` called `useGetCommoditiesPagedQuery` (`GET /api/v1/catalog/commodities/paged`, which requires `Permissions.TsfAdmin.ManageFpc`), causing `403 Forbidden` for `FpcAdmin`.
2. **Recommended Fix (Frontend-Only, 1 file):**
   - In `src/features/supplier-procurement/components/manage/InputProductFormModal.tsx`, replace `useGetCommoditiesPagedQuery` with `useGetBusinessCatalogQuery()` (exact same pattern as `ProducePurchasePage.tsx:59–65`), filtering `c.isActive && (c.itemKind === 'INPUT_SUPPLY' || c.itemKind === 'SERVICE_EQUIPMENT')`.
   - Keep `CatalogController.GetCommoditiesPaged` strictly TSF Admin-only (`Permissions.TsfAdmin.ManageFpc`) so zero security boundaries are relaxed.

---

## 17. Phased Implementation Plan

1. **Phase 1 (1-file frontend fix):** Update `InputProductFormModal.tsx` to use `useGetBusinessCatalogQuery()` (`GET /api/v1/catalog/fpc-business-activities`) and filter active `INPUT_SUPPLY` / `SERVICE_EQUIPMENT` commodities.
2. **Phase 2 (Verify):** Run `npm run build`, `npx eslint`, `npx vitest run`, and test creating an `InputProduct` → linking a `Supplier` → adding a `Batch` → placing a `PurchaseOrder` in the browser as `FpcAdmin`.

---

## 18. Testing and Acceptance Criteria

- Clicking **Add Input Product** in `/fpc/procurement/input-catalogue/manage` as `FpcAdmin` loads the `30` active `INPUT_SUPPLY` + `SERVICE_EQUIPMENT` commodities with `200 OK` (no `403`).
- Creating a product, linking a supplier, adding a batch, and placing a PO succeed end-to-end.

---

## 19. Unresolved Questions / Decisions Requiring Approval

1. Should `InputProductFormModal.tsx` filter `useGetBusinessCatalogQuery()` strictly to `INPUT_SUPPLY` and `SERVICE_EQUIPMENT` (30 active commodities, matching `OQ-S01`), or show all 134 active commodities?
2. Confirm approval to apply this 1-file fix in `InputProductFormModal.tsx` (leaving `CatalogController.GetCommoditiesPaged` TSF Admin-only).

---

## 20. Direct Answers to All 12 Questions

1. **How was Commodity management originally implemented?** By TSF Admin master-data management (`CatalogController.cs` → `BusinessCatalogService.cs` → `commodities` table, plus `[AllowAnonymous]` `fpc-business-activities` for onboarding/FPC lookup).
2. **Which frontend screen and API manage Commodity records?** `CatalogManagementPage.tsx` (`src/roles/tsf-admin/features/catalog/pages/CatalogManagementPage.tsx`) using `businessCatalogApi.ts` (`useGetCommoditiesPagedQuery`, `useCreateCommodityMutation`, `useUpdateCommodityMutation`).
3. **Which backend controller, service, and database tables are responsible?** `CatalogController.cs`, `BusinessCatalogService.cs`, and `commodities`, `sectors`, `business_activities`, `sector_commodities`, `business_activity_commodities`, `fpc_commodities`.
4. **Why is the existing Commodity API returning 403?** `GET /api/v1/catalog/commodities/paged` requires `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]` (`"tsf:manage_fpc"`), which `FpcAdmin` does not have.
5. **What exact permission is missing or incorrectly configured?** `"tsf:manage_fpc"` (`Permissions.TsfAdmin.ManageFpc`) is intentionally TSF Admin-only; `FpcAdmin` should not be given `"tsf:manage_fpc"` and instead should call `GET /api/v1/catalog/fpc-business-activities` (`useGetBusinessCatalogQuery`), just like `ProducePurchasePage.tsx` does.
6. **Why is Supplier Procurement unable to reuse the existing Commodity API?** Only because `InputProductFormModal.tsx` imported `useGetCommoditiesPagedQuery` (the TSF Admin management endpoint) instead of `useGetBusinessCatalogQuery` (the shared catalog lookup endpoint).
7. **Has the AI created duplicate Commodity functionality?** **No.** Zero duplicate Commodity entities, tables, DTOs, services, or controllers exist.
8. **What has the AI implemented so far in Supplier Procurement?** Full Flow 03 (`PurchaseCataloguePage`, `ManageInputCataloguePage`, `PurchaseOrderCheckoutPage`, `PurchaseOrdersPage`, `PurchaseOrderDocumentPage`, `ReceiveGoodsModal`), backend `SupplierProcurementController` (18 endpoints), `InputCatalogueService`, `PurchaseOrderService`, `GoodsReceiptService`, and 7 RLS-enforced tables in PostgreSQL.
9. **Which existing features should be reused instead of recreated?** `useGetBusinessCatalogQuery()` (`GET /api/v1/catalog/fpc-business-activities`) for commodities, `useGetSuppliersQuery` for suppliers, `commodities` table, `IStockPostingService`, `INumberSequenceService`, and `<Pagination />`.
10. **What data must exist before the Supplier Procurement Catalogue can display products?** At least 1 active `input_products` row linked to a global `Commodity`, and 1 `input_product_suppliers` link (plus optional `input_product_batches`).
11. **What is the minimum implementation needed to correct the issue?** Update `InputProductFormModal.tsx` to use `useGetBusinessCatalogQuery()` instead of `useGetCommoditiesPagedQuery`.
12. **What should be implemented first, and what can remain unchanged?** First update `InputProductFormModal.tsx` (upon approval); `CatalogController`, `Permissions`, `BusinessCatalogService`, and the database schema remain completely unchanged.
