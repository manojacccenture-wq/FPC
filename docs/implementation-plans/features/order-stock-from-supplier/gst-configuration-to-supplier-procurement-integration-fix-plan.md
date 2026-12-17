# GST Configuration to Supplier Procurement Integration — Diagnostic Investigation & Fix Implementation Plan

**Feature Scope:** Centralized GST Configuration ↔ Supplier Procurement (Flow 03) & Cross-Feature Reuse (Flows 01 & 02)  
**Primary Test Case:** Commodity `Paddy` / Input Product `Paddy` (`INP-2026-0002`)  
**Repositories Inspected:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`
- Local Database (read-only verification): `fpc_management_dev` (`PostgreSQL 18` at `localhost:5432`)

---

## 1. Executive Summary

The TSF Admin GST Configuration UI **did successfully save** the Paddy GST configuration (`CGST 1%`, `SGST 2%`, `IGST 3%`, Effective From `2026-12-16`, Open-ended, Active) into PostgreSQL table `commodity_tax_configs` via `POST /api/v1/catalog/tax-configs`.

However, `/fpc/procurement/input-catalogue` still displays **`GST not configured`** for all three catalogue products (`Paddy`, `Seed`, `Smapel` / `Smaple1`) due to a **verified Commodity Identity Mismatch**, compounded by **secondary frontend/backend integration defects** that will distort CGST/SGST/IGST display, tax preview, and effective-date resolution once matched:

1. **Primary Verified Root Cause (Commodity ID Mismatch — UI/Catalog UX Disconnection):**
   - TSF Admin configured GST on **`Paddy` (`code: PADDY`, `item_kind: PRODUCE`, `id: 01a2318f-5c1e-7c0a-a85e-640bafdea4e5`)**.
   - FPC Admin's Input Product `"Paddy"` (`INP-2026-0002`) references **`Paddy Seed` (`code: PADDY_SEED`, `item_kind: INPUT_SUPPLY`, `id: 01a2318f-5c81-776b-a9b8-f6523b254a0a`)**.
   - Neither `TaxConfigModal.tsx` (TSF Admin) nor `ManageInputCataloguePage.tsx` (FPC Admin) surfaces `itemKind`, causing TSF Admin to select the `PRODUCE` commodity `Paddy (PADDY)` while `InputProductFormModal.tsx` restricts FPC Admin to `INPUT_SUPPLY` / `SERVICE_EQUIPMENT` commodities (`Paddy Seed (PADDY_SEED)`). Meanwhile, `Seed` points to `Bee Colonies (BEE_COLONIES)` and `Smaple1` points to `Mushroom Spawn (MUSHROOM_SPAWN)`, neither of which has a row in `commodity_tax_configs`.
2. **Secondary Frontend Type & Tax-Preview Defects (Will Break Accurate CGST/SGST/IGST Display & Totals Even Once Matched):**
   - `supplierProcurement.types.ts` drops `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, and `supplyType` returned by the backend `CatalogueItemDto`, as well as component rates/amounts on `PurchaseOrderLineDto`.
   - `supplierProcurement.utils.ts` (`computeLineAmounts`) ignores separate CGST/SGST/IGST and supply type, hardcoding `cgstRatePercent: gstPercentage / 2`, `sgstRatePercent: gstPercentage / 2`, `supplyType: 'InterState'`, and `taxConfigured: true`.
   - `CartPanel.tsx` displays `GST 0%` instead of `GST not configured` when `gstConfigured === false`, and does not show component breakdown (`CGST + SGST` vs `IGST`).
   - `PurchaseOrderCheckoutPage.tsx` uses static Redux cart rates instead of re-evaluating GST against the selected **Supplier**, **Receiving Warehouse (`Store`)**, and **`OrderDate`**, nor does it synchronize updated catalogue GST rates into an existing Redux cart.
   - `ReceiptLineItemModel` / `ReceiptItemsTable` / `purchaseOrderReceiptModel.ts` do not display separate `CGST`, `SGST`, `IGST` columns/breakdowns on the `PURCHASE ORDER` document.
3. **Secondary Backend Date, Place-of-Supply & Cache Defects:**
   - Backend uses `DateOnly.FromDateTime(DateTime.UtcNow)` (in `InputCatalogueService.cs:44,155` and `CommodityTaxService.cs:66`) and frontend uses `new Date().toISOString().slice(0, 10)` (in `TaxConfigModal.tsx:55`). Between `00:00` and `05:29 AM IST`, UTC date lags behind the Indian business date by 1 day, causing same-day `EffectiveFromDate` GST rules to fail lookup until `05:30 AM IST`.
   - `InputCatalogueService.GetCatalogueAsync` passes `taxConfigured: false` to `TaxCalculationHelper.ResolveSupplyType(...)` (`L117`), hiding missing state/GSTIN metadata when browsing; `PurchaseOrderService.cs:126-134` throws `PlaceOfSupply` even for configured **0% GST** commodities when state metadata is absent, and `fpc.Gstin` overrides `store.StateCode`/`store.State` when determining destination state.
   - `GET /api/v1/catalog/fpc-business-activities` has `[ResponseCache(Duration = 300, Location = ResponseCacheLocation.Any)]`, so newly added commodities by TSF Admin remain invisible to `TaxConfigModal` for up to 5 minutes in browser HTTP cache.

> **Important Note on Test Data (`Seed` & `Smapel`/`Smaple1`):**  
> Neither `MUSHROOM_SPAWN` (`Smaple1`) nor `BEE_COLONIES` (`Seed`) has any record in `commodity_tax_configs`. It is **expected** that they continue to show `GST not configured` unless TSF Admin intentionally configures GST on their linked commodities. No dummy GST rows or DB edits were made.

---

## 2. Diagnostic Report (All Verified & Likely Issues)

### Issue D-01 — Commodity Identity Mismatch Between TSF Admin Tax Config (`PADDY`) and FPC Input Product (`PADDY_SEED`)
- **Classification:** `Verified root cause` · `Database relationship issue` · `Frontend integration issue`
- **Repository:** Both (`FPC` & `FPC Backend`) + PostgreSQL `fpc_management_dev`
- **Locations:**
  - Frontend (TSF Admin dropdown): `src/roles/tsf-admin/features/catalog/components/TaxConfigModal.tsx` (`TaxConfigModal`, L71–82)
  - Frontend (TSF Admin table): `src/roles/tsf-admin/features/catalog/components/TaxConfigsTab.tsx` (`TaxConfigsTab`, L104–113)
  - Frontend (FPC Input Product modal): `src/features/supplier-procurement/components/manage/InputProductFormModal.tsx` (`InputProductFormModal`, L76–96)
  - Frontend (FPC Manage Input Catalogue table): `src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx` (`ManageInputCataloguePage`, L138–270)
  - Backend (Catalogue tax resolution): `src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs` (`GetCatalogueAsync`, L79–122)
- **Actual Database Evidence (`fpc_management_dev`):**
  - `commodity_tax_configs` has 1 row (`id = 01a27eac-1e78-73ff-8cf4-b07a7333b093`) referencing `commodity_id = 01a2318f-5c1e-7c0a-a85e-640bafdea4e5` (`code = 'PADDY'`, `display_name = 'Paddy'`, `item_kind = 'PRODUCE'`).
  - `input_products` has 3 rows for FPC `01a2541a-0088-7e29-9b42-ad2771579b13` (`Testing_Flow_Reworked files`):
    - `Paddy` (`INP-2026-0002`) → `commodity_id = 01a2318f-5c81-776b-a9b8-f6523b254a0a` (`code = 'PADDY_SEED'`, `display_name = 'Paddy Seed'`, `item_kind = 'INPUT_SUPPLY'`).
    - `Seed` (`INP-EU-245`) → `commodity_id = 01a2318f-5c7d-7066-9016-b15009f74a0d` (`code = 'BEE_COLONIES'`, `display_name = 'Bee Colonies'`, `item_kind = 'INPUT_SUPPLY'`).
    - `Smaple1` (`INP-2026-0001`) → `commodity_id = 01a2318f-5c7e-78bf-84f9-bb51dbda3999` (`code = 'MUSHROOM_SPAWN'`, `display_name = 'Mushroom Spawn'`, `item_kind = 'INPUT_SUPPLY'`).
