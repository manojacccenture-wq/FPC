# FPC – Centralized GST Configuration & Reusable Tax Management Architecture (Implementation Plan)

**Document Status:** Planning Only (no source code, permissions, or database records modified)  
**First Integration Target:** Supplier Procurement → Purchase Orders (Flow 03)  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`

---

## 1. Current GST Architecture and Findings

Verified across both repositories and `fpc_management_dev`:
- `CommodityTaxConfig` (`src/Fpc.Domain/Entities/SharedFoundationEntities.cs:17–29`) already exists in `commodity_tax_configs` (`SharedFoundationConfigurations.cs:28–50`) with `0` rows locally.
- **Read-only API exists:** `GET /api/v1/procurement/tax-configs` (`ProcurementController.cs:73` → `ProcurementService.GetCommodityTaxConfigsAsync`, `L218–226`).
- **Missing:** Write APIs (`POST`/`PUT`/`PATCH`) for `CommodityTaxConfig`, a centralized tax resolution/calculation service, and a TSF Admin GST configuration UI.
- **Duplicated logic:** Four services (`ProcurementService.cs`, `SalesOrderService.cs`, `InputCatalogueService.cs`, `PurchaseOrderService.cs`) currently duplicate the exact same `CommodityTaxConfigs` date-range query and line-level tax rounding math.

---

## 2. Existing `CommodityTaxConfig` Assessment

- **Table:** `commodity_tax_configs` (`SharedFoundationConfigurations.cs:28–50`)
  - `id` (`uuid` PK)
  - `commodity_id` (`uuid` FK → `commodities.id`, `Restrict`)
  - `gst_rate_percent` (`numeric(5,2)`, CHECK `gst_rate_percent >= 0 AND gst_rate_percent <= 100`)
  - `effective_from_date` (`date`), `effective_to_date` (`date`, nullable)
  - `is_active` (`bool`), `created_at_utc`, `last_modified_at_utc`
  - Index: `ix_commodity_tax_configs_lookup` on `(commodity_id, is_active, effective_from_date)`
- **Assessment:** Sufficient for current FPC business rules (`OQ-S05` combined `GstRatePercent`, tax-exclusive, `AwayFromZero`). Zero DB migrations required. Separate CGST/SGST/IGST columns are **not** present and are out of scope unless place-of-supply/inter-state rules are explicitly requested later.

---

## 3. GST Configuration Ownership and Permission Model

- **Owner:** **TSF Admin** (`RoleType.TsfAdmin`), consistent with TSF Admin owning global `commodities` (`commodity_tax_configs` is global with no `fpc_id`).
- **Permission:** Reuse `Permissions.TsfAdmin.ManageFpc` (`"tsf:manage_fpc"`) for all write/admin endpoints on `CatalogController`, matching `CreateCommodity` and `UpdateCommodity`.
- **FPC Admin:** Read-only consumption of resolved GST rates via `GET /api/v1/procurement/tax-configs`, `GET /api/v1/supplier-procurement/catalogue`, and `GET /api/v1/sales/products` — never given `tsf:manage_fpc`.

---

## 4. Centralized GST Configuration Architecture

Centralize configuration management in **SharedEngines** + **CatalogController** (TSF Admin):
- `ICommodityTaxService` / `CommodityTaxService` handles:
  - Paged/filtered listing of `CommodityTaxConfig` joined with `Commodity` (`DisplayName`, `Code`, `ItemKind`).
  - Creating and updating `CommodityTaxConfig` with overlap validation (reject overlapping active date ranges `[EffectiveFromDate, EffectiveToDate ?? ∞]` for the same `CommodityId` with `409` / `ValidationException`), `0 <= GstRatePercent <= 100`, `EffectiveToDate >= EffectiveFromDate`.
  - Activating/deactivating configurations.
  - Writing `AuditLogs` on every mutation.

---

## 5. Centralized Tax Resolution Service Design

Add to `ICommodityTaxService`:
- `Task<IReadOnlyDictionary<Guid, decimal>> ResolveActiveTaxRatesAsync(IEnumerable<Guid> commodityIds, DateOnly effectiveDate, CancellationToken ct = default)`
- Query logic (single source of truth):
  ```csharp
  _dbContext.CommodityTaxConfigs
      .AsNoTracking()
      .Where(t => t.IsActive
                  && ids.Contains(t.CommodityId)
                  && t.EffectiveFromDate <= effectiveDate
                  && (t.EffectiveToDate == null || t.EffectiveToDate >= effectiveDate))
      .OrderByDescending(t => t.EffectiveFromDate)
      .ThenByDescending(t => t.CreatedAtUtc)
  ```
- Returns latest effective rate per `CommodityId`; missing key ⇒ unconfigured (`gstConfigured = false`, `0m` + warning flag).

---

## 6. Centralized GST Calculation Service Design

Create pure static helper `TaxCalculationHelper` in `Fpc.Application/Features/SharedEngines/TaxCalculationHelper.cs`:
- `ComputeLineTax(decimal quantity, decimal unitPrice, decimal gstRatePercent)` → `(TaxableAmount, GstAmount, LineTotalAmount)`:
  - `taxable = Math.Round(quantity * unitPrice, 2, MidpointRounding.AwayFromZero)`
  - `gst = Math.Round(taxable * gstRatePercent / 100m, 2, MidpointRounding.AwayFromZero)`
  - `lineTotal = Math.Round(taxable + gst, 2, MidpointRounding.AwayFromZero)`
- `ComputeTotals(IEnumerable<(decimal Taxable, decimal Gst, decimal Total)> lines)` → `(Subtotal, TotalGst, GrandTotal)` rounded `AwayFromZero` to 2 decimals.

---

## 7. Feature-by-Feature GST Reuse Matrix

| Feature | Current Tax Source | Current Calculation | Snapshot Fields | Reuse Plan |
|---|---|---|---|---|
| **Supplier Procurement (Flow 03)** | Direct `CommodityTaxConfigs` query in `InputCatalogueService` & `PurchaseOrderService` | Line-level `AwayFromZero` in `PurchaseOrderService` | `PurchaseOrderLine`: `GstRatePercent`, `TaxableAmount`, `GstAmount`, `LineTotalAmount` | **First target:** Replace direct query/math with `ICommodityTaxService` + `TaxCalculationHelper` |
| **Produce Purchase (Flow 01)** | Direct `CommodityTaxConfigs` query in `ProcurementService.cs` | Line-level `AwayFromZero` | `PurchaseVoucherLine`: `GstRatePercent`, `TaxableAmount`, `GstAmount`, `LineTotalAmount` | Phase 2 refactor to `ICommodityTaxService` + `TaxCalculationHelper` |
| **Buyer Buy Commodity (Flow 02)** | Direct `CommodityTaxConfigs` query in `SalesOrderService.cs` | Line-level `AwayFromZero` | `SalesOrderLine`: `GstRatePercent`, `TaxableAmount`, `GstAmount`, `LineTotalAmount` | Phase 2 refactor to `ICommodityTaxService` + `TaxCalculationHelper` |
| **FPC Stores / Partners / Farmers / Finance** | N/A | N/A | N/A | GST not applicable |

---

## 8. Supplier Procurement Integration Plan & 9. Other FPC Features

- **Supplier Procurement:** `InputCatalogueService` and `PurchaseOrderService` call `ICommodityTaxService.ResolveActiveTaxRatesAsync(...)` and `TaxCalculationHelper.ComputeLineTax(...)`. Existing `PurchaseOrder` and `PurchaseOrderLine` snapshot columns remain unchanged.
- **Produce Purchase & Buyer Buy Commodity:** `ProcurementService` and `SalesOrderService` reuse the exact same `ICommodityTaxService` + `TaxCalculationHelper` with zero API/DTO changes.

---

## 10. Frontend Component and API Design

- **Shared GST utility (`src/shared/utils/tax.ts`):** Consolidates `computeLineAmounts`, `roundMoney` (matching `AwayFromZero` intent), and `formatGstPercent` (used by `supplierProcurement.utils.ts` and future features without duplicating logic).
- **TSF Admin UI (`/admin/catalog` — `CatalogManagementPage.tsx`):**
  - Add a 3rd tab **`GST / Tax Rates`** (`activeTab === 'taxConfigs'`) alongside `Commodities` and `Business Activities`, preserving existing tabs, layout, and styles.
  - Consolidated filter state (`taxFilters: { search, isActive, page, pageSize }`) — no separate `useState` per filter, zero `useEffect`.
  - Modular modal `TaxConfigModal.tsx` + Zod schema `taxConfig.schema.ts` (using `useFpcForm`, `Modal`, `FormField`, `Select`, `Input`, `Button`) to create/edit/toggle `CommodityTaxConfig` (`Commodity`, `GstRatePercent`, `EffectiveFromDate`, `EffectiveToDate`, `IsActive`).
  - RTK Query endpoints added to `businessCatalogApi.ts`: `getCatalogTaxConfigsPaged`, `createCommodityTaxConfig`, `updateCommodityTaxConfig`, `toggleCommodityTaxConfigStatus`, invalidating `['Catalog']` + `[{ type: TAG_TYPES.Catalog, id: 'TAX_CONFIGS' }]` + `[{ type: TAG_TYPES.Catalog, id: 'INPUT_CATALOGUE' }]`.

---

## 11. Backend Service, Controller and DTO Design

New endpoints on **`CatalogController.cs`** (`[Route("api/v1/catalog")]`, class/method `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]` + `[AllowCrossTenant]`):
1. `GET /api/v1/catalog/tax-configs/paged` → `GetTaxConfigsPaged` (`PagedResult<CommodityTaxConfigDetailDto>`)
2. `POST /api/v1/catalog/tax-configs` → `CreateTaxConfig` (`UpsertCommodityTaxConfigRequest` → `CommodityTaxConfigDetailDto`)
3. `PUT /api/v1/catalog/tax-configs/{id:guid}` → `UpdateTaxConfig` (`UpsertCommodityTaxConfigRequest` → `CommodityTaxConfigDetailDto`)
4. `PATCH /api/v1/catalog/tax-configs/{id:guid}/status` → `ToggleTaxConfigStatus` (`UpdateTaxConfigStatusRequest` → `CommodityTaxConfigDetailDto`)

*(Existing `GET /api/v1/procurement/tax-configs` remains intact for backward compatibility, delegating to `ICommodityTaxService`.)*  
Update `AuthorizationIntentAuditTests.cs` expected counts (+4 endpoints, +4 Permission endpoints).

---

## 12. Database Changes

- **None (0 migrations).** `commodity_tax_configs` already has the required columns, check constraint (`0..100`), FK (`Restrict`), and lookup index (`ix_commodity_tax_configs_lookup`).

---

## 13. Effective-Date Rules & 14. Missing/Zero/Inactive Behavior

- Active config matches `IsActive == true && EffectiveFromDate <= txDate && (EffectiveToDate == null || EffectiveToDate >= txDate)`.
- Overlap check prevents creating/updating a config whose `[EffectiveFromDate, EffectiveToDate ?? 9999-12-31]` overlaps another active config for the same `CommodityId`.
- **Zero-rated (`0%`) vs Unconfigured:**
  - Configured `0%` (`IsActive = true`) → `gstConfigured = true`, displays `GST 0%`, `HasUnconfiguredTaxWarning = false`.
  - Missing / expired / inactive → `gstConfigured = false`, displays `GST not configured` warning badge, defaults calculation to `0%` with `HasUnconfiguredTaxWarning = true` (allows PO submission with warning per `OQ-S05`).

---

## 15. Authorization & Tenant-Isolation Design

- All 4 new `CatalogController` endpoints require `AuthenticatedOnly` + `Permissions.TsfAdmin.ManageFpc` (`"tsf:manage_fpc"`), rejecting `FpcAdmin` with `403`.
- Global `commodity_tax_configs` has no `fpc_id`; `PurchaseOrderService` and `InputCatalogueService` continue enforcing `RequireFpcId()` + PostgreSQL RLS on tenant tables.

---

## 16. Phased Implementation Checklist

- [ ] **Phase 1 (Backend Shared Engine):** Add `ICommodityTaxService`, `CommodityTaxService`, `TaxCalculationHelper`, and DTOs; register in DI.
- [ ] **Phase 2 (Backend API & Auth):** Add the 4 `CatalogController` tax-config endpoints with `[Authorize(AuthenticatedOnly)]` + `[RequirePermission(Permissions.TsfAdmin.ManageFpc)]`; update `AuthorizationIntentAuditTests.cs`.
- [ ] **Phase 3 (Backend Feature Reuse):** Wire `InputCatalogueService`, `PurchaseOrderService`, `ProcurementService`, `SalesOrderService` to `ICommodityTaxService` + `TaxCalculationHelper`.
- [ ] **Phase 4 (Frontend TSF Admin UI):** Add `taxConfig.schema.ts`, `TaxConfigModal.tsx`, `GST / Tax Rates` tab in `CatalogManagementPage.tsx`, RTK Query endpoints in `businessCatalogApi.ts`, and `src/shared/utils/tax.ts`.
- [ ] **Phase 5 (Verification):** Run `dotnet build`, `dotnet test`, `npm run build`, `npx eslint`, `npx vitest run`, and execute the Manual UI Test Flow below.

---

## 17. Backend & Frontend Testing Strategy

- **Backend Unit Tests:** `CommodityTaxServiceTests` (resolution by date, effective-date boundaries, overlap rejection, missing/inactive/expired configs, `AuditLog`), `TaxCalculationHelperTests` (`AwayFromZero` rounding), `PurchaseOrderService` historical snapshot immutability, `AuthorizationIntentAuditTests`, and `FpcAdmin` `403` rejection on `POST/PUT /api/v1/catalog/tax-configs`.
- **Frontend Tests:** `taxConfig.schema.ts` validation (`0..100` GST %, `EffectiveToDate >= EffectiveFromDate`), `tax.ts` calculation tests, `SupplierProcurement.test.tsx`.

---

## 18. Complete Manual UI Test Flow (Browser E2E)

### Phase 1 – Configure GST as TSF Admin
1. Log in as **TSF Admin** (`manojkr@lhsindia.com`).
2. Go to `http://localhost:5173/admin/catalog` → click **GST / Tax Rates** tab.
3. Click **Add GST Rate** → select the test `Commodity` (e.g., an `INPUT_SUPPLY` commodity linked to your test product).
4. Enter illustrative **GST Rate (%):** `5`, **Effective From:** today's date (or earlier), **Active:** checked → click **Save**.
5. Verify the row appears in the table (`5%`, `Active`) and `GET /api/v1/catalog/tax-configs/paged` returns it.

