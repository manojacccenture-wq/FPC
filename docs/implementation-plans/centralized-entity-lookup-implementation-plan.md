# FPC – Centralized Server-Side Search & Lazy-Loaded Lookup Implementation Plan

**Status:** Planning & Analysis Only — Awaiting Explicit Approval  
**Date:** 2026-12-19  
**Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
**Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
**Target Entities:** Farmers, Buyers, Suppliers (extensible to future entities)  
**Primary Architectural Reference:** Existing Village infinite-scroll lookup (`VillageInfiniteSelect` + `useInfiniteSelectOptions` + `Select`)

> **Strict Gate:** No frontend code, backend code, APIs, database schemas, migrations, indexes, packages, or UI workflows have been modified during this task.

---

## 1. Executive Summary

The FPC application **already contains** reusable building blocks for server-side searchable, infinite-scroll dropdowns (`src/shared/components/Select.tsx`, `src/shared/hooks/useInfiniteSelectOptions.ts`, `src/shared/hooks/useDebouncedValue.ts`) and a centralized backend pagination/sorting pipeline (`Fpc.Application/Common/Pagination/`). However, **none of the Farmer, Buyer, or Supplier selection dropdowns use them**.

Instead, current workflows exhibit three systemic problems:

1. **Eager full-list / capped-list fetching on page mount:** Forms and filter bars call list or option endpoints immediately on mount with hard caps (`Take(50)`, `Take(200)`, `pageSize: 100`, or `pageSize: 200` silently clamped to `100` by `PaginationQuery.MaxPageSize`). Records past those caps are **unreachable** in the UI.
2. **Duplicated, non-searchable dropdowns & banners:** Farmers, Buyers, and Suppliers are rendered with plain `<Select>` or `<EntitySelect searchable={false}>`, plus separate bespoke lookup UIs (`PartnerExistingLookupBanner`, `useShareholderFarmerLookup`), with no shared infinite-scroll lookup wrapper.
3. **Missing search-optimized PostgreSQL indexes & inconsistent SQL predicates:** `farmers`, `business_partners`, `buyers`, and `suppliers` have no `pg_trgm` GIN or `LOWER(...)` / `text_pattern_ops` indexes. Several queries use `.ToLower().Contains(...)` (non-sargable full-tenant scans) and one (`PurchaseOrderService.GetEligibleSuppliersAsync`) materializes all matching link rows into C# memory before filtering/grouping.

This plan upgrades the existing `Select` + `useInfiniteSelectOptions` foundation into one **centralized, strongly typed, lazy-loaded entity lookup architecture** (UI + entity configs + RTK Query adapters + lightweight paginated backend lookup contracts), reuses the existing `PaginationQuery` / `SortProfile<T>` / `PagedResult<T>` pipeline, adds targeted tenant-safe PostgreSQL indexes (only after approval), and preserves all existing authorization, tenant isolation, RLS, and visual design conventions.

---

## 2. Existing Village Lookup Analysis

The existing Village lookup is **already partially generic**. The dropdown UI and infinite-scroll state manager live in `src/shared/`, while only the thin wrapper (`VillageInfiniteSelect.tsx`) is geography-specific.

### 2.1 File-by-File Architecture

| Layer | File | Verified Behavior |
| --- | --- | --- |
| Search & Dropdown UI | `src/shared/components/Select.tsx` (619 lines) | Portal-rendered listbox with `searchable`, `searchValue`, `onSearchChange`, `searchPlaceholder`, `onLoadMore`, `hasMore`, `isLoading`, `isLoadingMore`, `loadError`, `onRetry`, `emptyMessage`. Auto-triggers `onLoadMore()` on scroll within `48px` of bottom (lines 491–497). Local wheel/touch scroll isolation via callback ref (lines 201–269). Keyboard navigation (`ArrowDown`/`ArrowUp`/`Enter`/`Escape`/`Tab`) on trigger button (lines 354–402). Hidden native `<select>` preserves React Hook Form bindings (lines 407–433). |
| Debouncing | `src/shared/hooks/useDebouncedValue.ts` (20 lines) | Generic `setTimeout`/`clearTimeout` debounce (default `300ms`). |
| Infinite-scroll hook | `src/shared/hooks/useInfiniteSelectOptions.ts` (197 lines) | Generic over `<TScope, TItem>`. Tracks `options`, `isLoading`, `isLoadingMore`, `error`, `hasMore`, `totalCount`, `currentPage`. Uses `generationRef` to drop stale responses, `inFlightPageRef` and `loadedPagesRef` to prevent duplicate page requests, and `seenValuesRef` to deduplicate items. Exposes `loadMore`, `retry`, `reset`. |
| Geography wrapper | `src/features/locations/components/VillageInfiniteSelect.tsx` (133 lines) | Thin adapter binding `districtCode` (`scopeKey`) → `useLazyGetVillagesByDistrictQuery()` (`preferCacheValue = true`). Maps `{ code, name }` → `{ value, label }`. Supports `selectedOptionFallback` (lines 99–108) to keep a pre-selected option visible. |
| RTK Query API | `src/features/locations/api/locationsApi.ts` (48 lines) | `getVillagesByDistrict` returns `PagedResult<LgdLocationOptionDto>` and exports `useLazyGetVillagesByDistrictQuery`. |
| Endpoint builder | `src/shared/api/endpoints/locations.endpoints.ts` (20 lines) | Builds `/locations/districts/{districtCode}/villages?page=...&pageSize=...&search=...`. |
| Backend Controller | `src/Fpc.Api/Controllers/V1/LocationsController.cs` (lines 68–101) | `GET /api/v1/locations/districts/{districtCode:int}/villages` (`[AllowAnonymous]`). Binds `page`, `pageSize`, `search`, and sorting params into `PaginationQuery`. |
| Backend Service | `src/Fpc.Infrastructure/Locations/LgdLocationQueryService.cs` (lines 112–174) | `DefaultVillagePageSize = 50`, `MaxVillagePageSize = 100`. Validates `VillageSortProfile` eagerly, uses cache-versioned `ICacheService`, filters `DistrictCode`, `IsActive`, `ApprovedStateCodes`, and prefix `EF.Functions.ILike(v.NameEnglish, $"{escapedPrefix}%", "\\")`, then projects via `ToPagedResultAsync(...)` to `LgdLocationOptionDto(VillageCode, NameEnglish)`. |
| Tests | `src/features/locations/components/VillageInfiniteSelect.test.tsx` | Existing unit coverage for the Village wrapper. |

### 2.2 Gaps in the Existing Village Foundation (Why We Must Enhance, Not Blindly Copy)

1. **Auto-fetches on mount even when closed:** `useInfiniteSelectOptions.ts` lines 158–167 immediately calls `executePageFetch(..., page: 1, ...)` in `useEffect` as soon as `isScopeActive` is `true` — even if the dropdown is closed. For Farmers/Buyers/Suppliers, we must **defer fetching until the dropdown opens or the user types** (`loadTrigger: 'onOpen' | 'onSearch' | 'onMount'`).
2. **No network-level cancellation:** `generationRef` ignores stale responses in JS, but does not call `.abort()` on superseded RTK Query promises.
3. **No accessible "Load More" button fallback:** `Select.tsx` only triggers `onLoadMore` via `onScroll` (lines 491–497). Keyboard/screen-reader users or tall viewports without scrollbar overflow need an explicit **"Load more"** button when `hasMore && !isLoadingMore && !loadError`.
4. **Search input swallows arrow keys:** `Select.tsx` lines 522–524 call `e.stopPropagation()` on `ArrowDown`/`ArrowUp` inside the search `<input>`, preventing users from navigating results via keyboard while focused in the search box.
5. **Selected-label preservation relies on caller:** `Select.tsx` lines 137–139 look up `selectedOption` only inside `effectiveOptions`. If the user changes the search query and the previously selected record is absent from the new page, the trigger button loses its display text unless the wrapper retains the selected option object (or resolves it by ID for prefilled forms/drafts).
6. **Error message extraction bug:** `useInfiniteSelectOptions.ts` lines 128–131 check `err instanceof Error`, whereas RTK Query `.unwrap()` rejects with a `FetchBaseQueryError` object (`{ status, data }`), causing generic fallback text instead of the real API error message. Should reuse `resolveErrorMessage` from `src/shared/forms/apiErrors.ts`.
7. **Single-line option rendering only:** `SelectOption` only supports `{ value, label, disabled }`. Entity lookups benefit from optional `description` (code/village/category/state) and `badge` (status/type) without breaking existing `Select` consumers.
8. **No `minSearchLength` option:** `useInfiniteSelectOptions` always queries even for 0 or 1 characters. Some workflows (like Partner dedupe lookup) want a `minSearchLength` (e.g., `2`).
9. **Non-searchable `EntitySelect.tsx`:** `src/shared/components/EntitySelect.tsx` (52 lines) currently wraps `Select` with `searchable={false}` and accepts only a preloaded `options` array.
10. **Village B-tree index note:** `ix_lgd_villages_district_active_name_code` is a plain B-tree index on `(district_code, is_active, name_english, village_code)` without `text_pattern_ops` or `pg_trgm` — `ILIKE 'prefix%'` still benefits from `district_code + is_active` narrowing but is not index-accelerated for case-insensitive pattern matching.

