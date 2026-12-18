# Centralized API Sorting & Descending Order Strategy — Full Backend Analysis & Implementation Plan

**Document Status:** Implemented & Verified Locally (All 6 Phases)  
**Target Implementation Plan Path:** `D:\Manoj_Space\projects\FPC\docs\implementation-plans\centralized-api-sorting-implementation-plan.md`  
**Analyzed Repositories:**
- **Backend:** `D:\Manoj_Space\projects\FPC Backend`
- **Frontend:** `D:\Manoj_Space\projects\FPC`
- **Database Inspected & Tested Locally (Read/Rollback-Only):** PostgreSQL `fpc_management_dev`

**Verification Date:** `2026-12-18`  
**Approval Gate Status:** All 3 decisions confirmed (`400 Bad Request` on invalid sort fields, `updatedAt DESC` default for master directories with alphabetical dropdowns preserved, standardized `IsPrimary DESC, CreatedAtUtc DESC, Id ASC` bank account sorting).

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current Backend Architecture](#2-current-backend-architecture)
3. [Complete Backend API Inventory](#3-complete-backend-api-inventory)
4. [Existing Sorting Implementation](#4-existing-sorting-implementation)
5. [Existing Pagination Implementation](#5-existing-pagination-implementation)
6. [Current Inconsistencies & Defects Identified](#6-current-inconsistencies--defects-identified)
7. [Recommended Centralized Sorting Architecture](#7-recommended-centralized-sorting-architecture)
8. [Sorting Request Contract & Legacy Compatibility](#8-sorting-request-contract--legacy-compatibility)
9. [Default Sorting Strategy (Chronological DESC vs. Business Exceptions)](#9-default-sorting-strategy-chronological-desc-vs-business-exceptions)
10. [Endpoint-Specific Configuration Matrix](#10-endpoint-specific-configuration-matrix)
11. [Allowed Sortable Fields Registry & Alias Support](#11-allowed-sortable-fields-registry--alias-support)
12. [Secondary Sorting, Null Handling & Deterministic Tie-Breaking](#12-secondary-sorting-null-handling--deterministic-tie-breaking)
13. [PostgreSQL Query Strategy & Execution Plans](#13-postgresql-query-strategy--execution-plans)
14. [PostgreSQL Index Audit & Targeted Recommendations](#14-postgresql-index-audit--targeted-recommendations)
15. [Pagination Pipeline Integration](#15-pagination-integration)
16. [Frontend Compatibility & Integration Analysis](#16-frontend-compatibility--integration-analysis)
17. [Authorization & Tenant Isolation / PostgreSQL RLS Preservation](#17-authorization--tenant-isolation--postgresql-rls-preservation)
18. [Performance Strategy](#18-performance-strategy)
19. [Comprehensive Testing Strategy](#19-comprehensive-testing-strategy)
20. [Migration, Rollout & Compatibility Considerations](#20-migration-rollout--compatibility-considerations)
21. [Phased Implementation Roadmap](#21-phased-implementation-roadmap)
22. [Risks & Unresolved Decisions Requiring Confirmation](#22-risks--unresolved-decisions-requiring-confirmation)
23. [Acceptance Criteria](#23-acceptance-criteria)

---

## 1. Executive Summary

A complete inspection of all **225 HTTP endpoints** (`221` V1 controller actions across **23** controllers + `4` Minimal API health/root endpoints) in `D:\Manoj_Space\projects\FPC Backend` reveals that **55 paginated, list, and lookup APIs** currently manage ordering in an inconsistent, duplicated, and partially non-customizable manner:

- **16 APIs** already default to descending order (`CreatedAtUtc DESC`, `OrderDate DESC`, `TransactionDate DESC`, `RequestedAtUtc DESC`, etc.).
- **20 APIs** default to ascending order (`Name ASC`, `MemberCode ASC`, `BuyerCode ASC`, `SupplierCode ASC`, `StoreCode ASC`, geo lookups, etc.) — including transactional/approval management views such as **Farmer Product Approvals** (`GET /api/v1/farmer-purchases/products/approvals`), which displays an `UPDATED` column (`farmerApprovalUpdatedAtUtc`) on `http://localhost:5173/fpc/procurement/farmer-orders/manage` yet hardcodes `OrderBy(p => p.Name).ThenBy(p => p.Sku)`, hiding newly added or recently updated products behind alphabetical sorting.
- **19 APIs** enforce genuine business-specific ordering (`DisplayOrder ASC`, FEFO `ExpiryDate ASC`, running-balance chronological `EntryDate ASC`, due-date FIFO `DueDate ASC`, document `DocumentType ASC, VersionNumber DESC`, `IsPrimary DESC`, identity match score ranking, or supplier preference ranking).
- **0 top-level list APIs** completely lack an `OrderBy` call, **but 15+ endpoints omit a deterministic primary-key tie-breaker (`.ThenBy(x => x.Id)`)** and **19 of 25 paginated endpoints** hardcode sorting while ignoring or omitting `SortBy`/`SortDirection` completely.

Existing pagination primitives (`PaginationQuery`, `PagedResult<T>`, `QueryablePaginationExtensions` in `src/Fpc.Application/Common/Pagination/`) already provide a solid clean-architecture foundation, and **6 endpoints** already implement manual `(pagination.SortBy, pagination.SortDescending) switch { ... }` blocks. However, there is **no centralized `SortProfile<T>` or `IQueryable` sorting extension**, causing duplicated switch expressions, missing sort cases (e.g., `FarmerSurveyService` & `ShareholderService` omit `("created", true)`), inconsistent parameter names (`PaginationQuery` vs. 14 standalone `*FilterRequest` DTOs), and hardcoded non-overridable sorts.

**Recommended Solution:** Extend existing `PaginationQuery` + `QueryablePaginationExtensions` (zero duplicate pagination frameworks) with a lightweight, strongly-typed **`SortProfile<T>` + `ISortableQuery` + `ApplySort(...)`** expression builder in `Fpc.Application/Common/Pagination/`. Each query/service simply declares a compile-time checked `SortProfile<T>` whitelist (default field, default direction, allowed fields, null-coalescing timestamps where needed, optional secondary sort, and deterministic `Id` tie-breaker), keeping `IQueryable -> Filters -> Count -> Sort -> Skip/Take -> SQL` 100% in PostgreSQL with zero reflection, zero SQL injection surface, and full backward compatibility with existing frontend RTK Query hooks.

---

## 2. Current Backend Architecture

The solution (`D:\Manoj_Space\projects\FPC Backend`) follows layered Clean Architecture:
- **`Fpc.Domain`**: Entities (`BaseEntity` with `Id`, `IMustHaveTenant` with `FpcId`, `IAuditableEntity` with `CreatedAtUtc` and `LastModifiedAtUtc`, `ISoftDeletableAudit`), domain enums, domain exceptions (`ValidationException`, `ForbiddenException`, `ConflictException`, `EntityNotFoundException`).
- **`Fpc.Application`**:
  - `Common/Pagination/PaginationQuery.cs` & `QueryablePaginationExtensions.cs`
  - `Common/Models/PagedResult.cs` & `ApiResponse.cs`
  - `Common/Interfaces/IFpcDbContext.cs`, `ITenantContext.cs`, `ICurrentUserService.cs`
  - `Common/Security/Permissions.cs` & `[AllowCrossTenant]`
  - Feature contracts, DTOs, filter requests, and service interfaces (`Features/<Module>/`).
- **`Fpc.Infrastructure`**:
  - `Persistence/FpcDbContext.cs` (EF Core 10 + Npgsql + SnakeCase + global tenant/soft-delete query filters + `TenantSecurityInterceptor` + `TenantSessionDbConnectionInterceptor` setting PostgreSQL session GUCs `app.current_fpc_id` and `app.is_tsf_admin` for RLS).
  - Query and workflow services (`Features/<Module>/*Service*.cs` and `Services/*Service.cs`), LGD query service (`Locations/LgdLocationQueryService.cs`).
- **`Fpc.Api`**:
  - `Program.cs`, `BaseApiController.cs`, `Controllers/V1/*.cs` (**23** controllers), `Extensions/EndpointRouteBuilderExtensions.cs` (**4** minimal endpoints), `Extensions/ServiceCollectionExtensions.cs`, `Middleware/*`, `Security/*`.
  - *(Note: There are no MediatR query handlers or generic `IRepository<T>` classes; all queries flow `Controller -> Feature Service Interface -> EF Core IFpcDbContext`.)*

---

## 3. Complete Backend API Inventory

### 3.1 Summary Statistics (Verified Directly From All 23 Controllers + Minimal APIs)
- **Total Backend HTTP Endpoints Inspected:** **225** (`221` V1 controller actions + `4` Minimal API endpoints in `EndpointRouteBuilderExtensions.cs`).
- **Total V1 GET Endpoints:** **96** (plus `3` list-returning POST lookup endpoints).
- **Total Paginated / List / Lookup Collection APIs:** **55** (`25` returning `PagedResult<T>`, `27` returning unpaginated GET lists/bundles, `3` POST lookup endpoints returning ranked/filtered lists).
  *(Modules explicitly requested in Phase 1 note: Audit logging is written internally to `audit_logs` by mutation services with no dedicated `AuditLogsController` GET list endpoint; user profile/auth lives in `AuthController`; dashboard/reconciliation analytics live in `StoresController.GetDashboard` and `ShareholdersController.GetReconciliation`.)*

### 3.2 Complete Inventory of All 55 Paginated, List & Lookup APIs

#### A. Paginated APIs Returning `PagedResult<T>` (25 Endpoints)

| # | HTTP & Endpoint | Controller.Action | Service Method | Request Model | Current Order Logic (Line/Source) | Default Order | Bucket | Supported `SortBy` | Execution & Pagination | Issue / Gap |
| :- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/v1/fpcs/paged` | `FpcsController.GetFpcsPaged` | `FpcService.GetFpcsPagedAsync` | `PaginationQuery` | Switch on `(SortBy, SortDescending)` | `Name ASC, Id ASC` | Ascending | `name`, `state`, `district`, `created` | DB (`Skip`/`Take` manual) | Duplicates `ToPagedResultAsync`; omits `updatedAt`; defaults Asc instead of recent activity/creation option |
| 2 | `GET /api/v1/fpc-invitations/onboard-records` | `FpcInvitationsController.GetOnboardRecords` | `OnboardRecordService.GetOnboardRecordsPagedAsync` | `PaginationQuery` + `all` | Switch on `Concat(inv, fpc)` | `CreatedAtUtc DESC, RawId ASC` | **Descending** | `name`, `state`, `district`, `created` | DB `Concat` (`Skip`/`Take` manual) | Switch duplicated; custom manual paging for `all=true` CSV |
| 3 | `GET /api/v1/farmers` | `FarmersController.GetFarmers` | `FarmerService.GetFarmersPagedAsync` | `PaginationQuery` + `page`/`pageSize` | Switch inside `ExecuteFarmerPagedQueryAsync` | `MemberCode ASC, Id ASC` | Ascending | `membercode`, `fullname`, `village`, `acres`, `created` | DB + `ToPagedResultAsync` (cached if unfiltered) | Switch duplicated; omits `updatedAt` (`LastModifiedAtUtc ?? CreatedAtUtc`); cache key assumes `SortBy`/`SortDescending` only |
| 4 | `GET /api/v1/farmer-surveys` | `FarmerSurveysController.GetSurveys` | `FarmerSurveyService.GetSurveysPagedAsync` | `PaginationQuery` | Switch | `SurveyYear DESC, VersionNumber DESC, CreatedAtUtc DESC, Id ASC` | **Descending** | `year`, `version`, `created` (asc only!) | DB + `ToPagedResultAsync` | **Bug:** `("created", true)` missing from switch (falls to `_`) |
| 5 | `GET /api/v1/farmer-surveys/farmer/{farmerId}` | `FarmerSurveysController.GetFarmerSurveys` | `FarmerSurveyService.GetSurveysPagedAsync` | `PaginationQuery` | Same switch as #4 | `SurveyYear DESC, VersionNumber DESC, CreatedAtUtc DESC, Id ASC` | **Descending** | Same as #4 | DB + `ToPagedResultAsync` | Same as #4 |
| 6 | `GET /api/v1/shareholders` | `ShareholdersController.GetShareholders` | `ShareholderService.GetShareholdersPagedAsync` | `PaginationQuery` | Switch | `CreatedAtUtc DESC, Id ASC` | **Descending** | `name`, `code`, `shares`, `created` (asc only!) | DB (`Skip`/`Take` manual) | Omits `("created", true)` & `updatedAt`; duplicates `Count`/`Skip`/`Take` |
| 7 | `GET /api/v1/buyers` | `BuyersController.GetBuyers` | `BusinessPartnerService.GetBuyersAsync` | `BuyerFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(b => b.BuyerCode)` | `BuyerCode ASC` | Ascending | None | DB (`Skip`/`Take` manual) | Not customizable; defaults to `BuyerCode` asc; **no `.ThenBy(Id)` tie-breaker** (unsafe cross-tenant); manual paging |
| 8 | `GET /api/v1/suppliers` | `SuppliersController.GetSuppliers` | `BusinessPartnerService.GetSuppliersAsync` | `SupplierFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(s => s.SupplierCode)` | `SupplierCode ASC` | Ascending | None | DB (`Skip`/`Take` manual) | Same as #7 |
| 9 | `GET /api/v1/stores` | `StoresController.GetStores` | `StoreService.GetStoresAsync` | `StoreFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(StoreCode).ThenBy(StoreName)` | `StoreCode ASC, StoreName ASC` | Ascending | None | DB (`Skip`/`Take` manual) | Not customizable; no `Id` tie-breaker cross-tenant; manual paging |
| 10 | `GET /api/v1/catalog/commodities/paged` | `CatalogController.GetCommoditiesPaged` | `BusinessCatalogService.GetCommoditiesPagedAsync` | `PaginationQuery` | Switch | `DisplayOrder ASC, DisplayName ASC, Id ASC` | Business | `exactname`, `displayname`, `code`, `displayorder` | DB + `ToPagedResultAsync` | Missing `updatedAt`/`createdAt` sort options |
| 11 | `GET /api/v1/catalog/activities/paged` | `CatalogController.GetActivitiesPaged` | `BusinessCatalogService.GetActivitiesPagedAsync` | `PaginationQuery` | Switch | `DisplayOrder ASC, Name ASC, Id ASC` | Business | `name`, `code`, `displayorder` (true only) | DB + `ToPagedResultAsync` | Missing `("displayorder", false)` explicit branch & `updatedAt`/`createdAt` |
| 12 | `GET /api/v1/catalog/tax-configs/paged` | `CatalogController.GetTaxConfigsPaged` | `CommodityTaxService.GetPagedAsync` | `CommodityTaxFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(Commodity.DisplayName).ThenByDescending(EffectiveFromDate)` | `DisplayName ASC, EffectiveFromDate DESC` | Business | None | DB (`Skip`/`Take` manual) | Not customizable; no `Id` tie-breaker; manual paging |
| 13 | `GET /api/v1/locations/districts/{districtCode}/villages` | `LocationsController.GetVillagesByDistrict` | `LgdLocationQueryService.GetVillagesByDistrictAsync` | Raw `page`, `pageSize` | Hardcoded `OrderBy(NameEnglish).ThenBy(VillageCode)` | `NameEnglish ASC, VillageCode ASC` | Ascending (Geo) | None | DB + `ToPagedResultAsync` + cache | Geo alphabetical intentional; deterministic `VillageCode` tie-breaker exists |
| 14 | `GET /api/v1/locations/sync-runs` | `LocationsController.GetSyncRuns` | `LgdLocationQueryService.GetSyncRunsPagedAsync` | `PaginationQuery` (Controller) → dropped | Hardcoded `OrderByDescending(r => r.RunId)` | `RunId DESC` | **Descending** | None (controller ignores `SortBy`) | DB + `ToPagedResultAsync` | Controller accepts `PaginationQuery` cleanly then discards `SortBy`/`SortDescending` |
| 15 | `GET /api/v1/procurement/vouchers` | `ProcurementController.GetVouchers` | `ProcurementService.GetVouchersAsync` | `PurchaseVoucherFilterRequest` (no `SortBy`) | Hardcoded `OrderByDescending(v => v.CreatedAtUtc)` | `CreatedAtUtc DESC` | **Descending** | None | DB (`Skip`/`Take` manual) | Not customizable; missing `Id` tie-breaker; manual paging |
| 16 | `GET /api/v1/sales/orders` | `SalesOrdersController.GetOrders` | `SalesOrderService.GetOrdersAsync` | `SalesOrderFilterRequest` (no `SortBy`) | Hardcoded `OrderByDescending(OrderDate).ThenByDescending(CreatedAtUtc)` | `OrderDate DESC, CreatedAtUtc DESC` | **Descending** | None | DB (`Skip`/`Take` manual) | Not customizable; missing `Id` tie-breaker; manual paging |
| 17 | `GET /api/v1/supplier-procurement/catalogue` | `SupplierProcurementController.GetCatalogue` | `InputCatalogueService.GetCatalogueAsync` | `CatalogueFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(p => p.Name)` | `Name ASC` | Ascending | None | DB (`Skip`/`Take` manual) | Not customizable; no tie-breaker; manual paging |
| 18 | `GET /api/v1/supplier-procurement/input-products` | `SupplierProcurementController.GetInputProducts` | `InputCatalogueService.GetInputProductsAsync` | `InputProductFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(p => p.Name)` | `Name ASC` | Ascending | None | DB (`Skip`/`Take` manual) | Newly added/updated products don't appear first; not customizable; no tie-breaker |
| 19 | `GET /api/v1/supplier-procurement/purchase-orders` | `SupplierProcurementController.GetPurchaseOrders` | `PurchaseOrderService.GetPurchaseOrdersAsync` | `PurchaseOrderFilterRequest` (no `SortBy`) | Hardcoded `OrderByDescending(OrderDate).ThenByDescending(CreatedAtUtc)` | `OrderDate DESC, CreatedAtUtc DESC` | **Descending** | None | DB (`Skip`/`Take` manual) | Not customizable; missing `Id` tie-breaker; manual paging |
| 20 | `GET /api/v1/farmer-purchases/catalogue` | `FarmerPurchasesController.GetCatalogue` | `FarmerPurchaseService.GetCatalogueAsync` | `FarmerCatalogueFilterRequest` (no `SortBy`) | `OrderBy(Name).ThenBy(Sku)` on `InputProduct` | `Name ASC, Sku ASC` | Ascending | None | DB paging then **in-memory filtering** (price/stock checks) | Filtering after paging can produce under-filled pages; `SortBy` not wired |
| 21 | `GET /api/v1/farmer-purchases` | `FarmerPurchasesController.GetPurchases` | `FarmerPurchaseService.GetPurchasesAsync` | `FarmerPurchaseFilterRequest` (no `SortBy`) | `OrderByDescending(TransactionDate).ThenByDescending(IssuedAtUtc)` | `TransactionDate DESC, IssuedAtUtc DESC` | **Descending** | None | DB + `ToPagedResultAsync` | Not customizable; missing `Id` tie-breaker |
| 22 | `GET /api/v1/farmer-purchases/pricing` | `FarmerPurchasesController.GetPricingConfigs` | `FarmerPurchaseService.GetPricingConfigsAsync` | `FarmerSellingPriceFilterRequest` (no `SortBy`) | `OrderByDescending(LastModifiedAtUtc ?? CreatedAtUtc).ThenByDescending(CreatedAtUtc)` | `COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC` | **Descending** | None | DB + `ToPagedResultAsync` | Good default! Just not customizable & missing `Id` tie-breaker |
| 23 | `GET /api/v1/farmer-purchases/products/approvals` | `FarmerPurchasesController.GetApprovalQueue` | `FarmerPurchaseService.GetApprovalQueueAsync` | `InputProductApprovalFilterRequest` (no `SortBy`) | Hardcoded `OrderBy(Name).ThenBy(Sku)` | `Name ASC, Sku ASC` | Ascending | None | DB + `ToPagedResultAsync` | **Primary Reported Bug:** `/manage` Approvals tab displays `UPDATED` column, yet sorts alphabetically `Name ASC`! Should default `COALESCE(FarmerApprovalUpdatedAtUtc, LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC` |
| 24 | `GET /api/v1/farmer-purchases/products/{productId}/approval-history` | `FarmerPurchasesController.GetApprovalHistory` | `FarmerPurchaseService.GetApprovalHistoryAsync` | Raw `pageNumber`, `pageSize` | `OrderByDescending(CreatedAtUtc).ThenByDescending(Id)` | `CreatedAtUtc DESC, Id DESC` | **Descending** | None | DB + `ToPagedResultAsync` | Good audit order; raw int parameters instead of `PaginationQuery` |
| 25 | `GET /api/v1/farmer-purchases/store-batches` | `FarmerPurchasesController.GetStoreBatches` | `FarmerPurchaseService.GetStoreBatchesAsync` | `StoreInputBatchFilterRequest` (no `SortBy`) | `OrderBy(ExpiryDate == null ? 1 : 0).ThenBy(ExpiryDate).ThenBy(CreatedAtUtc)` | FEFO (`ExpiryDate ASC nulls last`) | Business | None | DB + `ToPagedResultAsync` | Business FEFO default appropriate; should allow override (`remaining`, `createdAt`, `batchNumber`) + add `Id` tie-breaker |

#### B. Non-Paginated List, Lookup, & Collection APIs (30 Endpoints: 27 GET + 3 POST)

| # | HTTP & Endpoint | Controller.Action | Service Method | Current Ordering Logic | Default Bucket | Execution & Notes |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 26 | `GET /api/v1/fpcs` | `FpcsController.GetFpcs` | `FpcService.GetFpcsAsync` | `OrderBy(f => f.Name)` | Ascending | DB; non-paged FPC directory; generates sequential code per state in memory |
| 27 | `GET /api/v1/fpcs/{id}/documents/history` | `FpcsController.GetDocumentHistory` | `FpcDocumentService.GetDocumentHistoryAsync` | `OrderByDescending(d => d.VersionNumber)` | Business | DB; version timeline newest version first (`Version N -> 1`) |
| 28 | `GET /api/v1/fpc-invitations` | `FpcInvitationsController.GetInvitations` | `FpcInvitationService.GetInvitationsAsync` | `OrderByDescending(i => i.CreatedAtUtc)` | **Descending** | DB; lacks `.ThenBy(i => i.Id)` |
| 29 | `GET /api/v1/farmers/{id}/documents` | `FarmersController.ListDocuments` | `FarmerDocumentService.ListByOwnerAsync` | `OrderBy(d => d.DocumentType).ThenByDescending(d => d.VersionNumber)` | Business | DB; grouped by slot + newest version first |
| 30 | `GET /api/v1/member-documents` | `FarmerDocumentsController.ListByOwner` | `FarmerDocumentService.ListByOwnerAsync` | Same as #29 | Business | DB |
| 31 | `GET /api/v1/farmer-surveys/{surveyId}/documents` | `FarmerSurveysController.ListDocuments` | `FarmerDocumentService.ListByOwnerAsync` | Same as #29 | Business | DB |
| 32 | `GET /api/v1/shareholders/{id}/documents` | `ShareholdersController.ListDocuments` | `FarmerDocumentService.ListByOwnerAsync` | Same as #29 | Business | DB |
| 33 | `GET /api/v1/bank-accounts/person/{personId}` | `MemberBankAccountsController.GetByPersonId` | `MemberBankAccountService.GetByPersonIdAsync` | `OrderByDescending(b => b.IsPrimary).ThenBy(b => b.CreatedAtUtc)` | Business | DB; **Inconsistent** secondary sort (`CreatedAtUtc ASC`) vs #47 |
| 34 | `GET /api/v1/business-partners/lookup` | `BusinessPartnersController.Lookup` | `BusinessPartnerService.LookupPartnersAsync` | `OrderBy(p => p.BusinessName).Take(15)` | Ascending | DB autocomplete lookup (`Take(15)`) |
| 35 | `GET /api/v1/business-partners/{id}/documents` | `BusinessPartnersController.GetDocuments` | `BusinessPartnerService.GetDocumentsAsync` | `OrderByDescending(d => d.CreatedAtUtc)` | **Descending** | DB |
| 36 | `GET /api/v1/buyers/{id}/ledger` | `BuyersController.GetBuyerLedger` | `BuyerFinanceService.GetLedgerAsync` -> `BuyerReceivablesCalculator.BuildLedger` | `OrderBy(EntryDate).ThenBy(SortUtc).ThenBy(ReferenceNumber)` | Business | In-memory after DB load (required for chronological `RunningBalance`) |
| 37 | `GET /api/v1/buyers/{id}/outstanding-dues` | `BuyersController.GetBuyerOutstandingDues` | `BuyerFinanceService.GetOutstandingDuesAsync` -> `BuildOutstanding` | `OrderBy(DueDate).ThenBy(OrderDate).ThenBy(OrderNumber)` | Business | In-memory; FIFO due-date priority |
| 38 | `GET /api/v1/stores/summary` | `StoresController.GetStoreSummaries` | `StoreService.GetStoreSummariesAsync` | `OrderBy(StoreCode).ThenBy(StoreName)` | Ascending | DB dropdown/summary list |
| 39 | `GET /api/v1/catalog/fpc-business-activities` | `CatalogController.GetFpcBusinessCatalog` | `BusinessCatalogService.GetActiveCatalogAsync` | `OrderBy(DisplayOrder).ThenBy(Name/DisplayName)` | Business | DB; 4 curated sub-collections (`Sectors`, `BusinessActivities`, `Commodities`, mappings) |
| 40 | `GET /api/v1/locations/states` | `LocationsController.GetStates` | `LgdLocationQueryService.GetStatesAsync` | `OrderBy(NameEnglish).ThenBy(StateCode)` | Ascending | DB + cache; LGD geo master |
| 41 | `GET /api/v1/locations/states/{stateCode}/districts` | `LocationsController.GetDistrictsByState` | `LgdLocationQueryService.GetDistrictsByStateAsync` | `OrderBy(NameEnglish).ThenBy(DistrictCode)` | Ascending | DB + cache; LGD geo master |
| 42 | `GET /api/v1/procurement/eligible-farmers` | `ProcurementController.GetEligibleFarmers` | `ProcurementService.GetEligibleFarmersAsync` | `OrderBy(FullName).Take(50)` | Ascending | DB dropdown (`Take(50)`) |
| 43 | `GET /api/v1/procurement/eligible-warehouses` | `ProcurementController.GetEligibleWarehouses` | `ProcurementService.GetEligibleWarehousesAsync` | `OrderBy(StoreName)` | Ascending | DB dropdown |
| 44 | `GET /api/v1/procurement/tax-configs` | `ProcurementController.GetCommodityTaxConfigs` | `CommodityTaxService.GetActiveTaxOptionsAsync` | `OrderByDescending(EffectiveFromDate)` | **Descending** | DB |
| 45 | `GET /api/v1/farmer-finance/farmers/{farmerId}/ledger` | `FarmerFinanceController.GetFarmerLedger` | `FarmerFinanceService.GetFarmerLedgerAsync` | `OrderBy(EntryDate).ThenBy(PostedAtUtc)` | Business | DB; chronological running-balance statement (add `Id` tie-breaker) |
| 46 | `GET /api/v1/farmer-finance/farmers/{farmerId}/withdrawals` | `FarmerFinanceController.GetFarmerWithdrawals` | `FarmerFinanceService.GetFarmerWithdrawalsAsync` | `OrderByDescending(RequestedAtUtc)` | **Descending** | DB |
| 47 | `GET /api/v1/farmer-finance/farmers/{farmerId}/bank-accounts` | `FarmerFinanceController.GetFarmerBankAccounts` | `FarmerFinanceService.GetFarmerBankAccountsAsync` | `OrderByDescending(IsPrimary).ThenByDescending(CreatedAtUtc)` | Business | DB; **Inconsistent** secondary sort (`CreatedAtUtc DESC`) vs #33 |
| 48 | `GET /api/v1/sales/buyers/options` | `SalesOrdersController.GetBuyerOptions` | `SalesOrderService.GetBuyerOptionsAsync` | `OrderBy(BusinessPartner.BusinessName).Take(200)` | Ascending | DB dropdown (`Take(200)`) |
| 49 | `GET /api/v1/sales/products/options` | `SalesOrdersController.GetProductOptions` | `SalesOrderService.GetProductOptionsAsync` | `OrderBy(Commodity.DisplayName).ThenBy(Sku)` | Ascending | DB |
| 50 | `GET /api/v1/sales/skus` | `SalesProductSkusController.GetSkus` | `SalesProductSkuService.GetSkusAsync` | `OrderBy(Commodity.DisplayName).ThenBy(Sku)` | Ascending | DB |
| 51 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | `SupplierProcurementController.GetGoodsReceipts` | `GoodsReceiptService.GetReceiptsAsync` | `OrderByDescending(ReceivedAtUtc)` | **Descending** | DB |
| 52 | `GET /api/v1/identity/resolve` | `IdentityController.ResolveQuery` | `PersonIdentityService.LookupCandidatesAsync` | Loads `OrderBy(CreatedAtUtc).ThenBy(Id)` -> ranks in-memory by match score | Business | In-memory identity scoring (`EXACT_AADHAAR`, `MobileExact`, etc.) |
| 53 | `POST /api/v1/identity/resolve` | `IdentityController.ResolvePost` | Same as #52 | Same as #52 | Business | Same as #52 |
| 54 | `POST /api/v1/persons/lookup-identity` | `PersonsController.LookupIdentity` | Same as #52 | Same as #52 | Business | Same as #52 |
| 55 | `POST /api/v1/supplier-procurement/purchase-orders/eligible-suppliers` | `SupplierProcurementController.GetEligibleSuppliers` | `PurchaseOrderService.GetEligibleSuppliersAsync` | In-memory `OrderByDescending(PreferredLineCount).ThenBy(SupplierName)` | Business | In-memory ranked supplier matching |

---

## 4. Existing Sorting Implementation

No centralized sorting engine or `IQueryable` sort helper exists anywhere in `D:\Manoj_Space\projects\FPC Backend`. Instead:
- **`PaginationQuery` (`src/Fpc.Application/Common/Pagination/PaginationQuery.cs`)** declares `string? SortBy { get; init; }` and `bool SortDescending { get; init; } = false;`, documenting `"evaluated by feature-specific whitelists"`.
- **Six services** (`FpcService`, `OnboardRecordService`, `FarmerService`, `FarmerSurveyService`, `ShareholderService`, `BusinessCatalogService` x 2 queries) manually repeat an inline tuple `switch` on `(pagination.SortBy?.Trim().ToLowerInvariant(), pagination.SortDescending)`.
- **Nineteen paginated endpoints** ignore `SortBy` completely (`LocationsController.GetSyncRuns` accepts `PaginationQuery` and discards `SortBy`/`SortDescending`; `LocationsController.GetVillagesByDistrict` and `FarmerPurchaseService.GetApprovalHistoryAsync` take raw `int`s; all other 14 use custom `*FilterRequest` classes/records without sort fields).

---

## 5. Existing Pagination Implementation

Centralized pagination already exists in:
- **`Fpc.Application/Common/Pagination/PaginationQuery.cs`**: `DefaultPageNumber = 1`, `DefaultPageSize = 10`, `MaxPageSize = 100`, `SortBy`, `SortDescending`.
- **`Fpc.Application/Common/Pagination/QueryablePaginationExtensions.cs`**: Two async EF Core helpers (`ToPagedResultAsync<T>` and `ToPagedResultAsync<TSource, TResult>`) performing `await query.CountAsync(ct)` followed by `Skip(...).Take(...).ToListAsync(ct)`.
- **`Fpc.Application/Common/Models/PagedResult.cs`**: Standard envelope (`Items`, `TotalCount`, `PageNumber`, `PageSize`, `TotalPages`, `HasPreviousPage`, `HasNextPage`, `FirstItemIndex`, `LastItemIndex`, `PagedResult<T>.Empty`).

**Adoption gap:** Out of 25 paginated APIs, **11** bypass `ToPagedResultAsync` and re-implement `CountAsync` + `Skip` + `Take` + `Math.Clamp` manually (`FpcService`, `OnboardRecordService`, `ShareholderService`, `BusinessPartnerService` x2, `StoreService`, `CommodityTaxService`, `ProcurementService`, `SalesOrderService`, `InputCatalogueService` x2). Extending `ToPagedResultAsync` to accept sorting parameters makes full-pipeline reuse irresistible for every service.

---

## 6. Current Inconsistencies & Defects Identified

1. **Product Approvals Screen Displays `UPDATED` Without Sorting By It (`GET /api/v1/farmer-purchases/products/approvals`):**
   - `FarmerPricingAndApprovalsPage.tsx` renders an `UPDATED` column (`farmerApprovalUpdatedAtUtc`), while `FarmerPurchaseService.GetApprovalQueueAsync` hardcodes `.OrderBy(p => p.Name).ThenBy(p => p.Sku)`. Newly created products or recently approved/rejected products get buried alphabetically.
2. **Input Products Admin List Alphabetical Only (`GET /api/v1/supplier-procurement/input-products`):**
   - Newly created FPC Input Products sort alphabetically (`Name ASC`), whereas newly created Farmer Selling Prices (`GET /api/v1/farmer-purchases/pricing`) already sort `LastModifiedAtUtc ?? CreatedAtUtc DESC`.
3. **Directory Listings Lack Configurable `updatedAt`/`createdAt` Descending Option:**
   - `Buyers`, `Suppliers`, `Stores`, `Fpcs/paged`, `Farmers` all default ascending by code/name, and `Buyers`/`Suppliers`/`Stores` cannot even be overridden by callers via `?sortBy=`.
4. **Incomplete / Buggy Tuple `switch` Statements:**
   - `FarmerSurveyService.GetSurveysPagedAsync`: omits `("created", true)` (`created` + `Desc` hits wildcard `_`).
   - `ShareholderService.GetShareholdersPagedAsync`: omits `("created", true)` (`created` + `Desc` hits wildcard `_`).
   - `BusinessCatalogService.GetActivitiesPagedAsync`: omits `("displayorder", false)` explicit case (falls to `_`).
5. **Missing Deterministic Tie-Breakers Across 15+ Queries:**
   - `Buyers`, `Suppliers`, `Stores`, `Procurement.Vouchers`, `SalesOrders`, `PurchaseOrders`, `FarmerPurchases`, `FarmerPricingConfigs`, `StoreBatches`, `CommodityTaxConfigs`, `InputCatalogue`, `FarmerWithdrawals`, `MemberBankAccounts`, `FarmerFinanceLedger` lack `.ThenBy(x => x.Id)` (critical on non-unique columns like `OrderDate`, `TransactionDate`, `Name`, and cross-tenant `BuyerCode`/`SupplierCode`/`StoreCode`).
6. **Inconsistent Bank Account Secondary Sort:**
   - `MemberBankAccountsController` sorts `IsPrimary DESC, CreatedAtUtc ASC`, while `FarmerFinanceController` sorts `IsPrimary DESC, CreatedAtUtc DESC`.
7. **Parameter Contract Fragmentation:**
   - 7 endpoints take `[FromQuery] PaginationQuery`, 14 endpoints use custom `*FilterRequest` DTOs without `SortBy`/`SortDirection`, and 2 take raw ints (`pageNumber`, `pageSize`).
8. **Silent `SortBy` Discard:**
   - `LocationsController.GetSyncRuns` accepts `PaginationQuery`, then discards `SortBy` and `SortDescending`.

---

## 7. Recommended Centralized Sorting Architecture

**Recommended Pattern:** **Per-Endpoint Strongly-Typed `SortProfile<T>` + Shared `ISortableQuery` + `QueryableSortingExtensions` integrated into `QueryablePaginationExtensions`**, located inside `Fpc.Application/Common/Pagination/`.

### Why This Pattern Fits FPC Best (Phase 8 Architecture Comparison)

| Option Evaluated | Verdict | Rationale |
| :--- | :--- | :--- |
| **1. Strongly-Typed `SortProfile<T>` + `IQueryable` Extensions** | **RECOMMENDED** | Zero reflection; compile-time verified lambdas `Expression<Func<T, TKey>>` without boxing (`object`); explicit per-endpoint defaults + strict whitelist; works directly with `EF.Functions`, joins/navigations (`b.BusinessPartner.BusinessName`), and `COALESCE`; trivial to unit-test with EF/InMemory/PostgreSQL. |
| **2. Centralized Reflection / Dynamic LINQ String Parsing** | Rejected | Breaks refactoring safety, requires runtime property lookup or NuGet `System.Linq.Dynamic.Core`, risks exposing internal entity properties unless paired with a whitelist anyway, and struggles with computed expressions like `LastModifiedAtUtc ?? CreatedAtUtc` or `ExpiryDate == null ? 1 : 0`. |
| **3. Global Registry by Entity Type Only (`SortRegistry<TEntity>`)** | Partially useful only if keyed by endpoint | Same entity (`InputProduct`) needs *different* defaults on `/input-products` (`updatedAt DESC`), `/farmer-purchases/catalogue` (`name ASC`), and `/products/approvals` (`approvalUpdatedAt DESC`)! Profiles must be **named per endpoint/use-case**, not 1:1 per entity. |
| **4. Attribute-Based (`[Sortable]`) on DTO/Entity** | Rejected | Forces coupling between API query fields and EF Entities, cannot express cross-navigation joins cleanly, and scatters configuration across DTOs. |
| **5. EF Core Interceptor / Global Query Filter** | Rejected | Global filters cannot be overridden per request or vary by endpoint use-case, inject unwanted `ORDER BY` into `COUNT(*)` / `AnyAsync` / single-row `FirstOrDefaultAsync` / subqueries, and degrade write/lookup performance. |

### Core Building Blocks (`Fpc.Application/Common/Pagination/`)

1. **`SortDirection.cs`**:
   ```csharp
   public enum SortDirection { Asc = 0, Desc = 1 }
   ```
2. **`ISortableQuery.cs`**:
   Common interface implemented by `PaginationQuery` AND all custom `*FilterRequest` DTOs:
   ```csharp
   public interface ISortableQuery
   {
       string? SortBy { get; }
       string? SortDirection { get; }
       bool SortDescending { get; }
       string? ThenBy { get; }
       string? ThenDirection { get; }
   }
   ```
3. **`SortColumn<T, TKey>` (implementing internal `ISortColumn<T>`)**:
   Stores the unboxed `Expression<Func<T, TKey>> KeySelector` and `SortDirection DefaultDirectionForColumn`. Calling `ApplyPrimary` or `ApplyThen` emits `Queryable.OrderBy` / `OrderByDescending` / `ThenBy` / `ThenByDescending` with exact `TKey` — preventing EF Core type-cast wrappers and preserving PostgreSQL B-tree index scans!
4. **`SortProfile<T>` (Immutable Builder / Definition per Endpoint)**:
   - Declares `DefaultColumns` (1 or more default sort expressions + directions — supports complex defaults like `(ExpiryDate == null ? 1 : 0) ASC, ExpiryDate ASC, CreatedAtUtc ASC` or `SurveyYear DESC, VersionNumber DESC, CreatedAtUtc DESC`).
   - Declares `AllowedColumns` (`Dictionary<string, ISortColumn<T>>` case-insensitive) with optional aliases (e.g., `"updated"` & `"updatedAt"`, `"created"` & `"createdAt"`).
   - Declares mandatory `TieBreaker` (`Expression<Func<T, object>>` or typed `ISortColumn<T>` such as `x => x.Id`, always appended as `.ThenBy(...)` unless already present!).
   - Also supports **`SortSpecification<TSource>`** for already-in-memory collections (`BuyerReceivablesCalculator`, `EligibleSuppliers`) via a tiny shared `IEnumerable<T>` companion helper if desired, while keeping SQL `IQueryable<T>` as the primary path.
5. **`QueryableSortingExtensions.cs`**:
   - Validates `ISortableQuery` against `SortProfile<T>` (`ValidateAndResolve(query)`).
   - Applies `Default` OR `(SortBy + Direction [+ ThenBy + ThenDirection])`, automatically appends `TieBreaker`, and returns `IOrderedQueryable<T>`.
6. **`QueryablePaginationExtensions.cs` Overload**:
   - `query.ToPagedResultAsync(ISortableQuery request, SortProfile<T> profile, int pageNumber, int pageSize, CancellationToken ct)`
   - Executes `CountAsync()` **before** `OrderBy(...)` (optimization!), then `query.ApplySort(request, profile).Skip(...).Take(...).Select(...).ToListAsync(ct)`.

---

## 8. Sorting Request Contract & Legacy Compatibility

### Query Parameter Contract
Support **both** the target industry-standard REST parameters requested in Phase 3 **and** existing FPC `SortDescending` boolean seamlessly:

```text
?pageNumber=1&pageSize=10&sortBy=updatedAt&sortDirection=desc
?pageNumber=1&pageSize=20&sortBy=updatedAt&sortDirection=desc&thenBy=name&thenDirection=asc
```

### Updated `PaginationQuery` (`Fpc.Application/Common/Pagination/PaginationQuery.cs`)
Preserve every existing property and default (`Assert.False(new PaginationQuery().SortDescending)` passes untouched!):
- `public int PageNumber { get; init; }` (min 1)
- `public int PageSize { get; init; }` (default 10, max 100)
- `public string? SortBy { get; init; }`
- `public bool SortDescending { get; init; } = false;` *(kept for 100% backward compatibility with existing callers/tests)*
- **New additive properties:**
  - `public string? SortDirection { get; init; }` *(`"asc"` or `"desc"`, case-insensitive)*
  - `public string? ThenBy { get; init; }`
  - `public string? ThenDirection { get; init; }` *(`"asc"` or `"desc"`, case-insensitive)*

### Precedence & Resolution Rules (Critical Frontend Compatibility Fix!)
Remember our finding in `D:\Manoj_Space\projects\FPC\src\shared\hooks\usePaginationState.ts`: existing frontend pages serialize `{ pageNumber, pageSize, sortBy: undefined, sortDescending: false }`. Therefore:

| Caller Input | Resolved Behavior |
| :--- | :--- |
| `SortBy` is `null` / whitespace (and `ThenBy` is `null` / whitespace) | **Ignore default `SortDescending = false`** and apply the endpoint's **`SortProfile<T>.DefaultSort`** (e.g., `UpdatedAt DESC` / `CreatedAt DESC` or business default). *(Note: if `SortDirection` is non-empty while `SortBy` is null, still validate `SortDirection` or reject as `ValidationException` "sortDirection requires sortBy".)* |
| `SortBy` is specified + `SortDirection` is specified (`"asc"` \| `"desc"`) | Use explicit `SortDirection` (takes precedence over `SortDescending`). |
| `SortBy` is specified + `SortDirection` is `null` + `SortDescending == true` | Use `SortDirection.Desc`. |
| `SortBy` is specified + `SortDirection` is `null` + `SortDescending == false` | If caller explicitly sent `sortDescending=false` OR `SortColumn.NaturalDirection`? Resolve as `Asc` if `SortDescending` explicitly present or default to column's `NaturalDirection` (`Asc` for text/code, preserving existing `?sortBy=name` behavior). Documented explicitly in XML docs & OpenAPI! |
| `ThenBy` is specified | Validated against `SortProfile<T>.AllowedColumns`; rejects circular same-column `ThenBy == SortBy` or invalid value cleanly. `ThenDirection` defaults to column `NaturalDirection` (or `Asc`) if omitted. |

### Upgrading Group-B `*FilterRequest` DTOs
- Mutable filter classes (`PartnerFilterRequest` -> `BuyerFilterRequest`, `SupplierFilterRequest`; `StoreFilterRequest`): Inherit `PaginationQuery` (replacing duplicate `PageNumber`/`PageSize` properties while preserving property names/defaults).
- Positional record filters (`FarmerCatalogueFilterRequest`, `FarmerPurchaseFilterRequest`, `FarmerSellingPriceFilterRequest`, `InputProductApprovalFilterRequest`, `StoreInputBatchFilterRequest`, `PurchaseVoucherFilterRequest`, `SalesOrderFilterRequest`, `CommodityTaxFilterRequest`, `CatalogueFilterRequest`, `InputProductFilterRequest`, `PurchaseOrderFilterRequest`): Add optional trailing properties with `= null` / `= false` defaults (`string? SortBy = null, string? SortDirection = null, bool SortDescending = false, string? ThenBy = null, string? ThenDirection = null`) implementing `ISortableQuery`, so existing positional constructor calls in tests compile with ZERO breaking changes!
- Raw `int` endpoints (`LocationsController.GetSyncRuns`, `LocationsController.GetVillagesByDistrict`, `FarmerPurchasesController.GetApprovalHistory`): Wire `PaginationQuery` (`GetSyncRuns` already takes it — stop dropping `SortBy`!; add optional `SortBy`/`SortDirection` to `GetApprovalHistory` / `GetVillagesByDistrict`).

---

## 9. Default Sorting Strategy (Chronological DESC vs. Business Exceptions)

Every list/paginated endpoint is assigned its default by domain semantics — **never blindly `UpdatedAtUtc DESC` everywhere**:

### Tier 1 — Audit / Modified Timestamp Descending (`COALESCE(SpecificUpdatedAtUtc, LastModifiedAtUtc, CreatedAtUtc) DESC`)
- `GET /api/v1/farmer-purchases/products/approvals`: **`COALESCE(FarmerApprovalUpdatedAtUtc, LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC`** — Fixes the exact `/fpc/procurement/farmer-orders/manage` `UPDATED` column bug!
- `GET /api/v1/farmer-purchases/pricing`: Already uses `COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC` — standardize with `, Id ASC`.
- `GET /api/v1/supplier-procurement/input-products`: Upgrade default from `Name ASC` → **`COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC`** (management view where newly created/edited input products should surface first).
- `GET /api/v1/buyers`, `GET /api/v1/suppliers`, `GET /api/v1/stores`: Evaluate changing default from Code `ASC` → **`COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC`** so newly onboarded or edited buyers/suppliers/stores appear at top of directory tables! *(Flagged in Section 22 for explicit user sign-off if any dropdown caller expects Code order: note `SalesOrders.GetBuyerOptions` and `Stores.GetStoreSummaries` keep alphabetical/code order specifically for dropdowns!)*
- `GET /api/v1/fpcs/paged` & `GET /api/v1/farmers`: Evaluate keeping current defaults vs switching to `COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC`:
  - `fpcs/paged`: Currently `Name ASC`, whereas `onboard-records` already defaults `CreatedAtUtc DESC`! Recommend defaulting `fpcs/paged` to `COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC` (while TSF `PendingApprovals` and `AllFpcs` benefit immediately from newest-updated/registered FPCs first!).
  - `farmers`: Currently `MemberCode ASC` (directory numbering); recommend **`COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC`** (or confirm in Gate Section 22 whether Member Code `ASC` is preferred for `FarmersPage`).

### Tier 2 — Creation / Transaction / Business Event Date Descending
- `GET /api/v1/fpc-invitations` & `onboard-records`: `CreatedAtUtc DESC, Id ASC` *(preserve existing)*
- `GET /api/v1/shareholders`: `CreatedAtUtc DESC, Id ASC` *(or `COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC` — note drafts/amendments benefit from `LastModifiedAtUtc ?? CreatedAtUtc DESC`!)*
- `GET /api/v1/farmer-surveys` & `/farmer/{id}`: `SurveyYear DESC, VersionNumber DESC, CreatedAtUtc DESC, Id ASC` *(preserve existing)*
- `GET /api/v1/procurement/vouchers`: `PurchaseDate DESC, CreatedAtUtc DESC, Id ASC` *(or keep `CreatedAtUtc DESC, Id ASC` — business `PurchaseDate DESC, CreatedAtUtc DESC` matches `SalesOrders`, `PurchaseOrders`, `FarmerPurchases`!)*
- `GET /api/v1/sales/orders`: `OrderDate DESC, CreatedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/supplier-procurement/purchase-orders`: `OrderDate DESC, CreatedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/farmer-purchases`: `TransactionDate DESC, IssuedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/farmer-purchases/products/{id}/approval-history`: `CreatedAtUtc DESC, Id DESC` *(preserve existing)*
- `GET /api/v1/supplier-procurement/purchase-orders/{id}/receipts`: `ReceivedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/farmer-finance/farmers/{farmerId}/withdrawals`: `RequestedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/business-partners/{id}/documents`: `CreatedAtUtc DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/procurement/tax-configs`: `EffectiveFromDate DESC, Id ASC` *(preserve existing + add `Id`)*
- `GET /api/v1/locations/sync-runs`: `StartedAt DESC, RunId DESC` (currently `RunId DESC`, which is identity-sequential and equivalent to `StartedAt DESC` — keep `RunId DESC` as primary/tie-breaker!)

### Tier 3 — Protected Business-Specific Ordering (Must NOT Switch to Date DESC)
- **Catalogues & Pickers (`Name ASC` / `DisplayOrder ASC`):**
  - `GET /api/v1/supplier-procurement/catalogue` (`Name ASC, Sku ASC, Id ASC`)
  - `GET /api/v1/farmer-purchases/catalogue` (`Name ASC, Sku ASC, Id ASC`)
  - `GET /api/v1/catalog/commodities/paged` (`DisplayOrder ASC, DisplayName ASC, Id ASC`)
  - `GET /api/v1/catalog/activities/paged` (`DisplayOrder ASC, Name ASC, Id ASC`)
  - `GET /api/v1/catalog/fpc-business-activities` (`DisplayOrder ASC, Name ASC`)
  - `GET /api/v1/catalog/tax-configs/paged` (`Commodity.DisplayName ASC, EffectiveFromDate DESC, Id ASC`) — *(or allow `?sortBy=effectiveFrom` / `updatedAt` override while keeping Commodity + latest effective rate as default!)*
  - All dropdown/autocomplete endpoints (`business-partners/lookup`, `procurement/eligible-farmers`, `procurement/eligible-warehouses`, `sales/buyers/options`, `sales/products/options`, `sales/skus`, `stores/summary`, `fpcs`).
- **Geographical Hierarchies (`NameEnglish ASC`):**
  - `GET /api/v1/locations/states`, `districts`, `districts/{code}/villages`.
- **FEFO Batch Allocation & Shelf Priority:**
  - `GET /api/v1/farmer-purchases/store-batches`: `ExpiryDate == null ? 1 : 0 ASC, ExpiryDate ASC, CreatedAtUtc ASC, Id ASC`.
- **Account Ledgers (Running Balance Accuracy) & Overdue Priority:**
  - `GET /api/v1/buyers/{id}/ledger` (`EntryDate ASC, SortUtc ASC, ReferenceNumber ASC`)
  - `GET /api/v1/farmer-finance/farmers/{id}/ledger` (`EntryDate ASC, PostedAtUtc ASC, Id ASC`) — *(keep chronological ASC so `RunningBalance` reads top-to-bottom naturally, while optionally allowing `?sortDirection=desc` for view-only reverse ledger!)*
  - `GET /api/v1/buyers/{id}/outstanding-dues` (`DueDate ASC, OrderDate ASC, OrderNumber ASC`).
- **Primary-First & Document Versioning:**
  - `GET /api/v1/fpcs/{id}/documents/history` (`VersionNumber DESC`)
  - `GET /api/v1/*/documents` (`DocumentType ASC, VersionNumber DESC`)
  - `GET /api/v1/bank-accounts/person/{personId}` & `/farmer-finance/farmers/{id}/bank-accounts` (**Standardize secondary sort** to `IsPrimary DESC, CreatedAtUtc DESC, Id ASC` so newest bank account appears first after Primary!).
- **Identity / Supplier Ranked Lookups:**
  - `LookupCandidatesAsync` (score descending), `GetEligibleSuppliersAsync` (`PreferredLineCount DESC, SupplierName ASC`).

---

## 10. Endpoint-Specific Configuration & 11. Allowed Sortable Fields

Each paginated API receives a dedicated strongly typed `SortProfile<T>` inside its module (e.g., `FarmerPurchaseSortProfiles`, `FarmerSortProfiles`, `PartnerSortProfiles`, etc.):

| Endpoint | Default Sort (with Tie-Breaker) | Allowed `sortBy` Keys (+ Case-Insensitive Aliases) |
| :--- | :--- | :--- |
| `GET /api/v1/farmer-purchases/products/approvals` | `updatedAt DESC, Id ASC` (`COALESCE(FarmerApprovalUpdatedAtUtc, LastModifiedAtUtc, CreatedAtUtc)`) | `updatedAt` (`updated`), `createdAt` (`created`), `name`, `sku`, `approvalStatus` (`status`), `category` |
| `GET /api/v1/farmer-purchases/pricing` | `updatedAt DESC, Id ASC` (`COALESCE(LastModifiedAtUtc, CreatedAtUtc)`) | `updatedAt` (`updated`), `createdAt` (`created`), `productName` (`name`), `sku`, `effectiveInclusivePrice` (`price`), `effectiveFromDate` (`effectiveFrom`) |
| `GET /api/v1/farmer-purchases` | `transactionDate DESC, issuedAtUtc DESC, Id ASC` | `transactionDate` (`date`), `issuedAt` (`createdAt`, `created`), `receiptNumber`, `transactionNumber`, `grandTotalAmount` (`total`), `farmerName`, `status` |
| `GET /api/v1/farmer-purchases/store-batches` | `(ExpiryDate == null ? 1 : 0) ASC, expiryDate ASC, createdAtUtc ASC, Id ASC` | `expiryDate` (`expiry`), `createdAt` (`created`), `remainingQuantity` (`remaining`), `receivedQuantity` (`received`), `batchNumber` (`batch`), `productName` (`name`) |
| `GET /api/v1/farmer-purchases/catalogue` | `name ASC, sku ASC, Id ASC` | `name`, `sku`, `category` *(price/stock calculated post-query — keep DB sort keys safe!)* |
| `GET /api/v1/farmer-purchases/products/{id}/approval-history` | `createdAt DESC, Id DESC` | `createdAt` (`created`), `fromStatus`, `toStatus` |
| `GET /api/v1/supplier-procurement/input-products` | `updatedAt DESC, Id ASC` | `updatedAt` (`updated`), `createdAt` (`created`), `name`, `sku`, `category`, `isActive` |
| `GET /api/v1/supplier-procurement/catalogue` | `name ASC, sku ASC, Id ASC` | `name`, `sku`, `category`, `updatedAt`, `createdAt` |
| `GET /api/v1/supplier-procurement/purchase-orders` | `orderDate DESC, createdAt DESC, Id ASC` | `orderDate` (`date`), `createdAt` (`created`), `updatedAt`, `poNumber`, `grandTotalAmount` (`total`), `expectedDeliveryDate`, `status` |
| `GET /api/v1/sales/orders` | `orderDate DESC, createdAt DESC, Id ASC` | `orderDate` (`date`), `createdAt` (`created`), `updatedAt`, `orderNumber`, `dueDate`, `grandTotalAmount` (`total`), `buyerName`, `status` |
| `GET /api/v1/procurement/vouchers` | `purchaseDate DESC, createdAt DESC, Id ASC` | `purchaseDate` (`date`), `createdAt` (`created`), `updatedAt`, `voucherNumber`, `grandTotalAmount` (`total`), `totalQuantityKg` (`quantity`), `farmerName`, `status` |
| `GET /api/v1/buyers` | `updatedAt DESC, Id ASC` *(or `buyerCode ASC` if confirmed)* | `updatedAt` (`updated`), `createdAt` (`created`), `buyerCode` (`code`), `businessName` (`name`), `creditLimit`, `paymentTermsDays`, `status` |
| `GET /api/v1/suppliers` | `updatedAt DESC, Id ASC` *(or `supplierCode ASC` if confirmed)* | `updatedAt` (`updated`), `createdAt` (`created`), `supplierCode` (`code`), `businessName` (`name`), `supplierCategory` (`category`), `paymentTermsDays`, `status` |
| `GET /api/v1/stores` | `updatedAt DESC, Id ASC` *(or `storeCode ASC` if confirmed)* | `updatedAt` (`updated`), `createdAt` (`created`), `storeCode` (`code`), `storeName` (`name`), `district`, `openingDate`, `status` |
| `GET /api/v1/fpcs/paged` | `updatedAt DESC, Id ASC` *(or `createdAt DESC`)* | `updatedAt` (`updated`), `createdAt` (`created`), `name`, `state`, `district`, `status` |
| `GET /api/v1/fpc-invitations/onboard-records` | `createdAt DESC, RawId ASC` | `createdAt` (`created`), `name`, `state`, `district` |
| `GET /api/v1/farmers` | `updatedAt DESC, Id ASC` *(or `memberCode ASC` if confirmed)* | `updatedAt` (`updated`), `createdAt` (`created`), `memberCode` (`membercode`), `fullName` (`fullname`, `name`), `village`, `totalLandAcres` (`acres`) |
| `GET /api/v1/farmer-surveys` & `/farmer/{id}` | `surveyYear DESC, versionNumber DESC, createdAt DESC, Id ASC` | `surveyYear` (`year`), `versionNumber` (`version`), `createdAt` (`created`), `updatedAt`, `surveyDate`, `totalLandAcres` (`acres`) |
| `GET /api/v1/shareholders` | `updatedAt DESC, Id ASC` *(or `createdAt DESC`)* | `updatedAt` (`updated`), `createdAt` (`created`), `fullName` (`name`), `shareholderCode` (`code`), `totalShares` (`shares`), `totalShareCapital` |
| `GET /api/v1/catalog/commodities/paged` | `displayOrder ASC, displayName ASC, Id ASC` | `displayOrder` (`displayorder`), `exactName` (`exactname`), `displayName` (`displayname`, `name`), `code`, `updatedAt`, `createdAt` |
| `GET /api/v1/catalog/activities/paged` | `displayOrder ASC, name ASC, Id ASC` | `displayOrder` (`displayorder`), `name`, `code`, `updatedAt`, `createdAt` |
| `GET /api/v1/catalog/tax-configs/paged` | `commodityName ASC, effectiveFromDate DESC, Id ASC` | `commodityName` (`name`), `effectiveFromDate` (`effectiveFrom`), `gstRatePercent` (`rate`), `updatedAt`, `createdAt` |
| `GET /api/v1/locations/sync-runs` | `runId DESC` | `runId`, `startedAt`, `completedAt`, `resourceName`, `status` |
| `GET /api/v1/locations/districts/{code}/villages` | `nameEnglish ASC, villageCode ASC` | `nameEnglish` (`name`), `villageCode` (`code`) |

---

## 12. Secondary Sorting, Null Handling & Deterministic Tie-Breaking

1. **Multi-Column Sorting (`ThenBy` & `ThenDirection`):**
   - `ApplySort` chains `primary` → optional `secondary` (`ThenBy`/`ThenDirection`) → `profile.PostSort` (if default multi-column like `TransactionDate DESC, IssuedAtUtc DESC`) → `profile.TieBreaker` (`ThenBy(x => x.Id)`).
   - Never apply `.OrderBy` twice (which overwrites the primary sort in LINQ); always use `.ThenBy` / `.ThenByDescending` for secondary and tie-breaker columns.
2. **Invalid Sort Handling Policy (Strict & Consistent Across All APIs):**
   - **Unsupported `sortBy` or `thenBy`:** Throw `ValidationException("sortBy", $"Invalid sort field '{sortBy}'. Allowed values: {string.Join(", ", profile.AllowedKeys)}.")` → HTTP **`400 Bad Request`** (structured RFC 7807 ProblemDetails via `GlobalExceptionMiddleware`).
   - **Invalid `sortDirection` or `thenDirection`** (anything other than empty, `"asc"`, `"desc"` case-insensitive): Throw `ValidationException("sortDirection", "Sort direction must be 'asc' or 'desc'.")` → HTTP **`400 Bad Request`**.
   - **Why Strict `400` instead of silent fallback?** Prevents client typos (`?sortBy=updateAt`) from silently returning unexpected order while telling developers the exact allowed fields. *(Note: During rollout verification, verify all existing FE callers send only valid keys — right now FE only sends `'created'` in `OnboardNewFpcPage` and `undefined` elsewhere!)*
3. **Nullable Date/Timestamp Handling in PostgreSQL (`NULLS FIRST` vs `COALESCE`):**
   - In PostgreSQL, `ORDER BY nullable_col DESC` places `NULL` **FIRST** (`NULLS FIRST` is PostgreSQL's default for `DESC`). If a nullable timestamp (`LastModifiedAtUtc`, `FarmerApprovalUpdatedAtUtc`, `ApprovedAtUtc`) is sorted descending directly, never-modified rows (`NULL`) jump *above* newly updated rows!
   - **Solution 1 (Preferred for `updatedAt` columns):** Map `"updatedAt"` to a non-null coalesced EF expression:
     `p => p.FarmerApprovalUpdatedAtUtc ?? p.LastModifiedAtUtc ?? p.CreatedAtUtc` → SQL `COALESCE(farmer_approval_updated_at_utc, last_modified_at_utc, created_at_utc) DESC`! Every row is non-null (`CreatedAtUtc` is `NOT NULL`), so newly created AND recently modified rows naturally rank at the very top chronologically.
   - **Solution 2 (Optional null-pushing columns like `ExpiryDate` on FEFO `StoreInputBatch`):** Preserve the explicit `b => b.ExpiryDate == null ? 1 : 0` primary discriminator (already implemented in `FarmerPurchaseService.GetStoreBatchesAsync`).
4. **Equal Timestamps & Tie-Breaking:**
   - Every `SortProfile<T>` automatically appends `.ThenBy(profile.TieBreaker)` (e.g., `x => x.Id` or `RunId`/`VillageCode`), guaranteeing zero row-shuffling or duplicate/skipped rows across `Skip`/`Take` pages when two records share the exact same millisecond timestamp or `DateOnly`.

---

## 13. PostgreSQL Query Strategy & Execution Plans

Pipeline enforced by `QueryablePaginationExtensions.ToPagedResultAsync(query, request, profile, selector, ct)`:
1. Filter by tenant (`FpcId == fpcId`), RLS session GUCs, soft-delete (`!IsDeleted`), and authorization checks.
2. Apply search & business filters on `IQueryable<T>`.
3. Compute `totalCount = await query.CountAsync(ct)` **without** unnecessary `OrderBy` in the `COUNT(*)` SQL.
4. If `totalCount == 0`, return `PagedResult.Empty(...)` immediately (skips the second DB round-trip completely!).
5. Otherwise: `await query.ApplySort(request, profile).Skip((page - 1) * size).Take(size).Select(selector).ToListAsync(ct)`.

### Read-Only PostgreSQL `EXPLAIN` Observations (`fpc_management_dev`, `2026-12-18`)
Representative read-only `EXPLAIN (COSTS ON)` checks run against local PostgreSQL 18 showed:
- **`farmer_purchases` (`ORDER BY transaction_date DESC, issued_at_utc DESC, id ASC LIMIT 10`):**
  PostgreSQL planner selects **`Index Scan Backward using ix_farmer_purchases_fpc_date`** on `(fpc_id, transaction_date, issued_at_utc)` + tiny `Incremental Sort`, proving existing composite B-tree indexes already accelerate backward chronological scans!
- **`input_products` (`ORDER BY COALESCE(farmer_approval_updated_at_utc, last_modified_at_utc, created_at_utc) DESC, id ASC LIMIT 10`):**
  Currently executes `Seq Scan` + `Sort` (only `pk_input_products`, `ix_input_products_commodity_active`, `ix_input_products_fpc_category_active`, and unique variant/SKU indexes exist). Adding an expression or covering partial index will eliminate top-N sort on large FPC product tables.
- **`business_partners` (`ORDER BY created_at_utc DESC, id ASC LIMIT 10`):**
  Currently executes `Seq Scan` + `Sort` because `business_partners` has `ix_business_partners_fpc_name` and `fpc_status`, not a date index.

---

## 14. PostgreSQL Index Audit & Targeted Recommendations

Inspected live `pg_indexes` across **26** core tables (`145` existing indexes verified):

### Existing Composite Date Indexes Already Well-Aligned (No New Index Needed Now)
- `farmer_purchases`: `ix_farmer_purchases_fpc_date (fpc_id, transaction_date, issued_at_utc)` (and `fpc_farmer_date`, `fpc_store_date`)
- `purchase_orders`: `ix_purchase_orders_fpc_status_date (fpc_id, status, order_date)` & `ix_purchase_orders_order_date`
- `sales_orders`: `ix_sales_orders_fpc_status_date (fpc_id, status, order_date)` & `ix_sales_orders_date_status`
- `purchase_vouchers`: `ix_purchase_vouchers_status_date (fpc_id, status, purchase_date)`
- `withdrawal_requests`: `ix_withdrawal_requests_farmer_date (fpc_id, farmer_id, requested_at_utc)`
- `party_ledger_entries`: `ix_party_ledger_entries_party_date (fpc_id, party_type, party_id, entry_date, posted_at_utc)`
- `input_product_approval_histories`: `ix_input_product_approval_histories_product (fpc_id, input_product_id, created_at_utc)`
- `lgd_villages`: `ix_lgd_villages_district_active_name_code (district_code, is_active, name_english, village_code)`

### Targeted High-Value Additive Indexes (Recommended ONLY for High-Volume Default Chronological Queries)
*(Do NOT index every optional `SortBy` column automatically — add selectively via one future additive EF Core migration only where default `Skip`/`Take` queries scan unindexed sort keys at scale)*:
1. **`input_products`**: `(fpc_id, COALESCE(farmer_approval_updated_at_utc, last_modified_at_utc, created_at_utc) DESC, id ASC) WHERE is_deleted = false` — Supports both `/products/approvals` and `/input-products` Top-N index scan without full sort!
2. **`farmers`**: `(fpc_id, COALESCE(last_modified_at_utc, created_at_utc) DESC, id ASC) WHERE is_deleted = false` — If `farmers` adopts `updatedAt DESC` default (farmers are the highest-row tenant table).
3. **`farmer_surveys`**: `(fpc_id, survey_year DESC, version_number DESC, created_at_utc DESC, id ASC) WHERE is_deleted = false` — Matches exact default sort order!
4. **`shareholders`**: `(fpc_id, created_at_utc DESC, id ASC) WHERE is_deleted = false` (or coalesced updated expression matching final default).
5. **`business_partners` / `buyers` / `suppliers` / `stores`**: Evaluate only when row counts per FPC exceed ~5k rows; current `(fpc_id, status)` indexes suffice for medium tenants (~100–1,000 partners).

---

## 15. Pagination Integration

Correct unified query pipeline in `QueryablePaginationExtensions.ToPagedResultAsync`:
```text
[EF Global Tenant/SoftDelete Filter & Explicit FpcId Predicate]
  -> [Authorization / Role Visibility Predicate]
  -> [Search & Business Filters]
  -> [CountAsync(ct)]                      -- Fast exit if totalCount == 0
  -> [ApplySort(sortableQuery, profile)]   -- Primary + Secondary + Deterministic Id Tie-Breaker
  -> [Skip((page - 1) * pageSize).Take(pageSize)]
  -> [Select(projection)]                  -- Project DTOs in SQL where possible
  -> [ToListAsync(ct)]
```
All 11 services currently doing manual `CountAsync` + `Skip` + `Take` should be refactored to call `QueryablePaginationExtensions.ToPagedResultAsync`, eliminating duplicated clamping logic (`Math.Clamp(pageSize, 1, 100)`). Special handling preserved for:
- `OnboardRecordService` (`all = true` bypasses `Skip`/`Take` after `ApplySort` for CSV export).
- `FarmerService` (include `sortDirection`, `thenBy`, `thenDirection` in Redis/Valkey cache key if empty-filter queries remain cached!).

---

## 16. Frontend Compatibility & Integration Analysis

Inspected `D:\Manoj_Space\projects\FPC`:
- **`src/shared/types/pagination.types.ts`**: Currently defines `PaginationParams { pageNumber?, pageSize?, sortBy?, sortDescending? }`. Can add optional `sortDirection?: 'asc' | 'desc'`, `thenBy?: string`, `thenDirection?: 'asc' | 'desc'` **non-breakingly**.
- **`src/shared/hooks/usePaginationState.ts`**:
  - Already manages `pageNumber`, `pageSize`, `sortBy`, `sortDescending`, `toggleSort(field)` (which resets `pageNumber` to `1`), and `restorePageAfterRemoval`.
  - **Key Compatibility Detail:** `usePaginationState()` initializes `sortBy = undefined` and `sortDescending = false`. While `buildUrl` (`src/shared/api/utils/urlBuilder.ts`) drops `false` booleans, endpoints using RTK Query `{ url, params }` can still serialize `sortDescending=false`. Because our backend ignores `SortDescending` whenever `SortBy` is null/empty, **zero existing frontend pages break** and all pages automatically inherit backend descending chronological defaults without any UI redesign!
  - Note: For `OnboardNewFpcPage.tsx`, which explicitly sends `initialSortBy: 'created', initialSortDescending: true`, `'created'` maps cleanly via alias to `CreatedAtUtc DESC` — preserving identical behavior!
- **`src/shared/components/Table.tsx`**: Currently has no interactive column sorting props (`TableColumn<T>` is display-only). No UI changes or visible sort icons are needed unless/until explicitly requested later; when desired in the future, `Table.tsx` can accept optional `sortBy`, `sortDirection`, `onSortChange` hooked straight into `usePaginationState.toggleSort`.
- **RTK Query Cache Keys (`baseApi.ts` / `*Api.ts`)**: Because RTK Query caches by serialized endpoint argument object, adding optional `sortBy`/`sortDirection` automatically creates distinct cache entries per sort order, while existing list invalidation tags (`{ type: TAG_TYPES.*, id: 'LIST' }`) invalidate all sorted pages automatically.

---

## 17. Authorization & Tenant Isolation / PostgreSQL RLS Preservation

Inspected `Program.cs`, `ServiceCollectionExtensions.cs`, `TenantResolutionMiddleware.cs`, `AuthorizationIntent.cs`, `Permissions.cs`, and `FpcDbContext.cs`:
1. **Authentication & Policy Pipeline:** Endpoints declare `[RequirePermission(...)]` (handled by `PermissionAuthorizationPolicyProvider` + `PermissionAuthorizationHandler`) or `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, verified by `AuthorizationIntentAuditTests`. Centralized sorting operates purely inside Application/Infrastructure query layers — never bypassing controller attributes or `EndpointAuthorizationIntent`.
2. **Tenant Isolation & RLS (`TenantResolutionMiddleware` + `FpcDbContext` + PostgreSQL):**
   - `FpcAdmin` is always bound server-side to their DB-verified `FpcId`.
   - `TsfAdmin` only crosses tenants on `[AllowCrossTenant]` endpoints.
   - `TenantSessionDbConnectionInterceptor` sets `app.current_fpc_id` and `app.is_tsf_admin` on the PostgreSQL connection, enforced by `FORCE ROW LEVEL SECURITY`.
   - Applying `ApplySort` **after** `.Where(x => x.FpcId == fpcId && !x.IsDeleted)` and filter predicates guarantees sorting can never expose unauthorized or cross-tenant rows.
3. **Field-Level Privacy / Security:** Because `SortProfile<T>` strictly maps public camelCase whitelist keys (e.g., `"updatedAt"`, `"name"`) to explicit `Expression<Func<T, TKey>>` lambdas, clients can NEVER pass `"AadhaarHash"`, `"AccountNumberEncrypted"`, `"PasswordHash"`, `"IdempotencyKey"`, or arbitrary reflection paths! Validation errors list only allowed public key names.

---

## 18. Performance Strategy

1. **100% SQL Execution for Sorted Paging:** Ensure all EF Core `SortProfile<T>` expressions use SQL-translatable members (table columns, owned navigations like `BusinessPartner.BusinessName`, `Farmer.FullName`, `Commodity.DisplayName`, and `COALESCE` expressions — never C# client-evaluated helper methods!).
2. **Defer `OrderBy` Past `CountAsync`:** Keep `CountAsync` on the unsorted filtered `IQueryable<T>` so PostgreSQL never sorts rows just to count them.
3. **Project Inside `ToPagedResultAsync` Where Possible:** Continue using the projection overload `ToPagedResultAsync(..., selector, ct)` so only displayed columns travel over the wire.
4. **Watch Multi-Step In-Memory Filters (`FarmerPurchaseService.GetCatalogueAsync`):** Documented existing quirk where `GetCatalogueAsync` pages `InputProducts` before checking in-memory price/stock — keep awareness and avoid moving `ApplySort` into memory on any standard listing.
5. **Redis/Valkey Cache Key Completeness (`FarmerService`):** Update `FarmerService`'s cache key format from `p{PageNumber}_s{PageSize}_{SortBy}_{SortDescending}` to include `SortDirection`, `ThenBy`, `ThenDirection` so sorted responses never collide in L1/L2 cache!

---

## 19. Testing Strategy

1. **Unit Tests (`Fpc.Tests/Pagination/CentralizedSortingTests.cs`):**
   - Default sorting triggers descending chronological order when `SortBy` is null/empty even when `SortDescending == false`.
   - Explicit `?sortBy=...&sortDirection=asc|desc` and legacy `SortDescending = true` override default cleanly.
   - Multi-column secondary sort (`thenBy`, `thenDirection`) chains properly without overwriting primary order.
   - Validation rejects unknown `sortBy`, unknown `thenBy`, or invalid `sortDirection` (`"invalid"`) with `ValidationException` listing allowed keys.
   - Nullable timestamp coalescing (`FarmerApprovalUpdatedAtUtc ?? LastModifiedAtUtc ?? CreatedAtUtc`) places recently updated rows AND newly created rows ahead of older unedited rows (no PostgreSQL `NULLS FIRST` bug).
   - Equal timestamps sort deterministically across Page 1 / Page 2 via `Id` tie-breaker with zero overlap/gaps.
   - Alias normalization (`"updated"` == `"updatedAt"`, `"CREATED"` == `"createdAt"`).
2. **Integration Tests (PostgreSQL `fpc_management_dev` test harness / `Npgsql`):**
   - Representative endpoints across all major modules (`FarmerPurchases.GetApprovalQueueAsync`, `InputCatalogue.GetInputProductsAsync`, `BusinessPartners.GetBuyers/Suppliers`, `Stores`, `SalesOrders`, `PurchaseOrders`, `Procurement.Vouchers`, `Farmers`, `Shareholders`, `FarmerSurveys`, `Fpcs`, `OnboardRecords`).
   - Verify business-specific ordering (`StoreBatches` FEFO, `Catalog` DisplayOrder, `Locations` alphabetical, `FarmerLedger` chronological running balance) remains intact by default.
   - Assert generated SQL uses `ORDER BY ... LIMIT ... OFFSET ...` (via EF Core logging / command interceptor).
3. **Security Tests:**
   - Assert internal fields (e.g., `passwordHash`, `aadhaarEncrypted`, `idempotencyKey`, `__proto__`, SQL fragments `'CreatedAtUtc DESC; DROP TABLE'`) fail with `400 ValidationException`.
   - Verify `TsfAdmin` cross-tenant vs `FpcAdmin` tenant-isolated RLS policies still filter results before sorting.
   - Verify `AuthorizationIntentAuditTests` passes untouched.
4. **Performance Benchmarks (Post-Implementation Measurement):**
   - Measure `EXPLAIN ANALYZE` execution times and buffer reads on representative 10k-row synthetic local fixtures (`input_products`, `farmer_purchases`, `farmers`) comparing: unindexed `Seq Scan + Sort` vs. recommended composite/coalesced partial B-tree indexes, and verify `COUNT(*)` query omits `ORDER BY`. *(No invented numbers reported prior to implementation!)*

---

## 20. Migration, Rollout & Compatibility Considerations

- **API Contract Compatibility:** 100% backward-compatible additive parameters (`sortDirection`, `thenBy`, `thenDirection`); `sortBy` and `sortDescending` remain intact.
- **Database Schema Impact:** **Zero breaking schema changes.** Optional additive performance indexes (Section 14) can be shipped cleanly in one additive EF Core migration (`CREATE INDEX` on local dev DB first).
- **Caching Rollout:** Bump/extend tenant cache key format in `FarmerService` (include `sortDirection`, `thenBy`, `thenDirection`) so stale cached pages cannot bleed across sort requests.
- **Default Order Changes:** Wait for user confirmation in Approval Gate (Section 22) on switching currently-ascending directory endpoints (`Buyers`, `Suppliers`, `Stores`, `Farmers`, `Fpcs/paged`) to descending chronological defaults vs. keeping code/name defaults on some directories.

---

## 21. Phased Implementation Roadmap

| Phase | Scope | Key Files / Deliverables | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1: Core Sorting Foundation** | Add `SortDirection`, `ISortableQuery`, `SortProfile<T>`, `SortProfileBuilder<T>`, `QueryableSortingExtensions`; extend `PaginationQuery` & `QueryablePaginationExtensions` | `Fpc.Application/Common/Pagination/*`, unit tests in `Fpc.Tests/Pagination/` | Done |
| **Phase 2: Request Contracts Alignment** | Add `SortBy`/`SortDirection`/`ThenBy`/`ThenDirection` cleanly to all Group-B `*FilterRequest` DTOs implementing `ISortableQuery` | `FarmerPurchaseContracts.cs`, `SupplierProcurementContractsAndDtos.cs`, `SalesDtos.cs`, `ProcurementContractsAndDtos.cs`, `BusinessPartnerDtos.cs`, `StoreDtos.cs`, `CommodityTaxContracts.cs`, `LgdDtos.cs` | Done |
| **Phase 3: Priority Target & Management Fixes** | Wire `SortProfile<T>` to **Farmer Purchases / Product Approvals (`/manage`)**, **Input Products**, **Pricing**, **History**, **Batches**, **Catalogue** | `FarmerPurchaseService*.cs`, `InputCatalogueService.cs`, `PurchaseOrderService.cs` | Done |
| **Phase 4: Commerce, Sales & Produce Procurement** | Migrate `ProcurementService`, `SalesOrderService`, `CommodityTaxService` to `SortProfile<T>` + `ToPagedResultAsync` | `ProcurementService.cs`, `SalesOrderService.cs`, `CommodityTaxService.cs` | Done |
| **Phase 5: Partners, Stores, FPC & Member Directories** | Migrate `BusinessPartnerService`, `StoreService`, `FpcService`, `OnboardRecordService`, `FarmerService`, `FarmerSurveyService`, `ShareholderService`, `BusinessCatalogService`, `LgdLocationQueryService`, bank account consistency fix | Respective services in `Fpc.Infrastructure` | Done |
| **Phase 6: Optional Additive Indexes, Frontend Types & Verification** | Evaluate local PostgreSQL `EXPLAIN ANALYZE` (no unneeded index migration required at current row counts); update TS `PaginationParams`, `usePaginationState`, `toSortQueryParams`, RTK Query callers & dropdown alphabetical sorts without changing UI; run FE + BE + PG integration/security tests | Frontend `pagination.types.ts`, `usePaginationState.ts`, `urlBuilder.ts`, feature `*Api.ts`; BE integration, security & `EXPLAIN` tests | Verified |

---

## 22. Confirmed Decisions (Approval Gate Sign-Off)

All **3 architectural/business decisions** were confirmed prior to implementation:

1. **Invalid `sortBy` / `sortDirection` Behavior:** **CONFIRMED: Return HTTP `400 Bad Request` (`ValidationException`)** listing allowed sort keys whenever a caller supplies an invalid `sortBy`, `thenBy`, `sortDirection`, or `thenDirection`, or uses `sortDirection`/`thenBy` without `sortBy`.
2. **Default Order for Core Entity Directories (`Buyers`, `Suppliers`, `Stores`, `Farmers`, `Fpcs/paged`):** **CONFIRMED: Newest updated records first (`COALESCE(LastModifiedAtUtc, CreatedAtUtc) DESC, Id ASC`)** on master directory endpoints while keeping alphabetical sorting (`sortBy`, `sortDirection: 'asc'`) available for dropdown/option pickers (`sales/buyers/options`, `procurement/eligible-farmers`, `stores/summary`, and frontend dropdown queries).
3. **Dual Bank Account Endpoints Secondary Sort:** **CONFIRMED: Standardize both `GET /api/v1/bank-accounts/person/{personId}` and `GET /api/v1/farmer-finance/farmers/{farmerId}/bank-accounts` to `IsPrimary DESC, CreatedAtUtc DESC, Id ASC`.**

---

## 23. Acceptance Criteria

1. One centralized `SortProfile<T>` + `ApplySort` + `ToPagedResultAsync` infrastructure exists in `Fpc.Application/Common/Pagination/` and is reused across all **25** paginated APIs and applicable unpaginated list APIs.
2. `/api/v1/farmer-purchases/products/approvals` (and `/input-products`, `/pricing`, `/purchases`, transactional history/queue APIs) default to descending chronological order with newly created and newly updated records appearing first.
3. All **19** business-specific endpoints preserve their specialized ordering (`DisplayOrder`, FEFO `ExpiryDate`, running-balance ledger, overdue FIFO, versioning, geo alphabetical, ranked lookups) with deterministic tie-breakers added.
4. Callers can customize primary & secondary sorting (`sortBy`, `sortDirection`, `thenBy`, `thenDirection`) within each endpoint's strict typed whitelist; legacy `SortBy` + `SortDescending` continues working identically.
5. `EXPLAIN` plans confirm sorting + `Skip`/`Take` execute inside PostgreSQL (`COUNT(*)` runs without unnecessary `ORDER BY`), and no full-table `ToListAsync()` materialization precedes pagination.
6. All existing frontend pages work with zero UI redesign, and all backend unit, integration, security, `AuthorizationIntentAuditTests`, and frontend Vitest suites pass cleanly.