### Phase 2 – Verify Supplier Procurement Catalogue
1. Log in as **FPC Admin** (`testingflow@gmail.com`).
2. Go to `/fpc/procurement/input-catalogue/manage` and confirm an `InputProduct` is linked to that `Commodity`, has an active `Supplier` priced at `₹50/kg`, and has a `Batch` with `AvailableQuantity >= 10`.
3. Go to `/fpc/procurement/input-catalogue` → verify the product card now shows **`GST 5%`** instead of `GST not configured`.

### Phase 3 – Add to Cart and Verify GST
1. Click **Add** on the product and set quantity to **`10 kg`** (`₹50/kg`).
2. Verify cart preview: Taxable = `₹500.00`, GST (5%) = `₹25.00`, Line Total = `₹525.00`.
3. Increment/decrement quantity and verify totals recalculate live; remove/re-add and verify totals reset.

### Phase 4 – Submit Purchase Order
1. Click **Proceed to Checkout**, select the supplier, select an active Warehouse store, enter remarks, and verify checkout displays `₹500.00` + `₹25.00` = `₹525.00`.
2. Click **Confirm Purchase Order** → open the saved Purchase Order document (`PO-2026-####`) → verify line taxable `₹500.00`, GST `5%` (`₹25.00`), grand total `₹525.00`.