- **Current Behavior:** `InputProductFormModal` restricts FPC Admin to `INPUT_SUPPLY` and `SERVICE_EQUIPMENT` items, so `"Paddy"` (Seeds category) maps to `PADDY_SEED`. `TaxConfigModal` mixes all 134 commodities without `itemKind` labels/filters, so TSF Admin selected `Paddy (PADDY)` (`PRODUCE`), and `ManageInputCataloguePage` hides both the linked global commodity and its GST status. Consequently `ResolveEffectiveRatesAsync([01a2318f-5c81-776b-a9b8-f6523b254a0a, ...], 2026-12-16)` finds 0 matching rows and returns `GstConfigured = false`.
- **Expected Behavior:** TSF Admin clearly distinguishes `Paddy [Raw / Crop Produce · PADDY]` (for Flow 01 Produce Purchase & Flow 02 Sales) from `Paddy Seed [Agri-Input / Seed · PADDY_SEED]` (for Flow 03 Supplier Procurement), and FPC Admin sees the exact linked Global Commodity + resolved GST status in `Manage Input Catalogue` and the Product Form modal.
- **Root Cause:** Missing `itemKind` visibility/filtering in `TaxConfigModal` / `TaxConfigsTab`, plus missing Global Commodity & GST status visibility in `InputProductDto`, `ManageInputCataloguePage`, and `InputProductFormModal` (plus user-selected `PADDY` instead of `PADDY_SEED` during setup).
- **Recommended Correction:**
  1. Show readable `itemKind` tags and an optional `itemKind` filter in `TaxConfigModal.tsx` and render the already-returned `row.itemKind` badge in `TaxConfigsTab.tsx`.
  2. Extend `InputProductDto` (`SupplierProcurementContractsAndDtos.cs` & `InputCatalogueService.cs`) to return `CommodityCode`, `CommodityName`, `CommodityItemKind`, plus current GST summary (`GstConfigured`, `CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent`) so FPC Admin can inspect/edit the linked Global Commodity and immediately see GST coverage in `ManageInputCataloguePage.tsx` and inside `InputProductFormModal.tsx`.
  3. **Data Configuration Action (by TSF Admin via UI during verification):** Add/configure active GST rate for `Paddy Seed (PADDY_SEED)` (or `Bee Colonies` / `Mushroom Spawn`, or re-link those FPC test input products to the intended `INPUT_SUPPLY` commodities with GST configured). Never silently cross-match `PADDY_SEED` to `PADDY` by string name — ID-based matching must remain strict!

---

### Issue D-02 — Frontend Supplier Procurement Drops Separate CGST / SGST / IGST & SupplyType Fields and Fakes `InterState` Split Preview
- **Classification:** `Verified root cause` (secondary bug blocking correct display/preview once GST exists) · `Frontend integration issue`
- **Repository:** `FPC`
- **Locations:**
  - `src/features/supplier-procurement/types/supplierProcurement.types.ts` (`CatalogueItemDto` L25–44, `CatalogueProductDetailDto` L70–84, `PurchaseOrderLineDto` L141–157, `CartItemState` L304–320, `CartPricingLine` L322–335)
  - `src/features/supplier-procurement/utils/supplierProcurement.utils.ts` (`computeLineAmounts` L18–38, `computeCartTotals` L40–70, `formatGstPercent` L77–81)
  - `src/features/supplier-procurement/hooks/useCart.ts` (`addProduct` L20–39)
  - `src/features/supplier-procurement/store/cartSlice.ts` (`addCartItem` L28–50)
  - `src/shared/components/ProductCard.tsx` (`ProductCard` L83–89)
  - `src/shared/components/CartPanel.tsx` (`CartPanel` L6–16, L72–75)
- **Current Behavior:** Backend already emits `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType` on `CatalogueItemDto` and component rates/amounts on `PurchaseOrderLineDto`, but frontend types drop them; `computeLineAmounts` divides `gstPercentage / 2` and forces `supplyType: 'InterState'` and `taxConfigured: true`; `CartPanel` renders `GST 0%` even when `gstConfigured === false`.
- **Expected Behavior:** Preserve `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType`, and `gstConfigured` end-to-end across DTO types, product card badge, cart state, cart line display, checkout table, and PO receipt document; clearly distinguish configured `0% GST` from `GST not configured`.

---

### Issue D-03 — Checkout Ignores Selected Supplier / Warehouse / OrderDate When Previewing GST & Totals
- **Classification:** `Frontend integration issue` · `Backend resolution issue`
- **Repository:** `FPC` & `FPC Backend`
- **Locations:**
  - Frontend: `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderCheckoutPage.tsx` (`L40–130, L352–364`)
  - Frontend: `src/features/supplier-procurement/components/checkout/CheckoutProductsTable.tsx` (`L10–23`)
  - Backend: `src/Fpc.Infrastructure/Features/SupplierProcurement/PurchaseOrderService.cs` (`CreatePurchaseOrderAsync`, L122–168)
- **Current Behavior:** `PurchaseCataloguePage` uses rates resolved as of `today` for the preferred supplier + FPC state, stores them statically in Redux `cartSlice`, and `PurchaseOrderCheckoutPage` renders totals from those stale Redux numbers even if the user changes `Supplier`, `Delivery Warehouse`, or `OrderDate`, or if TSF Admin updated GST rates after items were added to the cart.
- **Expected Behavior:** `PurchaseOrderCheckoutPage` calls a lightweight backend tax/pricing preview (reusing `ICommodityTaxService` + `TaxCalculationHelper` with selected `supplierId`, `storeId`, `orderDate`, and lines) so Checkout displays the exact CGST/SGST or IGST breakdown matching what `CreatePurchaseOrderAsync` will persist.

---

### Issue D-04 — UTC Date vs IST (`Asia/Kolkata`) Drift for Effective Date Checks (`00:00–05:29 IST`)
- **Classification:** `Date/effective-period issue`
- **Repository:** `FPC` & `FPC Backend`
- **Locations:**
  - Backend: `src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs` (`GetCatalogueAsync` L44, `GetCatalogueProductAsync` L155)
  - Backend: `src/Fpc.Infrastructure/Features/SharedEngines/CommodityTaxService.cs` (`GetActiveTaxOptionsAsync` L66)
  - Backend: `src/Fpc.Infrastructure/Features/Sales/SalesOrderService.cs` (`L118` UTC `today`)
  - Frontend: `src/roles/tsf-admin/features/catalog/components/TaxConfigModal.tsx` (`L55`: `new Date().toISOString().slice(0, 10)`)
- **Current Behavior:** For `2026-12-16 17:19 IST` (`11:49 UTC`), UTC and IST share `2026-12-16`, so date matching currently succeeds. However, between `00:00` and `05:29 AM IST`, `DateTime.UtcNow` returns the previous calendar day (`2026-12-15`), causing GST configs with `effective_from_date = 2026-12-16` to fail resolution until `05:30 AM IST`.
- **Expected Behavior:** Centralize an Indian Standard Time (`Asia/Kolkata`, fallback `India Standard Time`) date helper on `FinancialYearHelper` (or `IndianDateHelper`) on the backend and local `YYYY-MM-DD` formatting (`getTodayIso()`) on the frontend so effective dates consistently reflect the Indian business date.

---

### Issue D-05 — Place-of-Supply & GSTIN vs Warehouse State Precedence Discrepancies
- **Classification:** `Backend resolution issue` · `Data configuration issue`
- **Repository:** `FPC Backend` (+ local PostgreSQL data observation)
- **Locations:**
  - `src/Fpc.Application/Features/SharedEngines/TaxCalculationHelper.cs` (`ResolveSupplyType` L12–39, `ExtractStateKey` L85–106)
  - `src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs` (`GetCatalogueAsync` L110–117)
  - `src/Fpc.Infrastructure/Features/SupplierProcurement/PurchaseOrderService.cs` (`CreatePurchaseOrderAsync` L126–134)
- **Actual Database Evidence:**
  - FPC `Testing_Flow_Reworked files`: `gstin = 21AABCK6954F1Z5` (`21` Odisha), `state_code = 20` (`Jharkhand`), `state = Jharkhand`.
  - Supplier `SUP-003` (`New supplier`): `gstin = 29AABCB2115P2ZR` (`29` Karnataka), `state_code = 20`, `state = Jharkhand`.
  - Supplier `SUP-001` (`Manoj kumar`): `gstin = 29AABCB2115P2ZK` (`29` Karnataka), `state_code = 21`, `state = Odisha`.