### 2.3 What Can Be Reused Directly

- `src/shared/components/Select.tsx` (enhanced, backward-compatible)
- `src/shared/hooks/useDebouncedValue.ts` (reused as-is)
- `src/shared/hooks/useInfiniteSelectOptions.ts` (enhanced with `loadTrigger`, `minSearchLength`, `abort()`, `resolveErrorMessage`, and non-breaking defaults so `VillageInfiniteSelect` keeps working identically)
- `src/shared/types/pagination.types.ts` (`PagedResult<T>`, `PaginationParams`)
- `src/shared/forms/apiErrors.ts` (`resolveErrorMessage`)
- Backend `Fpc.Application/Common/Pagination/` (`PaginationQuery`, `ISortableQuery`, `SortProfile<T>`, `QueryablePaginationExtensions`, `QueryableSortingExtensions`)

---

## 3. Complete Farmer Lookup Analysis

### 3.1 Summary

- **Directory listing (`FarmersPage.tsx`)** is already server-side paginated via `GET /api/v1/farmers` (`PagedResult<FarmerDto>`), though search input is **not debounced**.
- **All workflow selectors** either call `GET /api/v1/procurement/eligible-farmers` (hard `.Take(50)`, **no pagination**) or `GET /api/v1/farmers?pageNumber=1&pageSize=100` (hard cap `100`, eager load on mount) into non-searchable `<Select>` components.
- **Authorization trap discovered:** `FarmerService.EnsureFpcAdminOnly()` (`FarmerService.cs:210–217`) rejects all non-`FpcAdmin` roles from `GET /api/v1/farmers`, even though procurement workflows only require `procurement:view` (`ProcurementController.cs:55`). Therefore, procurement/farmer-order selectors **must not** switch to `GET /api/v1/farmers`; they must use an upgraded paginated `/api/v1/procurement/eligible-farmers` endpoint (or dedicated lookup endpoint aligned with the caller's permission policy).

### 3.2 Existing Farmer Lookup / Selection Patterns

1. **Eligible farmer selector** (`ProducePurchasePage.tsx`, `FarmerPurchaseReviewPage.tsx`, `FarmerPurchaseHistoryPage.tsx`): eagerly loads up to 50 farmers into a non-searchable `<Select>`. Farmers #51+ are invisible.
2. **Survey creation modal** (`useCreateSurveyModal.ts` → `CreateSurveyDraftModal.tsx`): eagerly loads `pageNumber: 1, pageSize: 100` full `FarmerDto` objects when the Surveys directory loads (even before opening the modal!) into a non-searchable `<Select>`.
3. **Shareholder farmer-code lookup** (`useShareholderFarmerLookup.ts` → `ShareholderPersonalStepForm.tsx`): manual code input + Lookup button calling `useLazyGetFarmersPagedQuery({ search: code, pageSize: 5 })` on click, then prefilling via `useLazyGetPersonPrefillQuery` and `useLazyGetPersonBankAccountsQuery`. Already lazy and server-side, though it only matches one exact code instead of letting users search/browse by name.
4. **Farmer Identity Resolution** (`useFarmerIdentityResolution.ts` → `IdentityLookupBanner.tsx`): person-dedupe workflow inside Farmer creation wizard (different purpose — person identity matching, not selecting an existing Farmer record; keep separate).

---

## 4. Complete Buyer Lookup Analysis

### 4.1 Summary

- **Directory listing (`BuyersPage.tsx`)** is already server-side paginated via `GET /api/v1/buyers` (`PagedResult<BuyerListItemDto>`) with debounced search via `usePartnerFilters` (`300ms`).
- **Sales Order entry (`EnterProduceSalePage.tsx` → `SalesOrderDetailsCard.tsx`)** calls `GET /api/v1/sales/buyers/options` with **no search parameter** on mount. Backend hard-caps at `.Take(200)` with **no pagination**. Buyers #201+ are unreachable.
- **Buyer creation dedupe banner (`BuyerFormPage.tsx` → `PartnerExistingLookupBanner.tsx`)** calls `GET /api/v1/business-partners/lookup?search=...` when `search.trim().length >= 2` (debounced `300ms`). Backend hard-caps at `.Take(15)` with no pagination/Load More.

### 4.2 Duplicate & Inconsistent Behavior

- `SalesOrderService.GetBuyerOptionsAsync` (`SalesOrderService.cs:65–95`) duplicates buyer querying outside `BusinessPartnerService`, uses `.ToLower().Contains(term)` on `BusinessName` and `BuyerCode` only, unnecessarily calls `.Include(b => b.BusinessPartner)` alongside `.Select(...)`, and returns an unpaginated list capped at `200`.
- `SalesOrderDetailsCard.tsx` renders a plain non-searchable `<Select>`, even though `salesApi.ts` already accepts `{ search?: string }` on `getSalesBuyerOptions`.

---

## 5. Complete Supplier Lookup Analysis

### 5.1 Summary

- **Directory listing (`SuppliersPage.tsx`)** is already server-side paginated via `GET /api/v1/suppliers` (`PagedResult<SupplierListItemDto>`) with debounced search via `usePartnerFilters` (`300ms`).
- **Purchase Orders filter bar (`PurchaseOrdersPage.tsx`)** calls `useGetSuppliersQuery({ status: 'Active', pageNumber: 1, pageSize: 100, sortBy: 'businessName', sortDirection: 'asc' })` eagerly on mount into a non-searchable `<EntitySelect>`. Suppliers #101+ cannot be filtered.
- **Link Supplier Modal (`LinkSupplierModal.tsx`)** calls `useGetSuppliersQuery({ pageNumber: 1, pageSize: 200, status: 'Active' })` eagerly into a non-searchable `<Select>`. **Active bug:** `PaginationQuery.MaxPageSize` is `100` (`PaginationQuery.cs:31`), so `pageSize: 200` is silently clamped to `100`! Suppliers #101+ cannot be linked to input products.
- **PO Checkout (`PurchaseOrderCheckoutPage.tsx`)** calls `POST /api/v1/supplier-procurement/purchase-orders/eligible-suppliers` with `productIds[]` into a non-searchable `<EntitySelect>`. Backend (`PurchaseOrderService.cs:69–134`) loads **all** matching `InputProductSuppliers` rows with `.Include(l => l.Supplier).ThenInclude(s => s.BusinessPartner)` into memory via `.ToListAsync(ct)` (line 105), then groups and filters in C# with no search or pagination.
- **Supplier creation dedupe banner (`SupplierFormPage.tsx` → `PartnerExistingLookupBanner.tsx`)** duplicates `BuyerFormPage.tsx` logic using `GET /api/v1/business-partners/lookup` (capped at `.Take(15)`).

---

## 6. All Frontend Usage Locations (Exhaustive Audit)

| Entity | Component / Page & File Path | Current Data-Fetching Hook | API Endpoint | Loads All / Cap? | Paginated? | Search Mode | Selection Storage | Can Reuse Centralized Lookup? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Farmer | `FarmersPage.tsx` (`src/roles/fpc-admin/features/farmers/pages/FarmersPage.tsx:32`) | `useGetFarmersPagedQuery` | `GET /api/v1/farmers` | No (page `10`) | Yes | Server (not debounced) | N/A (table) | Keep table; add `useDebouncedValue` |
| Farmer | `FarmerFinancePage.tsx` (`src/features/procurement/pages/FarmerFinancePage.tsx:74`) | `useGetFarmerDetailByIdQuery` | `GET /api/v1/farmers/{id}/details` | Single record | N/A | N/A (route param) | URL `:farmerId` | N/A *(Note: vouchers query at line 80 uses `pageSize: 100`)* |
| Farmer | `FarmerAcknowledgementPage.tsx` (`src/roles/fpc-admin/features/farmers/pages/FarmerAcknowledgementPage.tsx:6`) | `useGetFarmerDetailByIdQuery` | `GET /api/v1/farmers/{id}/details` | Single record | N/A | N/A (route param) | URL `:id` | N/A |
| Farmer | `ProducePurchasePage.tsx` + `ProducePurchaseEntryStep.tsx` (`src/features/procurement/pages/ProducePurchasePage.tsx:56`) | `useGetEligibleFarmersQuery` | `GET /api/v1/procurement/eligible-farmers` | **Yes — cap `50` on mount** | **No** | None (`<Select>`) | `draft.farmerId` (string) | **Yes — migrate to FarmerLookup** |
| Farmer | `FarmerPurchaseReviewPage.tsx` + `IssueDetailsCard.tsx` (`src/roles/fpc-admin/features/farmer-purchases/pages/FarmerPurchaseReviewPage.tsx:37`) | `useGetEligibleFarmersQuery` | `GET /api/v1/procurement/eligible-farmers` | **Yes — cap `50` on mount** | **No** | None (`<Select>`) | `form.farmerId` (string) | **Yes — migrate to FarmerLookup** |
| Farmer | `FarmerPurchaseHistoryPage.tsx` (`src/roles/fpc-admin/features/farmer-purchases/pages/FarmerPurchaseHistoryPage.tsx:53`) | `useGetEligibleFarmersQuery` | `GET /api/v1/procurement/eligible-farmers` | **Yes — cap `50` on mount** | **No** | None (`<Select>`) | `filters.farmerId` (string) | **Yes — migrate to FarmerLookup** *(also debounce `filters.search`)* |
| Farmer | `useCreateSurveyModal.ts` + `CreateSurveyDraftModal.tsx` (`src/features/farmer-surveys/hooks/useCreateSurveyModal.ts:40`) | `useGetFarmersPagedQuery({ pageNumber: 1, pageSize: 100 })` | `GET /api/v1/farmers` | **Yes — cap `100` on mount** | **No (fixed page 1)** | None (`<Select>`) | `modalState.selectedFarmerId` | **Yes — migrate to FarmerLookup** |
| Farmer | `useShareholderFarmerLookup.ts` + `ShareholderPersonalStepForm.tsx` (`src/features/shareholders/hooks/useShareholderFarmerLookup.ts:19`) | `useLazyGetFarmersPagedQuery({ search: code, pageSize: 5 })` | `GET /api/v1/farmers` | No (top `5` on click) | No (top 5) | Server on button click | `farmerId` + `personId` + `farmerMemberCode` | Optional Phase 5 upgrade to name/code lookup + keep prefill chain |
| Buyer | `BuyersPage.tsx` (`src/roles/fpc-admin/features/business-partners/pages/BuyersPage.tsx:41`) | `useGetBuyersQuery` | `GET /api/v1/buyers` | No (page `10`) | Yes | Server (debounced `300ms`) | N/A (table) | Keep table |
| Buyer | `BuyerProfilePage.tsx` (`src/roles/fpc-admin/features/business-partners/pages/BuyerProfilePage.tsx:95`) | `useGetBuyerByIdQuery` | `GET /api/v1/buyers/{id}` | Single record | N/A | N/A | URL `:buyerId` | N/A |
| Buyer | `EnterProduceSalePage.tsx` + `SalesOrderDetailsCard.tsx` (`src/features/sales/pages/EnterProduceSalePage.tsx:84`) | `useGetSalesBuyerOptionsQuery` | `GET /api/v1/sales/buyers/options` | **Yes — cap `200` on mount** | **No** | None (`<Select>`) | `header.buyerId` (string) | **Yes — migrate to BuyerLookup** *(keep `creditLimit`/`paymentTermsDays` metadata for warning banner!)* |
| Buyer | `BuyerFormPage.tsx` + `PartnerExistingLookupBanner.tsx` (`src/roles/fpc-admin/features/business-partners/pages/BuyerFormPage.tsx:43`) | `useLookupBusinessPartnersQuery` | `GET /api/v1/business-partners/lookup` | **Cap `15`** | **No** | Server (`minLen: 2`, `300ms`) | `linkedPartner` (`PartnerLookupDto`) | Optional Phase 5 upgrade (`Load More` support) |
| Supplier | `SuppliersPage.tsx` (`src/roles/fpc-admin/features/business-partners/pages/SuppliersPage.tsx:41`) | `useGetSuppliersQuery` | `GET /api/v1/suppliers` | No (page `10`) | Yes | Server (debounced `300ms`) | N/A (table) | Keep table |
| Supplier | `SupplierProfilePage.tsx` (`src/roles/fpc-admin/features/business-partners/pages/SupplierProfilePage.tsx:61`) | `useGetSupplierByIdQuery` | `GET /api/v1/suppliers/{id}` | Single record | N/A | N/A | URL `:supplierId` | N/A |
| Supplier | `PurchaseOrdersPage.tsx` (`src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrdersPage.tsx:60`) | `useGetSuppliersQuery({ status: 'Active', pageNumber: 1, pageSize: 100 })` | `GET /api/v1/suppliers` | **Yes — cap `100` on mount** | **No (fixed page 1)** | None (`<EntitySelect>`) | `filters.supplierId` | **Yes — migrate to SupplierLookup** |
| Supplier | `LinkSupplierModal.tsx` (`src/features/supplier-procurement/components/manage/LinkSupplierModal.tsx:43`) | `useGetSuppliersQuery({ pageNumber: 1, pageSize: 200, status: 'Active' })` | `GET /api/v1/suppliers` | **Yes — silently clamped to `100`** | **No (fixed page 1)** | None (`<Select>`) | RHF `supplierId` | **Yes — migrate to SupplierLookup** |
| Supplier | `PurchaseOrderCheckoutPage.tsx` (`src/roles/fpc-admin/features/supplier-procurement/pages/PurchaseOrderCheckoutPage.tsx:74`) | `useGetEligibleSuppliersQuery` | `POST /api/v1/supplier-procurement/purchase-orders/eligible-suppliers` | **Yes — loads all matching links** | **No** | None (`<EntitySelect>`) | RHF `supplierId` | **Yes — migrate to SupplierLookup (eligible scope)** |
| Supplier | `SupplierFormPage.tsx` + `PartnerExistingLookupBanner.tsx` (`src/roles/fpc-admin/features/business-partners/pages/SupplierFormPage.tsx:47`) | `useLookupBusinessPartnersQuery` | `GET /api/v1/business-partners/lookup` | **Cap `15`** | **No** | Server (`minLen: 2`, `300ms`) | `linkedPartner` (`PartnerLookupDto`) | Optional Phase 5 upgrade (`Load More` support) |

### 6.1 Duplicate Lookup Implementations Identified

1. `PartnerExistingLookupBanner.tsx` + duplicated `lookupSearch`/`linkedPartner`/`useDebouncedValue`/`useLookupBusinessPartnersQuery` wiring in both `BuyerFormPage.tsx` and `SupplierFormPage.tsx`.
2. Three separate farmer dropdown mappings (`ProducePurchaseEntryStep.tsx`, `FarmerPurchaseReviewPage.tsx`, `FarmerPurchaseHistoryPage.tsx`) all consuming `useGetEligibleFarmersQuery` plus a fourth (`CreateSurveyDraftModal.tsx`) consuming `useGetFarmersPagedQuery`.
3. Two separate supplier dropdown mappings (`PurchaseOrdersPage.tsx` with `EntitySelect`, `LinkSupplierModal.tsx` with `Select`) plus a third (`PurchaseOrderCheckoutPage.tsx` with `EntitySelect` over eligible suppliers).
4. `SalesOrderDetailsCard.tsx` duplicating buyer dropdown mapping over `SalesBuyerOptionDto`.

---

## 7. All Backend Endpoints (Verified Inventory)

| Endpoint | Controller & Action | Service Method | Auth / Tenant / RLS | Current Paging & Search | Issue / Gap |
| --- | --- | --- | --- | --- | --- |
| `GET /api/v1/locations/districts/{districtCode}/villages` | `LocationsController.GetVillagesByDistrict` (lines 68–101) | `LgdLocationQueryService.GetVillagesByDistrictAsync` (lines 112–174) | `[AllowAnonymous]`, global LGD data | `PagedResult`, `ILike prefix%`, `Default 50 / Max 100`, `VillageSortProfile` | Reference pattern (note: B-tree lacks `text_pattern_ops`) |
| `GET /api/v1/farmers` | `FarmersController.GetFarmers` (lines 39–62) | `FarmerService.GetFarmersPagedAsync` (lines 32–80, 105–157) | `[RequirePermission(Permissions.Farmer.View)]` + **`EnsureFpcAdminOnly()`** + EF global filter + RLS | `PagedResult<FarmerDto>`, `ILike '%term%'` on `FullName`, `MemberCode`, `Village`, `FarmerSortProfile` | Returns heavy `FarmerDto` (14 fields incl. Aadhaar/land/syncVersion); `ILike` missing `ESCAPE '\\'`; `EnsureFpcAdminOnly()` blocks non-FpcAdmin roles |
| `GET /api/v1/procurement/eligible-farmers` | `ProcurementController.GetEligibleFarmers` (lines 54–62) | `ProcurementService.GetEligibleFarmersAsync` (lines 199–219) | `[RequirePermission(Permissions.Procurement.View)]`, `ResolveTenantForWrite()` + RLS | **Unpaginated `IReadOnlyList`**, `.Take(50)`, `.ToLower().Contains` on `FullName`, `MemberCode` | Hard cap `50`; no `PagedResult`; no `hasNextPage`; doesn't search `Village`; non-sargable `LOWER() LIKE` |
| `GET /api/v1/buyers` | `BuyersController.GetBuyers` (lines 25–34) | `BusinessPartnerService.GetBuyersAsync` (lines 161–228) | `[RequirePermission(Permissions.Buyer.View)]` + `[AllowCrossTenant]` + `ResolveScopeFpcIdForRead` + RLS | `PagedResult<BuyerListItemDto>`, `.ToLower().Contains` on `BuyerCode`, `BusinessName`, `Gstin`, `ContactPerson`, `MobileNumber` | Heavy DTO (bank subquery + roles subquery); non-sargable `.ToLower().Contains` |
| `GET /api/v1/sales/buyers/options` | `SalesOrdersController.GetBuyerOptions` (lines 21–30) | `SalesOrderService.GetBuyerOptionsAsync` (lines 65–95) | `[RequirePermission(Permissions.Sales.View)]` + `[AllowCrossTenant]` + `RequireFpcId()` + RLS | **Unpaginated `IReadOnlyList`**, `.Take(200)`, `.ToLower().Contains` on `BusinessName`, `BuyerCode` | Hard cap `200`; no `PagedResult`; unnecessary `.Include`; duplicates buyer querying |
| `GET /api/v1/suppliers` | `SuppliersController.GetSuppliers` (lines 22–31) | `BusinessPartnerService.GetSuppliersAsync` (lines 272–335) | `[RequirePermission(Permissions.Supplier.View)]` + `[AllowCrossTenant]` + `ResolveScopeFpcIdForRead` + RLS | `PagedResult<SupplierListItemDto>`, `.ToLower().Contains` on `SupplierCode`, `BusinessName`, `Gstin`, `ContactPerson`, `MobileNumber` | Heavy DTO (bank subquery + roles subquery); non-sargable `.ToLower().Contains` |
| `POST /api/v1/supplier-procurement/purchase-orders/eligible-suppliers` | `SupplierProcurementController.GetEligibleSuppliers` (lines 69–77) | `PurchaseOrderService.GetEligibleSuppliersAsync` (lines 69–134) | `[RequirePermission(Permissions.SupplierProcurement.View)]`, `RequireFpcId()` + RLS | **Unpaginated, no search**, `.ToListAsync()` loads all matching `InputProductSuppliers` into memory | Full-set materialization in C#; no search/paging |
| `GET /api/v1/business-partners/lookup` | `BusinessPartnersController.Lookup` (lines 24–35) | `BusinessPartnerService.LookupPartnersAsync` (lines 40–103) | `[RequirePermission(Permissions.BusinessPartner.View)]` + `[AllowCrossTenant]` + RLS | **Unpaginated `IReadOnlyList`**, `.Take(15)`, `.ToLower().Contains` on `BusinessName`, `Gstin`, `Pan`, `PartnerCode` | Hard cap `15`; no pagination/Load More; non-sargable `LOWER() LIKE` |

---

## 8. Existing Pagination Infrastructure (Must Reuse)

The backend already provides a complete, standardized pagination and sorting pipeline in `Fpc.Application/Common/Pagination/`:

- **`PaginationQuery.cs` (59 lines):** `PageNumber` (default `1`), `PageSize` (default `10`, **hard max `100`**), `SortBy`, `SortDirection`, `SortDescending`, `ThenBy`, `ThenDirection`. Implements `ISortableQuery`.
- **`SortProfile.cs` + `QueryableSortingExtensions.cs` (33 lines):** Whitelisted SQL sorting with deterministic tie-breakers. Invalid `sortBy`/`sortDirection` returns HTTP `400` consistently.
- **`QueryablePaginationExtensions.cs` (169 lines):** `ToPagedResultAsync(sortQuery, sortProfile, pageNumber, pageSize, selector, cancellationToken)` executes:
  1. Eager sort validation (even when count is `0`)
  2. `COUNT(*)` without `ORDER BY`
  3. Fast exit with `PagedResult<T>.Empty(...)` if `totalCount == 0`
  4. `ApplySort` → `Skip` → `Take` → SQL projection `Select(selector)` → `ToListAsync`
- **`PagedResult<T>`** (shared contract with frontend `src/shared/types/pagination.types.ts`): `items`, `totalCount`, `pageNumber`, `pageSize`, `totalPages`, `hasPreviousPage`, `hasNextPage`, `firstItemIndex`, `lastItemIndex`.

**Do NOT create a parallel pagination model.** All lookup endpoints must return `ApiResponse<PagedResult<TLookupDto>>` and accept `PaginationQuery` (or filter DTOs extending `PaginationQuery`).

---

## 9. Database Schema & Index Analysis

### 9.1 Verified Tables, Columns & Searchable Fields

#### A. `farmers` (`FarmerConfiguration.cs`)
- **Tenant & Soft-delete:** `fpc_id` (`uuid`), `is_deleted` (`bool`), `status` (`ApprovalStatus`), `is_active` (`bool`).
- **Searchable fields:**
  - `full_name` (`varchar(200)`, required) — **primary**
  - `member_code` (`varchar(50)`, required, unique active per FPC) — **primary**
  - `village` (`varchar(100)`, required) — **secondary**
  - `mobile_number` (`varchar(20)`, required) — **permission-gated** (note: directory `FarmerDto` masks mobile; do NOT expose raw mobile in lookup DTO; evaluate exact-match/suffix search only under authorized permissions — see Section 22)
- **Existing indexes:**
  - `ix_farmers_fpc_id_member_code` (UNIQUE on `(fpc_id, member_code) WHERE is_deleted = false`)
  - `uq_farmers_fpc_person_active` (UNIQUE on `(fpc_id, person_id) WHERE person_id IS NOT NULL AND is_deleted = false`)
  - `ix_farmers_fpc_id_sync_version` on `(fpc_id, sync_version)`
  - `ix_farmers_fpc_id_status` on `(fpc_id, status)`
  - `ix_farmers_lgd_codes` on `(state_code, district_code)`
- **RLS:** `ENABLE` + `FORCE ROW LEVEL SECURITY` (`20261127115038_HardenSecurityRlsAndFpcPersons.cs:194–209`).

#### B. `business_partners` (`BusinessPartnerConfiguration.cs`)
- **Tenant & Soft-delete:** `fpc_id` (`uuid`), `is_deleted` (`bool`), `status` (`'Active' | 'Inactive'`).
- **Searchable fields:**
  - `business_name` (`varchar(200)`, required) — **primary**
  - `partner_code` (`varchar(30)`, required) — **secondary**
  - `gstin` (`varchar(15)`, required) — **secondary**
  - `pan` (`varchar(10)`, required) — **secondary (partner lookup only)**
  - `contact_person` (`varchar(150)`, required) — **secondary**
  - `mobile_number` (`varchar(16)`, required) — **permission-gated** (masked in DTO)
  - `district`, `state` (`varchar(100)`) — display metadata
- **Existing indexes:**
  - `ux_business_partners_fpc_code` (UNIQUE on `(fpc_id, partner_code) WHERE is_deleted = false`)
  - `ux_business_partners_fpc_gstin` (UNIQUE on `(fpc_id, gstin) WHERE is_deleted = false`)
  - `ux_business_partners_fpc_pan` (UNIQUE on `(fpc_id, pan) WHERE is_deleted = false`)
  - `ix_business_partners_fpc_name` (B-tree on `(fpc_id, business_name)`)
  - `ix_business_partners_fpc_status` on `(fpc_id, status) WHERE is_deleted = false`
- **RLS:** `ENABLE` + `FORCE ROW LEVEL SECURITY` (`20261209070022_AddBusinessPartnerBuyerSupplierTables.cs:379–405`).

#### C. `buyers` (`BuyerConfiguration.cs`)
- **Tenant & Soft-delete:** `fpc_id`, `business_partner_id`, `is_deleted`, `status` (`'Active' | 'Inactive'`).
- **Searchable / filterable fields:**
  - `buyer_code` (`varchar(30)`, required) — **primary**
  - `buyer_type` (`varchar(50)`, required) — optional filter
  - Joined `business_partners.business_name`, `contact_person`, `gstin`, `district`, `state`
- **Display / business metadata needed by Sales:** `credit_limit` (`numeric(14,2)`), `payment_terms_days` (`int`), `status`.
- **Existing indexes:**
  - `ux_buyers_fpc_partner` (UNIQUE `(fpc_id, business_partner_id) WHERE is_deleted = false`)
  - `ux_buyers_fpc_code` (UNIQUE `(fpc_id, buyer_code) WHERE is_deleted = false`)
  - `ix_buyers_fpc_type_status` on `(fpc_id, buyer_type, status) WHERE is_deleted = false`
- **RLS:** `ENABLE` + `FORCE ROW LEVEL SECURITY`.

#### D. `suppliers` (`SupplierConfiguration.cs`)
- **Tenant & Soft-delete:** `fpc_id`, `business_partner_id`, `is_deleted`, `status` (`'Active' | 'Inactive'`).
- **Searchable / filterable fields:**
  - `supplier_code` (`varchar(30)`, required) — **primary**
  - `supplier_category` (`varchar(50)`, required) — **searchable & optional filter**
  - Joined `business_partners.business_name`, `contact_person`, `gstin`, `district`, `state`
- **Existing indexes:**
  - `ux_suppliers_fpc_partner` (UNIQUE `(fpc_id, business_partner_id) WHERE is_deleted = false`)
  - `ux_suppliers_fpc_code` (UNIQUE `(fpc_id, supplier_code) WHERE is_deleted = false`)
  - `ix_suppliers_fpc_cat_status` on `(fpc_id, supplier_category, status) WHERE is_deleted = false`
- **RLS:** `ENABLE` + `FORCE ROW LEVEL SECURITY`.

#### E. `lgd_villages` (Reference Comparison)
- `ix_lgd_villages_district_active_name_code` on `(district_code, is_active, name_english, village_code)`
- `uq_lgd_villages_hierarchy` on `(state_code, district_code, village_code)`
- **Gap found:** Zero `pg_trgm` / `gin_trgm_ops` / `text_pattern_ops` indexes anywhere in `src/Fpc.Infrastructure/Migrations/`.

### 9.2 Recommended Targeted Indexes (Add Only in Implementation Phase After `EXPLAIN ANALYZE`)

Because all entity lookups use case-insensitive **substring** (`ILIKE '%term%'`) matching across name/code/secondary columns inside an `fpc_id` tenant:

```sql
-- Enable trigram extension once (safe if already installed)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Farmers: eligible ordering + trigram search across name, code, village
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_farmers_fpc_eligible_name
  ON farmers (fpc_id, lower(full_name), id)
  WHERE is_deleted = false AND status = 'Approved' AND is_active = true;

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_farmers_search_trgm
  ON farmers USING gin (
    (full_name || ' ' || member_code || ' ' || village) gin_trgm_ops
  )
  WHERE is_deleted = false;

-- Business Partners: trigram search across business_name, partner_code, gstin, contact_person
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_business_partners_search_trgm
  ON business_partners USING gin (
    (business_name || ' ' || partner_code || ' ' || gstin || ' ' || contact_person) gin_trgm_ops
  )
  WHERE is_deleted = false;

-- Buyers & Suppliers: active code/status lookup & ordering
CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_buyers_fpc_active_code
  ON buyers (fpc_id, buyer_code)
  WHERE is_deleted = false AND status = 'Active';

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_suppliers_fpc_active_code
  ON suppliers (fpc_id, supplier_code)
  WHERE is_deleted = false AND status = 'Active';
```

> **Note:** Verify `pg_trgm` availability on target PostgreSQL and confirm with `EXPLAIN (ANALYZE, BUFFERS)` before adopting. Do **not** include `mobile_number` in a concatenated trigram index if mobile search is restricted or if PII minimization requires keeping it out of shared search indexes. If mobile search is kept, use exact/prefix equality on a dedicated conditional index or tenant-narrowed predicate. No duplicate columns are added.

> **Important EF Core Note:** For PostgreSQL to use the GIN expression index `(full_name || ' ' || member_code || ' ' || village)`, either match the exact expression via `EF.Functions.ILike(f.FullName + " " + f.MemberCode + " " + f.Village, pattern, "\\")` OR create separate per-column GIN trigram indexes (`full_name`, `member_code`, `village`) if queries use `||` OR predicates (PostgreSQL BitmapOr). Benchmark both with `EXPLAIN ANALYZE` during implementation — separate per-column GIN indexes often match cleaner EF Core LINQ (`ILike(col, term, "\\")`).

---

## 10. Current Performance Issues

1. **Unnecessary network payloads on page load:** Opening `ProducePurchasePage`, `FarmerPurchaseReviewPage`, `FarmerPurchaseHistoryPage`, `FarmerSurveysPage`, `EnterProduceSalePage`, `PurchaseOrdersPage`, or `LinkSupplierModal` immediately fetches up to 50–200 records before the user interacts with the selector.
2. **Silent data truncation (Functional Bug!):**
   - `eligible-farmers` drops farmers **#51+**.
   - `sales/buyers/options` drops buyers **#201+**.
   - `LinkSupplierModal` requests `pageSize: 200` which `PaginationQuery` clamps to **100**, silently dropping suppliers **#101+**.
   - `PurchaseOrdersPage` and `useCreateSurveyModal` cap at **100**.
   - `business-partners/lookup` drops matches **#16+**.
3. **Over-fetching heavy DTOs:** `useCreateSurveyModal`, `PurchaseOrdersPage`, and `LinkSupplierModal` fetch full directory DTOs (including bank account masks, roles, land acres, Aadhaar masks, timestamps) just to populate a `<label>` in a dropdown!
4. **In-memory materialization:** `PurchaseOrderService.GetEligibleSuppliersAsync` fetches all `InputProductSuppliers` + `Supplier` + `BusinessPartner` rows into C# memory (`ToListAsync`) before grouping/filtering.
5. **Non-sargable `LOWER() LIKE '%...%'` queries:** Multiple services use `.ToLower().Contains(term)` instead of escaped `EF.Functions.ILike(col, $"%{escaped}%", "\\")`.
6. **Missing search debouncing:** `FarmersPage.tsx` and `FarmerPurchaseHistoryPage.tsx` fire an API call on every keystroke.

---

## 11. Centralized Reusable Lookup Architecture

Instead of creating three separate components (`FarmerDropdown`, `BuyerDropdown`, `SupplierDropdown`), extend the **existing** shared lookup foundation with a three-layer architecture:

```text
src/shared/
├── components/
│   ├── Select.tsx                     # (Enhance) Add Load More button, sublabel/badge, keyboard arrows from search input, selected fallback label
│   ├── EntitySelect.tsx               # (Keep backward-compatible for small static lists like Warehouses)
│   └── EntityLookupSelect.tsx         # (New) Shared generic server-side searchable infinite-scroll lookup UI
├── hooks/
│   ├── useInfiniteSelectOptions.ts    # (Enhance) Add loadTrigger, minSearchLength, Abort/cancel, resolveErrorMessage, generic raw item preservation
│   └── useDebouncedValue.ts           # (Reuse as-is)
└── types/
    └── entityLookup.types.ts          # (New) Strongly typed EntityLookupConfig<TItem, TScope>, EntityLookupOption<TItem>

src/features/
├── farmers/components/lookup/
│   └── farmerLookupConfig.ts          # Config + FarmerLookupSelect thin typed wrapper (supports 'all' | 'eligible' scopes)
├── business-partners/components/lookup/
│   ├── buyerLookupConfig.ts           # Config + BuyerLookupSelect thin typed wrapper (supports 'directory' | 'sales' scopes)
│   └── supplierLookupConfig.ts        # Config + SupplierLookupSelect thin typed wrapper (supports 'active' | 'eligible-for-products' scopes)
```

### 11.1 Layer Responsibilities

1. **Shared Lookup UI (`EntityLookupSelect.tsx` + enhanced `Select.tsx`):**
   - Renders search input, debounced value, dropdown portal, loading skeleton/spinner, empty state (differentiating *no records*, *no matches*, and *query too short*), error state with **Retry**, scroll-to-bottom auto-load, accessible **Load More** button fallback, keyboard navigation directly from the search input (`ArrowDown`/`ArrowUp`/`Enter`/`Escape`), and **selected-value persistence** (displays selected option's label even when current search results exclude it).
   - Zero entity-specific business logic.
2. **Entity-Specific Configuration (`EntityLookupConfig<TItem, TScope>`):**
   - `entityKey`: `'farmer' | 'buyer' | 'supplier' | string`
   - `placeholder`, `searchPlaceholder`, `emptyMessage`, `shortQueryMessage`, `instructionText` (e.g., `"Search by name or code"`)
   - `pageSize` (default `20` for lookups — fast first paint, low payload!)
   - `debounceMs` (default `300`)
   - `minSearchLength` (default `0` when `loadTrigger === 'onOpen'`, configurable per usage)
   - `loadTrigger`: `'onOpen' | 'onSearch' | 'onMount'` (default `'onOpen'` for entity lookups; `'onMount'` preserves `VillageInfiniteSelect`)
   - `mapOption(item: TItem): EntityLookupOption` (`value`, `label`, optional `description`, optional `badge`, optional `disabled`)
   - `onSelectItem?(item: TItem | null)` (lets `EnterProduceSalePage` capture `creditLimit`/`paymentTermsDays` or `PurchaseOrderCheckoutPage` capture `supplierLines` without refetching or keeping full arrays!)
   - `fetchPage`: wraps the entity's RTK Query lazy trigger (returning `{ promise, unwrap }` so `abort()` cancels stale requests!)
   - `resolveSelectedOption?`: optional single-record lookup when a preselected ID exists on mount (e.g., `?farmerId=...`, `?buyerId=...`, editing a draft) so **we never fetch the full list just to show one preselected label**.
3. **API & Data Layer:**
   - Reuses existing `baseApi` RTK Query endpoints (`preferCacheValue = true` to avoid duplicate requests across identical queries).
   - Cancels superseded in-flight requests via RTK Query's `queryResult.abort()`.
   - Tracks `generationRef` to guarantee stale responses never overwrite newer results.
   - Tracks `seenValuesRef` + `loadedPagesRef` to guarantee zero duplicate rows when appending pages.
   - Consolidates lookup state inside a single typed reducer/state object inside `useInfiniteSelectOptions` (no scattered `useState` per flag!).

### 11.2 Note on `useEffect` Discipline

- Do **not** add `useEffect` in page components or entity lookup wrappers for fetching or derived state.
- `EntityLookupSelect` triggers page 1 fetches from **event handlers** (`onOpen`, `onSearchChange` after debounce, `onLoadMore`, `onRetry`).
- Only `useDebouncedValue` (external `setTimeout` timer) and `Select`'s open-state DOM listener (`pointerdown`/`scroll`/`resize`) keep their genuinely necessary `useEffect` hooks.
- When `useInfiniteSelectOptions` is called with `loadTrigger: 'onOpen'`, fetching is event-driven (zero mount-time `useEffect` fetch!).

---

## 12. API Reuse & Required API Changes

We should **reuse existing endpoints and avoid duplicate routes** wherever possible.

| Endpoint | Decision | Why |
| --- | --- | --- |
| `GET /api/v1/procurement/eligible-farmers` | **Upgrade in place (additive optional paging params)** | Must stay under `Permissions.Procurement.View` (cannot switch to `GET /api/v1/farmers` because of `EnsureFpcAdminOnly()`). Add `PaginationQuery` fields (`pageNumber`, `pageSize`, `search`, `sortBy`, `sortDirection`), return `PagedResult<EligibleFarmerOptionDto>`, search `FullName`, `MemberCode`, `Village` via escaped `EF.Functions.ILike`. *(Check if any external client expects a raw array before changing response shape; if strict backward compatibility is required, expose `GET /api/v1/procurement/eligible-farmers/lookup` and keep the old route deprecated, or confirm single-frontend ownership during approval.)* |
| `GET /api/v1/sales/buyers/options` | **Upgrade in place (or `/lookup` if strict compat needed)** | Must stay under `Permissions.Sales.View`. Add `PaginationQuery`, return `PagedResult<SalesBuyerOptionDto>`, remove unnecessary `.Include(...)`, replace `.Take(200)` and `.ToLower().Contains` with escaped `EF.Functions.ILike` + `ToPagedResultAsync`. Search `BusinessName`, `BuyerCode`, `ContactPerson`. |
| `POST /api/v1/supplier-procurement/purchase-orders/eligible-suppliers` | **Upgrade in place (add `search` + `PaginationQuery` fields)** | Business rule requires matching **all** `productIds[]` in the cart with `UnitPrice > 0`. Keep POST body (`productIds`, optional `search`, `pageNumber`, `pageSize`), rewrite query to filter/group/paginate in **SQL** via `ToPagedResultAsync` (no full `ToListAsync()` materialization). |
| `GET /api/v1/farmers` | **Reuse + optionally add lightweight `GET /api/v1/farmers/lookup`** | Used by `useCreateSurveyModal` and `useShareholderFarmerLookup`. Adding `GET /api/v1/farmers/lookup` (returning `PagedResult<FarmerLookupItemDto>` — only 5 fields instead of 14!) avoids over-fetching Aadhaar/land/sync fields in modals. |
| `GET /api/v1/buyers` | **Reuse as-is for directory; optional `GET /api/v1/buyers/lookup`** | Directory page already uses `PagedResult<BuyerListItemDto>`. |
| `GET /api/v1/suppliers` | **Reuse as-is for directory; add `GET /api/v1/suppliers/lookup`** | Used by `PurchaseOrdersPage` and `LinkSupplierModal` (fixes `pageSize: 200` clamp bug!). Lightweight DTO avoids bank/roles subqueries on every keystroke. |
| `GET /api/v1/business-partners/lookup` | **Optional Phase 5 upgrade** | Replace `.Take(15)` with `PaginationQuery` returning `PagedResult<PartnerLookupDto>`. |

> **Approval Question:** Confirm whether `/procurement/eligible-farmers`, `/sales/buyers/options`, and `/supplier-procurement/purchase-orders/eligible-suppliers` may change from raw list to `PagedResult<T>` in place (this is a solo-developed app with one React frontend — upgrading in place avoids duplicate endpoints!).

---

## 13. Proposed Lightweight Lookup DTOs

All DTOs omit sensitive fields (no raw Aadhaar, no raw mobile number, no encrypted bank accounts, no unnecessary subqueries).

```csharp
// Fpc.Application.Features.Farmers.Dtos
public sealed record FarmerLookupItemDto(
    Guid Id,
    string MemberCode,
    string FullName,
    string Village,
    string Status);

// Existing — keep in ProcurementContractsAndDtos.cs (already lightweight!)
public sealed record EligibleFarmerOptionDto(
    Guid Id,
    string MemberCode,
    string FullName,
    string Village);

// Fpc.Application.Features.BusinessPartners.Dtos
public sealed record BuyerLookupItemDto(
    Guid Id,
    string BuyerCode,
    string BusinessName,
    string BuyerType,
    string? District,
    string? State,
    string Status);

// Existing — keep in SalesDtos.cs (already lightweight & has CreditLimit/PaymentTermsDays!)
public sealed record SalesBuyerOptionDto(
    Guid BuyerId,
    string BuyerCode,
    string BusinessName,
    string Label,
    decimal CreditLimit,
    int PaymentTermsDays,
    string Status);

// Fpc.Application.Features.BusinessPartners.Dtos
public sealed record SupplierLookupItemDto(
    Guid Id,
    string SupplierCode,
    string BusinessName,
    string SupplierCategory,
    string? District,
    string? State,
    string Status);
```

*(Note: `PartnerLookupDto` already exists for partner dedupe and continues masking mobile & bank accounts.)*

---

## 14. Search & Pagination Behavior

- **Initial state (before opening dropdown):** **0 API requests.** Trigger displays placeholder (e.g., `"Select eligible farmer..."`).
- **On open (when `loadTrigger === 'onOpen'`, `minSearchLength === 0`):** Fetches page `1` with small `pageSize = 20` and helper hint `"Search by name or code"`.
- **On open (when `loadTrigger === 'onSearch'` or `minSearchLength > 0`):** Displays `"Type at least 2 characters to search by name or code"` and makes **0 requests** until threshold is met.
- **On typing:**
  1. Immediately updates input text (`searchText`).
  2. Debounces `300ms` via `useDebouncedValue`.
  3. Cancels any in-flight HTTP request (`abort()`), increments `generationRef`, resets `pageNumber = 1` and `loadedPagesRef`, and fetches page `1`.
  4. Drops any response whose generation does not match current generation (prevents stale overwrite!).
- **Escaped SQL search:** Backend uses a shared helper (`LikePatternHelper.Escape(term)`) + `EF.Functions.ILike(col, $"%{escaped}%", "\\")` so `%`, `_`, and `\` entered by users are treated literally and cannot trigger wildcard DoS.
- **Maximum query length:** Validate `[MaxLength(150)]` on `search` query parameter (matching `LocationsController.cs:74`).
- **Sorting:** Deterministic SQL sort via `SortProfile<T>` (default `FullName ASC, Id ASC` for farmers; `BusinessName ASC, Id ASC` for buyers/suppliers; `PreferredLineCount DESC, SupplierName ASC, Id ASC` for eligible suppliers).

---

## 15. Scroll & Load More Behavior

1. When the listbox scrolls within `48px` of the bottom (`scrollTop + clientHeight >= scrollHeight - 48`), invoke `loadMore()`.
2. Guard conditions inside `loadMore()`: abort immediately if `!hasMore || isLoading || isLoadingMore || Boolean(error) || inFlightPageRef.current !== null`.
3. Show inline `"Loading more..."` footer row while page `N+1` is fetching.
4. Append only items whose `String(opt.value)` is not already in `seenValuesRef` (zero duplicates even if records shift between pages during concurrent inserts!).
5. Stop issuing requests permanently once `result.hasNextPage === false`.
6. Render an accessible **"Load more results"** button inside the listbox whenever `hasMore && !isLoading && !isLoadingMore && !loadError` (for keyboard/screen-reader users or tall screens without scrollbar overflow).
7. On failure, display the real API error message (`resolveErrorMessage`) with a **Retry** button that re-requests the failed page only.

---

## 16. Selected-Record Handling

1. **Preserve selected label across searches:** `EntityLookupSelect` stores `selectedOptionCache: SelectOption | null` (set immediately when the user clicks an option, or cleared when the value is cleared). Even if the user types a search term that excludes the selected record, the trigger button still displays the selected record's label!
2. **Pre-populated IDs (deep links / edit drafts):** For URLs like `/fpc/procurement/new?farmerId=...`, `/fpc/sales/orders/new?buyerId=...`, edit-draft hydration, or `LinkSupplierModal` editing an existing link:
   - Pass `selectedOptionFallback` directly from the parent (e.g., `existingLink.supplierName` or `existingDraft.buyerName`), **or**
   - Provide `resolveSelectedOption(id)` hitting the existing single-record `GET` endpoint (only when `value` is non-empty and not already cached).
   - Never fetch the whole list just to resolve a single ID's label.
3. **No accidental selection shift:** Highlight index resets to `0` (or the selected item if visible) on new search results; changing `searchText` never mutates `value`.
4. **Optional clear action:** Support `allowClear` (e.g., `"All Farmers"` / `"All Suppliers"` on filter bars like `FarmerPurchaseHistoryPage` and `PurchaseOrdersPage`).

---

## 17. Tenant Isolation & Authorization

- Every lookup endpoint keeps explicit `[Authorize]` / `[RequirePermission(...)]` declarations:
  - Farmers directory lookup (`GET /api/v1/farmers/lookup`): `[RequirePermission(Permissions.Farmer.View)]` + existing `EnsureFpcAdminOnly()` (consistent with `GET /api/v1/farmers`).
  - Procurement / Farmer Order Products eligible farmers: `[RequirePermission(Permissions.Procurement.View)]` + `ResolveTenantForWrite()` + `f.FpcId == fpcId`. *(Note: verify whether `FarmerSale.View` users without `Procurement.View` also need access!)*
  - Buyers lookup (`GET /api/v1/buyers/lookup`): `[RequirePermission(Permissions.Buyer.View)]` + `[AllowCrossTenant]` + `ResolveScopeFpcIdForRead`.
  - Sales buyer options: `[RequirePermission(Permissions.Sales.View)]` + `[AllowCrossTenant]` + `RequireFpcId()`.
  - Suppliers lookup (`GET /api/v1/suppliers/lookup`): `[RequirePermission(Permissions.Supplier.View)]` + `[AllowCrossTenant]` + `ResolveScopeFpcIdForRead`.
  - Eligible suppliers for PO checkout: `[RequirePermission(Permissions.SupplierProcurement.View)]` + `RequireFpcId()`.
- **PostgreSQL RLS preserved:** `farmers`, `business_partners`, `buyers`, and `suppliers` all enforce `ENABLE` + `FORCE ROW LEVEL SECURITY` using `app.current_fpc_id` and `app.is_tsf_admin`.
- **EF Core global query filters preserved:** `IsDeleted == false` and `FpcId == CurrentTenantFpcId` remain active on all queries.
- **No sensitive PII leakage:** Lookup DTOs return masked or omitted mobile numbers, zero Aadhaar numbers, zero bank account numbers.
- **Authorization test baseline:** Update `AuthorizationIntentAuditTests` only if new routes are added (never weaken existing audit assertions).
- **Status / soft-delete rules preserved:**
  - Eligible farmers: `!IsDeleted && Status == Approved && IsActive`.
  - Survey farmer selector: `!IsDeleted` (matching existing directory rules).
  - Sales buyers & active supplier selectors: `!IsDeleted && Status == Active`.
  - Filter bars (`PurchaseOrdersPage`, `FarmerPurchaseHistoryPage`): match existing status scope.

---

## 18. Caching & Request Management

- **Frontend (RTK Query):**
  - Reuse `baseApi` with `preferCacheValue = true` so repeated identical lookups (e.g., reopening dropdown with same search & page 1) hit the RTK Query cache cleanly with zero network traffic.
  - Reuse existing cache tags (`TAG_TYPES.Farmer`, `TAG_TYPES.Buyer`, `TAG_TYPES.Supplier`) so create/update/status-change/delete mutations invalidate lookup results automatically.
  - Abort superseded in-flight requests via RTK Query's `promise.abort()` on search change or unmount.
  - Never disable/bypass rate limiting.
- **Backend:**
  - Do **not** cache arbitrary user search strings (high cardinality, low hit rate, cache-thrashing risk).
  - For empty-search page 1 (`search == null && pageNumber == 1`), optionally reuse `ICacheService` tenant-scoped key (same pattern as `FarmerService.Queries.cs:68–79`, tagged with `CacheKeyBuilder.EntityTag(fpcId, ...)`).
  - Always scope cache keys strictly by `fpcId` so cross-tenant leakage is impossible.

---

## 19. Implementation Phases (After Approval)

| Phase | Scope | Key Files |
| --- | --- | --- |
| **Phase 1 — Shared Lookup Foundation (Frontend)** | Enhance `Select.tsx` (Load More button, sublabel/badge, keyboard arrows from search input, autoFocus search), enhance `useInfiniteSelectOptions.ts` (`loadTrigger`, `minSearchLength`, `abort()`, `resolveErrorMessage`, raw item callback), create `entityLookup.types.ts` and `EntityLookupSelect.tsx`. Verify `VillageInfiniteSelect.test.tsx` remains green. | `src/shared/components/Select.tsx`, `src/shared/components/EntityLookupSelect.tsx`, `src/shared/hooks/useInfiniteSelectOptions.ts`, `src/shared/types/entityLookup.types.ts` |
| **Phase 2 — Backend Pagination & SQL Optimization** | Add shared `LikePatternHelper.Escape`, upgrade `eligible-farmers`, `sales/buyers/options`, and `eligible-suppliers` to SQL-side `ToPagedResultAsync` with `PaginationQuery` + `SortProfile<T>` + escaped `ILike`. Add lightweight `lookup` endpoints for Farmers, Buyers, Suppliers if approved. Update `AuthorizationIntentAuditTests` count if routes added. | `ProcurementService.cs`, `ProcurementController.cs`, `SalesOrderService.cs`, `SalesOrdersController.cs`, `PurchaseOrderService.cs`, `SupplierProcurementController.cs`, `FarmerService.Queries.cs`, `BusinessPartnerService.Queries.cs` |
| **Phase 3 — Database Indexes (Benchmark First)** | Run `EXPLAIN (ANALYZE, BUFFERS)` on local `fpc_management_dev` with synthetic large data. Add EF Core migration for confirmed trigram/partial indexes on `farmers`, `business_partners`, `buyers`, `suppliers` (and optionally `lgd_villages` `text_pattern_ops`). | New additive migration in `Fpc.Infrastructure/Migrations/` |
| **Phase 4 — Entity Wrappers & Workflow Migrations** | Create `FarmerLookupSelect`, `BuyerLookupSelect`, `SupplierLookupSelect`. Migrate: (1) `ProducePurchasePage`, (2) `FarmerPurchaseReviewPage`, (3) `FarmerPurchaseHistoryPage`, (4) `CreateSurveyDraftModal` / `useCreateSurveyModal`, (5) `EnterProduceSalePage` / `SalesOrderDetailsCard`, (6) `PurchaseOrdersPage`, (7) `LinkSupplierModal`, (8) `PurchaseOrderCheckoutPage`. Add debouncing to `FarmersPage` & `FarmerPurchaseHistoryPage` search inputs. | Listed pages + `farmerLookupConfig.ts`, `buyerLookupConfig.ts`, `supplierLookupConfig.ts` |
| **Phase 5 — Optional Follow-Ups** | Upgrade `PartnerExistingLookupBanner` (`business-partners/lookup`) to paginated Load More; enhance `useShareholderFarmerLookup` to optionally use `FarmerLookupSelect` (name or code) with existing prefill chain. | `PartnerExistingLookupBanner.tsx`, `useShareholderFarmerLookup.ts` |
| **Phase 6 — Verification & Performance Check** | Unit tests, backend integration + RLS + authorization tests, live browser verification across all 18 scenarios, before/after SQL & payload measurements. | Frontend Vitest + Backend xUnit (`Fpc.Tests`) |

---

## 20. Testing Strategy

### Frontend (Vitest + RTL)
- `EntityLookupSelect.test.tsx`:
  - Zero network calls before opening dropdown (`loadTrigger: 'onOpen'`).
  - Debounced search fires single request after `300ms`.
  - Scroll-to-bottom AND **Load More** button fetch page 2 and append without duplicates.
  - Stops fetching when `hasNextPage === false`.
  - Stale response from earlier search is dropped and never overwrites newer search.
  - Selected label stays visible when search term changes and excludes selected record.
  - Error state renders real message with working **Retry** button.
  - Keyboard `ArrowDown`/`ArrowUp`/`Enter`/`Escape` work directly from search input.
- Existing `VillageInfiniteSelect.test.tsx` continues passing unchanged.
- Per-page smoke tests verifying preselected `?farmerId=` / `?buyerId=` / edit-draft labels and `creditLimit` warning banner still work.

### Backend (xUnit + PostgreSQL Live RLS Tests)
- Pagination & sorting tests for upgraded `eligible-farmers`, `sales/buyers/options`, `eligible-suppliers`, and any new `/lookup` endpoints (default sort, invalid `sortBy` → `400`, `pageSize > 100` clamped, `hasNextPage` true/false).
- Search escaping test (`%`, `_`, `\` treated literally, never wildcards).
- Cross-tenant isolation / PostgreSQL RLS test verifying FPC A never sees FPC B records via lookup endpoints.
- Authorization tests verifying restricted roles receive `403` and `Procurement.View` non-FpcAdmin role can still call `eligible-farmers`.
- `AuthorizationIntentAuditTests` passing with updated pinned counts if new endpoints are added.

---

## 21. Manual UI Test Scenarios (18 Required Cases)

1. Open Farmer lookup without entering a search term → verifies 0 requests on page load, small page 1 (`20`) loaded on open with hint `"Search by name or code"`.
2. Search Farmers by name → debounced backend query returns only matching farmers.
3. Search Farmers by member code (`FRM-...`) → matches exact/partial code on backend.
4. Search Farmers by authorized identifier (village, or mobile if approved under permission policy) → matches properly without exposing raw PII.
5. Scroll to bottom (and test **Load More** button) → loads page 2+ incrementally, appends seamlessly.
6. Select a Farmer, change search text so that Farmer is no longer in the list, clear/close dropdown → selected Farmer stays preserved and displayed.
7. Repeat scenarios 1–6 for **Buyers** (`EnterProduceSalePage` + verify credit limit warning banner still fires when order exceeds selected buyer's `creditLimit`!).
8. Repeat scenarios 1–6 for **Suppliers** (`PurchaseOrdersPage` filter, `LinkSupplierModal`, `PurchaseOrderCheckoutPage` eligible suppliers).
9. Change the search term rapidly while an earlier search request is still in flight → verifies earlier request is aborted/ignored.
10. Verify older responses never flash or overwrite newer search results.
11. Verify duplicate records are never appended when scrolling across pages (even if a new record is created between page 1 and page 2).
12. Scroll repeatedly past the final page → verify **zero** additional requests occur once `hasNextPage === false` and Load More button disappears.
13. Search for a nonexistent string (e.g., `zzzzzz`) → displays clear empty state (`"No matching ... found"`).
14. Simulate network failure (DevTools offline / 500) → displays readable error message and working **Retry** button.
15. Log in as a user with restricted permissions (e.g., lacking `farmer:view` or `procurement:view`) → lookup endpoint returns `403` and unauthorized records are never shown.
16. Switch between two different FPC tenants → verify strict tenant isolation (zero cross-tenant leakage in results or cache!).
17. Test with a large dataset (e.g., 500–1,000+ Farmers, Buyers, Suppliers in local DB) → verify fast response time, small JSON payload, smooth scrolling, and that records #101+ / #201+ are now searchable and selectable!
18. Verify existing end-to-end workflows continue functioning: Produce Purchase submission, Farmer Order Products checkout & history filtering, Baseline/Annual Survey draft creation, Buyer Buy Commodity order creation & draft editing, Supplier PO creation & product-supplier linking.

---

## 22. Risks & Unresolved Decisions

Please confirm these decisions before implementation begins:

| # | Decision / Risk | Options | Recommendation |
| --- | --- | --- | --- |
| **D1** | **In-place upgrade vs new `/lookup` routes** for `eligible-farmers`, `sales/buyers/options`, and `eligible-suppliers` | (A) Upgrade existing endpoints in place to return `PagedResult<T>` (B) Add sibling `/lookup` endpoints and keep old array endpoints | **(A)** — Single React frontend; eliminates duplicate endpoints |
| **D2** | **Mobile number searching** for Farmers, Buyers, Suppliers | (A) Allow masked/non-leaking mobile search only under existing view permissions (B) Gate mobile search behind a separate PII permission (C) Exclude mobile from lookup search; keep name/code/village/category/GSTIN | **(C)** for general lookups (safest, smallest index), or **(A)** if field operators regularly search by phone |
| **D3** | **`loadTrigger` default** for entity lookups | (A) `'onOpen'` with `pageSize = 20` (shows first 20 on click, searches server-side on type) (B) `'onSearch'` requiring `minSearchLength = 2` before any request | **(A)** — Smooth discovery UX with 0 requests on page load |
| **D4** | **Directory `lookup` endpoints vs reusing `GET /farmers`, `/buyers`, `/suppliers`** | (A) Add lightweight `/lookup` endpoints returning 5–7 fields (B) Reuse full directory endpoints | **(A)** for Farmers (avoids returning Aadhaar/land/sync fields to modals) and Suppliers (avoids bank/roles subqueries) |
| **D5** | **`FarmerSale.View` vs `Procurement.View`** for Farmer Order Products | Currently `FarmerPurchaseReviewPage` and `FarmerPurchaseHistoryPage` call `procurement/eligible-farmers` which requires `procurement:view` | Keep current authorization unchanged unless you want `[RequireAnyPermission]` (out of scope unless approved) |
| **D6** | **PostgreSQL `pg_trgm` extension** | Confirm `pg_trgm` is allowed on local and future production PostgreSQL | Standard bundled PostgreSQL contrib extension; verify via `SELECT * FROM pg_available_extensions WHERE name = 'pg_trgm';` before migration |
| **D7** | **Scope of `PartnerExistingLookupBanner` & `useShareholderFarmerLookup`** | Include in Phase 5 vs leave as-is in initial rollout | Leave for Phase 5 unless you want them migrated immediately |

---

## 23. Acceptance Criteria

- Zero eager full-list or capped-list fetches (`eligible-farmers`, `sales/buyers/options`, `pageSize: 100/200` on mount) remain in any Farmer, Buyer, or Supplier selector.
- Every Farmer, Buyer, and Supplier selector uses the centralized `EntityLookupSelect` architecture built on the enhanced `Select` + `useInfiniteSelectOptions`.
- Zero records beyond old caps (#51, #101, #201) are unreachable.
- `LinkSupplierModal`'s silent `pageSize: 200 → 100` truncation bug is resolved.
- Initial page load fires **0** lookup requests for closed dropdowns.
- Searching executes server-side in PostgreSQL with escaped `ILike`, deterministic `SortProfile<T>` sorting, and `PagedResult<T>` pagination (no C# memory filtering/materialization).
- Scrolling near bottom and clicking **Load More** append unique items and stop at `hasNextPage === false`.
- Selected option label persists when search text changes and when preselected via URL/draft ID.
- Stale requests are aborted/ignored and never overwrite newer results.
- Tenant isolation, EF global filters, PostgreSQL RLS, and existing permission policies are preserved and covered by automated tests.
- `VillageInfiniteSelect` and all existing workflows pass all unit, integration, and manual UI tests.