### Phase 5 – Verify Database Persistence (Read-Only SQL)
- Query `commodity_tax_configs`, `purchase_orders`, and `purchase_order_lines` and verify `gst_rate_percent = 5.00`, `taxable_amount = 500.00`, `gst_amount = 25.00`, `line_total_amount = 525.00`.

### Phase 6 – Verify Historical Snapshot
1. As TSF Admin on `/admin/catalog`, deactivate or end-date the `5%` config and add a `12%` config effective on a future date (or update effective rate for a new date).
2. Re-open the previously created `PO-2026-####` as FPC Admin → verify it **still** shows `5%` / `₹25.00` / `₹525.00`.

### Phase 7 – Verify Missing Config & Authorization
1. Test a product whose commodity has no config / expired config / inactive config → shows `GST not configured` and `HasUnconfiguredTaxWarning = true` on PO.
2. Verify `FpcAdmin` calling `POST /api/v1/catalog/tax-configs` receives **403 Forbidden**.

---

## 19. Risks & Unresolved Business Decisions

1. **Confirm:** Is single combined `GstRatePercent` sufficient for now (no CGST/SGST/IGST split), and should unconfigured tax continue allowing PO submission with a warning (`OQ-S05`)?
2. **Confirm:** Overlap prevention strictly rejects overlapping active date ranges for the same `CommodityId`.