- **Findings:**
  1. `ExtractStateKey` checks 2-digit GSTIN prefix **before** `StateCode`/`StateName`. Even when `PurchaseOrderService` supplies `store.StateCode` / `store.State` (`L132-133`), passing `fpc?.Gstin` overrides a warehouse located in a different state if the FPC holds a GSTIN from another state.
  2. `TaxCalculationHelper.ResolveSupplyType` XML summary (`L9–10`) says *"Throws ValidationException if tax is configured (>0%)..."*, yet `L26` checks `if (taxConfigured)` — meaning a **configured 0% GST** (`0/0/0`) throws `PlaceOfSupply` if state/GSTIN is absent.
  3. `InputCatalogueService.GetCatalogueAsync` intentionally passes `taxConfigured: false` at `L117` so browsing does not throw HTTP 400 when a supplier lacks state metadata; however, it gives no warning when place-of-supply fell back to `IntraState` due to missing state info.
- **Recommended Correction:** Keep GSTIN-first jurisdiction (standard GST registration rule) for single-state FPCs unless multi-state GSTIN support is explicitly requested; update `ResolveSupplyType` to enforce `PlaceOfSupply` only when applicable tax rates `> 0m`, and expose `PlaceOfSupplyWarning` / fallback info cleanly.

---

### Issue D-06 — `PurchaseOrderDocument` / `TransactionReceipt` Does Not Render CGST / SGST / IGST Breakdown
- **Classification:** `Frontend integration issue`
- **Repository:** `FPC`
- **Locations:**
  - `src/features/supplier-procurement/utils/purchaseOrderReceiptModel.ts` (`mapPurchaseOrderDocumentToReceipt` L69–130)
  - `src/shared/components/receipt/receipt.types.ts` (`ReceiptLineItemModel` L36–47, `ReceiptSummaryModel` L60–70)
  - `src/shared/components/receipt/ReceiptItemsTable.tsx` (`L9–88`)
  - `src/shared/components/receipt/ReceiptTotals.tsx` (`L47–61`)
- **Current Behavior:** Backend `PurchaseOrderLineDto` already sends `CgstRatePercent`, `CgstAmount`, `SgstRatePercent`, `SgstAmount`, `IgstRatePercent`, `IgstAmount`, and `GstAmount`, plus `PurchaseOrderDetailDto.HasUnconfiguredTaxWarning`. However, `ReceiptItemsTable` and `ReceiptTotals` only show `GST %`, `GST AMT`, and aggregate `Applicable GST`, without the separate `CGST`, `SGST`, `IGST` breakdown required by Indian GST invoices/POs and Flow 03 tax design.

---

### Issue D-07 — RTK Query Cross-Tag Over/Under-Invalidation, Cart Refresh & `ResponseCache` on Active Catalog
- **Classification:** `Caching issue`
- **Repository:** `FPC` & `FPC Backend`
- **Locations:**
  - Frontend: `src/features/onboarding/api/businessCatalogApi.ts` (`L131, L203, L216–254`)
  - Frontend: `src/features/supplier-procurement/api/purchaseOrdersApi.ts` (`L47–65, L182–282`)
  - Frontend: `src/roles/tsf-admin/features/catalog/pages/CatalogManagementPage.tsx` (`L128, L373`)
  - Backend: `src/Fpc.Api/Controllers/V1/CatalogController.cs` (`L39` `[ResponseCache(Duration = 300, Location = ResponseCacheLocation.Any)]`)
- **Findings:**
  1. `CommodityTaxService` does **not** cache `commodity_tax_configs` on the backend (queries PostgreSQL directly with `AsNoTracking()`). So backend GST resolution is never stale.
  2. On the frontend, `createCommodityTaxConfig`, `updateCommodityTaxConfig`, and `updateCommodityTaxConfigStatus` invalidate `'Catalog'`, `{ type: 'Catalog', id: 'TAX_CONFIGS' }`, `{ type: 'Catalog', id: 'INPUT_CATALOGUE' }`. While `{ type: 'Catalog', id: 'TAX_CONFIGS' }` is missing from `getCatalogTaxConfigsPaged.providesTags`, bare `'Catalog'` currently invalidates both `getCatalogTaxConfigsPaged` and `getCatalogue` in the same browser Redux store; conversely, a *separate* logged-in FPC Admin browser session only updates on reload/refetch unless `refetchOnFocus` / `refetchOnMountOrArgChange` is enabled on `getCatalogue` and `getInputProducts`.
  3. `CatalogController.GetFpcBusinessCatalog` (`L39`) sets HTTP `Cache-Control: public, max-age=300`. If TSF Admin creates a new `INPUT_SUPPLY` commodity and immediately switches to the `GST / Tax Rates` tab, `TaxConfigModal` receives `catalog?.commodities` from `useGetBusinessCatalogQuery()`, which can still be served from browser HTTP cache for 5 minutes (even though backend `BusinessCatalogService.cs:883` evicted Valkey!). Furthermore, `useGetBusinessCatalogQuery()` only returns active commodities, so any GST config tied to a deactivated commodity loses its display label in edit mode if `TaxConfigModal` relies solely on active catalog commodities.
  4. `cartSlice` (`useCart.ts`) caches line `gstPercentage` / `gstConfigured` / `unitPrice` in Redux when `+ Add` is clicked; if catalogue rates refresh while items sit in the cart, the cart UI retains the stale pre-refresh rate.

---

### Issue D-08 — Minor Flow 01 Dropdown Legacy Helper & Flow 03 Total Count Pagination Detail
- **Classification:** `Backend resolution issue`
- **Locations:**
  - `src/Fpc.Infrastructure/Features/SharedEngines/CommodityTaxService.cs` (`GetActiveTaxOptionsAsync` L64–73) → returns legacy `GstRatePercent` only (`CommodityTaxOptionDto`) for Flow 01's `/api/v1/procurement/tax-configs` UI preview (`SaveDraftAsync` itself already uses `ResolveEffectiveRatesAsync`).
  - `src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs` (`GetCatalogueAsync` L69 vs L100) → computes `total = await query.CountAsync(ct)` *before* filtering out products that have zero active linked suppliers (`if (link is null) continue;` at L100), so `TotalCount` can disagree with `Items.Count` if an `InputProduct` has no active supplier link.
  - PostgreSQL `input_product_batches`: currently `0 rows` for all 3 products (`availableQuantity = 0`), meaning "+ Add" on `ProductCard` is disabled due to zero batch stock (separate from the `GST not configured` label, which comes directly from `gstConfigured: false`).

---

## 3. TSF Admin GST Configuration Implementation Analysis

| Step | Component / Artifact | Details Verified in Codebase |
|---|---|---|
| **UI Tab & Modal** | `CatalogManagementPage.tsx`, `TaxConfigsTab.tsx`, `TaxConfigModal.tsx` | Route `/admin/catalog` → tab `GST / Tax Rates`. Form validated by `taxConfigSchema` (`cgstRatePercent`, `sgstRatePercent`, `igstRatePercent` `[0..100]`, `effectiveFromDate` required, `effectiveToDate >= effectiveFromDate` optional). |
| **RTK Query** | `businessCatalogApi.ts` + `catalog.endpoints.ts` | Calls `POST /api/v1/catalog/tax-configs` (`createCommodityTaxConfig`), `PUT /api/v1/catalog/tax-configs/{id}` (`updateCommodityTaxConfig`), `PATCH /api/v1/catalog/tax-configs/{id}/status` (`updateCommodityTaxConfigStatus`), `GET /api/v1/catalog/tax-configs/paged` (`getCatalogTaxConfigsPaged`). |
| **Request DTO** | `UpsertCommodityTaxConfigRequest` (`CommodityTaxContracts.cs:54-63`) | `(Guid CommodityId, decimal CgstRatePercent, decimal SgstRatePercent, decimal IgstRatePercent, DateOnly EffectiveFromDate, DateOnly? EffectiveToDate, bool IsActive)` |
| **Response DTO** | `CommodityTaxConfigDetailDto` (`CommodityTaxContracts.cs:38-52`) | `(Guid Id, Guid CommodityId, string CommodityCode, string CommodityName, string ItemKind, decimal CgstRatePercent, decimal SgstRatePercent, decimal IgstRatePercent, decimal CombinedIntraRatePercent, DateOnly EffectiveFromDate, DateOnly? EffectiveToDate, bool IsActive, DateTime CreatedAtUtc, DateTime? LastModifiedAtUtc)` |
| **Controller** | `CatalogController.cs` (`L215-266`) | `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]`, `[AllowCrossTenant]` |
| **Service & DB Persistence** | `CommodityTaxService.cs` (`L75-200`) | Uses `pg_advisory_xact_lock`, validates active non-deleted `Commodity` (`!c.IsDeleted`), blocks overlapping active date ranges (`TAX_CONFIG_OVERLAP`), stores `CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent`, derives `GstRatePercent = cgst + sgst > 0 ? cgst + sgst : igst`, writes `AuditLogs`, returns persisted `MapDetail(entity)`. |

**Verified answers for §3A questions:** Clicking Save calls `POST /api/v1/catalog/tax-configs`, receives HTTP 201 with the persisted `CommodityTaxConfigDetailDto`, writes the exact row into PostgreSQL `commodity_tax_configs` linked by foreign key `commodity_id`, with `is_active = true`, `effective_from_date = 2026-12-16`, `effective_to_date = NULL`. Returned DTO matches DB state exactly.

---

## 4. Actual PostgreSQL Configuration & Commodity ID Relationship Verification

Executed read-only against `fpc_management_dev` (with `BEGIN READ ONLY; SET LOCAL app.is_tsf_admin = 'true';` for RLS-protected tenant tables):

### 4.1 `commodity_tax_configs` Joined with `commodities`

| Column | Actual Value in `fpc_management_dev` |
|---|---|
| `id` | `01a27eac-1e78-73ff-8cf4-b07a7333b093` |
| `commodity_id` | `01a2318f-5c1e-7c0a-a85e-640bafdea4e5` |
| `commodities.code` | `PADDY` |
| `commodities.display_name` / `exact_name` | `Paddy` / `Paddy` |
| `commodities.item_kind` | `PRODUCE` |
| `commodities.is_deleted` | `f` |
| `cgst_rate_percent` | `1.00` |
| `sgst_rate_percent` | `2.00` |
| `igst_rate_percent` | `3.00` |
| `gst_rate_percent` | `3.00` |
| `effective_from_date` | `2026-12-16` |
| `effective_to_date` | `NULL` (open-ended) |
| `is_active` | `t` |
| `created_at_utc` | `2026-12-16 17:15:38.938001+05:30` |
| `last_modified_at_utc` | `NULL` |

### 4.2 `input_products` + `input_product_suppliers` + `commodities` (FPC `Testing_Flow_Reworked files`)

| `input_products.id` | Product Name | SKU | Category | Linked `commodity_id` | Linked Commodity (`code` · `display_name` · `item_kind`) | Preferred Supplier & Price | GST Row in `commodity_tax_configs`? |
|---|---|---|---|---|---|---|---|
| `01a27eac-ad67-7fa5-a63c-313bcdd26eef` | `Paddy` | `INP-2026-0002` | `Seeds` | `01a2318f-5c81-776b-a9b8-f6523b254a0a` | `PADDY_SEED` · `Paddy Seed` · `INPUT_SUPPLY` | `SUP-001` (`Manoj kumar`, ₹20.00/kg) | **No** (0 rows for `01a2318f-5c81-776b-a9b8-f6523b254a0a`) |
| `01a27e77-e7aa-77fb-8719-ffafd0a05b94` | `Seed` | `INP-EU-245` | `Fertiliser` | `01a2318f-5c7d-7066-9016-b15009f74a0d` | `BEE_COLONIES` · `Bee Colonies` · `INPUT_SUPPLY` | `SUP-001` (`Manoj kumar`, ₹50.00/kg) | **No** |
| `01a27e8a-c79a-79ec-bb73-a032eb601533` | `Smaple1` | `INP-2026-0001` | `Seeds` | `01a2318f-5c7e-78bf-84f9-bb51dbda3999` | `MUSHROOM_SPAWN` · `Mushroom Spawn` · `INPUT_SUPPLY` | `SUP-003` (`New supplier`, ₹45.00/kg) | **No** |

**PostgreSQL `input_product_batches`:** `0 rows` (meaning `availableQuantity = 0` for all three catalogue items).

### 4.3 Commodity Identity Trace Summary
- **TSF Admin Tax Config ID:** `01a2318f-5c1e-7c0a-a85e-640bafdea4e5` (`PADDY` — `PRODUCE`)
- **Supplier Procurement `Paddy` Input Product `CommodityId`:** `01a2318f-5c81-776b-a9b8-f6523b254a0a` (`PADDY_SEED` — `INPUT_SUPPLY`)
- **Result:** Strict ID-based lookup fails to match because the two records point to two distinct `commodities` rows (`PRODUCE` vs `INPUT_SUPPLY`).

---

## 5. GST Resolution Service & `InputCatalogueService.GetCatalogueAsync` Analysis

Tracing `InputCatalogueService.GetCatalogueAsync` (`L39–150`):
1. Queries `CommodityTaxConfigs` indirectly via `_commodityTaxService.ResolveEffectiveRatesAsync(commodityIds, today, ct)` (`L80`).
2. `commodityIds` contains `[01a2318f-5c81-776b-a9b8-f6523b254a0a, 01a2318f-5c7d-7066-9016-b15009f74a0d, 01a2318f-5c7e-78bf-84f9-bb51dbda3999]`.
3. `CommodityTaxService.ResolveEffectiveRatesAsync` (`L202–242`) filters:
   - `t.IsActive == true`
   - `ids.Contains(t.CommodityId)`
   - `t.EffectiveFromDate <= effectiveDate`
   - `t.EffectiveToDate == null || t.EffectiveToDate >= effectiveDate`
   - Global query filter on `CommodityTaxConfig` (`FpcDbContext.cs:175`): `!t.Commodity.IsDeleted` (`PADDY` and `PADDY_SEED` both have `is_deleted = false`).
4. Orders matching configs by `EffectiveFromDate DESC, CreatedAtUtc DESC` (`L219–220`) and selects `group.First()`, supporting open-ended `EffectiveToDate == null` (`L218`).
5. **Why it returns nothing for `Paddy`:** `ids` does not contain `01a2318f-5c1e-7c0a-a85e-640bafdea4e5` (`PADDY`). Thus `taxByCommodity.GetValueOrDefault(product.CommodityId)` is `null`, line 109 falls back to `ResolvedCommodityTaxDto.Unconfigured(product.CommodityId)`, and `GET /api/v1/supplier-procurement/catalogue?pageNumber=1&pageSize=24` emits `gstPercentage: 0, gstConfigured: false, cgstRatePercent: 0, sgstRatePercent: 0, igstRatePercent: 0`.
6. **Is the frontend hiding a value the backend returned?** **Not for `gstConfigured`** — right now the backend itself returns `gstConfigured: false, gstPercentage: 0` due to the Commodity ID mismatch. **However**, once the Commodity ID matches, the frontend *does* fail to use/render `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType`, and (in `CartPanel`) `gstConfigured`.

---

## 6. Effective-Date Resolution Analysis

| Layer | Current Implementation | Issue & Correction Needed |
|---|---|---|
| **DB Column** | `date` (`EffectiveFromDate`, `EffectiveToDate`) | Correct — calendar date without timezone shift (`<= today` inclusive start, `>= today` inclusive end, `NULL` = open-ended). |
| **API Serialization** | `DateOnly` (`YYYY-MM-DD`) | Clean; immune to ISO timestamp offset bugs. |
| **TSF Admin Form Default** | `TaxConfigModal.tsx:55` uses `new Date().toISOString().slice(0, 10)` | **UTC date bug** before `05:30 AM IST`. Replace with local `getTodayIso()` helper (already exists in `supplierProcurement.utils.ts:119`; promote/reuse from `src/shared/utils/date.ts`). |
| **Backend "Today" Resolution** | `InputCatalogueService.cs:44,155`, `CommodityTaxService.cs:66`, `SalesOrderService.cs:118` use `DateOnly.FromDateTime(DateTime.UtcNow)` | **UTC date bug** before `05:30 AM IST`. Add `FinancialYearHelper.GetIndianToday()` (`TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, IstZone)`) and reuse across catalogue/tax/FY defaults. |
| **Transaction Date Authority** | `PurchaseOrderService.CreatePurchaseOrderAsync` resolves on `request.OrderDate`; `ProcurementService.SaveDraftAsync` resolves on `request.PurchaseDate`; `SalesOrderService` resolves on `orderDate` | Correct! Ensure Checkout preview also resolves rates using the user-selected `OrderDate`, not `today`. |

---

## 7. CGST, SGST, IGST & Jurisdiction Architecture Compatibility

1. **Entity & Database (`SharedFoundationConfigurations.cs`, `SupplierProcurementConfigurations.cs`, `ProcurementConfigurations.cs`, `SalesConfigurations.cs`):**
   - Already migrated in `20261216113903_AddSeparateGstComponents`: `commodity_tax_configs`, `purchase_order_lines`, `purchase_voucher_lines`, and `sales_order_lines` all have `cgst_rate_percent`, `sgst_rate_percent`, `igst_rate_percent` (and line amount columns `cgst_amount`, `sgst_amount`, `igst_amount`). `gst_rate_percent` / `GstAmount` store the applied total (`CGST + SGST` for IntraState; `IGST` for InterState).