---

## 20. Direct Answers to All 16 Questions

1. **What centralized GST functionality already exists?** `CommodityTaxConfig` entity/table (`commodity_tax_configs`), `GET /api/v1/procurement/tax-configs`, and line-level `AwayFromZero` snapshot columns on Flow 01/02/03.
2. **What is missing to make GST configurable?** Centralized `ICommodityTaxService` (CRUD + resolution), `TaxCalculationHelper`, `POST`/`PUT`/`PATCH` endpoints on `CatalogController`, and the TSF Admin `GST / Tax Rates` UI tab.
3. **Who should manage global GST configuration?** **TSF Admin** (`Permissions.TsfAdmin.ManageFpc`).
4. **Where should the configuration UI live?** A **`GST / Tax Rates`** tab inside TSF Admin's existing `/admin/catalog` (`CatalogManagementPage.tsx`).
5. **How will Supplier Procurement consume centralized GST?** `InputCatalogueService` & `PurchaseOrderService` call `ICommodityTaxService.ResolveActiveTaxRatesAsync` + `TaxCalculationHelper`.
6. **Which other FPC features can reuse it?** Produce Purchase (`ProcurementService`) and Buyer Buy Commodity (`SalesOrderService`).
7. **Is `CommodityTaxConfig` sufficient?** Yes, for combined `GstRatePercent` + effective dates + `IsActive` (0 DB migrations needed).
8. **Is a separate tax calculation service required?** A lightweight shared `TaxCalculationHelper` + `ICommodityTaxService` inside `SharedEngines` is recommended to eliminate 4x duplicated queries/rounding, without creating a heavy separate tax engine.
9. **How will historical GST snapshots be preserved?** `PurchaseOrderLine` (`GstRatePercent`, `TaxableAmount`, `GstAmount`, `LineTotalAmount`) and `PurchaseOrder` store immutable snapshots at creation time.
10. **How will missing/expired GST configs be handled?** `gstConfigured = false` → UI shows `GST not configured` warning; backend defaults rate to `0%` and sets `HasUnconfiguredTaxWarning = true`.
11. **Which APIs and DB changes are required?** 4 `CatalogController` endpoints (`GET paged`, `POST`, `PUT`, `PATCH status`); **0 DB changes**.
12. **What manual steps verify the feature?** Follow the 7-phase Manual UI Test Flow in Section 18 above.