2. **Backend Service (`TaxCalculationHelper`):**
   - `ComputeLineTax` calculates `taxable = Round(qty * unitPrice, 2, AwayFromZero)`.
   - `IntraState`: computes `cgstAmt = Round(taxable * cgstRate / 100, 2, AwayFromZero)` and `sgstAmt = Round(taxable * sgstRate / 100, 2, AwayFromZero)` separately, `totalGst = cgstAmt + sgstAmt`.
   - `InterState`: computes `igstAmt = Round(taxable * igstRate / 100, 2, AwayFromZero)`, `totalGst = igstAmt`.
   - Note: `Paddy` config (`CGST 1%`, `SGST 2%`, `IGST 3%`): if IntraState → applied total is `1% + 2% = 3%` (each rounded individually!); if InterState → applied total is `IGST 3%`.
3. **Jurisdiction Confirmation / Fix:**
   - **Verified existing rule:** `TaxCalculationHelper.ExtractStateKey` checks 2-digit GSTIN state prefix first, then `LGD StateCode`, then normalized `State` name.
   - **Recommended polish (preserves confirmed GSTIN rule):** In `TaxCalculationHelper.ResolveSupplyType`, throw `PlaceOfSupply` only when `taxConfigured && (tax.CgstRatePercent + tax.SgstRatePercent + tax.IgstRatePercent) > 0m` (matching its docstring at `L9–10` so configured **0% exempt** items never fail on missing state). In `InputCatalogueService.GetCatalogueAsync`, return `SupplyType` cleanly with a boolean `PlaceOfSupplyResolved` / fallback indicator without breaking browsing if a supplier lacks state info.

---

## 8. Supplier Procurement Catalogue, Cart, Checkout & PO Integration Design

### 8.1 Target End-to-End Flow (No Duplicate GST Infrastructure)

```text
TSF Admin (/admin/catalog -> GST / Tax Rates)
  └─ Selects Commodity with clear itemKind badge [INPUT_SUPPLY: Paddy Seed (PADDY_SEED)]
  └─ Saves CGST, SGST, IGST, EffectiveFrom/To, IsActive -> PostgreSQL commodity_tax_configs
        │
        ▼
FPC Admin (/fpc/procurement/input-catalogue/manage -> InputProductFormModal)
  └─ Links Input Product "Paddy" -> Global Commodity "Paddy Seed (PADDY_SEED)"
  └─ Manage table displays Commodity name/code/itemKind + active GST status badge
        │
        ▼
Supplier Procurement Catalogue (GET /api/v1/supplier-procurement/catalogue)
  └─ InputCatalogueService resolves effective rates by product.CommodityId for IST today
  └─ Determines SupplyType (Supplier vs FPC GSTIN/State)
  └─ Returns gstConfigured, cgstRatePercent, sgstRatePercent, igstRatePercent, gstPercentage, supplyType
        │
        ▼
ProductCard & CartPanel
  └─ ProductCard shows:
       • gstConfigured === false -> "GST not configured" (warning badge)
       • gstConfigured === true && rates === 0 -> "GST 0% (Exempt)" (neutral badge)
       • gstConfigured === true -> e.g. "IGST 3%" or "CGST 1% + SGST 2%" (with full tooltip/subtitle)
  └─ Cart syncs live catalogue GST/price/availability and computes line CGST/SGST/IGST using shared tax.ts
        │
        ▼
Checkout Page (POST /api/v1/supplier-procurement/purchase-orders/preview-tax + Create)
  └─ Re-evaluates tax whenever Supplier, Receiving Store, OrderDate, or Cart lines change
  └─ CheckoutProductsTable shows GST Mode, CGST, SGST, IGST, GST %, GST Amt, Line Total
        │
        ▼
PurchaseOrderService.CreatePurchaseOrderAsync (Authoritative Backend Recalculation)
  └─ Re-queries CommodityTaxService.ResolveEffectiveRatesAsync(commodityIds, request.OrderDate)
  └─ Saves PurchaseOrder + PurchaseOrderLine historical tax snapshot (Cgst/Sgst/Igst rates & amounts, TaxableAmount, GstAmount, LineTotalAmount, HasUnconfiguredTaxWarning)
        │
        ▼
PurchaseOrderDocument (PURCHASE ORDER Receipt)
  └─ Renders saved CGST, SGST, IGST breakdown per line and in summary totals
```

---

## 9. Centralized GST Reuse Across Other FPC Features

All 3 active transaction flows share the **exact same single source of truth** (`CommodityTaxConfig` + `ICommodityTaxService` + `TaxCalculationHelper`):
1. **Flow 01 (Produce Purchase — `ProcurementService.cs`):** Already calls `ICommodityTaxService.ResolveEffectiveRatesAsync` & `TaxCalculationHelper` (`L292–335`) on `PRODUCE` commodities (like `Paddy / PADDY`). Action: upgrade `GetCommodityTaxConfigsAsync` / `CommodityTaxOptionDto` or expose `GetActiveTaxConfigsAsync` returning `CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent` so Flow 01 UI preview doesn't rely solely on combined `GstRatePercent` (`CommodityTaxService.cs:64-73`).
2. **Flow 02 (Buyer Buy Commodity — `SalesOrderService.cs`):** Uses `ICommodityTaxService.ResolveEffectiveRatesAsync` (`L118, L680`) and `TaxCalculationHelper.ComputeLineTax` (`L711`). Action: align `L118` UTC `today` to Indian business date helper, and reuse the Buyer/FPC state `ResolveSupplyType` consistently (currently `SalesOrderService.cs:715` hardcodes `SupplyType.IntraState` — should reuse `TaxCalculationHelper.ResolveSupplyType` against `buyer` vs `store`/`fpc` once Buyer state GST rules are verified).
3. **Flow 03 (Supplier Procurement — `InputCatalogueService.cs` & `PurchaseOrderService.cs`):** Uses `INPUT_SUPPLY` / `SERVICE_EQUIPMENT` commodities configured in `commodity_tax_configs`, resolved identically by `ICommodityTaxService`.

---

## 10. Exact File-by-File Changes Required

### 10.1 Backend Changes (`D:\Manoj_Space\projects\FPC Backend`)

1. **`src/Fpc.Application/Common/Dates/FinancialYearHelper.cs`**
   - **Change:** Add `GetIndianToday()` returning `DateOnly` in `Asia/Kolkata` / `India Standard Time`.
   - **Why:** Prevents `00:00–05:29 AM IST` off-by-one UTC date mismatch when resolving `EffectiveFromDate` / `EffectiveToDate`.
2. **`src/Fpc.Application/Features/SharedEngines/TaxCalculationHelper.cs`**
   - **Change:** Update `ResolveSupplyType` signature/logic (`bool requirePlaceOfSupply` or check positive rate) so configured `0%` GST items do not fail with `PlaceOfSupply` validation if origin/dest state is unset; match the method docstring.
   - **Why:** Cleanly supports configured 0% tax commodities while keeping validation intact for positive-rate supplies.
3. **`src/Fpc.Application/Features/SupplierProcurement/SupplierProcurementContractsAndDtos.cs`**
   - **Change:**
     - Extend `InputProductDto` with `string CommodityCode`, `string CommodityName`, `string CommodityItemKind`, `bool GstConfigured`, `decimal CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent` (with defaults for backward compatibility).
     - Add `PreviewPurchaseOrderTaxRequest` & `PurchaseOrderTaxPreviewDto` / `PurchaseOrderTaxPreviewLineDto` (or reuse `PurchaseOrderLineDto` shape) and interface method `IPurchaseOrderService.PreviewTaxAsync(...)`.
   - **Why:** Allows `ManageInputCataloguePage` to show linked Global Commodity + GST status and lets `PurchaseOrderCheckoutPage` preview authoritative backend tax when supplier, warehouse, or order date changes.
4. **`src/Fpc.Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs`**
   - **Change:**
     - Replace `DateOnly.FromDateTime(DateTime.UtcNow)` (`L44, L155, L261`) with `FinancialYearHelper.GetIndianToday()`.
     - In `GetCatalogueAsync` (`L69` vs `L100`): move the active-supplier requirement (`p.SupplierLinks.Any(...)`) into the `IQueryable` `WHERE` clause before `CountAsync`, so `TotalCount` matches deliverable catalogue items.
     - In `GetInputProductsAsync` (`L202–238`) and `GetInputProductDtoAsync` (`L526–549`): `.Include(p => p.Commodity)` and batch-resolve active GST via `_commodityTaxService.ResolveEffectiveRatesAsync(commodityIds, today, ct)` to populate `CommodityCode`, `CommodityName`, `CommodityItemKind`, `GstConfigured`, `CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent`.
   - **Why:** Ensures accurate pagination counts, IST effective date, and full Commodity/GST visibility in Manage Input Catalogue.
5. **`src/Fpc.Infrastructure/Features/SupplierProcurement/PurchaseOrderService.cs`**
   - **Change:**
     - Implement `PreviewTaxAsync(PreviewPurchaseOrderTaxRequest request, CancellationToken ct)` reusing the exact same `_commodityTaxService.ResolveEffectiveRatesAsync`, `TaxCalculationHelper.ResolveSupplyType`, and `TaxCalculationHelper.ComputeLineTax` pipeline as `CreatePurchaseOrderAsync` (without generating a PO number or writing to DB).
     - Extract a shared private helper `ComputeOrderLinesAndTotalsAsync(...)` used by both `PreviewTaxAsync` and `CreatePurchaseOrderAsync` so preview and persisted numbers can never diverge.
   - **Why:** Single authoritative tax calculation path for both Checkout preview and PO submission.
6. **`src/Fpc.Api/Controllers/V1/SupplierProcurementController.cs`**
   - **Change:** Add `[HttpPost("purchase-orders/preview-tax")]` with `[RequirePermission(Permissions.SupplierProcurement.Create)]` calling `_purchaseOrderService.PreviewTaxAsync`. (Remember to update `AuthorizationIntentAuditTests` total endpoint baseline when adding an endpoint!).
   - **Why:** Exposes Checkout tax preview with proper tenant + permission enforcement.
7. **`src/Fpc.Infrastructure/Features/SharedEngines/CommodityTaxService.cs` & `SalesOrderService.cs`**
   - **Change:** Replace `DateOnly.FromDateTime(DateTime.UtcNow)` (`L66` in `CommodityTaxService.cs`, `L118` in `SalesOrderService.cs`) with `FinancialYearHelper.GetIndianToday()`; in `GetActiveTaxOptionsAsync`, keep backward-compatible `CommodityTaxOptionDto` while ensuring active IST date filtering.
   - **Why:** Consistent IST effective-date behavior across all centralized GST consumers.
8. **`src/Fpc.Api/Controllers/V1/CatalogController.cs`**
   - **Change:** Remove `[ResponseCache(Duration = 300, Location = ResponseCacheLocation.Any)]` from `GetFpcBusinessCatalog` (`L39`) or set `NoStore = true` / short-lived revalidation (`ResponseCacheLocation.None, NoStore = true`), relying on backend Valkey `IDistributedCache` invalidation instead of un-invalidatable browser HTTP cache.
   - **Why:** Newly added/edited commodities immediately appear in `TaxConfigModal` and `InputProductFormModal` without waiting 5 minutes for browser cache expiry.

### 10.2 Frontend Changes (`D:\Manoj_Space\projects\FPC`)

1. **`src/shared/utils/date.ts` & `src/roles/tsf-admin/features/catalog/components/TaxConfigModal.tsx`**
   - **Change:** Export a shared `getLocalTodayIso()` in `date.ts` (reusing the logic from `supplierProcurement.utils.ts:119`), use it in `TaxConfigModal.tsx:55` instead of `new Date().toISOString().slice(0, 10)`, and display `${c.displayName} (${c.code}) — ${ITEM_KIND_LABELS[c.itemKind]}` in `TaxConfigModal` plus an optional `Item Kind` filter (`All`, `Agri-Input / Service (Flow 03)`, `Produce / Processed / Livestock (Flow 01 & 02)`). Also fetch commodities with `useGetCommoditiesPagedQuery` or ensure inactive edited commodities retain their label.
   - **Why:** Prevents selecting `Paddy (PADDY, PRODUCE)` by mistake when configuring taxes for Input Products (`PADDY_SEED, INPUT_SUPPLY`), and eliminates UTC midnight drift.
2. **`src/roles/tsf-admin/features/catalog/components/TaxConfigsTab.tsx`**
   - **Change:** Display a subtle `Badge` for `row.itemKind` in the Commodity column (using the `itemKind` field already returned by `CommodityTaxConfigDetailDto`).
   - **Why:** Makes configured tax rows unambiguous at a glance (`PRODUCE` vs `INPUT_SUPPLY`).
3. **`src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx` & `src/features/supplier-procurement/components/manage/InputProductFormModal.tsx`**
   - **Change:**
     - Display the linked Global Commodity (`commodityName (commodityCode) · itemKind`) and its resolved GST badge (`CGST + SGST / IGST` vs `GST not configured`) in `ManageInputCataloguePage` rows.
     - In `InputProductFormModal`, clearly note in the Global Commodity helper text that only active `Agri-Input / Equipment` commodities (`INPUT_SUPPLY`, `SERVICE_EQUIPMENT`) appear here and that centralized GST configured on the selected Global Commodity flows into the Purchase Catalogue automatically.
   - **Why:** Closes the visibility gap between FPC Input Products and TSF Admin's Global Commodity Tax Configuration.
4. **`src/features/supplier-procurement/types/supplierProcurement.types.ts`**
   - **Change:** Add `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType` to `CatalogueItemDto`, `CatalogueProductDetailDto`, `CartItemState`, `CartPricingLine`, and add `cgstRatePercent`, `cgstAmount`, `sgstRatePercent`, `sgstAmount`, `igstRatePercent`, `igstAmount` to `PurchaseOrderLineDto`. Extend `InputProductDto` with `commodityCode`, `commodityName`, `commodityItemKind`, `gstConfigured`, `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`. Add `PurchaseOrderTaxPreviewDto` types.
   - **Why:** Eliminates silent stripping of backend CGST/SGST/IGST fields.
5. **`src/features/supplier-procurement/utils/supplierProcurement.utils.ts` & `src/shared/utils/tax.ts`**
   - **Change:**
     - Update `computeLineAmounts` & `computeCartTotals` to call `computeLineTaxBreakdown` using real `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType`, and `gstConfigured` (instead of `gstPercentage / 2` + hardcoded `'InterState'` + `taxConfigured: true`).
     - Update `formatGstPercent` (or add `formatCatalogueGstBadge`) to render:
       - `!gstConfigured` → `'GST not configured'`
       - `gstConfigured && rates === 0` → `'GST 0% (Exempt)'`
       - `supplyType === 'IntraState'` → `` `GST ${cgst + sgst}% (CGST ${cgst}% + SGST ${sgst}%)` `` (or concise badge `'GST 3%'` + component tooltip/subtitle)
       - `supplyType === 'InterState'` → `` `IGST ${igst}%` ``
   - **Why:** Fixes cart and card tax calculations and distinguishes configured 0% from unconfigured GST.
6. **`src/features/supplier-procurement/hooks/useCart.ts`, `src/features/supplier-procurement/store/cartSlice.ts`, `src/shared/components/CartPanel.tsx`, & `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseCataloguePage.tsx`**
   - **Change:**
     - Pass `gstConfigured`, `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, and `supplyType` into `cartSlice` (`CartItemState`), and add a `syncCartItemsWithCatalogue` action (or reconcile displayed lines using latest `products` from `useGetCatalogueQuery` without adding unnecessary `useEffect`).
     - Update `CartPanelLine` / `CartPanel.tsx` to display `'GST not configured'` when `gstConfigured === false` (instead of `'GST 0%'`) and display CGST/SGST or IGST info.
   - **Why:** Prevents stale cart GST snapshots and eliminates misleading `GST 0%` labels on unconfigured items.
7. **`src/features/supplier-procurement/api/purchaseOrdersApi.ts` & `src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderCheckoutPage.tsx`**
   - **Change:**
     - Enable `refetchOnFocus: true` / `refetchOnMountOrArgChange: true` on `getCatalogue` & `getInputProducts` (`purchaseOrdersApi.ts`) and align `TAG_TYPES.Catalog` tags in `businessCatalogApi.ts` (`getCatalogTaxConfigsPaged` provides `{ type: 'Catalog', id: 'TAX_CONFIGS' }`, and `create/update/status` tax mutations invalidate `{ type: 'Catalog', id: 'TAX_CONFIGS' }`, `{ type: 'Catalog', id: 'INPUT_CATALOGUE' }` without over-invalidating `getBusinessCatalog`).
     - Add `usePreviewPurchaseOrderTaxQuery` (backed by `POST /api/v1/supplier-procurement/purchase-orders/preview-tax`) used in `PurchaseOrderCheckoutPage.tsx` whenever `effectiveSupplierId`, `effectiveStoreId`, `orderDateIso`, or `cart.items` change; pass preview lines into `CheckoutProductsTable` and `TotalsCard`.
     - Update `ReadOnlyLineTable` / `CheckoutProductsTable` to show `Supply Type` & CGST/SGST/IGST breakdown cleanly.
   - **Why:** Guarantees Checkout totals and tax components match the backend Purchase Order snapshot 100%, and refreshes stale open tabs cleanly.
8. **`src/shared/components/receipt/receipt.types.ts`, `ReceiptItemsTable.tsx`, `ReceiptTotals.tsx` & `src/features/supplier-procurement/utils/purchaseOrderReceiptModel.ts`**
   - **Change:** Add optional `taxBreakdownMeta` / separate CGST/SGST/IGST rate & amount breakdown in `ReceiptLineItemModel` (plus optional CGST/SGST/IGST summary lines in `ReceiptSummaryModel`), populated in `mapPurchaseOrderDocumentToReceipt` from `PurchaseOrderLineDto`. (Keep optional so existing receipt callers remain 100% compatible without breaking Flow 01 or Flow 02 receipts.)
   - **Why:** Displays persisted historical CGST/SGST/IGST rates and amounts on the saved Purchase Order document.

---

## 11. Database Migrations, Authorization & Tenant Isolation

- **Database Migrations Required?** **No new EF Core migration is required.** The `20261216113903_AddSeparateGstComponents` migration has already created `cgst_rate_percent`, `sgst_rate_percent`, `igst_rate_percent`, and `cgst_amount`, `sgst_amount`, `igst_amount` across `commodity_tax_configs`, `purchase_order_lines`, `purchase_voucher_lines`, and `sales_order_lines`.
- **Authorization & Tenant Isolation:**
  - `CatalogController` tax endpoints remain strictly `TSF Admin` (`Permissions.TsfAdmin.ManageFpc` + `[AllowCrossTenant]`); never grant `ManageFpc` to `FpcAdmin`.
  - `POST /api/v1/supplier-procurement/purchase-orders/preview-tax` enforces `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, `[RequirePermission(Permissions.SupplierProcurement.Create)]`, and tenant-scoped `RequireFpcId()` (PostgreSQL RLS on `suppliers`, `stores`, `input_products`, `input_product_suppliers`).
  - Update `AuthorizationIntentAuditTests` endpoint count baseline for the new `preview-tax` action.

---

## 12. Phased Implementation Checklist

- **Phase 1 — Backend Fixes (Dates, Helper, DTOs & Tax Preview)**
  - [ ] Add `FinancialYearHelper.GetIndianToday()` and apply it in `InputCatalogueService`, `CommodityTaxService`, and `SalesOrderService`.
  - [ ] Fix `TaxCalculationHelper.ResolveSupplyType` `0%` configured tax handling and extract shared `ComputeOrderLinesAndTotalsAsync` in `PurchaseOrderService` to power both `PreviewTaxAsync` and `CreatePurchaseOrderAsync`.
  - [ ] Move active supplier link check into `GetCatalogueAsync` count query; populate Commodity & GST metadata on `InputProductDto`; add `POST /api/v1/supplier-procurement/purchase-orders/preview-tax` + update `AuthorizationIntentAuditTests`.
  - [ ] Replace `ResponseCache(Duration = 300)` on `CatalogController.GetFpcBusinessCatalog` with no-store browser cache headers.
- **Phase 2 — TSF Admin & Manage Input Catalogue Clarity**
  - [ ] Add `getLocalTodayIso()` in `date.ts`; update `TaxConfigModal.tsx` with local date default, `itemKind` labels, and `Item Kind` filter; add `itemKind` badge to `TaxConfigsTab.tsx`.
  - [ ] Display linked Global Commodity (`name`, `code`, `itemKind`) and GST status in `ManageInputCataloguePage.tsx` and helper guidance in `InputProductFormModal.tsx`.
- **Phase 3 — Supplier Procurement Catalogue, Cart, Checkout & PO Document Integration**
  - [ ] Update `supplierProcurement.types.ts` with `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType` (plus line amounts).
  - [ ] Update `supplierProcurement.utils.ts`, `useCart.ts`, `cartSlice.ts`, `ProductCard.tsx`, `CartPanel.tsx`, and `PurchaseCataloguePage.tsx` to preserve and render real GST status (`GST not configured` vs `GST 0% (Exempt)` vs component rates) and sync cart rates.
  - [ ] Wire `usePreviewPurchaseOrderTaxQuery` into `PurchaseOrderCheckoutPage.tsx` & `CheckoutProductsTable.tsx`.
  - [ ] Extend `ReceiptLineItemModel` / `ReceiptTotals` / `purchaseOrderReceiptModel.ts` to show CGST/SGST/IGST breakdown on `PurchaseOrderDocument`.
  - [ ] Tighten RTK Query tags (`TAX_CONFIGS` / `INPUT_CATALOGUE`) and `refetchOnFocus` / `refetchOnMountOrArgChange` on `getCatalogue`.
- **Phase 4 — Automated Tests & Verification**
  - [ ] Add backend unit tests (`CommodityTaxServiceTests` / `SupplierProcurementTests`) covering: IST date boundary, `PADDY` (`PRODUCE`) vs `PADDY_SEED` (`INPUT_SUPPLY`) isolation, configured `0%` GST vs missing GST, `PreviewTaxAsync` parity with `CreatePurchaseOrderAsync`, IntraState vs InterState split rounding (`AwayFromZero`).
  - [ ] Add frontend unit tests (`SupplierProcurement.test.tsx`) covering: `GST not configured` vs `GST 0% (Exempt)` vs IntraState/InterState breakdown in `ProductCard`, `CartPanel`, `CheckoutProductsTable`, and `PurchaseOrderDocument`.
  - [ ] Run `dotnet test`, `npm run build`, `npx eslint`, and `npx vitest run`.

---

## 13. Manual UI & Database Verification Plan (Post-Implementation)

### Primary Flow: Paddy Seed (`INPUT_SUPPLY`) End-to-End Test
1. **Log in as TSF Admin** (`manojkr@lhsindia.com`).
2. **Open `/admin/catalog`** and switch to **`GST / Tax Rates`**.
3. **Verify existing `Paddy (PADDY) [PRODUCE]` config** (CGST 1%, SGST 2%, IGST 3%, Effective From `16-12-2026`, Active) and **create an active GST config for `Paddy Seed (PADDY_SEED) [INPUT_SUPPLY]`** (e.g., CGST 2.5%, SGST 2.5%, IGST 5%, Effective From `16-12-2026`, Active). *(Note: if the FPC business intends input Paddy products to map to `Paddy Seed`, this step configures tax on `PADDY_SEED`; alternatively, if the product was meant to map to another `INPUT_SUPPLY` commodity, configure that exact `commodity_id`.)*
4. **Verify API (`GET /api/v1/catalog/tax-configs/paged`)**: confirm the response returns HTTP 200 with `commodityId = 01a2318f-5c81-776b-a9b8-f6523b254a0a`, `commodityCode = PADDY_SEED`, `itemKind = INPUT_SUPPLY`, `isActive = true`.
5. **Verify PostgreSQL `commodity_tax_configs`**: confirm the saved row exists with matching `commodity_id`, `cgst_rate_percent`, `sgst_rate_percent`, `igst_rate_percent`, `effective_from_date`, and `is_active = true`.
6. **Log in as FPC Admin** and open **`/fpc/procurement/input-catalogue/manage`**. Confirm `"Paddy"` (`INP-2026-0002`) shows Global Commodity `Paddy Seed (PADDY_SEED)` and active GST status; ensure an active batch with available quantity > 0 exists so it can be added to cart.
7. **Open `/fpc/procurement/input-catalogue`** (`GET /api/v1/supplier-procurement/catalogue?pageNumber=1&pageSize=24`). Confirm:
   - `Paddy` returns `gstConfigured: true` and the exact `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, `supplyType` matching `PADDY_SEED` (`commodity_id = 01a2318f-5c81-776b-a9b8-f6523b254a0a`).
   - The `Paddy` product card displays the configured GST badge/rates instead of `GST not configured`.
   - Meanwhile, `Seed` (`BEE_COLONIES`) and `Smaple1` (`MUSHROOM_SPAWN`) — which have no GST config — **still show `GST not configured`**.
8. **Add `Paddy` to cart** and verify the Cart Panel shows the configured GST rate, taxable subtotal, GST amount, and total matching the resolved supply type (e.g., `IGST 5%` for Supplier `SUP-001` GSTIN `29...` → FPC GSTIN `21...`).
9. **Proceed to Checkout**, select Warehouse + Order Date (`16-12-2026`), and verify the Checkout preview table shows the exact CGST/SGST vs IGST breakdown (`Taxable = Qty × ₹20`, `GST = Round(Taxable × Rate / 100, 2, AwayFromZero)`).
10. **Submit the Purchase Order**, open the saved **`PURCHASE ORDER` document**, and verify line-level `CGST`, `SGST`, `IGST`, `Taxable Amount`, `GST Amount`, `Line Total`, and `Grand Total` (with no false unconfigured-tax warning if all ordered items are configured).
11. **Verify PostgreSQL `purchase_order_lines` & `purchase_orders`**: confirm the persisted historical snapshot (`cgst_rate_percent`, `cgst_amount`, `sgst_rate_percent`, `sgst_amount`, `igst_rate_percent`, `igst_amount`, `gst_rate_percent`, `gst_amount`, `taxable_amount`, `line_total_amount`, `has_unconfigured_tax_warning = false`).
12. **Negative & Zero-Rate Edge Cases:**
    - Also configure a test commodity with `CGST 0% / SGST 0% / IGST 0%` and verify the UI displays **`GST 0% (Exempt)`** and sets `HasUnconfiguredTaxWarning = false`.
    - Submit a PO containing an unconfigured commodity (`Seed` / `Smaple1`) and verify the UI displays **`GST not configured`**, records `0%` GST, and sets `HasUnconfiguredTaxWarning = true`.

---

## 14. Direct Answers to Questions 1–12

1. **Was the Paddy GST configuration actually saved in PostgreSQL?**  
   **Yes.** `commodity_tax_configs` row `01a27eac-1e78-73ff-8cf4-b07a7333b093` is persisted with `cgst_rate_percent = 1.00`, `sgst_rate_percent = 2.00`, `igst_rate_percent = 3.00`, `gst_rate_percent = 3.00`, `effective_from_date = 2026-12-16`, `effective_to_date = NULL`, `is_active = t`.
2. **Does it have the correct Commodity ID?**  
   It references `01a2318f-5c1e-7c0a-a85e-640bafdea4e5`, which is **`Paddy` (`code: PADDY`, `item_kind: PRODUCE`)** — the Produce commodity used by Flow 01/02, **not** `Paddy Seed` (`PADDY_SEED`, `INPUT_SUPPLY`).
3. **Does the Paddy input product reference that same Commodity ID?**  
   **No.** `input_products` row `01a27eac-ad67-7fa5-a63c-313bcdd26eef` (`Paddy`, `INP-2026-0002`) references `01a2318f-5c81-776b-a9b8-f6523b254a0a`, which is **`Paddy Seed` (`code: PADDY_SEED`, `item_kind: INPUT_SUPPLY`)** because `InputProductFormModal.tsx` restricts input products to `INPUT_SUPPLY` and `SERVICE_EQUIPMENT`.
4. **Why does `InputCatalogueService.GetCatalogueAsync` fail to resolve it?**  
   It queries `ResolveEffectiveRatesAsync` using `product.CommodityId` (`PADDY_SEED` = `...b254a0a`), whereas the only row in `commodity_tax_configs` has `commodity_id` = `PADDY` (`...dea4e5`). Because ID matching is strict, `taxByCommodity` returns empty and falls back to `ResolvedCommodityTaxDto.Unconfigured`.
5. **Does the Catalogue API return the GST configuration?**  
   No — for the mismatched ID reason above, `/api/v1/supplier-procurement/catalogue` currently returns `gstConfigured: false`, `gstPercentage: 0`, `cgstRatePercent: 0`, `sgstRatePercent: 0`, `igstRatePercent: 0` for all 3 products.
6. **Is the frontend failing to display a value that the backend already returns?**  
   For `gstConfigured` on Paddy right now, **no** — the backend itself returns `gstConfigured: false`. **However**, `supplierProcurement.types.ts` *does* fail to type and display `cgstRatePercent`, `sgstRatePercent`, `igstRatePercent`, and `supplyType` (which the backend *does* emit), `supplierProcurement.utils.ts` hardcodes `InterState` and `gstPercentage / 2`, and `CartPanel.tsx` displays `GST 0%` instead of `GST not configured`.
7. **Is there a CGST/SGST/IGST versus `GstRatePercent` mismatch?**  
   **Yes, on the Supplier Procurement frontend.** The backend entity, PostgreSQL table, `CommodityTaxService`, `InputCatalogueService`, `PurchaseOrderService`, and `TaxCalculationHelper` already store and compute separate CGST, SGST, and IGST. On the frontend, `supplierProcurement.types.ts`, `supplierProcurement.utils.ts`, `CartPanel`, `CheckoutProductsTable`, and `PurchaseOrderDocument` still flatten/split a single `gstPercentage` and hide CGST/SGST/IGST details.
8. **Is effective-date handling correct?**  
   For the observed timestamp (`2026-12-16 17:19 IST` / `11:49 UTC`), `2026-12-16 <= 2026-12-16` with `effective_to_date = NULL` evaluates cleanly (`true`), so effective-date filtering did **not** cause this failure. However, using UTC `DateTime.UtcNow` / `new Date().toISOString().slice(0, 10)` causes an off-by-one-day bug between `00:00` and `05:29 AM IST` and should be switched to IST (`Asia/Kolkata` / local calendar date).
9. **Is stale caching involved?**  
   `CommodityTaxService` does **not** cache GST configs on the backend (queries PostgreSQL directly), so backend stale cache is **not** the cause of Paddy's issue. On the frontend, `ResponseCache(Duration = 300)` on `GET /api/v1/catalog/fpc-business-activities` can delay newly created commodities appearing in `TaxConfigModal`, RTK Query tags on `TAX_CONFIGS` / `getCatalogue` lack `refetchOnFocus`, and Redux `cartSlice` keeps stale pre-refresh tax snapshots for items already in the cart.
10. **Which exact files and methods need changes?**  
    See Section 10.1 (Backend: `FinancialYearHelper.cs`, `TaxCalculationHelper.cs`, `SupplierProcurementContractsAndDtos.cs`, `InputCatalogueService.cs`, `PurchaseOrderService.cs`, `SupplierProcurementController.cs`, `CommodityTaxService.cs`, `SalesOrderService.cs`, `CatalogController.cs`, `AuthorizationIntentAuditTests.cs`) and Section 10.2 (Frontend: `date.ts`, `TaxConfigModal.tsx`, `TaxConfigsTab.tsx`, `ManageInputCataloguePage.tsx`, `InputProductFormModal.tsx`, `supplierProcurement.types.ts`, `supplierProcurement.utils.ts`, `useCart.ts`, `cartSlice.ts`, `CartPanel.tsx`, `PurchaseCataloguePage.tsx`, `purchaseOrdersApi.ts`, `PurchaseOrderCheckoutPage.tsx`, `CheckoutProductsTable.tsx`, `businessCatalogApi.ts`, `receipt.types.ts`, `ReceiptItemsTable.tsx`, `ReceiptTotals.tsx`, `purchaseOrderReceiptModel.ts`).
11. **How will GST be connected to Supplier Procurement without duplicating the centralized GST architecture?**  
    By keeping `commodity_tax_configs`, `ICommodityTaxService`, and `TaxCalculationHelper` as the sole tax master and tax engine: surfacing `itemKind` clearly in TSF Admin's `TaxConfigModal` / `TaxConfigsTab` and FPC Admin's `ManageInputCataloguePage`, exposing a shared backend `preview-tax` endpoint in `PurchaseOrderService` reusing the same `ResolveEffectiveRatesAsync` + `ComputeLineTax` helper as `CreatePurchaseOrderAsync`, and wiring the frontend DTOs/Cart/Checkout/Document components directly to those returned CGST/SGST/IGST fields and shared `src/shared/utils/tax.ts`.
12. **What exact steps will I perform manually to verify the fix?**  
    Follow the 12-step verification checklist in Section 13 (configuring GST on `Paddy Seed (PADDY_SEED)` in TSF Admin, verifying API & PostgreSQL, confirming `Paddy` resolves it in `/fpc/procurement/input-catalogue` while `Seed` and `Smaple1` still show `GST not configured`, testing Cart → Checkout → Purchase Order document → PostgreSQL snapshot, plus configured `0%` exempt vs unconfigured GST cases).
