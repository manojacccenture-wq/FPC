# Order Stock from Supplier — Implementation Plan (Flow 03)

**Feature ID:** F15–F19
**Status:** Plan updated for review — implementation not started for the v7 catalogue-management scope. No source, API, schema or migration was changed in this update. Flow 03 backend catalogue maintenance endpoints and the `AddSupplierProcurementAndInputStock` migration already exist in the working tree and were inspected for this plan.
**Version:** v7 — Option 1 decision recorded; OQ-S01 and OQ-S19 resolved.
**Sources:** `Feature Documentation.docx` — Flow 03 "Order Stock from Supplier" (§1–§15, five screens); the five supplied reference screens; source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`; live read-only inspection of local `fpc_management_dev` on 2026-12-16.
**Companions:** `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md`, `03-cross-feature-reusable-components-matrix.md`, `order-stock-from-supplier-checklist.md` (the checklist needs a later sync for OQ-S01/S19; it was not edited in this update).

> **Decision record — v7 — Option 1: FPC Admin independently manages the Supplier Purchase Catalogue.**
>
> **OQ-S01 and OQ-S19 are resolved.** TSF Admin continues to manage the global **Commodity Master** only. Each FPC Admin independently manages catalogue data for their own FPC, using the existing shared masters and the existing tenant-scoped `input_products`, `input_product_suppliers` and `input_product_batches` tables.
>
> Confirmed business requirements for this decision:
> 1. TSF Admin continues managing the global Commodity Master. No duplicate commodity or master entity is introduced.
> 2. FPC Admin can select existing active commodities whose `item_kind` is `INPUT_SUPPLY` or `SERVICE_EQUIPMENT`. Commodity selection reuses the existing global active catalog (`GET /api/v1/catalog/fpc-business-activities`), filtered by item kind, and the server validates the selected commodity on create/update.
> 3. FPC Admin can create and maintain input products for their own FPC. Product SKU uniqueness is per FPC; status/soft-delete and update rules follow existing Flow 03 conventions.
> 4. FPC Admin can associate existing active suppliers registered under their own FPC. The backend rejects suppliers from another FPC, deleted suppliers, and inactive suppliers; no duplicate supplier master is created.
> 5. Supplier-specific purchase prices are maintained independently by each FPC in `input_product_suppliers`. One product can have multiple supplier offers with different FPC-owned prices; another FPC sees none of them.
> 6. Batch numbers, expiry dates and available quantities are managed at FPC level in `input_product_batches` for that FPC's products.
> 7. Product, supplier-link and batch records maintain strict FPC tenant isolation through existing `fpc_id` columns, forced RLS policies and backend authorization. Create/update operations require an active FPC context and derive `fpc_id` from that context; client-supplied `fpc_id` is never trusted.
> 8. One FPC must never read or modify another FPC's products, supplier pricing, batches, supplier offers or purchase orders. Foreign IDs return 404/403 consistent with existing controllers.
>
> **Implementation impact:** Flow 03 already includes tenant-scoped backend maintenance endpoints (`GET/POST/PUT /supplier-procurement/input-products`, `POST /input-products/{id}/suppliers`, `POST /input-products/{id}/batches`) and the migration is applied locally. The remaining implementation work is: enforce commodity `item_kind` validation in the backend, add the FPC Admin catalogue-management UI and RTK Query mutations, correct the catalogue eligibility/count query issues identified during inspection, and add tests. No new tables, master entities or migrations are required for this decision.

> **Audit correction (v5).** The stock tables are the shared `inventory_stock_ledger` and `inventory_stock_balances` (with `stock_domain = Input` and `item_ref_id`), not a separate `inventory_events`/`input_stock_balances` pair; the movement enum is the shared `InventoryMovementType { Inward, Outward, Reversal }`. The renaming is in §16 and §17 below. Purchase orders remain owned by this flow; supplier invoices are owned by Supplier Management (Flow 05). No requirement or rule changed.

**Module naming in the document:** section `Services · Purchase Orders & Store Supply` under "Services & Input Procurement". The breadcrumb in the reference screens still reads `Farmer management / Produce purchases` — that is demo chrome and conflicts with the screen's own H1 (reported in §4.2, item R-14).

> **Audit correction (v6 — validated against the real repositories).** The previous versions described the inventory ledger/balances, document numbering, amount-in-words, tax configuration, shared UI shell and several shared components as missing or planned. Source inspection shows they already exist. This version corrects those sections and records the evidence in §0. Key corrections: (1) `inventory_stock_ledger` and `inventory_stock_balances` already exist with `StockDomain.Input` and `ItemRefId`; this feature must reuse them and must **not** create `inventory_events`/`input_stock_balances`. (2) `IStockPostingService` exists but hard-codes `kg`/`base_quantity_kg`; it needs a unit-aware extension before input stock (bag/litre/unit/nos/kit/pack) can be posted. (3) `INumberSequenceService` + `fpc_document_sequences` already produce `{prefix}-{FY}-{NNNN}` (e.g. `PO-2026-0005`); no new sequence table/service is needed. (4) `AmountInWords`, `CommodityTaxConfig`, `TransactionReceipt`, `useReceiptPrint`, `useFpcLetterhead`, `PageHeader`, `TabNav`, `StatCard`, `StatusBadge`, `MoneyValue` already exist. (5) PO/receipt tables are genuinely new; they are distinct from `purchase_vouchers` (Produce Purchase) and `sales_orders` (Buyer Buy Commodity). (6) No server-side PDF generator exists; print/download uses the existing browser-print shell. Business requirements and rules from Flow 03 are preserved unchanged.

---

## 0. Architecture validation register (v7)

### 0.1 Inspection scope and evidence limits

- **Frontend inspected:** `src/features/business-partners`, `src/features/stores`, `src/features/procurement`, `src/features/sales`, `src/features/fpc`, `src/shared/components`, `src/shared/components/receipt`, `src/shared/forms`, `src/shared/hooks`, `src/shared/api/endpoints`, `src/shared/layout/navigation.config.ts`, `src/shared/utils`, `src/styles`, `src/app/api/tagTypes.ts`, `src/roles/fpc-admin/routing/index.tsx`, `package.json` dependencies indirectly (lucide-react, zod, RTK Query present in use).
- **Backend inspected:** `src/Fpc.Domain/Entities`, `src/Fpc.Domain/Enums`, `src/Fpc.Application/Common/Security/Permissions.cs`, `src/Fpc.Application/Features/*`, `src/Fpc.Infrastructure/Features/SharedEngines`, `src/Fpc.Infrastructure/Features/Procurement`, `src/Fpc.Infrastructure/Features/Sales`, `src/Fpc.Infrastructure/Features/BusinessPartners`, `src/Fpc.Infrastructure/Persistence/Configurations`, `FpcDbContext.cs`, `IFpcDbContext.cs`, `DbInitializer.cs`, `src/Fpc.Api/Controllers/V1`, `src/Fpc.Api/Security`, `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs`, migrations `20261209070022`, `20261214112153`, `20261215073851`, `20261215052558`, `FpcDbContextModelSnapshot.cs`.
- **Database evidence:** EF Core entity configurations, migrations, `FpcDbContextModelSnapshot.cs`, and RLS SQL emitted by migrations. On 2026-12-16 the local `fpc_management_dev` database was inspected read-only: latest applied migration is `20261216053020_AddSupplierProcurementAndInputStock`; `input_products`, `input_product_suppliers` and `input_product_batches` exist with RLS policies and currently have 0 rows each; 30 active `INPUT_SUPPLY`/`SERVICE_EQUIPMENT` commodities and 3 active suppliers exist. No schema or data was changed.

### 0.2 Validation register — plan items against actual code

| # | Plan item | Classification | Actual evidence (file → symbol) | Required change in this plan |
|---|---|---|---|---|
| 1 | Supplier master is the source for the picker and supplier card | **Confirmed** | `Fpc.Domain/Entities/BusinessPartnerEntities.cs` → `BusinessPartner` (line 59), `Supplier` (line 154), `SupplierCategory` (line 32); `Controllers/V1/SuppliersController.cs` → `GET /api/v1/suppliers`, `GET /api/v1/suppliers/{id}`; `businessPartnersApi.ts` → `useGetSuppliersQuery`, `useGetSupplierByIdQuery` | Reuse. `SupplierListItemDto` has no address; load `SupplierProfileDto` (`partner: BusinessPartnerSummaryDto` holds `address`, `gstin`, `pan`, `email`, `state`, `district`, `pinCode`) for the supplier card. No procurement-eligibility flag exists: eligible = `Status == Active` and FPC-owned. |
| 2 | Receiving store selection | **Confirmed** | `Fpc.Domain/Entities/StoreEntities.cs` → `Store` (line 25), `StoreType { Retail, Warehouse, CollectionCentre }` (line 7); `ProcurementService.GetEligibleWarehousesAsync` (line 207) filters `StoreType.Warehouse && Status.Active && FpcId`; `StoresController` `GET /api/v1/stores` + `GET /api/v1/stores/{id}` | Reuse existing `GET /api/v1/procurement/eligible-warehouses` (or `/stores` filtered by `Warehouse`) instead of inventing a new lookup. `StoreDetailsDto` has address/manager/contact; `StoreListItemDto` already has `addressLine`, `state`, `district`, `pinCode`, `managerName`, `contactNumber`. |
| 3 | Commodity master supplies names/categories; tax from tax config | **Confirmed — Option 1 resolved** | `BusinessCatalogEntities.cs` → `Commodity` (line 157), `CommodityItemKinds` (line 7: `PRODUCE`, `PROCESSED_PRODUCT`, `LIVESTOCK_PRODUCT`, `INPUT_SUPPLY`, `SERVICE_EQUIPMENT`); `CatalogController.GetFpcBusinessCatalog` is `[AllowAnonymous]` at `/api/v1/catalog/fpc-business-activities` and returns all active commodities with `itemKind`; `/catalog/commodities/paged` requires `TsfAdmin.ManageFpc`; `CommodityTaxConfig` (SharedFoundationEntities.cs line 17) provides effective-dated GST per `CommodityId` | TSF Admin owns the global Commodity Master. Reuse `/api/v1/catalog/fpc-business-activities` in the FPC Admin maintenance UI and filter client-side to active `INPUT_SUPPLY`/`SERVICE_EQUIPMENT`. Server create/update validation must enforce the same item kinds and active/non-deleted commodity. Do not call `/catalog/commodities/paged` from FpcAdmin; it is TSF-admin-authorised. No duplicate commodity entity/API. |
| 4 | Product SKU/price/batch/supplier link is missing | **Partially Supported** | `SalesEntities.cs` → `SalesProductSku` (line 10) exists, tenant-scoped, linked to `Commodity`, fields `Sku`, `GradeLabel`, `Unit` (`QuantityUnit`), `SellingRate`; it is a produce-sales master and has no supplier link, purchase price, batch or input unit support | Do not reuse `sales_product_skus` for supplier procurement and do not duplicate its concept. Use the existing Flow 03 `input_products`, `input_product_suppliers` and `input_product_batches` tables, linked to `Commodity`; keep them separate from `sales_product_skus`. Supplier-specific purchase price belongs to `input_product_suppliers` per FPC. |
| 5 | Stock ledger/balances tables should be created by this feature | **Incorrect / Superseded** | `SharedFoundationEntities.cs` → `InventoryStockLedger` (line 31), `InventoryStockBalance` (line 53); migration `20261214112153_AddProduceProcurementAndFarmerFinance.cs` creates both tables + RLS; `ProcurementEnums.cs` → `StockDomain { Produce, Input }`, `InventoryMovementType { Inward, Outward, Reversal }`; unique keys `uq_inventory_stock_ledger_ref`, `uq_inventory_stock_balances_key` | Reuse the existing shared tables with `StockDomain.Input`, `ItemRefId = inputProductId`, `ReferenceType = "GOODS_RECEIPT"`, `LineId = receiptLineId`. Remove all proposed `InventoryEvent`/`InputStockBalance` entities and `InventoryEventType` enum from §13.1. |
| 6 | Receipt posts input stock through existing stock service | **Partially Supported** | `Features/SharedEngines/SharedEngineServices.cs` → `StockPostingService` (line 70), `PostInwardAsync` (line 79), `PostOutwardAsync` (line 152), `GetOnHandQuantityAsync` (line 215); contract `IStockPostingService` in `Features/SharedEngines/SharedEngineContracts.cs`; service hard-codes balance lookup `Unit == "kg"` and writes `Unit = "kg"`, uses `BaseQuantityKg`; ledger check constraint `base_quantity_kg > 0 AND entered_quantity > 0`; balance key includes `Unit` | Extend the shared stock service to be unit-aware (e.g. add unit-aware request fields/method; keep existing kg signatures intact for Produce and Sales). Define semantics for `base_quantity_kg` for non-weight input units (needs OQ-S20) and adjust the existing ledger check constraint only if required. Do not write a duplicate stock-posting engine. |
| 7 | Amount in words is missing (planned Flow 01) | **Incorrect** | `Fpc.Application/Common/Money/AmountInWords.cs` → `ToIndianRupees` (line 20); frontend `shared/components/AmountInWords.tsx`; `MoneyValue.tsx`; `shared/utils/money.ts` | Reuse `AmountInWords.ToIndianRupees` server-side and the shared display components. Remove "missing" wording from §19. |
| 8 | Document numbering service is missing (planned Flow 01) | **Incorrect** | `SharedEngineServices.cs` → `NumberSequenceService` (line 12), `NextFormattedNumberAsync` (line 21); table `fpc_document_sequences` exists in migration `20261214112153` with PK `(fpc_id, document_type, financial_year)`; `FinancialYearHelper.GetFinancialYearCode` (line 11); `SalesOrderService` uses `SO-<FY>-####` | Reuse `INumberSequenceService` with `documentType` e.g. `PURCHASE_ORDER`, `prefix` `PO`, FY from `FinancialYearHelper`; it already produces `PO-2026-0005` shape. No new sequence table/service. |
| 9 | Shared UI components (PageHeader, TabNav, StatCard, StatusBadge, MoneyValue, AmountInWords) are planned for Flow 01–02 | **Incorrect** | Frontend `src/shared/components/`: `PageHeader.tsx` (line 11), `TabNav.tsx` (line 17), `StatCard.tsx` (lines 25/80), `StatusBadge.tsx` (line 31), `MoneyValue.tsx` (line 9), `AmountInWords.tsx` (line 7); `receipt/TransactionReceipt.tsx` (line 14) and `receipt.types.ts` (`TransactionReceiptModel`, line 78); `print/PrintPortal.tsx`; `hooks/useReceiptPrint.ts` (line 15); `features/fpc/hooks/useFpcLetterhead.ts` (line 22) | Move these items to "existing, reuse with no change" in §9.1; only truly missing shared components remain in §9.3. |
| 10 | PO document generated via server PDF endpoint | **Incorrect / Needs adjustment** | Existing documents (`SalesOrderDocument.tsx`, `PurchaseReceiptCard.tsx`) render `TransactionReceipt` and call `useReceiptPrint` + `PrintPortal` (browser print/save-as-PDF); `SalesOrdersController` exposes `GET /api/v1/sales/orders/{id}/document` returning JSON payload, not a PDF stream. No PDF generator or `format=pdf` endpoint found. | Keep a JSON document payload endpoint; generate/download/print in the browser through the existing receipt shell. Remove or mark the `.../document/download?format=pdf` endpoint as out of scope/future. |
| 11 | Purchase order / PO line / goods receipt entities are missing | **Confirmed missing** | No supplier PO/goods-receipt entity, DbSet, controller or migration found. Existing procurement is `PurchaseVoucher`/`PurchaseVoucherLine` (Produce Purchase, `ProcurementEntities.cs` lines 6/48); existing buyer order is `SalesOrder`/`SalesOrderLine` (`SalesEntities.cs` line 36). | New supplier-procurement tables/entities are genuinely required. Do not modify or overload `PurchaseVoucher` or `SalesOrder`. |
| 12 | Idempotency support exists | **Confirmed, pattern to align** | `IdempotencyRecord` (`IdempotencyRecord.cs`) exists and is used by FarmerSurvey workflows; `SalesOrderService.SubmitOrderAsync` (line 338) uses an `IdempotencyKey` column on `SalesOrders` and returns the existing result on replay; migrations create `idempotency_records` | Use the existing `IdempotencyKey` + replay-check pattern on `PurchaseOrder` and `GoodsReceipt` (matching Sales Order), plus `IdempotencyRecord` only if a generic API-level replay store is chosen. |
| 13 | RLS + tenant isolation | **Confirmed pattern** | Policy SQL in `20261209070022_AddBusinessPartnerBuyerSupplierTables.cs` (lines ~390–407) and `20261214112153` (lines ~506–520): `ENABLE` + `FORCE ROW LEVEL SECURITY`, `fpc_tenant_isolation_policy` with `USING (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true')` and `WITH CHECK (fpc_id = ...)`; `inventory_stock_ledger`, `inventory_stock_balances`, `fpc_document_sequences`, `party_ledger_entries` already RLS-protected | Copy the same block for every new tenant-owned table. `commodities` is a global master (no `fpc_id`/RLS); FPC selection lives in `fpc_commodities`. |
| 14 | Permissions / authorization | **Partially Supported** | `Fpc.Application/Common/Security/Permissions.cs` → existing `Procurement` group (`procurement:view|create|update|submit|approve|settle`) is used by Produce Purchase; `IsFpcAdminOnlyPermission`; `PermissionAuthorizationPolicyProvider` dynamically handles `Perm:` policies; controller pattern is `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(...)]`; `AuthorizationIntentAuditTests` asserts exact totals (182 total / 160 permission / 5 authenticated-only / 17 anonymous) | Do not reuse the existing `procurement:purchase:*` naming because it collides conceptually with `Permissions.Procurement`. Add a distinct `Permissions.SupplierProcurement` group (e.g. `supplier_procurement:view|create|receive`) and update `IsFpcAdminOnlyPermission`, `DbInitializer` role lists, `AuthHelpers`, `AuthService.Workflows`, plus the authorization audit test counts. |
| 15 | Transaction/concurrency strategy: row locks on PO lines | **Partially Supported** | Existing services use `Database.CreateExecutionStrategy()` + `BeginTransactionAsync` + `pg_advisory_xact_lock` (e.g. `ProcurementService.ApproveVoucherAsync`, `SalesOrderService`), not `SELECT ... FOR UPDATE`; entities use `ConcurrencyToken = IsRowVersion()` (`xmin`) | Replace "row locks / for update" with the existing advisory-lock pattern keyed by PO id (plus EF `xmin` concurrency token), inside execution strategy + transaction. |
| 16 | Financial precision (`numeric(18,2)` money, `numeric(18,3)` qty) | **Partially Supported** | `ProcurementConfigurations.cs` / `SalesConfigurations.cs`: amounts `numeric(18,2)`, GST rate `numeric(5,2)`, quantities `numeric(18,3)`, unit rates `numeric(18,4)` (`20261215052558_AddUnitRatePrecisionAndBankVerification.cs`), tax `CommodityTaxConfig.GstRatePercent` | Add unit rate `numeric(18,4)` and GST rate `numeric(5,2)` to V-18/§16; monetary rounding uses `MidpointRounding.AwayFromZero` as in existing services. |
| 17 | Catalogue data ownership and maintenance | **Resolved — Option 1; frontend management UI missing** | `SupplierProcurementController.cs` (L143–L197) and `InputCatalogueService.cs` already expose tenant-scoped `GET/POST/PUT input-products`, `POST input-products/{id}/suppliers` and `POST input-products/{id}/batches`; `SupplierProcurementEntities.cs` defines tenant-scoped `InputProduct`, `InputProductSupplier`, `InputProductBatch`; migration `20261216053020` creates them with RLS. Frontend endpoint constants exist, but no maintenance UI/mutations use them. `InputCatalogueService.CreateInputProductAsync`/`UpdateInputProductAsync` currently do not validate commodity item kind. | Record Option 1 decision (OQ-S01/OQ-S19 resolved): each FPC Admin manages own products, supplier offers/prices and batches; TSF Admin manages global commodities only. Add FPC Admin maintenance UI using existing APIs; add server item-kind validation; fix catalogue eligibility/total-count query; add tests. No new entity/table/migration. |
| 18 | Receiving supplier "eligible for procurement" | **Needs Business Clarification** | `Supplier` has only `SupplierCategory`, `PaymentTermsDays`, `Status`; no eligibility/procurement flag | Treat eligible as `Active` and FPC-owned; confirm whether category filtering is required (OQ-S21). |
| 19 | Input units (kg, bag, litre, unit, nos, kit, pack) | **Needs Business Clarification / Required shared-service change** | Backend `QuantityUnit` enum has only `Kg`/`Quintal`; `QuantityConverter` only kg/quintal; `inventory_stock_ledger.EnteredUnit`/`Unit` are strings but `StockPostingService` forces `"kg"` and `BaseQuantityKg`; `inventory_stock_balances.Unit` is a string part of the unique key | Define input units as strings on `input_products` and order/receipt lines; do not use `QuantityUnit` for inputs. Record the unit strategy and the `base_quantity_kg`/check-constraint decision in OQ-S20. |
| 20 | Produce Purchase and Buyer Buy Commodity independence | **Confirmed** | Produce Purchase uses `PurchaseVoucher`/`PurchaseVoucherLine` with `StockDomain.Produce` and approval workflow; Buyer Buy Commodity uses `SalesOrder`/`StockReservation` (reservation only, no ledger until dispatch policy) and `SalesProductSku`; shared engines `INumberSequenceService`, `IStockPostingService`, `IPartyLedgerService` | Share mechanics only; do not reuse `PurchaseVoucher` for supplier POs, do not touch produce/sales flows except additive shared-service extension and unit-aware stock posting. |
| 21 | Store inventory summary as stock source | **Partially Supported** | `StoreInventorySummary` (`StoreEntities.cs` line 97) stores only `TotalSkus`, `LowStockCount`, `AvailabilityPercent`, `LowStockSummary`, `LastSyncedAtUtc` — aggregate placeholder; real stock source is `inventory_stock_balances` / `inventory_stock_ledger` | Catalogue availability must be defined from a real source (OQ-S02); do not use `StoreInventorySummary` as the authoritative stock quantity. |
| 22 | Frontend state/API conventions | **Confirmed** | `tagTypes.ts` has `Stock`, `Voucher`, `SalesOrder`, `SalesProductSku`, `Supplier`, `Store`; `baseApi.ts` uses `injectEndpoints`; forms use `useFpcForm` + `useApiErrorHandler`; `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions` exist; `salesOrder.schema.ts` uses Zod; existing pages use RTK Query and `useEffect` only for draft hydration | Follow existing RTK Query + RHF/Zod + shared hooks conventions. `PurchaseOrder` tag is genuinely new. |

### 0.3 Cross-feature integration matrix

| Existing module | Existing entity/component/service | Reusable functionality | Required integration | New functionality (if necessary) | Potential conflicts / risks |
|---|---|---|---|---|---|
| Supplier Details (Flow 05) | `BusinessPartner` + `Supplier` entities; `IBusinessPartnerService`; `SuppliersController` (`/api/v1/suppliers`); `businessPartnersApi.ts`; `SupplierProfileDto` | Supplier picker, supplier card data (name, code, category, GSTIN, contact, phone, address, payment terms), status active check | PO stores `SupplierId` + supplier snapshot fields; receipt stores `SupplierId` from PO; validation active & tenant-owned | None | No eligibility flag; supplier deactivation mid-checkout; snapshot must match selected supplier |
| Stores / Godown | `Store`, `StoreType`, `IStoreService`, `StoresController`; `/procurement/eligible-warehouses`; `storesApi.ts` | Receiving warehouse lookup and store card data; active warehouse validation | PO stores `StoreId` + store snapshot; receipt uses PO store; stock posting `StoreId` | None | Only `StoreType.Warehouse` should receive input stock; store address/manager come from store details |
| Commodity Master / Catalog | `Commodity` (`ItemKind` incl. `INPUT_SUPPLY`, `SERVICE_EQUIPMENT`), `FpcCommodity`, `CommodityTaxConfig`, `CatalogController` (`/catalog/fpc-business-activities`), `useGetBusinessCatalogQuery` | Commodity identifier/name/tax config; FPC selected commodities; GST rates by effective date | `input_products.commodity_id` FK; server resolves GST from `CommodityTaxConfig`; catalogue may filter by input commodity kinds | Input product, supplier-link and optional batch tables; catalogue read model | `/catalog/commodities/paged` is TSF-only; tax may be unconfigured (0% + warning, like Produce Purchase/Sales) |
| Produce Purchase (Flow 01) | `PurchaseVoucher`, `PurchaseVoucherLine`, `PurchaseSettlement`; `ProcurementService`; `procurementApi.ts`; `TransactionReceipt` + `purchaseReceiptModel.ts` | Document receipt shell; numbering/tax/stock/ledger patterns; form/validation/pagination utilities | None at the business-entity level; reuse shared engines and UI receipt shell | Supplier PO/receipt entities and services | Do not overload `PurchaseVoucher`; adding unit support to `IStockPostingService` must not change produce `kg` behaviour; PO must not post stock on creation (Produce Purchase posts on approval) |
| Buyer Buy Commodity (Flow 02) | `SalesOrder`, `SalesOrderLine`, `SalesProductSku`, `StockReservation`, `SalesOrderService`, `SalesOrdersController`; `SalesOrderDocument.tsx`; `salesApi.ts` | Document JSON payload + receipt model pattern; server-authoritative re-pricing at submit; idempotency replay pattern; concurrency/transaction pattern; `SalesProductSku` as precedent for tenant SKU master | Read-only reuse of patterns; do not share sales SKU table with input products; use `StockDomain.Input` vs `Produce`; do not couple sales reservations to supplier stock | Supplier receipt model mapper; input stock posting via extended shared stock service | `StockDomain` and `ItemRefId` are shared; hard-coded `kg` in `StockPostingService` would mis-post input units; sales reservations are produce-only |
| Shared Inventory & Godown | `InventoryStockLedger`, `InventoryStockBalance`, `IStockPostingService`, RLS migration `20261214112153` | Shared ledger/balances with `StockDomain.Input`, idempotent posting by reference+line+movement, advisory stock lock, stock availability by store/domain/item | Receipt confirm posts one inward ledger row per received line and increments balance; PO creation writes nothing | Unit-aware extension of `IStockPostingService` + decision on `base_quantity_kg` for non-kg units | Existing `base_quantity_kg > 0` check and service `Unit == "kg"` both block bag/litre/unit; changes must remain backward compatible for Produce |
| Shared engines / cross-cutting | `INumberSequenceService`, `AmountInWords`, `CommodityTaxConfig`, `IdempotencyRecord`, `AuditLog`, `PartyLedgerEntry` (`PartyType.Supplier` exists), `Permissions`, RLS helpers | Numbering, money-in-words, tax resolution, audit, idempotency, tenant isolation, potential future supplier ledger | PO number via `fpc_document_sequences`; invoice/PO document via `AmountInWords`; deliveries audit via `AuditLog`; supplier payable not posted in Flow 03 | PO/receipt entities; new permission group; unit-aware stock posting | Supplier ledger/payment is out of scope for Flow 03; don't post payable on PO creation unless business approves (currently not in screens) |

### 0.4 Confirmed existing database structures (from EF model/migrations; live DB unverified)

| Table | Key columns (verified) | Constraints / indexes | Tenant / RLS |
|---|---|---|---|
| `business_partners` | `id, fpc_id, partner_code, business_name, gstin, pan, contact_person, mobile_number, landline_number, email, address, state_code, district_code, state, district, pin_code, status`, audit columns | unique filtered indexes on `(fpc_id, partner_code)`, `(fpc_id, gstin)`, `(fpc_id, pan)`; `xmin` concurrency | `fpc_id` + `fpc_tenant_isolation_policy` |
| `suppliers` | `id, fpc_id, business_partner_id, supplier_code, supplier_category, payment_terms_days, status`, audit columns | unique `(fpc_id, business_partner_id)` and `(fpc_id, supplier_code)` filtered `is_deleted = false`; FK composite to `business_partners(fpc_id, id)`; `xmin` | `fpc_id` + RLS |
| `stores` | `id, fpc_id, store_name, store_code, store_type, address_line, state_code, district_code, state, district, pin_code, manager_name, contact_number, email, opening_date, capacity_value, capacity_unit, premises_type, status`, audit columns | `StoreType` stored as string; `xmin` concurrency | `fpc_id` + RLS |
| `commodities` | `id, code, exact_name, display_name, normalized_name, primary_sector_id, item_kind, legacy_aliases_json, display_order, is_active` | global master; `item_kind` values include `PRODUCE`, `PROCESSED_PRODUCT`, `LIVESTOCK_PRODUCT`, `INPUT_SUPPLY`, `SERVICE_EQUIPMENT` | global (no `fpc_id`) |
| `fpc_commodities` | `id, fpc_id, commodity_id, source_role, is_focused` | FK to `commodities` | `fpc_id` + RLS |
| `commodity_tax_configs` | `id, commodity_id, gst_rate_percent (5,2), effective_from_date, effective_to_date, is_active, created_at_utc, last_modified_at_utc` | check 0..100; lookup index `(commodity_id, is_active, effective_from_date)` | global per commodity (no `fpc_id`) |
| `inventory_stock_ledger` | `id, fpc_id, store_id, stock_domain, item_ref_id, commodity_id, unit, entered_quantity (18,3), entered_unit, base_quantity_kg (18,3), movement_type, reference_type, reference_id, line_id, posted_by_user_id, posted_at_utc` | check `base_quantity_kg > 0 AND entered_quantity > 0`; unique `(fpc_id, reference_type, reference_id, line_id, movement_type)`; index `(fpc_id, store_id, stock_domain, item_ref_id)` | `fpc_id` + RLS |
| `inventory_stock_balances` | `id, fpc_id, store_id, stock_domain, item_ref_id, unit (max 16), on_hand_quantity (18,3), reserved_quantity (18,3), updated_at_utc` | check non-negative; unique `(fpc_id, store_id, stock_domain, item_ref_id, unit)` | `fpc_id` + RLS |
| `party_ledger_entries` | `id, fpc_id, party_type, party_id, entry_date, reference_type, reference_id, entry_type, description, credit_amount, debit_amount, running_balance, posted_by_user_id, posted_at_utc` | unique `(fpc_id, reference_type, reference_id, entry_type)`; `PartyType.Supplier` enum exists (ledger posting available if later needed) | `fpc_id` + RLS |
| `fpc_document_sequences` | composite PK `(fpc_id, document_type, financial_year)`, `last_number`, `updated_at_utc` | check `last_number >= 0`; existing service format `{prefix}-{FY}-{N:D4}` | `fpc_id` + RLS |
| `fpc_partner_sequences` | composite PK `(fpc_id, sequence_type)`, `last_number` | used for PARTNER/BUYER/SUPPLIER codes | `fpc_id` + RLS |
| `sales_product_skus` | `id, fpc_id, commodity_id, sku, grade_label, unit, selling_rate (18,4), is_active`, audit columns | unique filtered `(fpc_id, sku)` and `(fpc_id, commodity_id, grade_label)`; `xmin` | `fpc_id` + RLS |
| `purchase_vouchers` / `purchase_voucher_lines` | Produce Purchase only; farmer snapshots, `voucher_number`, `financial_year`, amounts, lines with `commodity_id`, `store_id`, `entered_unit`, `normalized_quantity_kg`, etc. | unique `(fpc_id, voucher_number)` filtered; `xmin` | `fpc_id` + RLS |
| `sales_orders` / `sales_order_lines` / `stock_reservations` | Buyer Buy Commodity only; buyer/store snapshots, `order_number`, totals, line SKU snapshots, reservation quantities in kg | unique `(fpc_id, order_number)` filtered; `xmin` | `fpc_id` + RLS |

**Conclusion of §0:** the existing platform already provides masters, shared engines, inventory tables, numbering, money-in-words, tax configuration, receipt/print shell, authorization infrastructure and RLS conventions. This feature adds only the supplier-procurement domain (input product master + supplier link + optional batches + purchase order + lines + goods receipt + lines), a unit-aware extension to shared stock posting, the new frontend feature/shared UI that genuinely does not exist, permission wiring, and additive tests/configuration.

---

## 1. Feature overview and business objective

**What it does.** Lets an FPC administrator browse a catalogue of agricultural **input** products (seeds, fertilisers, pesticides, equipment, tools, farming inputs), assemble a cart, check out against a **registered supplier** and a **receiving store/warehouse**, then place a purchase order that is generated as a printable document. Later, when goods actually arrive, the operator records a **goods receipt** against that PO with a delivery-challan reference and per-item receiving quantities, which posts the received quantity into warehouse input stock and logs an inward inventory event.

**Direction:** Supplier → FPC (inward procurement of **inputs**, not produce). This is a different business object from Flow 01, which procures **produce** from **farmers**.

**Business objective.** Give the FPC a single, auditable path for buying farm inputs: commit to a supplier at an agreed price/tax, track delivery status (pending → partial → received), and ensure that warehouse stock increases **only** by what is physically received and confirmed — never by the mere creation of a purchase order (Flow 03 §15 key business distinction, §11.1).

**Primary role:** `FpcAdmin`. `TsfAdmin` is read-only across the platform today.

**Consequences of the core rule:** ordered quantity ≠ received quantity, always. A PO for 100 kg that receives 60 kg leaves 40 kg outstanding, moves the PO to `Partially Received`, and increases stock by 60 kg only.

---

## 2. Requirements extracted from Feature 03 of the document

### 2.1 Catalogue & cart (F15, §3)

| Requirement | Source |
|---|---|
| Page: section `Services · Purchase Orders & Store Supply`; description "Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses." | §3.1 |
| Two tabs: `Product Catalogue & Cart`, `Purchase Orders`; `12 Products Available in Master Catalogue`; `View Purchase Orders` action with a count | §3.1 |
| Search placeholder "Search seed, fertiliser, pesticide, equipment..." | §3.2 |
| Category filters: All, Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming inputs | §3.2 |
| Search by product name / supported product information; filter by category; results update; **cart selections preserved while searching or filtering** | §3.2 |
| Product card shows: category, available quantity, name, packaging/unit, supplier, batch number, expiry, unit price, GST %, quantity selector, Add button / cart-quantity status | §3.3 |
| Units differ per product (kg, bags, litres, units, nos); system must not assume kg | §3.3.2 |
| Quantity selector `− n +`; prevent negative; add selected quantity to cart; show updated cart quantity; validate against the product's unit | §3.3.3 |
| Cart panel `Your Order Cart`: product, unit price, GST %, quantity, subtotal, total items, subtotal, applicable GST, grand total, `Clear all`, `Proceed to Checkout` | §3.4 |
| `Clear all` removes items, resets catalogue quantities and recalculates totals | §3.4 |
| `Proceed to Checkout` requires ≥ 1 product, transfers the cart, preserves product IDs, quantities, units, rates and tax, and opens checkout | §3.4 |
| Cart is not a purchase order | §3.4 |

### 2.2 Checkout (F16, §4)

| Requirement | Source |
|---|---|
| Four numbered sections; heading unchanged; `Back to Cart & Products`; right rail "Purchase Order Checkout · N Items Selected" | §4 |
| **1. Supplier Selection (Mandatory)** — "Select the registered input supplier from your Supplier Master. All tax, contact and credit terms will be linked to the order." Supplier card shows supplier, supplier ID, category, contact person, mobile/phone, GSTIN, registered address, payment terms + `Change` | §4.1 |
| Supplier must come from the Supplier Master, not free text; associated by supplier ID; `Change` preserves cart items and re-evaluates supplier-specific pricing/tax/terms where supported | §4.1 |
| **2. Delivery Store & Warehouse Destination (Mandatory)** — receiving godown/store; store ID, name, location, receiving address, manager, contact phone + `Change` | §4.2 |
| **3. Schedule & Order Details** — Auto PO Number (system-generated, unique within FPC/business scope), Order Date, **Expected Delivery Date (required)** | §4.3 |
| **4. Ordered Products & Tax Summary** — columns SL, product name, category, ordered quantity, unit price, GST %, GST amount, total; amount in words; subtotal, applicable GST, grand total; `Back to Cart`; `Confirm & Place Purchase Order` | §4.4 |
| Confirm validates supplier, warehouse, order date, expected delivery, product details, quantities, prices and tax; recalculates financials; finalises the PO number; saves PO + lines; sets the initial delivery status; generates the document; shows confirmation | §4.4 |
| `Back to Cart` preserves selections and does not create an order | §4.4 |

### 2.3 PO document (F17, §5)

| Requirement | Source |
|---|---|
| Success modal "Purchase Order Created Successfully" with the reference, status `Pending Delivery`, and the inventory-on-receipt message | §5.1 |
| **Creating a PO must not increase stock** | §5.1 |
| Header: logo, FPC legal name, registered office, CIN, GSTIN, PAN, email, phone, title `PURCHASE ORDER`, PO number, date, status | §5.2 |
| Vendor/supplier block: supplier ID, GSTIN, contact, phone, address, payment terms — must match the selection | §5.3 |
| Delivery destination block: store ID, address, manager, contact, expected delivery — must match the selection | §5.4 |
| Product table: ordered quantity, **received 0**, unit rate, GST %, GST amount, total | §5.5 |
| Financial summary: subtotal, applicable GST, grand total, amount in words | §5.6 |
| Remarks / Instructions displayed | §5.6 |
| Terms: statutory conformity (FSSAI/Seed Act), challan + tax invoice required, final inward subject to quality and weighment verification | §5.7 |
| Authorised signature | §5.8 |
| Actions: Download File, Print Purchase Order, Close (does not cancel) | §5.9 |

### 2.4 PO listing (F18, §6)

| Requirement | Source |
|---|---|
| Tabs; `New Purchase Order`; five KPI cards (Total Orders, Pending Delivery, Partially Received, Completed/Received, Total Value) | §6.1–§6.2 |
| Search by PO number, supplier, store or product | §6.3 |
| Status filters All / Pending Delivery / Partially Received / Received / Cancelled; independent of search, combinable | §6.3 |
| Table: PO Number, Order Date, Supplier, Delivery Store, Total, Expected Delivery, Status, Actions | §6.4 |
| `View` opens the PO with supplier, warehouse, products, quantities, rates, tax, totals, received/remaining, status | §6.5 |
| `Receive` appears only for orders with outstanding quantity; opens the receipt screen with PO data preloaded | §6.6 |

### 2.5 Goods receipt & inward (F19, §7)

| Requirement | Source |
|---|---|
| Modal `Receive Goods & Inward Stock · PO-…`; confirms receipt updates warehouse input stock and logs an Inward Inventory Event | §7 |
| Supplier + delivery warehouse shown and automatically associated | §7.1 |
| **Delivery Challan / Invoice No.\*** mandatory non-empty | §7.2 |
| Receiving Officer captured and preserved (mandatory status not established) | §7.3 |
| Warehouse Bay / Inspection Notes optional | §7.4 |
| Table: Product Name, Ordered, Received, Remaining, Receiving Now | §7.5 |
| `Receive All Remaining Outstanding` fills each eligible product's receiving-now with its outstanding quantity, never exceeding remaining, respecting units | §7.5 |
| Partial receipts supported; multiple receipts per PO; after confirmation the order stays `Partially Received` if quantity remains | §7.6, §8.3 |
| On confirmation: save receipt, record quantities, update warehouse stock, log inward event, update cumulative received, recalculate remaining, update PO status | §7.7 |
| `Cancel` closes with no side effects | §7.8 |
| `Confirm Goods Receipt & Update Inventory` validates challan + quantities (> 0, ≤ remaining), associates PO/supplier/warehouse, saves officer and notes, records the receipt, updates stock, creates the inward event, recalculates, updates status, reports the result | §7.9 |

### 2.6 Status model (§8)

| Status | Meaning | Inventory effect |
|---|---|---|
| `Pending Delivery` | PO created, nothing received | none |
| `Partially Received` | some quantity received, outstanding remains | received quantity added |
| `Received` | all ordered quantities received | full ordered quantity cumulatively received |
| `Cancelled` | PO cancelled | no further receipt permitted |

Status must be **computed from receipt records**, not set manually (§8.2).

### 2.7 Consolidated business rules (§11)

At least one product; quantity > 0; registered supplier mandatory and eligible; receiving destination mandatory; valid order date; **expected delivery date mandatory**; valid price; GST per tax configuration; totals recalculated on every change; unique PO number; challan reference mandatory for receipt; receipt quantity ≤ outstanding; partial receipts supported; inventory updated only after confirmed receipt; inward event logged; `Received` only when all quantities are received; cancelled orders cannot be received; document generated from saved PO data (§11 table).

---

## 3. Detailed user workflow

```
[Product Catalogue & Cart]
  search / filter by category (cart preserved)
  per product card: see availability, supplier, batch, expiry, price, GST
  set quantity with −/+ → Add   (or adjust an item already in the cart)
  cart panel: totals update; Clear all resets
  → Proceed to Checkout (requires ≥1 item)

[Purchase Order Checkout]
  1. Supplier (mandatory)  → choose from Supplier Master → supplier card loads (ID, category, contact, GSTIN, address, payment terms)
     Change supplier → cart preserved, pricing/tax re-evaluated
  2. Delivery store/warehouse (mandatory) → choose → store card loads (ID, location, address, manager, phone)
     Change store → supplier and products preserved
  3. Schedule: Auto PO Number (system) + Order Date + Expected Delivery Date (mandatory)
  4. Ordered products & tax summary + amount in words + subtotal/GST/grand total
     ← Back to Cart      → Confirm & Place Purchase Order (validates, recalculates, saves PO + lines,
                                                            sets Pending Delivery, generates document)
[PO document modal]
  Download / Print / Close (order unchanged; stock unchanged)

[Purchase Orders listing]
  KPI cards + search + status filter
  View → PO detail (ordered vs received vs remaining)
  Receive (only with outstanding quantity)
        → [Receive Goods & Inward Stock]
             challan no.* + receiving officer + inspection notes (optional)
             ordered / received / remaining / receiving now (or Receive All Remaining Outstanding)
             Cancel  → nothing saved
             Confirm → receipt saved, stock + received qty, inward event, PO status recomputed
```

No approval, payment-to-supplier, or invoice-matching step is included in Flow 03's screens.

---

## 4. Screen and section breakdown

### 4.1 Reference image analysis (visual inventory)

**Image 1 — Product Catalogue & Cart**
- Two-line header: H1 `Services · Purchase Orders & Store Supply`; subtitle; right outline button `View Purchase Orders (4)`.
- Tab strip: `Product Catalogue & Cart` (active, dark underline) with a **cart badge "3"**; `Purchase Orders` with badge **"0"**. Right-aligned `12 Products Available in Master Catalogue`.
- Search field with magnifier icon; filter pills `All` (active, filled dark green), `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `Farming inputs`.
- 3×3 product grid. Card anatomy: category chip (e.g. `SEEDS`) + right-aligned availability `776 kg available`; bold product name; descriptor line `Per kg · Utkal Agro Inputs Pvt Ltd` (one card reads `Per kg · Verified Supplier`); batch/expiry line `Batch: MTU-1010-2610 · Exp: 30 Jun 2027`; divider; price `Rs 52 /kg` with a GST chip `GST 0%`; bottom row = quantity stepper `− 3 +` plus either the green text `3 in cart` (for the carted product) or an outline `+ Add` button.
- Visible values: Paddy seed MTU-1010 776 kg @ Rs 52/kg GST 0%; DAP fertiliser 219 bag @ Rs 1,350/bag GST 5%; Urea 401 bag @ Rs 267/bag GST 5%; Vermicompost 258 bag @ Rs 350/bag GST 5%; Neem pesticide 140 litre @ Rs 420/litre GST 18%; Maize hybrid seed 59 kg @ Rs 310/kg GST 0%; Knapsack Sprayer 16L 45 unit @ Rs 1,850/unit GST 12%; Hand Weeder / Cono Weeder 60 unit @ Rs 750/unit GST 0%; Tarpaulin Sheet 24×18 ft 80 nos @ Rs 1,200/nos GST 18%.
- Three further cards are partially visible with only chips and availability: `SEEDS · 120 kit available`, `FERTILISER · 85 litre available`, `FERTILISER · 70 pack available` (details unreadable — do not invent).
- Right panel `Your Order Cart` with `Clear all`: one line `Paddy seed MTU-1010`, `Rs 52 /kg · GST 0%`, stepper `− 3 +`, amount `Rs 156`; summary `Total items: 1 lines (3 units)`, `Subtotal Rs 156`, `Applicable GST Rs 0`, `Grand Total: Rs 156`; full-width `Proceed to Checkout →`.

**Image 2 — Purchase Order Checkout**
- Same H1/tabs/right caption. Row: `← Back to Cart & Products` (outline) and right text `Purchase Order Checkout · 1 Items Selected`.
- Card 1 `1. Supplier Selection (Mandatory)` with right badge `✓ Verified Supplier Selected`; helper text; select showing `Utkal Agro Inputs Pvt Ltd`; supplier sub-card (tinted) with icon, name, chips `SUP-001` and `FERTILISER`, and labelled fields CONTACT PERSON / MOBILE / PHONE / GSTIN / REGISTERED ADDRESS / PAYMENT TERMS (`30 Days Net`), plus `Change`.
- Card 2 `2. Delivery Store & Warehouse Destination (Mandatory)` with badge `✓ Warehouse Confirmed`; select showing `Main FPC Store & Agro Centre (Keonjhar)`; store sub-card with chip `STR-01` and fields STORE LOCATION / RECEIVING ADDRESS / STORE MANAGER (`Mamata Jena`) / CONTACT PHONE, plus `Change`.
- Card 3 `3. Schedule & Order Details` with right text `Auto PO Number: PO-2026-0005`; inputs `Order Date` (`11 Dec 2026`) and `Expected Delivery Date *` (`18-12-2026`, calendar icon).
- Card 4 `4. Ordered Products & Tax Summary` with right text `1 Products`; table `SL. | PRODUCT NAME | CATEGORY | ORDERED QTY | UNIT PRICE | GST % | GST AMT | TOTAL (₹)`; row `1 | Paddy seed MTU-1010 / Per kg | SEEDS | 3 kg | Rs 52 | 0% | Rs 0 | Rs 156`; `AMOUNT IN WORDS` → "Rupees One Hundred Fifty Six Only"; summary box Subtotal `Rs 156`, Applicable GST `Rs 0`, Grand Total `Rs 156`; footer `← Back to Cart` and `Confirm & Place Purchase Order ⓘ`.
- Note: `Order Date` renders `11 Dec 2026` while `Expected Delivery Date` renders `18-12-2026` — two date formats in one card.

**Image 3 — Purchase Order document (modal)**
- Title `Purchase Order Created Successfully` + `×`; green bordered banner "Purchase Order PO-2026-0005 has been created with status Pending Delivery. Inventory will be updated upon goods receipt."
- Letterhead (logo, `Green Valley Farmer Producer Company Ltd.`, registered office, `CIN: U01100OD2021PTC035612 | GSTIN: 21AAACG1234F1Z5 | PAN: AAACG1234F`, email, `Tel: +91 9437004412`); right `PURCHASE ORDER`, `PO No: PO-2026-0005`, `Date: 11 Dec 2026`, badge `Pending Delivery`.
- Left block `VENDOR / SUPPLIER`: `Utkal Agro Inputs Pvt Ltd`, `Supplier ID: SUP-001`, `GSTIN: 21AABCU1234A1Z5`, `Contact: Anil Mishra (06742550001)`, `Address: Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha 758001`, `Payment Terms: 30 Days Net`.
- Right block `DELIVERY DESTINATION / WAREHOUSE`: `Main FPC Store & Agro Centre (Keonjhar)`, `Store ID: STR-01`, address, `Store Manager: Mamata Jena (+91 9437004412)`, `Expected Delivery Date:` **`18 Dec 2026`** (emphasised).
- Product table `SL. | PRODUCT DESCRIPTION | CATEGORY | QUANTITY | UNIT RATE | GST % | GST AMT | TOTAL (₹)`; row `1 | Paddy seed MTU-1010 / Per kg | SEEDS | 3 kg` **with a second line `Received: 0 kg`** | `Rs 52 | 0% | Rs 0 | Rs 156`.
- `AMOUNT IN WORDS` "Rupees One Hundred Fifty Six Only"; summary Subtotal `Rs 156`, Applicable GST `Rs 0`, Grand Total `Rs 156` (double underline).
- Remarks box: "Remarks / Instructions: Delivery at specified warehouse unloading dock with test certification."
- `Terms & Conditions:` 1. statutory FSSAI/Seed Act conformity, 2. Delivery Challan and Tax Invoice must accompany the consignment, 3. final inventory inward subject to quality and weighment verification at destination.
- `Authorized Signatory / Green Valley FPC Ltd.`; footer `Download File`, `Print Purchase Order`, `Close`.

**Image 4 — Purchase Orders listing**
- H1 + subtitle; right `New Purchase Order` (dark green).
- Tabs `Product Catalogue & Cart` (no badge) and `Purchase Orders` (badge `0`).
- Five KPI cards: `TOTAL ORDERS 5` / "All recorded POs"; `PENDING DELIVERY 2` (amber value) / "Awaiting supplier dispatch"; `PARTIALLY RECEIVED 1` (blue value) / "Partial goods inwarded"; `COMPLETED / RECEIVED 2` (green value) / "Fully received & stocked"; `TOTAL VALUE Rs 1,38,606` / "Cumulative procurement".
- Search `Search by PO Number, Supplier, Store or Product...`; pills `All` (active) `Pending Delivery` `Partially Received` `Received` `Cancelled`.
- Table columns: `PO NUMBER | ORDER DATE | SUPPLIER | DELIVERY STORE | TOTAL (₹) / EXPECTED DELIVERY | STATUS | ACTIONS`.
- Rows: `PO-2026-0005 | 11 Dec 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | Main FPC Store & Agro Centre (Keonjhar) · Village Green Valley, Keonjhar Sadar | Rs 156 | 18 Dec 2026 | Pending Delivery | View · Receive`; `PO-2026-0004 | 11 Dec 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | same store | Rs 746 | 18 Dec 2026 | Received (green) | View`; `PO-2026-0003 | 28 Oct 2026 | GreenShield Crop Care · SUP-003 | same store | Rs 29,736 | 05 Nov 2026 | Pending Delivery | View · Receive`; `PO-2026-0002 | 20 Oct 2026 | Kalinga Seed Corporation · SUP-002 | Satellite Store & Depot (Pitamahal) · Pitamahal, Keonjhar | Rs 25,900 | 28 Oct 2026 | Partially Received (blue) | View · Receive`; `PO-2026-0001 | 15 Oct 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | Main FPC Store & Agro Centre (Keonjhar) | Rs 82,068 | 22 Oct 2026 | Received | View`.
- Arithmetic check: the five totals sum to **₹1,38,606**, matching the KPI; status counts 2 / 1 / 2 also match the rows.

**Image 5 — Receive Goods & Inward Stock**
- Header icon + `Receive Goods & Inward Stock · PO-2026-0005` + `×`.
- Tinted info strip: `SUPPLIER / Utkal Agro Inputs Pvt Ltd` and `DELIVERY WAREHOUSE / Main FPC Store & Agro Centre (Keonjhar)`.
- `Delivery Challan / Invoice No. *` = `DC-53767`; `Receiving Officer` showing `Bijay Kumar Mohanty` in muted type (filled value or placeholder is ambiguous); `Warehouse Bay / Inspection Notes (Optional)` with placeholder "e.g. Inspected and stacked in Bay A2. Bags intact."
- `Item Quantities to Inward into Inventory` with right link `Receive All Remaining Outstanding`.
- Table `PRODUCT NAME | ORDERED | RECEIVED | REMAINING | RECEIVING NOW *`: `Paddy seed MTU-1010 / Per kg | 3 kg | 0 kg (green) | 3 kg (orange) | [3] kg` (numeric input with unit suffix outside the box).
- Shield banner: "Confirming receipt will immediately update warehouse input stock and log an Inward Inventory Event."
- Footer `Cancel` (outline) and `Confirm Goods Receipt & Update Inventory` (dark green).

### 4.2 Image ↔ document discrepancies (reported, not resolved)

| # | Image | Document | Consequence |
|---|---|---|---|
| R-01 | `View Purchase Orders (4)` and tab badge `0` in images 1–2, but the listing shows **5** orders and the tab badge reads `0` on the listing too | §12.1/§12.2 already flag the count mismatch; the badge's meaning is undefined | One source per count; define what the badge counts (OQ-S11) |
| R-02 | Cart badge shows `3` for one line of 3 units | no definition of "items" | Badge must equal an explicitly named metric (units vs lines) — OQ-S11 |
| R-03 | `Auto PO Number: PO-2026-0005` is displayed on checkout **before** creation, yet `PO-2026-0005` already exists as Pending Delivery in the listing | §4.3 says the number is displayed automatically and unique within scope | Preview vs allocation must be designed so no duplicate can be issued (OQ-S06) |
| R-04 | A product card reads `Per kg · Verified Supplier` (no supplier name) while others name the supplier | §12.4 asks whether products are supplier-bound | Supplier display must come from the product-supplier link, not free text (OQ-S03) |
| R-05 | Catalogue availability (e.g. `776 kg available`) with no label of whose stock | §12.3 explicitly asks what this figure represents | Must be labelled and computed from a defined source (OQ-S02) |
| R-06 | `Order Date` shows `11 Dec 2026`; `Expected Delivery Date` shows `18-12-2026`; the document shows `18 Dec 2026` | — | One display format decision (OQ-S13) |
| R-07 | `Receiving Officer` value is muted like a placeholder | §7.3 says mandatory status is not established | Decide mandatory/optional and prefill behaviour (OQ-S09) |
| R-08 | The receipt modal shows no batch, quality, rejected-quantity or accepted-quantity fields, though the PO terms promise quality and weighment verification | §11.3/§12.8 flag this | Receipt accepted/rejected/batch handling needs a decision (OQ-S10) |
| R-09 | The PO document says "Inventory will be updated upon goods receipt" and shows `Received: 0 kg` | consistent with §5.1/§5.5 | keep this wording for Flow 03 (unlike Flow 02) |
| R-10 | Breadcrumb `Farmer management / Produce purchases` on all screens carrying an input-purchase flow | §3.1 places it under Services & Input Procurement | Navigation placement is ours to choose inside the existing shell (OQ-S14) |
| R-11 | `Purchase Orders` tab badge is `0` while five orders exist | §12.2 | same as R-01 |
| R-12 | Card 3 shows `Auto PO Number` with no `*`, whereas supplier/warehouse/delivery date are mandatory and marked | §4.3 | PO number is system-generated, not user input — confirm read-only |
| R-13 | Cart quantity stepper inside the cart has no visible remove/delete affordance other than `Clear all` | §3.4 | Item-level removal behaviour to confirm (OQ-S08) |
| R-14 | H1 says `Services · Purchase Orders & Store Supply` under breadcrumb `Farmer management` | §3.1 | keep H1; use the project's real module grouping |

---

## 5. Field-by-field specifications

`Req` = required. Client rules are shown; the server enforces them authoritatively.

### 5.1 Catalogue & cart (F15)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Search text | text input with icon | No | trimmed; debounced; matches product name (and code where supported) | catalogue query | `Input` + `useDebouncedValue` |
| Category filter | filter pills (single select) | No | one of All/Seeds/Fertiliser/Pesticide/Equipment/Tools/Farming inputs | static enum | `FilterPills` |
| Product category chip | read-only badge | — | from product | catalogue item | `Badge` |
| Available quantity | read-only text | — | must be labelled with its meaning and unit | stock source (OQ-S02) | text / `MoneyValue`-style unit formatter |
| Product name | read-only heading | — | from catalogue | catalogue item | `ProductCard` |
| Packaging / descriptor | read-only | — | e.g. `Per kg`, `50 kg bag` | catalogue item | `ProductCard` |
| Supplier name | read-only | — | from product-supplier link | supplier-product link | `ProductCard` |
| Batch number | read-only | — | shown when tracked | product batch | `ProductCard` |
| Expiry date | read-only date | — | shown when applicable (`N/A` allowed) | product batch | `formatDateToDMY` |
| Unit price | read-only | — | > 0 | product/supplier price | `MoneyValue` |
| GST % | read-only chip | — | 0/5/12/18 per tax config | tax config | `Badge` |
| Quantity stepper | numeric stepper | Yes (to add) | integer ≥ 0; > 0 to add; never negative | user input | `QuantityStepper` |
| `Add` / `in cart` indicator | action / status | — | disabled at 0; respects availability | derived | `Button` / `Badge` |
| Cart line: product, unit price, GST %, quantity, amount | read-only + stepper | — | amount = qty × price; qty editable in cart | cart state | `CartPanel` |
| Cart totals: total items, subtotal, applicable GST, grand total | read-only | — | recomputed on every change; grand = subtotal + GST | computed | `TotalsCard` |
| `Clear all` | action | — | clears cart and resets catalogue quantities | — | `Button` |
| `Proceed to Checkout` | action | Yes (≥1 item) | disabled on empty cart | — | `Button` |
| Cart badge / tab badge | badge | — | metric must be defined (OQ-S11) | derived | `Badge` (`count`) |

### 5.2 Checkout (F16)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier | searchable select | **Yes** | exists in Supplier Master; `Active`; belongs to the FPC; eligible for procurement | `GET /suppliers` (existing DTO has `supplierCode`, `businessName`, `supplierCategory`, `paymentTermsDays`, `status`) | `EntitySelect` |
| Supplier card (ID, category, contact person, phone, GSTIN, address, payment terms) | read-only block | — | must equal the selected supplier record | supplier/business-partner DTOs | `SupplierSummaryCard` |
| `Change` (supplier) | action | — | cart preserved; pricing/tax re-evaluated | — | `Button` |
| Delivery store | searchable select | **Yes** | active `Store` of the FPC (`Warehouse` preferred); eligible as receiving location | `GET /stores` | `EntitySelect` |
| Store card (ID, location, receiving address, manager, contact) | read-only block | — | must equal the selected store | store DTO | `StoreSummaryCard` |
| `Change` (store) | action | — | supplier/products preserved | — | `Button` |
| Auto PO number | read-only text | — | system-generated; unique; preview vs allocation (OQ-S06) | sequence endpoint | text |
| Order date | date picker | Yes | valid date; default today; not future beyond policy | user input | `DatePicker` |
| Expected delivery date | date picker | **Yes** | valid; ≥ order date (recommended) | user input | `DatePicker` |
| Ordered products table (SL, name, category, qty, unit price, GST %, GST amount, total) | read-only table | — | mirrors the cart exactly | cart state | `ReadOnlyLineTable` |
| Amount in words | read-only | — | from grand total | server | `AmountInWords` |
| Subtotal / applicable GST / grand total | read-only | — | grand = subtotal + GST | server/client computation | `TotalsCard` |
| `Back to Cart` | action | — | preserves cart; creates nothing | — | `Button` |
| `Confirm & Place Purchase Order` | submit | Yes | disabled while pending; idempotent | — | `Button isLoading` |

### 5.3 PO document (F17) — all read-only from the stored PO

Letterhead (FPC logo, legal name, registered office, CIN, GSTIN, PAN, email, phone) · title `PURCHASE ORDER` · PO number · date · status badge · vendor block (supplier ID, name, GSTIN, contact, phone, address, payment terms) · delivery destination block (store ID, name, address, manager, contact, **expected delivery**) · product rows (SL, description incl. packing, category, ordered qty, **received qty**, unit rate, GST %, GST amount, total) · amount in words · subtotal · GST total · grand total · remarks/instructions · terms & conditions · signature.

### 5.4 PO listing (F18)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| KPI: total orders, pending, partially received, received, total value | stat cards | — | computed from the same dataset as the table | list/summary endpoint | `StatCard` |
| Search | text | No | PO number, supplier, store, product | query | `Input` + `useDebouncedValue` |
| Status filter | filter pills | No | All / Pending Delivery / Partially Received / Received / Cancelled; combinable with search | static enum | `FilterPills` |
| Table rows | table | — | PO number, order date, supplier (+code), store (+location), total, expected delivery, status, actions | paged query | `Table` |
| `View` | action | — | opens PO detail (ordered/received/remaining) | detail endpoint | `Button` |
| `Receive` | action | — | shown only when outstanding > 0 and status ≠ Cancelled | derived | `Button` |
| `New Purchase Order` | action | — | returns to the catalogue with a fresh cart | — | `Button` |
| Pagination | pagination | — | server-side | paged result | `Pagination` + `usePaginationState` |

### 5.5 Goods receipt (F19)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier / warehouse strip | read-only | — | derived from the PO; not editable | PO record | info strip |
| Delivery Challan / Invoice No. | text | **Yes** | trimmed, non-empty, ≤ 64 chars; uniqueness policy TBD (OQ-S12) | user input | `Input` |
| Receiving Officer | text (prefillable) | Per OQ-S09 | trimmed, ≤ 150 chars | user input / current user | `Input` |
| Warehouse Bay / Inspection Notes | textarea | No | ≤ 500 chars | user input | `Textarea` |
| Ordered quantity | read-only | — | from PO line | PO line | `ReceiveQuantityTable` |
| Received (to date) | read-only | — | cumulative from prior receipts | PO line aggregate | `ReceiveQuantityTable` |
| Remaining | read-only | — | ordered − received (never negative) | computed | `ReceiveQuantityTable` |
| Receiving Now | numeric input + unit suffix | Yes (per submitted line) | > 0 for submitted lines; ≤ remaining; unit locked to the line unit; ≤ 3 decimals | user input | `ReceiveQuantityTable` |
| `Receive All Remaining Outstanding` | action | — | fills each line's receiving-now = remaining; respects units | — | `Button` |
| `Cancel` | action | — | closes; no writes | — | `Button` |
| `Confirm Goods Receipt & Update Inventory` | submit | Yes | validates challan + quantities; idempotent | — | `Button isLoading` |

### 5.6 FPC Admin catalogue maintenance (Option 1 — required for catalogue data setup)

This is a management screen/dialog inside Flow 03 for the FPC Admin. It is separate from the five customer-facing screens, but it is required so the catalogue is not empty. It uses the existing tenant-scoped maintenance APIs; no new product master is created.

| Area | Field | Input Type | Required | Validation / Rule | Data Source |
|---|---|---|---|---|---|
| Input product | Commodity | searchable select | Yes | Active, non-deleted global commodity with `item_kind` in `INPUT_SUPPLY` / `SERVICE_EQUIPMENT`; selected from existing `GET /api/v1/catalog/fpc-business-activities` filtered by item kind; server validates the same | Global Commodity Master (TSF-owned) |
| Input product | Product name | text | Yes | 2–200 chars | FPC input product |
| Input product | Category | select | Yes | Existing input product category enum (Seeds/Fertiliser/Pesticide/Equipment/Tools/FarmingInputs) | FPC input product |
| Input product | Pack / pack description | text | Yes | 2–150 chars | FPC input product |
| Input product | Base unit | select/text | Yes | `kg`, `bag`, `litre`, `unit`, `nos`, `kit`, `pack` or approved input unit; string, not produce `QuantityUnit` | FPC input product |
| Input product | SKU | text | Yes | 1–50 chars; unique within the active FPC among non-deleted products; case-insensitive | FPC input product |
| Input product | Active | toggle | Yes (default active) | Inactive products stay in maintenance list but do not appear in catalogue | FPC input product |
| Supplier offer | Supplier | searchable select | Yes | Existing active supplier registered under the same active FPC; deleted/inactive/foreign-FPC supplier rejected | Existing Supplier Master |
| Supplier offer | Supplier SKU | text | No | ≤ 80 chars; defaults to product SKU | FPC input product supplier link |
| Supplier offer | Purchase unit price | decimal | Yes | > 0; stored `numeric(18,4)`; belongs to this FPC and supplier only | FPC input product supplier link |
| Supplier offer | Preferred | toggle | No | At most one preferred offer per product; existing preferred offers are cleared when this is selected | FPC input product supplier link |
| Batch | Batch number | text | Yes (when adding a batch) | 1–80 chars; unique per product/FPC among non-deleted batches; existing batch number updates that batch | FPC input product batch |
| Batch | Expiry date | date | No | Optional; when present must be a valid date; expired batches do not contribute to catalogue availability | FPC input product batch |
| Batch | Available quantity | decimal | Yes (when adding a batch) | ≥ 0, up to 3 decimals; stored per FPC/product/batch | FPC input product batch |
| Actions | Save product / Link supplier / Add or update batch | buttons | — | Mutations require `supplier_procurement:create`; refresh catalogue query and product list after save; show validation errors inline | Existing Flow 03 APIs |

**Access and isolation rules for this screen:**
- Visible and usable only for `FpcAdmin` with `supplier_procurement:create`; `TsfAdmin` remains read-only and cannot mutate catalogue data.
- `fpc_id` comes from the active FPC context. A request must never accept or honor a client-supplied target FPC.
- Product IDs, supplier IDs and batch IDs are always filtered by the active FPC. Foreign IDs return 404/403.
- A product can have zero or more supplier links while being prepared, but it appears in the buyer catalogue only when it has at least one valid link to an active same-FPC supplier. The maintenance screen should warn when a product has no active supplier offer.
- The global Commodity Master is read-only here. TSF Admin manages it separately in the TSF catalog screen.

---

## 6. Required and optional fields (summary)

**Required**
- Cart: at least one product; each added line quantity > 0.
- Checkout: supplier, delivery store, order date, expected delivery date; (PO number is system-generated).
- Receipt: delivery challan / invoice number; at least one line with receiving-now > 0.
- Listing filters: none required (All default).
- FPC catalogue maintenance: commodity (active `INPUT_SUPPLY`/`SERVICE_EQUIPMENT`), product name, category, pack description, unit, SKU; supplier, purchase unit price for a supplier offer; batch number and available quantity when adding a batch. Expiry date and supplier SKU are optional. Batch is optional for product creation; a product must have an active same-FPC supplier link to be catalogue-visible.

**Optional**
- Search text, category filter, status filter, pagination.
- Receiving officer (pending OQ-S09), inspection notes.
- Remarks/instructions on the PO (source not shown — OQ-S07).

**System-generated / not user-editable**
- PO number, PO status, received quantity, remaining quantity, GST amount, totals, amount in words, supplier card fields, store card fields, document contents.

---

## 7. Validation rules

| # | Rule | Where |
|---|---|---|
| V-01 | Cart must contain ≥ 1 item before checkout | client + server |
| V-02 | Added quantity > 0 and ≤ available quantity for that product | client + server |
| V-03 | Steppers cannot go below 0; no negative quantities | client |
| V-04 | Supplier required, must exist in Supplier Master, be `Active` and belong to the tenant | server |
| V-05 | Delivery store required, active, tenant-owned | server |
| V-06 | Order date required and valid; expected delivery date required and not before the order date | client + server |
| V-07 | Every cart line must still be valid and available at confirm time (re-validate, do not trust the cart) | server |
| V-08 | Unit price > 0; GST % resolved server-side from existing `CommodityTaxConfig` effective on the order date (or approved product override); unconfigured tax follows existing Produce Purchase/Sales convention (0% + warning flag) | server |
| V-09 | Totals recomputed server-side; client mismatch ⇒ 422 | server |
| V-10 | PO number unique per FPC (and FY if the format embeds the year); generated by existing `INumberSequenceService` (`fpc_document_sequences`) | server |
| V-11 | Confirm/receipt submit is idempotent (no duplicate PO, no duplicate receipt, no duplicate inward event) | server |
| V-12 | Challan/invoice number mandatory, non-empty | client + server |
| V-13 | Receiving-now > 0 for submitted lines and ≤ remaining quantity | client + server |
| V-14 | Receipt quantity must respect the line unit; no unit mixing; unit is server-resolved from the input product, not trusted from the client | server |
| V-15 | PO status transitions only via receipt records: `Pending Delivery → Partially Received → Received`; `Cancelled` blocks receipts | server |
| V-16 | Cancelled POs cannot be received and must not show a `Receive` action | client + server |
| V-17 | Supplier and store on the receipt must equal the PO's values (not user-selectable) | server |
| V-18 | All money in `numeric(18,2)`; unit prices in `numeric(18,4)`; GST % in `numeric(5,2)`; quantities `numeric(18,3)`; rounding `MidpointRounding.AwayFromZero` as in existing Produce Purchase/Sales services; no floating-point rounding drift | server |
| V-19 | Input product commodity must exist, be active, not deleted, and have `item_kind` `INPUT_SUPPLY` or `SERVICE_EQUIPMENT`; FPC Admin cannot create or change the global Commodity Master | server (also client filter) |
| V-20 | Input product name/category/pack/unit/SKU required; SKU unique within the active FPC among non-deleted products; product create/update derives `fpc_id` from active tenant context | client + server |
| V-21 | Supplier offer must reference an existing active, non-deleted supplier with the same `fpc_id`; unit price > 0; supplier SKU ≤ 80; preferred flag at most one per product | client + server |
| V-22 | Batch belongs to a product in the same FPC; batch number required and unique per product among non-deleted batches; available quantity ≥ 0; expiry optional but valid when supplied | client + server |
| V-23 | Any product, supplier-link or batch mutation with a foreign-FPC ID or inactive/deleted parent must fail with 404/403/422 and no partial write; client-supplied `fpc_id` is ignored/rejected | server + RLS |
| V-24 | Catalogue query counts and paginates only products that have at least one valid active same-FPC supplier link; when `supplierId` is supplied, only that supplier is returned; no fallback to another supplier | server |
| V-25 | Catalogue maintenance screen is restricted to FpcAdmin with `supplier_procurement:create`; TsfAdmin has read-only catalogue access where permitted and cannot mutate products, links or batches | client route + server permission + audit test |

---

## 8. Business rules and calculations

### 8.1 From the document

| # | Rule | Source |
|---|---|---|
| BR-01 | At least one product must be selected | §11 |
| BR-02 | Quantity must be greater than zero | §11 |
| BR-03 | Registered supplier selection is mandatory; supplier must be eligible | §11 |
| BR-04 | Receiving destination is mandatory | §11 |
| BR-05 | Valid order date required; **expected delivery date is mandatory** | §11 |
| BR-06 | Valid applicable purchase price | §11 |
| BR-07 | GST calculated from applicable tax configuration | §11 |
| BR-08 | Cart totals recalculated after every quantity change | §11 |
| BR-09 | Purchase order must have a unique PO number | §11 |
| BR-10 | Delivery challan/invoice reference is mandatory for goods receipt | §11 |
| BR-11 | Receipt quantity cannot exceed outstanding quantity | §11 |
| BR-12 | Partial receipts must be supported; multiple receipts per PO | §11, §8.3 |
| BR-13 | Inventory updated only after confirmed receipt | §11, §7.7 |
| BR-14 | An inward inventory event is logged for confirmed receipts | §11 |
| BR-15 | `Received` set only after all ordered quantities are received | §11, §8.2 |
| BR-16 | Cancelled orders must prevent further receipt processing | §11 |
| BR-17 | Document generated from the saved PO, not from sample data | §11, §15 |
| BR-18 | Ordered quantity and received quantity are never the same value | §11.1 |
| BR-19 | Duplicate receipt prevention: repeated clicks, network retries, concurrent receipts must not double-post | §11.2 |
| BR-20 | Batch tracking: the catalogue shows batches, but the receipt screen shows none — do not assume the catalogue batch is the delivered batch | §11.3 |
| BR-21 | PO creation alone must not increase stock | §5.1, §15 |

### 8.2 Calculations (and where the evidence stops)

| Calculation | Formula | Evidence / note |
|---|---|---|
| Line net amount | `round(quantity × unitPrice, 2)` | image 1 (`3 × 52 = 156`) and §3.4 |
| Line GST amount | `round(netAmount × gstPercentage / 100, 2)` | §4.4 columns; the only example is 0% so the arithmetic cannot be confirmed from the images (OQ-S05) |
| Line total | `netAmount + gstAmount` | §4.4 "TOTAL (₹)" column; the reference's 0% row equals the net amount |
| Subtotal | `Σ netAmount` | §4.4 summary |
| Applicable GST | `Σ gstAmount` | §4.4 summary |
| Grand total | `subtotal + applicableGst` | §4.4 summary; document repeats it |
| Amount in words | from grand total, Indian numbering | §4.4, document |
| Remaining quantity | `max(0, ordered − cumulativeReceived)` | §7.5, §8.2 |
| PO status | none received ⇒ `Pending Delivery`; some but not all ⇒ `Partially Received`; all ⇒ `Received` | §8.2 |
| KPI total value | `Σ grandTotal` over the filtered set | image 4 (5 orders = Rs 1,38,606) |
| Stock on receipt | `+= receivingNow` per product+store | §7.7 |

**Not documented — must not be invented:** freight/other charges, discounts, round-off adjustments, tax-inclusive pricing, valuation/costing method, batch-level stock allocation, quality rejection quantities.

---

## 9. Reusable forms and shared components

### 9.1 Reuse from the existing codebase (confirmed, no change)

**Shared primitives (verified in `src/shared/components` and `src/shared`):** `Card` (+ Header/Title/Content/Footer), `Button`, `Badge` (`count` variant), `Alert`, `Table`, `Modal`, `ConfirmationModal`, `Input`, `Textarea`, `Select` (searchable), `DatePicker`, `FormField`, `InfoTooltip`, `Pagination`, `ProgressBar`, `RowActionsMenu`, `SegmentedChoice`, `Checkbox`, `Radio`, `Switch`, `FileUpload`, `MultiSelect`, `PageLoadingFallback`, `RouteErrorBoundary`.

**Shared layout/data/display (verified):** `PageHeader` (`PageHeader.tsx` line 11), `TabNav` (`TabNav.tsx` line 17), `StatCard` / `StatCardGrid` (`StatCard.tsx` lines 25/80), `StatusBadge` (`StatusBadge.tsx` line 31), `MoneyValue` (`MoneyValue.tsx` line 9), `AmountInWords` (`AmountInWords.tsx` line 7), `shared/utils/money.ts` (`formatIndianCurrency`), `shared/utils/date.ts` (`formatDateToDMY` line 125, `formatDateToISO` line 86), `shared/utils/financialYear.ts` (`getCurrentFinancialYearStart` and FY helpers), `shared/utils/units.ts` (currently only kg/quintal — **not** reused for input units).

**Document/print shell (verified):** `src/shared/components/receipt/*` (`TransactionReceipt` line 14, `TransactionReceiptModel` in `receipt.types.ts` line 78, `ReceiptHeader`, `ReceiptPartyGrid`, `ReceiptItemsTable`, `ReceiptTotals`, `ReceiptFooter`), `PrintPortal` (`print/PrintPortal.tsx`), `useReceiptPrint` (`shared/hooks/useReceiptPrint.ts` line 15), `styles/print.css`, `styles/print-document.css`, `styles/print-receipt.css`, `features/fpc/hooks/useFpcLetterhead.ts` (line 22), `features/procurement/utils/purchaseReceiptModel.ts` and `features/sales/utils/salesOrderReceiptModel.ts` as mapping precedents.

**Forms/state/utilities (verified):** `useFpcForm`, `useApiErrorHandler`, `FormServerError`, `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions`, `useUploadQueue`, `NotificationProvider`, `GlobalLoadingOverlay`, `zod` schemas pattern (`salesOrder.schema.ts`).

**Data hooks/endpoints to reuse (verified):** `useGetSuppliersQuery`, `useGetSupplierByIdQuery` (`businessPartnersApi.ts` lines 335–336), `useGetStoresQuery`/`useGetStoreByIdQuery` (`storesApi.ts` lines 18/68), `STORE_ENDPOINTS`, `useGetEligibleWarehousesQuery` (`procurementApi.ts`), `useGetCommodityTaxConfigsQuery` (`procurementApi.ts`), `useGetBusinessCatalogQuery` (`onboarding/api/businessCatalogApi`), `useGetFpcDetailsQuery` via `useFpcLetterhead`.

### 9.2 Existing shared components previously listed as "planned" (now confirmed existing)

| Component | Actual location | Use here |
|---|---|---|
| `PageHeader`, `TabNav`, `StatCard`/`StatCardGrid`, `StatusBadge` | `src/shared/components/` | all F15–F19 screens |
| `MoneyValue`, `AmountInWords` | `src/shared/components/` | prices, totals, PO document |
| `TransactionReceipt` + `Receipt*` components | `src/shared/components/receipt/` | PO document (replaces the previously proposed `DocumentPreviewModal`/`DocumentLetterhead`) |
| `PrintPortal`, `useReceiptPrint`, `useFpcLetterhead` | `src/shared/components/print/`, `src/shared/hooks/`, `src/features/fpc/hooks/` | download/print and letterhead |
| `AddItemComposer` (Flow 02), `DynamicRowTable` (Flow 01) | not present / not used | **not used** — this flow uses catalogue cards + cart and read-only lines |

### 9.3 New shared components genuinely missing (build in this flow)

| Component | Purpose | Status / evidence | Also used by |
|---|---|---|---|
| `QuantityStepper` | `− n +` with min/max, keyboard support | **Missing** (grep found none) | F15, F20, F21 |
| `ProductCard` | catalogue card: chips, availability, name, descriptor, batch/expiry, price, GST chip, stepper/Add | **Missing** | F15, F20 |
| `CartPanel` | cart lines, `Clear all`, totals, primary CTA | **Missing** | F15, F20 |
| `SupplierSummaryCard` / `StoreSummaryCard` | tinted entity cards with labelled fields + `Change` | **Missing** | F16, F23, F19 |
| `NumberedSectionCard` | `1. / 2. / 3. / 4.` section header with icon and right-hand badge | **Missing** | F16 (and Flow 05 screens) |
| `ReceiveQuantityTable` | ordered / received / remaining / receiving-now with unit suffix and fill-all action | **Missing** | F19 |
| `InfoStrip` | two-column supplier/warehouse strip used in the receipt modal and PO detail | **Missing** | F19, F23 |
| `StockAvailabilityLabel` | one formatted "N unit available" label with a defined source | **Missing** | F15, F20, F12 |
| `FilterPills` | category/status filter pills | **Missing** (proposed in earlier plans; not in repo) | F15, F18 |
| `EntitySelect` | searchable supplier/store select with card integration | **Missing** (can be composed from existing `Select` + query hooks) | F16 |
| `QuantityUnitField` | quantity input with free-text unit suffix for inputs (kg/bag/litre/unit/nos/kit/pack) | **Missing** | F19 |
| `ReadOnlyLineTable` | read-only product table for checkout and PO detail | **Missing** (compose from existing `Table`) | F16, F18 |
| `TotalsCard` | subtotal / GST / grand total summary block | **Missing** (compose from existing `Card`/`MoneyValue`) | F15, F16, F17 |

Feature-specific (not shared): `PurchaseOrderCataloguePage` composition, `PurchaseOrderCheckoutForm`, `PurchaseOrderDocument` (thin wrapper mapping `PurchaseOrderDocumentDto` to `TransactionReceiptModel` and using `TransactionReceipt`), `PurchaseOrderTable`, `ReceiveGoodsModal` wiring, `utils/purchaseOrderReceiptModel.ts`, and the Zod schemas for this flow.

### 9.4 Comparison with Produce Purchase and Buyer Buy Commodity

| Dimension | Produce Purchase (F01) | Buyer Buy Commodity (F12) | **Order Stock from Supplier (F15–F19)** |
|---|---|---|---|
| Direction | Farmer → FPC (produce in) | FPC → Buyer (produce out) | **Supplier → FPC (inputs in)** |
| Selection model | editable line rows on one page | composer + read-only lines | **catalogue cards + cart + 4-section checkout** |
| Counterparty | farmer (wallet/ledger) | buyer (credit limit, terms) | **supplier (payment terms, payable later)** |
| Rate entry | user enters rate per line | rate from product master | **rate from product catalogue** |
| Tax | GST snapshot per line | GST on document | **GST + activity in checkout totals and document** |
| Approval | yes (queue + atomic posting) | no | **no** |
| Stock | + on approval | reserve/consume (policy) | **+ on confirmed goods receipt only** |
| Partial quantities | not applicable | not applicable | **core requirement (partial + multiple receipts)** |
| Document | purchase receipt (farmer) | buyer order | **supplier purchase order incl. `Received: 0`** |
| Status | `Draft/Submitted/Approved/Rejected` | `Draft/Submitted/Pending Delivery` | **`Pending Delivery/Partially Received/Received/Cancelled` computed from receipts** |
| Shared with others | money, units, docs, selectors | money, docs, composer | **money, units, docs, selectors, stepper, cart, entity cards, status badge, KPI row** |

**Conclusion:** share the mechanics (stepper, cards, cart, totals, document shell, money/units, selectors, KPI/status display); never share the lifecycle — Flow 03 is the only flow where stock moves on a *separate* receipt transaction.

---

## 10. Confirmed existing frontend implementation

Verified in `D:\Manoj_Space\projects\FPC`.

| Need | Existing today (evidence) | Reuse / gap |
|---|---|---|
| Supplier selection | `src/features/business-partners/api/businessPartnersApi.ts` → `useGetSuppliersQuery` (line 335), `useGetSupplierByIdQuery` (line 336); `src/shared/api/endpoints/businessPartners.endpoints.ts` → `SUPPLIER_ENDPOINTS.LIST = '/suppliers'`, `BY_ID`; `SupplierListItemDto` (`businessPartner.types.ts` line 115) has `supplierCode`, `businessName`, `supplierCategory`, `gstin`, `contactPerson`, `maskedMobileNumber`, `state`, `district`, `paymentTermsDays`, `status` | Reuse picker/list. Supplier card needs address/email/PAN/state/district/pin: `SupplierProfileDto` (line 135) has `partner: BusinessPartnerSummaryDto` (`address`, `gstin`, `pan`, `email`, `stateCode`, `districtCode`, `state`, `district`, `pinCode`, `status`). `SupplierListItemDto` has no address → load `GET /api/v1/suppliers/{id}` on selection. Existing backend `SuppliersController` requires `Permissions.Supplier.View` (already in FpcAdmin role). |
| Commodity/product master | `src/shared/api/endpoints/catalog.endpoints.ts`; `Commodity` supports `INPUT_SUPPLY`/`SERVICE_EQUIPMENT`; `ProducePurchasePage.tsx` uses `useGetBusinessCatalogQuery` (`GET /api/v1/catalog/fpc-business-activities`, anonymous, `[ResponseCache]`). `/catalog/commodities/paged` requires `TsfAdmin.ManageFpc` and is not usable from FpcAdmin. `sales_product_skus` + `/sales/skus` exist but are produce-sales SKUs (`QuantityUnit` kg/quintal, selling rate) | Reuse commodity identifiers and the FPC business catalog for commodity/tax linkage. **No input product catalogue/SKU/purchase price/batch/supplier link exists** → build. Do not call the TSF-only commodities paged endpoint from this feature. |
| Store selection | `src/features/stores/api/storesApi.ts` → `getStores` (line 18), `getStoreById` (line 68); `StoreListItemDto` has `storeCode`, `storeName`, `storeType`, `addressLine`, `state`, `district`, `pinCode`, `managerName`, `contactNumber`, `status`; `StoreDetailsDto` has full details; `procurementApi.ts` → `useGetEligibleWarehousesQuery` (`GET /api/v1/procurement/eligible-warehouses`, active Warehouse stores only) | Reuse `useGetEligibleWarehousesQuery` for the picker and `GET /stores/{id}`/details for the store card. Receiving destination should be an active `Warehouse` store, consistent with Produce Purchase and Buyer sales. |
| Purchase orders / receipts | No supplier purchase-order or goods-receipt frontend exists. Produce Purchase (`features/procurement`) and Buyer Buy Commodity (`features/sales`) exist and provide UI/mapping patterns only | Build this flow. |
| Catalogue / cart UI | none | build (`ProductCard`, `CartPanel`, `QuantityStepper`, `FilterPills`, etc.) |
| Tables & pagination | `Table`, `Pagination`, `usePaginationState`, `PartnerListingTable`, `StoresTableCard` patterns | reuse |
| Forms | `useFpcForm`, `useApiErrorHandler`, `FormServerError`, Zod schemas (`salesOrder.schema.ts`) | reuse |
| State | RTK Query `baseApi` (`src/app/api/baseApi.ts`, `injectEndpoints`) + `tagTypes.ts` — existing `Stock`, `Voucher`, `SalesOrder`, `SalesProductSku`, `Supplier`, `Store`, `Catalog`, `BusinessPartner` | add `PurchaseOrder` (and optionally `PurchaseReceipt`) tag. |
| Routing | `src/roles/fpc-admin/routing/index.tsx` uses `lazyWithRetry` + `RoleGuard(['FpcAdmin'])`; existing paths `fpc/procurement`, `fpc/procurement/new`, `fpc/sales/orders/new` | add routes without changing existing routes. |
| Navigation | `src/shared/layout/navigation.config.ts` — FpcAdmin `Business Operations` group contains Store Management, Buyers, Suppliers, Produce Purchases, Buyer Buy Commodity | add an input-purchase entry in `Business Operations` (e.g. `Purchase Orders`) — OQ-S14. |
| Design tokens/styles | `src/styles/tokens`, `src/styles/semantic`, `src/styles/components`, `src/styles/base`; print styles `print.css`, `print-document.css`, `print-receipt.css` | reuse centralized styles; do not create another styles folder. The earlier names `card-padding`/`page-title`/`section-flow` were not verified as dedicated files; use existing tokens/semantic classes. |
| Money/date display | `MoneyValue.tsx`, `AmountInWords.tsx`, `shared/utils/money.ts` (`formatIndianCurrency`), `shared/utils/date.ts` (`formatDateToDMY`, `formatDateToISO`), `shared/utils/financialYear.ts` | reuse; do not duplicate formatters. |
| Document/print | `TransactionReceipt` + `Receipt*` components, `salesOrderReceiptModel.ts`, `purchaseReceiptModel.ts`, `SalesOrderDocument.tsx`, `PurchaseReceiptCard.tsx`, `useReceiptPrint`, `PrintPortal`, `useFpcLetterhead` | reuse the receipt shell and mapping pattern for the PO document; no server PDF generator exists. |
| Charts | none required | **not needed** by Flow 03. |

**Confirmed frontend gaps:** no input catalogue, no cart, no quantity stepper, no supplier/store summary cards, no numbered checkout sections, no receive-goods modal/quantity table, no purchase-order screens or routes, no `PurchaseOrder` tag, no input-purchase navigation entry, no filter pills/entity-select/read-only line table/totals card shared components (unless composed inline from existing primitives).

---

## 11. Confirmed existing backend implementation

Verified in `D:\Manoj_Space\projects\FPC Backend`.

| Need | Exists | Evidence | Decision |
|---|---|---|---|
| Supplier master | **Yes** | `Fpc.Domain/Entities/BusinessPartnerEntities.cs` — `Supplier` (line 154; `SupplierCode`, `SupplierCategory`, `PaymentTermsDays`, `Status`) on shared `BusinessPartner` (line 59: name, GSTIN, PAN, contact, mobile, landline, email, address, LGD codes) + encrypted `BusinessPartnerBankAccount` | reuse; add nothing to these tables. No eligibility flag exists; active + FPC-owned = eligible. |
| Supplier endpoints | **Yes** | `Fpc.Api/Controllers/V1/SuppliersController.cs` (`GET /api/v1/suppliers`, `GET /api/v1/suppliers/{id}`, create/update/status/delete), `BusinessPartnersController.cs`; `IBusinessPartnerService`/`BusinessPartnerService`; `SupplierListItemDto`/`SupplierProfileDto` | reuse in the picker; supplier card uses profile (`SupplierProfileDto.Partner`). |
| Store master | **Yes** | `StoreEntities.cs` — `Store` (line 25), `StoreType` (line 7), `StoreStatus`; `StoresController.cs` (`/api/v1/stores`); `ProcurementController.cs` → `GET /api/v1/procurement/eligible-warehouses` (`ProcurementService.GetEligibleWarehousesAsync`, line 207 filters `StoreType.Warehouse && Status == Active`) | reuse as receiving location; use existing eligible-warehouses lookup or `/stores` filtered to Warehouse. |
| Commodity master | **Yes** | `BusinessCatalogEntities.cs` — `Commodity` (line 157), `CommodityItemKinds` (line 7 includes `INPUT_SUPPLY`, `SERVICE_EQUIPMENT`), `FpcCommodity`; `CatalogController` `GET /api/v1/catalog/fpc-business-activities` (`[AllowAnonymous]`, cached) and `/catalog/commodities/paged` (`TsfAdmin.ManageFpc`) | reuse commodity identity/kinds and FPC catalog. Do not use the TSF-only paged endpoint for FpcAdmin catalogue data. |
| Tax configuration | **Yes** | `SharedFoundationEntities.cs` → `CommodityTaxConfig` (line 17); `SharedFoundationConfigurations.cs`; `ProcurementService.GetCommodityTaxConfigsAsync` (line 218) and `CommodityTaxConfig` lookup by commodity+date in `ProcurementService` (lines 296–328) and `SalesOrderService` (lines 115/687) | Resolve GST server-side from `CommodityTaxConfig` for the input product's `CommodityId` effective on order date; keep unconfigured-tax warning semantics consistent. |
| Product SKU / purchase price / batch / supplier link | **Partially / not for inputs** | `SalesProductSku` (`SalesEntities.cs` line 10) exists for produce sales (tenant-scoped, `Sku`, `GradeLabel`, `Unit` = `QuantityUnit` Kg/Quintal, `SellingRate`); no supplier link, purchase rate, batch or input unit support | Build `input_products`, `input_product_suppliers`, `input_product_batches`; do not reuse or duplicate `sales_product_skus`. |
| Per-location stock | **Yes (shared, already implemented)** | `SharedFoundationEntities.cs` → `InventoryStockLedger` (line 31), `InventoryStockBalance` (line 53); migration `20261214112153` creates both + unique keys + RLS; `StockDomain.Input` enum exists; `StoreInventorySummary` (StoreEntities.cs line 97) is only an aggregate placeholder | Reuse ledger/balances with `StockDomain.Input`; do not create a new inventory-event or input-stock-balance table. `StoreInventorySummary` is not a quantity source of truth. |
| Stock posting service | **Partially Supported** | `Features/SharedEngines/SharedEngineServices.cs` → `StockPostingService` (line 70), `PostInwardAsync` (line 79), `PostOutwardAsync` (line 152), `GetOnHandQuantityAsync` (line 215); `SharedEngineContracts.cs` → `IStockPostingService`, `StockPostingRequest` | Extend shared service to be unit-aware for inputs (and adjust `base_quantity_kg` check if needed — OQ-S20); keep existing kg path for Produce/Sales unchanged. |
| Purchase order / PO line | **No (supplier procurement)** | No entity/service/controller/migration found. `PurchaseVoucher`/`PurchaseVoucherLine` (`ProcurementEntities.cs` lines 6/48) are Produce Purchase (farmer); `SalesOrder` (`SalesEntities.cs` line 36) is Buyer Buy Commodity. | Build new supplier PO/lines. Do not reuse `PurchaseVoucher` or `SalesOrder`. |
| Goods receipt / receipt line | **No** | none | build |
| Inward inventory event | **Yes (shared ledger)** | `InventoryStockLedger` + `InventoryMovementType.Inward` (ProcurementEnums.cs) + `StockPostingService.PostInwardAsync` (line 79), uniquely guarded by `uq_inventory_stock_ledger_ref` | reuse; receipt confirm posts `MovementType.Inward` with `ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receiptId`, `LineId = receiptLineId`. |
| Document numbering | **Yes** | `FpcDocumentSequence` (`SharedFoundationEntities.cs` line 6), `fpc_document_sequences` table (migration `20261214112153`), `NumberSequenceService` (`SharedEngineServices.cs` lines 12/21), `FinancialYearHelper` (`Common/Dates/FinancialYearHelper.cs` line 11); produces `{prefix}-{FY}-{N:D4}` (e.g. `PO-2026-0005`) | Reuse `INumberSequenceService` with `documentType = "PURCHASE_ORDER"`, `prefix = "PO"`, FY from `FinancialYearHelper`. No new generic sequence table/service. |
| Amount in words / money | **Yes** | `Common/Money/AmountInWords.cs` → `ToIndianRupees` (line 20); frontend `MoneyValue`, `AmountInWords` | reuse. |
| Approval engine | Exists but **not needed** | `ApprovalStatus`, `ApprovalHistory`; Produce Purchase uses `IApprovableEntity` | Do not use for supplier PO status — use dedicated `PurchaseOrderStatus`. |
| Idempotency | **Yes** | `IdempotencyRecord` entity/table; `SalesOrderService.SubmitOrderAsync` (line 338) uses `IdempotencyKey` column + replay return | Use the SalesOrder-style idempotency key pattern on PO create and receipt confirm (plus `IdempotencyRecord` only if generic API replay is chosen). |
| Permissions / authorization | **Yes (extend additively)** | `Permissions.cs` existing groups incl. `Procurement` and `Sales`; `PermissionAuthorizationHandler`, `PermissionAuthorizationPolicyProvider`, `RequirePermissionAttribute`, `PolicyNames.AuthenticatedOnly`; `Permissions.IsFpcAdminOnlyPermission`; `DbInitializer.GetCanonicalSystemRoles` (line 19) and `SeedSystemRolesAsync` (line 147); `AuthHelpers.ResolveActiveAccess`; `AuthService.Workflows`; `AuthorizationIntentAuditTests` exact counts | Add a distinct `Permissions.SupplierProcurement` group (e.g. `supplier_procurement:view|create|receive`, not reusing existing `procurement:*`). Add to `IsFpcAdminOnlyPermission`, FpcAdmin role in `DbInitializer`, TsfAdmin read-only allow-lists in `AuthHelpers`/`AuthService.Workflows`/`DbInitializer` if TSF read is required, and update audit test endpoint totals. |
| Audit | **Yes** | `AuditLog`, `IAuditableEntity`, `ISoftDeletableAudit`; services add `AuditLog` rows (e.g. `SalesOrderService.SubmitOrderAsync`) | reuse on PO create and receipt confirm. |
| RLS / tenant | **Yes** | Policy `fpc_tenant_isolation_policy` in migrations `20261209070022` and `20261214112153`: `ENABLE` + `FORCE`, `USING (fpc_id = ... OR app.is_tsf_admin = 'true')`, `WITH CHECK (fpc_id = ...)`; existing inventory tables are RLS-protected | copy for every new tenant-owned table; use `IMustHaveTenant`/`fpc_id NOT NULL`. |
| Transactions / concurrency | **Yes (pattern)** | `ProcurementService` and `SalesOrderService`: `Database.CreateExecutionStrategy()` + `BeginTransactionAsync` + `pg_advisory_xact_lock(...)`; entities use `ConcurrencyToken = IsRowVersion()` (`xmin`) | follow this pattern for PO create and receipt confirm; no new lock subsystem. |
| Error contract / envelopes / pagination | **Yes** | RFC 7807 via middleware; `ApiResponse<T>`, `PagedResult<T>`, `PaginationQuery`; `PagedResult` used in `SalesOrderService.GetOrdersAsync` (line 555) | reuse. |

**Existing vs partial vs missing:** supplier/store/commodity/tax/numbering/money/stock-ledger/stock-balance/party-ledger/audit/idempotency/authorization/RLS primitives **exist**. `IStockPostingService` is **partial** for input units (hard-coded kg). `StoreInventorySummary` is **partial** (aggregate only). `sales_product_skus` is **not** an input product master. Supplier PO/lines, goods receipts/lines, input product master/link/batch, and catalogue/receipt services are **missing** and are the only new domain pieces. No duplicate entities/services/tables should be created for shared primitives.

---

## 12. Frontend implementation plan

### 12.1 Structure

```
src/features/supplier-procurement/
  api/purchaseOrdersApi.ts
  components/catalogue/ProductCard.tsx            (shared ProductCard wrapper)
  components/catalogue/CatalogueFilters.tsx
  components/catalogue/CatalogueGrid.tsx
  components/cart/CartPanel.tsx
  components/checkout/SupplierSummaryCard.tsx     (shared)
  components/checkout/StoreSummaryCard.tsx        (shared)
  components/checkout/NumberedSectionCard.tsx     (shared)
  components/checkout/CheckoutProductsTable.tsx   (ReadOnlyLineTable)
  components/orders/PurchaseOrderTable.tsx
  components/orders/PurchaseOrderSummaryCards.tsx (StatCard grid)
  components/orders/PurchaseOrderDetailPanel.tsx
  components/receipt/ReceiveGoodsModal.tsx
  components/receipt/ReceiveQuantityTable.tsx     (shared)
  components/document/PurchaseOrderDocument.tsx      (wrapper around existing TransactionReceipt)
  utils/purchaseOrderReceiptModel.ts                (maps PO document DTO → TransactionReceiptModel)
  hooks/useCatalogueFilters.ts
  hooks/useCart.ts
  hooks/usePurchaseOrderForm.ts
  hooks/useReceiveGoodsForm.ts
  schemas/purchaseOrder.schema.ts
  schemas/goodsReceipt.schema.ts
  types/supplierProcurement.types.ts
  constants/catalogueCategories.ts

src/shared/components/QuantityStepper.tsx
src/shared/components/ProductCard.tsx
src/shared/components/CartPanel.tsx
src/shared/components/SupplierSummaryCard.tsx
src/shared/components/StoreSummaryCard.tsx
src/shared/components/NumberedSectionCard.tsx
src/shared/components/ReceiveQuantityTable.tsx
src/shared/components/InfoStrip.tsx
src/shared/components/StockAvailabilityLabel.tsx
src/shared/components/FilterPills.tsx
src/shared/components/EntitySelect.tsx
src/shared/components/QuantityUnitField.tsx
src/shared/components/ReadOnlyLineTable.tsx
src/shared/components/TotalsCard.tsx

src/shared/api/endpoints/supplierProcurement.endpoints.ts

src/roles/fpc-admin/features/supplier-procurement/pages/
  PurchaseCataloguePage.tsx
  PurchaseOrderCheckoutPage.tsx
  PurchaseOrderDocumentPage.tsx
  PurchaseOrdersPage.tsx
```

### 12.2 Form state

- Cart: `useCart` (component state + optional `sessionStorage` persistence so `Back to Cart` and tab switches keep items; cart is explicitly *not* an order per §3.4).
- Checkout: `useFpcForm` with `purchaseOrderCheckoutSchema` — supplier, store, orderDate, expectedDeliveryDate; the product table is read-only and validated against cart lines.
- Receipt: `useFpcForm` with `goodsReceiptSchema` — challanNumber, receivingOfficer, inspectionNotes, and a `lines[{purchaseOrderLineId, receivingNow}]` array.
- `useEffect` restricted to genuinely necessary synchronisation: hydrating the checkout/receipt form from fetched PO data (same pattern as `EnterProduceSalePage.tsx` draft hydration) and focus handling. Do not use `useEffect` for derived totals, filtering, or API fetching that RTK Query already handles; compute totals with `useMemo`/pure functions as in `purchaseTotals.ts`/`salesTotals.ts`. No polling.

### 12.3 RTK Query

`purchaseOrdersApi.injectEndpoints` with tags `PurchaseOrder` (new), `Stock` (existing), and optionally `PurchaseReceipt`:
queries `getCatalogue`, `getCartPricing`, `getNextPoNumberPreview` (does not consume a sequence number), `getPurchaseOrders`, `getPurchaseOrder`, `getPurchaseOrderDocument`, `getReceivableLines`, `getPurchaseOrderReceipts`;
mutations `createPurchaseOrder`, `confirmGoodsReceipt`.
Invalidations: create → `PurchaseOrder` LIST; receipt → `PurchaseOrder` (LIST+item), `PurchaseReceipt`, `Stock`, catalogue availability.
Add `PurchaseOrder` (and optional `PurchaseReceipt`) to `src/app/api/tagTypes.ts`. Follow existing endpoint-constant pattern (`src/shared/api/endpoints/supplierProcurement.endpoints.ts`) and `baseApi.injectEndpoints` as used by `salesApi.ts` and `businessPartnersApi.ts`.

### 12.4 States

Loading: skeleton product cards, table skeletons, `PageLoadingFallback` for lazy routes, `GlobalLoadingOverlay` only for confirm actions.
Empty: catalogue — "No products match this filter"; cart — "Your cart is empty"; orders — "No purchase orders yet" with `New Purchase Order`; receipt with no outstanding — modal not reachable.
Success: toast + navigate (PO created → document modal; receipt → modal closes, listing and status refresh).
Failure: `useApiErrorHandler` → field errors + banner; availability conflicts shown on the offending cart line.

### 12.5 Routing and permissions

```
fpc/procurement/input-catalogue            (catalogue + cart)
fpc/procurement/input-catalogue/checkout   (checkout)
fpc/procurement/purchase-orders            (listing)
fpc/procurement/purchase-orders/:poId      (detail / document)
```
`RoleGuard(['FpcAdmin'])`, matching all existing FpcAdmin routes in `src/roles/fpc-admin/routing/index.tsx`; permissions `supplier_procurement:view|create|receive` (new group, distinct from existing `procurement:*` used by Produce Purchase). Sidebar: `Business Operations → Purchase Orders` (inside the existing FpcAdmin group in `navigation.config.ts`, after `Produce Purchases` / `Buyer Buy Commodity`). Existing routes `fpc/procurement`, `fpc/procurement/new`, `fpc/sales/**` are unchanged. TsfAdmin read-only access (if enabled) is permission-based on the API; this flow's frontend routes remain FpcAdmin-only in line with the existing routing structure.

---

## 13. Backend implementation plan

### 13.1 Domain (new — only the genuinely missing supplier-procurement pieces)

`src/Fpc.Domain/Entities/SupplierProcurementEntities.cs`

- `InputProduct` — `FpcId?` (default tenant-scoped per OQ-S01), `CommodityId` (FK to existing global `Commodity` with `ItemKind` `INPUT_SUPPLY`/`SERVICE_EQUIPMENT`), `Name`, `Category` (product category; do not reuse `SupplierCategory` without decision — OQ-S21), `PackDescription`/`PackSize`, `Unit` (free string, e.g. `kg`/`bag`/`litre`/`unit`/`nos`/`kit`/`pack`), `Sku`, `IsActive`; `GstPercentage` optional only if an override is approved (default GST comes from `CommodityTaxConfig`)
- `InputProductSupplier` — `FpcId`, `InputProductId`, `SupplierId` (existing `suppliers`), `SupplierSku`, `UnitPrice` (`numeric(18,4)`), `IsPreferred`
- `InputProductBatch` — `FpcId`, `InputProductId`, `BatchNumber`, `ExpiryDate?`, `AvailableQuantity` (optional per OQ-S04)
- `PurchaseOrder` — `FpcId`, `PoNumber` (from existing `fpc_document_sequences`), `FinancialYear`, `SupplierId`, supplier snapshots (name, code, GSTIN, contact, phone, address, payment terms), `StoreId`, store snapshots (name, code, address, manager, contact), `OrderDate`, `ExpectedDeliveryDate`, `Status`, `Subtotal`, `GstAmount`, `GrandTotal`, `GrandTotalInWords`, `Remarks`, `IdempotencyKey?`, audit columns (`IAuditableEntity`, `ISoftDeletableAudit`), `ConcurrencyToken` (`xmin`)
- `PurchaseOrderLine` — `FpcId`, `PurchaseOrderId`, `InputProductId`, `ProductNameSnapshot`, `CategorySnapshot`, `PackSnapshot`, `Quantity` (`numeric(18,3)`), `Unit` (string), `UnitPrice` (`numeric(18,4)`), `GstPercentage` (`numeric(5,2)`), `TaxableAmount`, `GstAmount`, `LineTotal`, `ReceivedQuantity` (running, maintained by receipts), `DisplayOrder`
- `GoodsReceipt` — `FpcId`, `PurchaseOrderId`, `SupplierId`, `StoreId`, `DeliveryChallanNumber`, `ReceivingOfficer`, `InspectionNotes`, `ReceivedAtUtc`, `ReceivedByUserId`, `IdempotencyKey?`, audit/soft-delete/concurrency conventions
- `GoodsReceiptLine` — `FpcId`, `GoodsReceiptId`, `PurchaseOrderLineId`, `ReceivedQuantity` (`numeric(18,3)`), `Unit`, `BatchNumber?`

**Do not add** `InventoryEvent` or `InputStockBalance`: the existing `InventoryStockLedger` (`SharedFoundationEntities.cs` line 31) and `InventoryStockBalance` (line 53) are the shared tables, with `StockDomain.Input` and `ItemRefId = inputProductId`. Also **do not add** a new `InventoryEventType`; use existing `InventoryMovementType { Inward, Outward, Reversal }`.

`src/Fpc.Domain/Enums/SupplierProcurementEnums.cs`: `PurchaseOrderStatus { PendingDelivery, PartiallyReceived, Received, Cancelled }`; `InputProductCategory` only if a separate product category is chosen (Seeds/Fertiliser/Pesticide/Equipment/Tools/FarmingInputs). Existing `SupplierCategory { Fertiliser, Seed, Pesticide, OrganicInputs, Equipment, Other }` remains the supplier category enum. Do not add `InventoryEventType`.

All new entities follow existing conventions: `BaseEntity`, `IMustHaveTenant` + `FpcId NOT NULL`, `IAuditableEntity`, `ISoftDeletableAudit`, `ConcurrencyToken = IsRowVersion()`, snake_case table/column naming, filtered unique indexes where soft-delete applies. They are **distinct** from `PurchaseVoucher`/`PurchaseVoucherLine` (Produce Purchase) and `SalesOrder`/`SalesOrderLine` (Buyer Buy Commodity).

### 13.2 Application

`Features/SupplierProcurement/IInputCatalogueService.cs` (catalogue/availability read model) + DTOs; `Features/SupplierProcurement/IPurchaseOrderService.cs` + DTOs; `Features/SupplierProcurement/IGoodsReceiptService.cs` + DTOs.
**Reuse existing services:** `IStockPostingService` (extended to be unit-aware), `INumberSequenceService`, `IFpcDbContext`, `CommodityTaxConfig` queries, `AmountInWords.ToIndianRupees`, `FinancialYearHelper.GetFinancialYearCode`, `ApiResponse<T>`/`PagedResult<T>`.
**No duplicate** `IInputStockService`/stock engine. If a unit-aware overload is added to `IStockPostingService`, keep the existing `PostInwardAsync(StockPostingRequest)` signature working for Produce Purchase and Sales; add either new request fields (`Unit`, unit-aware quantity) with backward-compatible defaults or a new `PostInwardByUnitAsync` method. The existing service currently writes/reads `Unit = "kg"` and `BaseQuantityKg`; that must change for input units (OQ-S20).

### 13.3 Infrastructure

`Infrastructure/Features/SupplierProcurement/InputCatalogueService.cs`, `PurchaseOrderService{,.Queries,.Workflows,.Document}.cs`, `GoodsReceiptService{.Queries,.Workflows}.cs` (partial classes, matching `StoreService`/`ProcurementService`/`SalesOrderService`).
**Shared engine edit (additive):** `Infrastructure/Features/SharedEngines/SharedEngineServices.cs` → unit-aware support in `StockPostingService` (and contract in `SharedEngineContracts.cs`), preserving existing produce/sales behavior. **No** `Features/Inventory/InputStockService.cs` duplicate.

Key flows:
- **Create PO** (single transaction with `Database.CreateExecutionStrategy()`): idempotency replay check (`IdempotencyKey`, SalesOrder pattern) → validate supplier exists, FPC-owned and `Status == Active` → validate store exists, FPC-owned, `StoreType == Warehouse`, `Status == Active` → validate dates and ≥1 line → re-price and re-tax server-side using `InputProductSupplier`/`InputProduct` and `CommodityTaxConfig` (reject client mismatch) → allocate PO number with `INumberSequenceService.NextFormattedNumberAsync(fpcId, "PURCHASE_ORDER", "PO", FinancialYearHelper.GetFinancialYearCode(orderDate))` → insert PO + lines (`ReceivedQuantity = 0`) → status `PendingDelivery` → audit → commit. **No stock write, no ledger row, no stock balance change.**
- **Receipt confirm** (execution strategy + transaction): idempotency replay check → acquire `pg_advisory_xact_lock` keyed on `po-receipt:{fpcId:N}:{poId:N}` (same pattern as `ProcurementService.ApproveVoucherAsync`; not `SELECT ... FOR UPDATE`) → load PO with lines → validate status ≠ Cancelled → validate each receiving-now > 0 and ≤ remaining → insert receipt + lines → increment line `ReceivedQuantity` → post one `InventoryMovementType.Inward` ledger row and increment balance per received line via extended `IStockPostingService` with `StockDomain.Input`, `ItemRefId = inputProductId`, `ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receipt.Id`, `LineId = receiptLine.Id` → recompute PO status from cumulative receipts → audit → commit. Existing unique index `uq_inventory_stock_ledger_ref` prevents double-posting.
- **Document**: build DTO from saved PO snapshot + FPC letterhead fields (`Fpc` name/address/CIN/GSTIN/PAN/email/phone — same mapping as `SalesOrderService.GetOrderDocumentAsync`, line 469) + `AmountInWords.ToIndianRupees(grandTotal)`. Return JSON; frontend renders via `TransactionReceipt` + `useReceiptPrint`. **No server PDF generator exists**; do not promise a server PDF download.
- **Listing KPIs**: compute counts/total value from the same filtered query basis as the table (single query, no drifting aggregates).

### 13.4 Cross-cutting

RFC 7807 errors keyed `Lines[0].ReceivingNow`; advisory locks during receipt (existing convention) plus `xmin` concurrency tokens; tenant resolution pattern from `ProcurementService`/`SalesOrderService` (active FPC required for writes); `TsfAdmin` read-only via permission allow-list; `AuditLog` rows on create/receive; idempotency on both mutations; monetary rounding `MidpointRounding.AwayFromZero`; enforce `Permissions.SupplierProcurement.*` through `[RequirePermission]`.

---

## 14. API endpoint specifications

| # | Method & path | Purpose | Notes |
|---|---|---|---|
| 1 | `GET /api/v1/supplier-procurement/catalogue` | Catalogue page | `search?, category?, pageNumber, pageSize` → products with availability, supplier, batch, expiry, price, GST |
| 2 | `GET /api/v1/supplier-procurement/catalogue/{productId}` | Product detail | availability per store |
| 3 | `GET /api/v1/supplier-procurement/next-po-number` | Preview of the next PO number | **preview only** — read current `fpc_document_sequences` without incrementing; allocation happens on create via existing `INumberSequenceService` (OQ-S06) |
| 4 | `POST /api/v1/supplier-procurement/purchase-orders` | Create PO | `CreatePurchaseOrderRequest` + idempotency key → `PurchaseOrderDetailDto` |
| 5 | `GET /api/v1/supplier-procurement/purchase-orders` | Listing | `status?, search?, fromDate?, toDate?, supplierId?, storeId?, pageNumber, pageSize` → `PagedResult<PurchaseOrderListItemDto>` |
| 6 | `GET /api/v1/supplier-procurement/purchase-orders/summary` | KPI cards | counts by status + total value for the same filter |
| 7 | `GET /api/v1/supplier-procurement/purchase-orders/{id}` | Detail | header + lines with ordered/received/remaining |
| 8 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/document` | Document payload (JSON) | snapshot + FPC letterhead + `AmountInWords`; mirrors `GET /api/v1/sales/orders/{id}/document`; frontend renders `TransactionReceipt` and prints/downloads with `useReceiptPrint` |
| 9 | ~~`GET .../document/download?format=pdf`~~ | **Deferred / not part of current architecture** | No server PDF generator exists in the repos; browser print/save-as-PDF via `useReceiptPrint` + `PrintPortal` is the established pattern (see `SalesOrderDocument.tsx`, `PurchaseReceiptCard.tsx`). Add only if a real server PDF service is approved later. |
| 10 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/receivable-lines` | Receipt modal data | lines with outstanding > 0 |
| 11 | `POST /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | Confirm goods receipt | `CreateGoodsReceiptRequest` + idempotency key → `GoodsReceiptResultDto` |
| 12 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | Receipt history | supports §8.3 multiple receipts |

Reuse existing endpoints: supplier list/profile (`GET /api/v1/suppliers`, `GET /api/v1/suppliers/{id}` — `Supplier.View`), receiving warehouses (`GET /api/v1/procurement/eligible-warehouses` — `Procurement.View`, or `GET /api/v1/stores` + `GET /api/v1/stores/{id}` — `Store.View`), FPC business catalog (`GET /api/v1/catalog/fpc-business-activities` — anonymous/cached) and tax config (`GET /api/v1/procurement/tax-configs` — `Procurement.View`) where the input product links to a commodity. No change to any existing endpoint. **Gap:** there is no endpoint/UI to create or maintain `input_products`/supplier links/batches in Flow 03; this is a prerequisite (OQ-S01/OQ-S19).

---

## 15. Request and response DTO requirements

**CreatePurchaseOrderRequest**
`supplierId (Guid, required)`, `storeId (Guid, required)`, `orderDate (DateOnly, required)`, `expectedDeliveryDate (DateOnly, required)`, `remarks (string?, ≤500)`, `lines[] { inputProductId (Guid), quantity (decimal 18,3) }`, `idempotencyKey (string)`. The line `unit` is **not** client-authoritative: the server resolves it from `input_products.unit` (reject any unit mismatch if a client sends one) to prevent unit mixing. Server resolves and ignores client-supplied prices/tax/totals (rejects on mismatch).

**PurchaseOrderDetailDto**
`id, poNumber, status, orderDate, expectedDeliveryDate, subtotal, gstAmount, grandTotal, grandTotalInWords, remarks, supplier{ id, code, name, gstin, contactPerson, phone, addressLines[], paymentTermsDays }, store{ id, code, name, addressLines[], managerName, contactPhone }, lines[]{ id, productId, productName, category, pack, quantity, unit, unitPrice, gstPercentage, gstAmount, lineTotal, receivedQuantity, remainingQuantity }, receipts[]{ id, challanNumber, receivedAtUtc, receivedBy, lines[]{...} }, createdAtUtc, createdBy`.

**PurchaseOrderListItemDto**
`id, poNumber, orderDate, supplierCode, supplierName, storeCode, storeName, storeLocation, grandTotal, expectedDeliveryDate, status, hasOutstanding`.

**PurchaseOrderSummaryDto**
`totalOrders, pendingDeliveryCount, partiallyReceivedCount, receivedCount, totalValue` (same filter basis as the list).

**CatalogueItemDto**
`productId, name, category, packDescription, sku, unit, unitPrice (numeric(18,4)), gstPercentage (numeric(5,2)), availableQuantity, availabilitySource/label, supplierId, supplierName, batchNumber, expiryDate?` (availability meaning and source are OQ-S02; must be explicitly labelled).

**CreateGoodsReceiptRequest**
`deliveryChallanNumber (required)`, `receivingOfficer (string?)`, `inspectionNotes (string?)`, `lines[]{ purchaseOrderLineId, receivingNow (decimal 18,3) }`, `idempotencyKey`.

**GoodsReceiptResultDto**
`receiptId, purchaseOrderId, poNumber, newStatus, lines[]{ productName, ordered, previouslyReceived, receivedNow, newReceived, remaining }, stockUpdated (bool), inventoryEventCount (int)`.

All responses wrapped in the existing `ApiResponse<T>`; paged lists use `PagedResult<T>`.

---

## 16. Database tables and relationships

### 16.1 Reuse (confirmed existing — no change)
`fpcs`, `roles`, `user_fpc_memberships`, `business_partners`, `suppliers`, `business_partner_bank_accounts`, `business_partner_documents`, `stores`, `commodities`, `fpc_commodities`, `commodity_tax_configs`, `fpc_document_sequences`, `fpc_partner_sequences`, `inventory_stock_ledger`, `inventory_stock_balances`, `party_ledger_entries`, `audit_logs`, `idempotency_records`, `sales_product_skus` (left untouched; **not** reused for inputs), `purchase_vouchers`/`purchase_voucher_lines` (Produce Purchase — left untouched), `sales_orders`/`sales_order_lines`/`stock_reservations` (Buyer Buy Commodity — left untouched).

### 16.2 New tables (genuinely new)

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `input_products` | `id, fpc_id (NOT NULL, tenant-scoped by OQ-S01 default), commodity_id, name, category, pack_description, unit varchar(32), sku, is_active`, audit columns, `is_deleted` | FK `commodity_id → commodities(id)` Restrict; FK `fpc_id → fpcs(id)` Restrict; UQ filtered `(fpc_id, sku)` where `is_deleted = false`; IX `(fpc_id, category, is_active)`; `xmin` concurrency. `gst_percentage` column only if product-level override is approved; default GST from `commodity_tax_configs`. |
| `input_product_suppliers` | `id, fpc_id, input_product_id, supplier_id, supplier_sku, unit_price numeric(18,4), is_preferred` | UQ `(fpc_id, input_product_id, supplier_id)`; FK product/supplier Restrict; CHECK `unit_price > 0` |
| `input_product_batches` | `id, fpc_id, input_product_id, batch_number, expiry_date?, available_quantity numeric(18,3)` | UQ `(fpc_id, input_product_id, batch_number)`; CHECK `available_quantity >= 0`; optional per OQ-S04 |
| `purchase_orders` | `id, fpc_id, po_number varchar(40), financial_year varchar(16), supplier_id, supplier_* snapshots, store_id, store_* snapshots, order_date date, expected_delivery_date date, status varchar(24), subtotal numeric(18,2), gst_amount numeric(18,2), grand_total numeric(18,2), grand_total_in_words varchar(300), remarks varchar(500), idempotency_key varchar(120)`, audit/soft-delete, `xmin` | UQ filtered `(fpc_id, po_number)` where `po_number <> '' AND is_deleted = false`; IX `(fpc_id, status, order_date)`; FK supplier/store Restrict; CHECK totals/gst ≥ 0 |
| `purchase_order_lines` | `id, fpc_id, purchase_order_id, input_product_id, name/category/pack snapshots, quantity numeric(18,3), unit varchar(32), unit_price numeric(18,4), gst_percentage numeric(5,2), taxable_amount numeric(18,2), gst_amount numeric(18,2), line_total numeric(18,2), received_quantity numeric(18,3), display_order` | FK PO Cascade; FK product Restrict; CHECK `quantity > 0 AND unit_price > 0 AND received_quantity >= 0 AND received_quantity <= quantity AND line_total >= 0`; `xmin` |
| `goods_receipts` | `id, fpc_id, purchase_order_id, supplier_id, store_id, delivery_challan_number varchar(64), receiving_officer varchar(150), inspection_notes varchar(500), received_at_utc, received_by_user_id, idempotency_key varchar(120)`, audit/soft-delete | IX `(purchase_order_id, received_at_utc)`; UQ `(fpc_id, purchase_order_id, delivery_challan_number)` pending OQ-S12; CHECK non-empty challan |
| `goods_receipt_lines` | `id, fpc_id, goods_receipt_id, purchase_order_line_id, received_quantity numeric(18,3), unit varchar(32), batch_number?` | FK receipt Cascade; FK PO line Restrict; CHECK `received_quantity > 0` |

**Not new — must reuse existing shared tables:** `inventory_stock_ledger` (columns `stock_domain`, `item_ref_id`, `commodity_id`, `unit`, `entered_quantity`, `entered_unit`, `base_quantity_kg`, `movement_type`, `reference_type`, `reference_id`, `line_id`, `posted_by_user_id`, `posted_at_utc`) and `inventory_stock_balances` (columns `stock_domain`, `item_ref_id`, `unit`, `on_hand_quantity`, `reserved_quantity`, `updated_at_utc`). Existing unique keys: `uq_inventory_stock_ledger_ref (fpc_id, reference_type, reference_id, line_id, movement_type)` and `uq_inventory_stock_balances_key (fpc_id, store_id, stock_domain, item_ref_id, unit)`. Do not recreate these tables in the new migration.

### 16.3 Relationships

```
commodities 1─n input_products n─1 fpcs (tenant)
input_products 1─n input_product_batches / input_product_suppliers n─1 suppliers
suppliers 1─n purchase_orders n─1 stores
purchase_orders 1─n purchase_order_lines n─1 input_products
purchase_orders 1─n goods_receipts 1─n goods_receipt_lines n─1 purchase_order_lines
goods_receipt_lines ──▶ inventory_stock_ledger (reference_type='GOODS_RECEIPT', reference_id=goods_receipt.id, line_id=goods_receipt_line.id, stock_domain='Input', item_ref_id=input_product_id) ──▶ inventory_stock_balances (same fpc/store/domain/item/unit)
```

`goods_receipt_lines` has no FK to `inventory_stock_ledger` (ledger uses generic `reference_type`/`reference_id`/`line_id` with no FK, matching the existing design). `inventory_stock_ledger.commodity_id` can carry the input product's `commodity_id`.

### 16.4 Data integrity rules

- `purchase_order_lines.received_quantity` must always equal `Σ goods_receipt_lines.received_quantity` for that line (enforced in the receipt transaction; verify with a reconciliation query in tests).
- `purchase_orders.status` must always agree with its lines (computed from receipt totals; no manual status writes except a future approved cancel rule).
- One inventory ledger row per receipt line (`MovementType.Inward`); existing unique key `uq_inventory_stock_ledger_ref` makes replay harmless. Balance increments use the same transaction and advisory lock.
- Snapshots are immutable after creation; master edits never rewrite a PO or its receipt document.
- `inventory_stock_balances.on_hand_quantity` must never go negative (existing check); receipt only increments inward.
- **Unit precision caveat:** existing `ck_inventory_stock_ledger_qty_pos` requires `base_quantity_kg > 0`. Input products with non-weight units (`bag`, `litre`, `unit`, `nos`, `kit`, `pack`) cannot truthfully populate `base_quantity_kg` without a decision (OQ-S20). Reusing the ledger either needs a defined base conversion or a schema constraint change; do not silently store entered quantity as kg.

### 16.5 Required change to shared stock posting (existing code/table)

The existing `StockPostingService` is hard-coded to `Unit = "kg"` (`GetOnHandQuantityAsync` line 215; balance lookup in `PostInwardAsync`/`PostOutwardAsync`; writes `BaseQuantityKg` and `Unit = "kg"`). To post input stock correctly:

1. Extend `IStockPostingService`/`StockPostingService` to accept/use a line unit and a unit-aware quantity while keeping existing kg behaviour for Produce Purchase and Sales unchanged (additive change — no duplicate service).
2. Decide `base_quantity_kg` handling for non-weight units (OQ-S20). If `base_quantity_kg` is not meaningful for non-kg units, add a migration altering `ck_inventory_stock_ledger_qty_pos` (e.g. allow `base_quantity_kg >= 0` when the unit is not kg, or store a product-level conversion factor) and adjust the shared service accordingly.
3. Balance lookup/upsert must use the same `unit` that the input product declares (`inventory_stock_balances.Unit` is already part of the unique key).

---

## 17. Database migration requirements

One migration `AddSupplierProcurementAndInputStock`:
1. Create **only** `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines` in dependency order. **Do not create** `inventory_stock_ledger`/`inventory_stock_balances` (already exist from migration `20261214112153_AddProduceProcurementAndFarmerFinance.cs`) or `fpc_document_sequences` (already exists).
2. Apply the standard RLS block per new table, copying the actual SQL in `20261209070022_AddBusinessPartnerBuyerSupplierTables.cs` / `20261214112153`: `ENABLE` + `FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy` with `USING (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true')` and `WITH CHECK (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid)`.
3. Seed permissions through the existing `SeedSystemRolesAsync` synchroniser (`DbInitializer.cs` line 147) after adding the new `Permissions.SupplierProcurement` group (`supplier_procurement:view|create|receive`) to `GetCanonicalSystemRoles()` for `FpcAdmin`, plus read-only `view` to TsfAdmin lists (`DbInitializer`, `AuthHelpers.ResolveActiveAccess`, `AuthService.Workflows`) if TSF read is approved.
4. Seed **no** product data — the catalogue is tenant/business data, not a system seed (an optional dev-only sample can be approved separately). Note: Flow 03 has no product-maintenance screen; decide how `input_products`/links/batches are created (OQ-S19).
5. If OQ-S20 requires it, include a second migration (or add to this one only if approved) altering the existing `inventory_stock_ledger` check constraint for non-kg `base_quantity_kg` handling. This is the **only** existing-table schema change possibly required; it must be backward compatible for produce/sales.
6. `Down()` drops new tables in reverse and disables RLS; if the ledger constraint was altered, restore it.
7. No change to `business_partners`, `suppliers`, `stores`, `commodities`, `commodity_tax_configs`, `fpc_document_sequences`, `sales_product_skus`, `purchase_vouchers`, `sales_orders`, `inventory_stock_ledger`/`balances` (unless OQ-S20 requires the constraint change); no data backfill.

Open dependency: whether `input_products` is tenant-scoped or a global master administered by TSF (`Commodity` is global today) — OQ-S01. Existing `SalesProductSku` is tenant-scoped, which supports the default tenant-scoped choice.

---

## 18. Authentication, authorization and tenant isolation

### 18.1 Existing authorization architecture (confirmed)

- Every controller uses `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` at class level (or `[Authorize]` as in `FarmersController`) and `[RequirePermission(Permissions.<Group>.<Action>)]` on each endpoint.
- `PermissionAuthorizationPolicyProvider` dynamically creates `Perm:<permission>` policies; `PermissionAuthorizationHandler` checks the user's live role permissions (and TsfAdmin allow-list); `ExplicitAuthorizationIntentRequirement`/`AuthorizationIntentAudit` ensure no endpoint is left undeclared (fail-closed).
- `Permissions.IsFpcAdminOnlyPermission` decides which permissions are restricted to FpcAdmin; role permission sets are seeded by `DbInitializer.GetCanonicalSystemRoles()` and synchronised by `SeedSystemRolesAsync` to existing roles; TsfAdmin's fixed permission list is in `DbInitializer`, `AuthHelpers.ResolveActiveAccess` (line 26–39), and `AuthService.Workflows` (line ~318).
- Existing `Permissions.Procurement` (`procurement:view|create|update|submit|approve|settle`) belongs to Produce Purchase. Do **not** reuse it for supplier purchase orders.

### 18.2 New permission group and endpoint coverage

Add `Permissions.SupplierProcurement` in `src/Fpc.Application/Common/Security/Permissions.cs`:

| Action | Permission | Roles | Tenant rule |
|---|---|---|---|
| Browse catalogue / view PO / document / receipts | `supplier_procurement:view` | FpcAdmin; TsfAdmin read-only if allow-listed | catalogue filtered by active FPC; RLS on all new tables; foreign PO id ⇒ 404 |
| Create PO / preview next number | `supplier_procurement:create` | FpcAdmin (TsfAdmin must not mutate) | supplier and store must belong to the active FPC, be active and eligible; mismatch ⇒ validation/404 |
| Goods receipt confirm | `supplier_procurement:receive` | FpcAdmin | PO, supplier and store must all belong to the tenant; receipt lines must reference that PO's lines |
| Cancel PO (if implemented — OQ-S15) | `supplier_procurement:cancel` (add only if approved) | FpcAdmin | pending OQ-S15 |

Wiring required (all additive):
1. `Permissions.cs` — add the new permission constants and include them in `IsFpcAdminOnlyPermission` so TsfAdmin cannot mutate.
2. `DbInitializer.GetCanonicalSystemRoles()` — add `view|create|receive` to `FpcAdmin`; if TSF read-only is approved, add `view` to the TsfAdmin list.
3. `AuthHelpers.ResolveActiveAccess` and `AuthService.Workflows` — add `view` to the TsfAdmin permission array if TSF read-only is approved (otherwise TSF gets 403 on all new endpoints).
4. New controller: `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` + `[RequirePermission(Permissions.SupplierProcurement.X)]` on every action; inherit `BaseApiController`; keep responses in `ApiResponse<T>`.
5. `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` — **must be updated** because it asserts exact totals (currently 182 endpoints / 160 permission / 5 authenticated-only / 17 anonymous); add the new endpoint count and verify all new endpoints are classified `Permission` (and none is undeclared/anonymous).

Invariants: no cross-tenant reads/writes; `TsfAdmin` cannot create POs or receive goods (FpcAdmin-only mutations); receipts cannot reference another tenant's PO line; every mutation audited; both mutations idempotent; RLS on all new tables; foreign IDs return 404/403 consistent with existing controllers.

---

## 19. Dependencies on other FPC features (validated against actual code)

| Dependency | Type | State (evidence) | Blocks |
|---|---|---|---|
| Supplier master + supplier endpoints | prerequisite | **exists** — `Supplier`/`BusinessPartner`, `SuppliersController`, `businessPartnersApi.ts` | F15–F19 |
| Store master + eligible warehouse lookup | prerequisite | **exists** — `Store`, `StoresController`, `/api/v1/procurement/eligible-warehouses`, `storesApi.ts` | F16, F19 |
| Commodity master + tax config | prerequisite | **exists** — `Commodity` with `INPUT_SUPPLY`/`SERVICE_EQUIPMENT`, `/api/v1/catalog/fpc-business-activities`, `CommodityTaxConfig` | F15–F17 |
| Amount-in-words / money formatting | prerequisite | **exists** — `AmountInWords.ToIndianRupees`, frontend `MoneyValue`/`AmountInWords` | F16, F17 |
| Document numbering service | prerequisite | **exists** — `INumberSequenceService`, `fpc_document_sequences`, `FinancialYearHelper`; format `{prefix}-{FY}-{NNNN}` | F16 |
| Document shell + letterhead + print | prerequisite | **exists** — `TransactionReceipt` + `Receipt*`, `useFpcLetterhead`, `useReceiptPrint`, `PrintPortal`; no server PDF engine | F17 |
| Input product catalogue (SKU/purchase price/unit/batch/supplier link) | prerequisite | **missing** — no entity/table/API/UI; `sales_product_skus` is produce-sales only | F15, F16 |
| Catalogue data maintenance (how input products/links/batches are created) | prerequisite decision | **missing** — no management endpoint/screen in Flow 03 (OQ-S19) | F15–F17, deployment |
| Unit-aware stock posting for inputs | internal / shared-engine change | **partially exists** — `inventory_stock_ledger`/`balances` + `IStockPostingService` exist; service hard-codes kg and ledger requires `base_quantity_kg > 0` (OQ-S20) | F19 |
| Inventory ledger/balances tables for inputs | internal | **exists** — `inventory_stock_ledger`, `inventory_stock_balances` with `StockDomain.Input` and `ItemRefId`, RLS | F19 |
| Producer Purchase (F01–F05) | **independent** | **exists** — `PurchaseVoucher`/`PurchaseVoucherLine`, separate tables/flow | — (produce stock, not inputs; do not overload) |
| Buyer Buy Commodity (F12–F14) | **independent** | **exists** — `SalesOrder`/`SalesOrderLine`/`StockReservation`/`SalesProductSku`, separate tables/flow | — (outward produce; do not share SKU table or reservations) |
| Farmer Order Products (F20–F22) | **consumer** | planned/not verified in this pass | will issue input stock outward using the shared stock tables with `StockDomain.Input` (and extended unit-aware posting) |
| Supplier Management (F23–F27) | **consumer** | planned/not verified in this pass | purchase history/ledger/statement read this feature's POs/receipts; `party_ledger_entries` already has `PartyType.Supplier` and reusable ledger service |
| Supplier payment / invoice matching | out of scope | — | not shown in Flow 03 |

**No circular dependency:** Flow 03 reads existing masters/engines and writes only its own supplier-procurement tables plus shared `inventory_stock_ledger`/`inventory_stock_balances` (on receipt confirm only). Produce Purchase and Buyer Buy Commodity do not depend on Flow 03. Shared-engine edits (`IStockPostingService` unit awareness, permissions) must be backward compatible and verified by regression tests.

---

## 20. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Cart empty → checkout | button disabled with helper text |
| E-02 | Product becomes inactive/out of stock between add and confirm | 422 at confirm; offending line highlighted; user returns to cart |
| E-03 | Supplier deactivated between selection and confirm | 422; supplier field re-opened |
| E-04 | Store deactivated or wrong type | 422; store field re-opened |
| E-05 | Expected delivery date before order date | inline validation error |
| E-06 | Two users see the same "next PO number" | preview only; allocation at confirm guarantees uniqueness; second submit gets a different number |
| E-07 | Double-click `Confirm & Place Purchase Order` | one PO; idempotent replay returns the existing PO |
| E-08 | Network drop after PO creation | retry with the same key returns the existing PO and document |
| E-09 | Challan number empty | inline error, submit blocked |
| E-10 | Receiving now = 0 for all lines | blocked: at least one line must receive |
| E-11 | Receiving now > remaining | inline error; server 422 |
| E-12 | Receiving now negative or non-numeric | blocked client + server |
| E-13 | Unit mismatch on receipt (kg vs bag) | unit locked to the PO line; server rejects mismatch |
| E-14 | Two operators receive simultaneously against the same remaining quantity | row lock; one succeeds; the other 409 with refreshed quantities |
| E-15 | Duplicate challan number against the same PO | per OQ-S12: warn or reject |
| E-16 | Receipt submitted twice (retry) | idempotent; no second receipt or inventory event |
| E-17 | Partial receipt leaves status unchanged (`Partially Received`) | correct by design |
| E-18 | All quantity received | status `Received`; `Receive` action disappears |
| E-19 | Cancelled PO opened | `Receive` disabled/hidden; server rejects |
| E-20 | PO document requested for a non-existent/foreign id | 404 |
| E-21 | KPI cards disagree with the table | impossible by construction (same filtered query) |
| E-22 | Print/download failure | clear error; no partial file; modal stays open |
| E-23 | Very large catalogue page | server pagination; client infinite scroll or paging |
| E-24 | Decimal precision overflow in quantity | inline error; no silent truncation |

---

## 21. Loading, empty, success and failure states

| Surface | Loading | Empty | Success | Failure |
|---|---|---|---|---|
| Catalogue grid | skeleton cards (6) | "No products match this search/filter" + reset filters | — | inline retry banner; filters preserved |
| Cart | — | "Your cart is empty" + "Browse catalogue" | — | — |
| Checkout | supplier/store cards show skeletons while resolving | — | navigate to document modal + toast | field errors + banner; cart preserved |
| PO document | spinner inside modal | — | actions enabled | download/print error toast |
| Orders list | table skeleton + KPI placeholders | "No purchase orders yet" + `New Purchase Order` | — | `Alert tone="danger"` + retry |
| Order detail | skeleton | — | — | not-found panel with back link |
| Receipt modal | lines skeleton | "Nothing outstanding to receive" (modal should not open) | modal closes; listing + status refresh; toast with new status | inline line errors + banner; nothing saved |
| Any submit | button `isLoading`, inputs disabled | — | — | errors cleared on retry |

---

## 22. Testing and verification strategy

| Layer | Cases |
|---|---|
| Unit (FE) | cart maths (qty × price, GST, totals), stepper bounds, category filter, schema validation (expected delivery ≥ order date, challan required, receiving-now ≤ remaining), unit suffix display for free-text input units |
| Component (FE) | `ProductCard`, `QuantityStepper`, `CartPanel`, `NumberedSectionCard`, `ReceiveQuantityTable`, `PurchaseOrderSummaryCards` (status counts/colours), `PurchaseOrderDocument` wrapper renders existing `TransactionReceipt` model correctly |
| Integration (FE, MSW) | catalogue → cart → checkout → confirm → document; listing filters + search; receive partial → status becomes `Partially Received`; receive remainder → `Received`; `Receive` hidden after full receipt; PO document print/download uses existing `useReceiptPrint` path |
| Unit (BE) | line/subtotal/GST/grand-total maths (rounding away from zero, rate 18,4 / GST 5,2 / qty 18,3), `AmountInWords.ToIndianRupees` usage, status computation, remaining calculation, unit resolution from product |
| Integration (BE) | PO creation inserts no inventory ledger row and no stock balance change; receipt inserts one `MovementType.Inward` ledger row per received line and increments `inventory_stock_balances` for the correct `unit`/`item_ref_id`; multiple partial receipts; status transitions; rollback on injected mid-transaction failure; unit-aware stock posting preserves existing Produce/Sales kg behaviour (regression) |
| Reconciliation | `Σ receipt lines = purchase_order_lines.received_quantity`; `Σ purchase_order_lines.quantity = inventory_stock_balances increase` after full receipt for the same store/item/unit; ledger `reference_type/reference_id/line_id` unique replay behaviour |
| Concurrency | two receipts on the same remaining quantity (advisory lock `po-receipt:*`); duplicate idempotency keys on create and receipt return existing result |
| Security / authorization | cross-tenant PO/supplier/store/product ⇒ 404/403; missing `supplier_procurement:*` permission ⇒ 403; `TsfAdmin` read-only cannot create/receive (if TSF read is allow-listed, GET works; otherwise 403); **update `AuthorizationIntentAuditTests` exact endpoint totals** and assert all new endpoints are `Permission` intent |
| Database / RLS | new tenant tables have RLS enabled + forced and policy for `app.current_fpc_id`; `inventory_stock_ledger`/`inventory_stock_balances` remain RLS-protected; `fpc_document_sequences` generates unique `PO-<FY>-NNNN` under concurrency |
| Document | totals + words consistent; `Received: 0 <unit>` present at creation; print hides app chrome via existing `PrintPortal`/`print-document.css`; no server PDF endpoint assumed |
| Regression | Suppliers, Stores, Buyers, Farmers, Produce Purchase (`purchase_vouchers`, approval stock posting), Buyer Buy Commodity (`sales_orders`, stock reservations) after shared-component and shared-stock-service additions |

Commands: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests` (existing test project). The repository has an existing authorization audit test and frontend test setup; do not add new tooling/packages for verification.

---

## 23. File-by-file proposed changes

### 23.1 New — frontend

`src/shared/components/{QuantityStepper,ProductCard,CartPanel,SupplierSummaryCard,StoreSummaryCard,NumberedSectionCard,ReceiveQuantityTable,InfoStrip,StockAvailabilityLabel,FilterPills,EntitySelect,QuantityUnitField,ReadOnlyLineTable,TotalsCard}.tsx` (only components still missing; `FilterPills`/`EntitySelect`/etc. may alternatively be composed inline from existing primitives) · `src/shared/api/endpoints/supplierProcurement.endpoints.ts` · `src/features/supplier-procurement/**` (see §12.1, including `utils/purchaseOrderReceiptModel.ts`) · `src/roles/fpc-admin/features/supplier-procurement/pages/{PurchaseCataloguePage,PurchaseOrderCheckoutPage,PurchaseOrderDocumentPage,PurchaseOrdersPage}.tsx`.

**Reuse, do not recreate:** `TransactionReceipt` + `Receipt*` components, `PrintPortal`, `useReceiptPrint`, `useFpcLetterhead`, `PageHeader`, `TabNav`, `StatCard`/`StatCardGrid`, `StatusBadge`, `MoneyValue`, `AmountInWords`, `Table`, `Pagination`, `Modal`, `Card`, `Button`, `Alert`, `Badge`, `Select`, `Input`, `Textarea`, `DatePicker`, `FormField`, `useFpcForm`, `useApiErrorHandler`, `usePaginationState`, `useDebouncedValue`, `date.ts`, `money.ts`, `financialYear.ts`.

### 23.2 Edited — frontend (additive)

`src/shared/components/index.ts` (export new components) · `src/shared/api/endpoints/index.ts` · `src/app/api/tagTypes.ts` (add `PurchaseOrder`, optional `PurchaseReceipt`) · `src/shared/layout/navigation.config.ts` (add input purchase entry inside `Business Operations`) · `src/roles/fpc-admin/routing/index.tsx` (add 4 routes alongside existing ones; do not alter existing routes). Reuse existing `businessPartnersApi.ts`, `storesApi.ts`, `procurementApi.ts` query hooks for supplier/store/tax/warehouse lookups; add only feature-specific order/catalogue/receipt hooks.

### 23.3 New — backend

`src/Fpc.Domain/Entities/SupplierProcurementEntities.cs` (7 new entities only — **no** `InventoryEvent`/`InputStockBalance`) · `src/Fpc.Domain/Enums/SupplierProcurementEnums.cs` (`PurchaseOrderStatus`; product category enum only if chosen — no `InventoryEventType`) · `src/Fpc.Application/Features/SupplierProcurement/{IInputCatalogueService,IPurchaseOrderService,IGoodsReceiptService}.cs` + `Dtos/*` · `src/Fpc.Infrastructure/Features/SupplierProcurement/{InputCatalogueService,PurchaseOrderService*.cs,GoodsReceiptService*.cs}` · `src/Fpc.Infrastructure/Persistence/Configurations/SupplierProcurementConfigurations.cs` · migration `AddSupplierProcurementAndInputStock` (7 new tables + RLS; optional ledger-constraint migration per OQ-S20) · `src/Fpc.Api/Controllers/V1/SupplierProcurementController.cs` (or split controllers) · tests including updated `AuthorizationIntentAuditTests`.

### 23.4 Edited — backend (additive/extensions)

`IFpcDbContext` + `FpcDbContext` (7 new `DbSet`s) · `Permissions.cs` (new `SupplierProcurement` group + `IsFpcAdminOnlyPermission`) · `DbInitializer` + `AuthHelpers` + `AuthService.Workflows` (role seeding / TsfAdmin read allow-list) · `ServiceCollectionExtensions` (DI for new services) · **shared stock engine:** `Features/SharedEngines/SharedEngineContracts.cs` + `SharedEngineServices.cs` (unit-aware extension in `IStockPostingService`/`StockPostingService`, backward compatible) · migration for `inventory_stock_ledger` check constraint **only if** OQ-S20 requires it · `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` endpoint counts.

No changes to existing supplier/store/commodity/tax/numbering/amount-in-words entities, DTOs or controllers; no changes to Produce Purchase (`PurchaseVoucher`) or Buyer Buy Commodity (`SalesOrder`) entities, DTOs, controllers or tables; no new sequence table; no new RLS policy mechanism.

---

## 24. Phased implementation sequence

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Decisions: OQ-S01…OQ-S21, especially catalogue ownership/maintenance (S01/S19), availability meaning (S02), supplier binding (S03), batch policy (S04), GST resolution vs existing `CommodityTaxConfig` (S05), numbering preview (S06), remarks (S07), officer (S09), receipt quality scope (S10), cancel (S15), **input units/`base_quantity_kg` (S20)**, product category vs `SupplierCategory` (S21) | decisions recorded in this file; shared-stock extension strategy approved |
| P1 | Shared UI: only missing components (`QuantityStepper`, `ProductCard`, `CartPanel`, `SupplierSummaryCard`, `StoreSummaryCard`, `NumberedSectionCard`, `ReceiveQuantityTable`, `InfoStrip`, `StockAvailabilityLabel`, etc.); reuse existing `TransactionReceipt`/print/letterhead/stat/tab/badge/money components | component tests pass; no existing screen changed |
| P2 | Backend schema: 7 new entities + configurations + migration + RLS on new tables; verify existing shared ledger/balance tables reused untouched (plus optional approved ledger-constraint migration) | migration applies; RLS verified; no duplicate stock tables created |
| P3 | Shared stock-service unit awareness (or approved alternative) + catalogue/availability read model; decide/seed catalogue maintenance approach | `/catalogue` returns paginated, filterable data; existing Produce/Sales stock-posting tests still pass; `IStockPostingService` handles input unit correctly |
| P4 | PO creation: existing `INumberSequenceService` numbering (`PO-<FY>-####`), validation, snapshots, server-authoritative tax/pricing, document DTO via `AmountInWords` | PO created with `ReceivedQuantity = 0`; **no inventory ledger/balance rows**; sequential concurrent numbers unique |
| P5 | Catalogue & cart screen | matches reference; totals recompute; cart persists across tabs; filters use typed state objects; no unnecessary `useEffect` |
| P6 | Checkout screen (4 sections) | supplier profile/store details load via existing APIs; totals and words correct; Back to Cart preserves |
| P7 | PO document wrapper around existing `TransactionReceipt` + model mapper; browser print/download | document reflects saved PO; print hides app chrome; no server PDF assumed |
| P8 | Orders listing + KPIs + filters + detail | KPIs equal row aggregates; `Receive` only where outstanding |
| P9 | Goods receipt + unit-aware stock posting + status (advisory lock, transaction, execution strategy, idempotency) | partial → `Partially Received`; full → `Received`; exactly one `Inward` ledger row per receipt line and correct balance increase; retry/concurrent receipt safe |
| P10 | Permissions (`Permissions.SupplierProcurement`), role seeding in all existing wiring points, navigation, audit, security tests, **update `AuthorizationIntentAuditTests` counts** | 403/404 verified; audit rows present; every new endpoint classified Permission; TsfAdmin read-only cannot mutate |
| P11 | Regression + print verification + deployment smoke | Existing Produce Purchase, Buyer Buy Commodity, Supplier/Store/Buyer/Farmer screens pass; checklist complete |

---

## 25. Acceptance criteria

**Catalogue & cart**
- [ ] Catalogue shows category, availability, name, pack, supplier, batch, expiry, price, GST and a quantity control for every product.
- [ ] Search and category filters work and preserve cart selections.
- [ ] Quantity steps never go negative; adding moves the item into the cart with the correct quantity.
- [ ] Cart totals (items, subtotal, GST, grand total) are correct and recalculate on every change.
- [ ] `Clear all` empties the cart and resets catalogue quantities.
- [ ] `Proceed to Checkout` requires at least one item and preserves product IDs, quantities, units, rates and tax.
- [ ] Three partially-visible catalogue entries are not invented; the catalogue simply lists what the master contains.

**Checkout**
- [ ] Supplier is selected from the Supplier Master and its card shows ID, category, contact, phone, GSTIN, address and payment terms.
- [ ] `Change` keeps the cart and re-evaluates supplier-linked pricing/tax.
- [ ] Receiving store is selected and its card shows ID, location, address, manager and contact.
- [ ] Order date and expected delivery date are captured and validated, with expected delivery mandatory.
- [ ] Ordered-products table, amount in words, subtotal, GST and grand total are correct.
- [ ] `Back to Cart` preserves the cart and creates nothing.
- [ ] `Confirm & Place Purchase Order` creates exactly one PO with a unique number and status `Pending Delivery`.

**Document**
- [ ] Document reflects the saved PO: vendor, destination, expected delivery, product rows with `Received: 0`, totals, words, remarks, terms, signature.
- [ ] Download and print work; `Close` does not cancel the PO.

**Listing & receipt**
- [ ] KPI cards and status filters agree with the table rows.
- [ ] Search matches PO number, supplier, store and product.
- [ ] `Receive` appears only for orders with outstanding quantity.
- [ ] Receipt requires a challan number; accepts officer and optional notes; shows ordered/received/remaining/receiving-now; `Receive All Remaining Outstanding` fills remaining only.
- [ ] Partial receipt leaves the PO `Partially Received`; completing it sets `Received`.
- [ ] Confirming increases stock by the received quantity only and logs one inward event per line, exactly once.
- [ ] PO creation alone never changes stock.
- [ ] `Cancel` writes nothing.

**Cross-cutting**
- [ ] Tenant isolation (RLS on all new tables), `supplier_procurement:*` permissions and `AuditLog` rows verified; `AuthorizationIntentAuditTests` updated and passing.
- [ ] No regression in Suppliers, Stores, Buyers, Farmers, Produce Purchase (`PurchaseVoucher`) or Buyer Buy Commodity (`SalesOrder`) screens/APIs.
- [ ] No duplicate product/supplier/store/commodity master structures introduced; `sales_product_skus` untouched and not reused for inputs.
- [ ] No duplicate `inventory_stock_ledger`/`inventory_stock_balances`/inventory-event table or stock-posting service; existing shared ledger/balances used with `StockDomain.Input` and unit-aware posting; `base_quantity_kg` handling decided and enforced.
- [ ] No duplicate sequence table/service; PO number generated by existing `INumberSequenceService` + `fpc_document_sequences`.
- [ ] No duplicate amount-in-words/tax engine; existing `AmountInWords` and `CommodityTaxConfig` used.
- [ ] PO document uses existing `TransactionReceipt` shell + `useReceiptPrint`/`PrintPortal`; no server PDF endpoint assumed.
- [ ] Shared UI primitives already in the repo are reused (not rebuilt); only genuinely missing shared components are added.

---

## 26. Open questions requiring clarification

| ID | Question | Default if unanswered | Affects |
|---|---|---|---|
| OQ-S01 | Is the input catalogue **tenant-scoped** (each FPC maintains its own products/prices) or a **global master** administered by TSF (like `Commodity`)? | Tenant-scoped `input_products` referencing global `Commodity` (`INPUT_SUPPLY`/`SERVICE_EQUIPMENT`), consistent with tenant-scoped `sales_product_skus` | F15–F17, schema |
| OQ-S02 | What does "776 kg available" represent — supplier stock, catalogue quantity, or FPC warehouse stock? Must be labelled. | Catalogue/supplier availability, clearly labelled | F15, cart validation |
| OQ-S03 | Is a product bound to one supplier, or can multiple suppliers offer it at different prices? The card shows a supplier while checkout separately selects one. | Product may have multiple suppliers; checkout filters/re-prices | F15, F16 |
| OQ-S04 | Are batch numbers and expiry mandatory per product, and must the receipt capture the **delivered** batch (the receipt screen has no batch field)? | Batch optional per product; receipt batch captured only if the product is batch-tracked | F15, F19, schema |
| OQ-S05 | GST: is the line total `net + GST`, and is the grand total rounded? The only reference example is 0%. | Line total = net + GST; grand total = subtotal + GST; default GST from existing `CommodityTaxConfig`; use existing `MidpointRounding.AwayFromZero` rounding as in `ProcurementService`/`SalesOrderService` | F16, F17 |
| OQ-S06 | The checkout shows `Auto PO Number` **before** creation while that number already exists in the listing. Should the number be allocated at checkout entry, at confirm, or previewed without reservation? | Preview only (read current `fpc_document_sequences` without consuming); allocate at confirm via existing `INumberSequenceService` (`PO-<FY>-####`) | F16, numbering, concurrency |
| OQ-S07 | Where do `Remarks / Instructions` on the PO come from — user input, supplier terms, or company configuration? | User-entered remarks field on checkout (not shown in the reference) | F16, F17 |
| OQ-S08 | How is a single cart line removed (only `Clear all` is visible)? | Per-line remove control in the cart | F15 |
| OQ-S09 | Is `Receiving Officer` mandatory, and should it prefill with the current user? The screenshot's value is muted. | Optional, prefilled with the current user's name | F19 |
| OQ-S10 | Quality/weighment verification is promised in the PO terms, but the receipt has no accepted/rejected quantity or quality status. Is partial acceptance required now? | Not in this scope; record received quantity only | F19 |
| OQ-S11 | What do the tab badge (`0`), the cart badge (`3`) and `View Purchase Orders (4)` count? None matches the five listed POs. | Badge = count of POs needing action; cart badge = units; `View` button = total POs | F15, F18 |
| OQ-S12 | Must a delivery challan/invoice number be unique per PO (and globally)? | Unique per PO; duplicate ⇒ warning | F19, schema |
| OQ-S13 | Date display: `11 Dec 2026` vs `18-12-2026` in the same card. One format for the whole app? | `dd MMM yyyy` everywhere (matches most screens) | all screens |
| OQ-S14 | Placement in the existing navigation: a new `Services & Input Procurement` group, or inside `Business Operations`? | Inside existing `Business Operations` group (Store Management, Buyers, Suppliers, Produce Purchases, Buyer Buy Commodity) with a `Purchase Orders` item | nav |
| OQ-S15 | Is PO cancellation in scope? The listing filters `Cancelled` but no action or rules are shown. | Not implemented; filter hidden until rules exist | F18, status model |
| OQ-S16 | Is a PO edit/revision allowed before receipt (no edit action is shown)? | Not in this scope | F18 |
| OQ-S17 | Should the supplier's payment terms shown at checkout be the source for a future payable (out of scope here)? | Display only in this feature | F16, F17 |
| OQ-S18 | Do the three partially visible catalogue cards reveal a unit inconsistency (`kit`, `litre`, `pack`) that the product model must support? | Unit is free-supported per product (any of kg/bag/litre/unit/nos/kit/pack) as a string; do not reuse `QuantityUnit` (Kg/Quintal only) | F15, schema |
| OQ-S19 | How are input products, supplier links, prices and batches created/maintained? Flow 03's five screens only browse the catalogue; no management screen/API exists. | Add a minimal tenant-scoped catalogue maintenance API (and defer screen to a later feature), with dev-only sample seed optional | F15, deployment, prerequisites |
| OQ-S20 | Input units include bag/litre/unit/nos/kit/pack, but shared `IStockPostingService` hard-codes kg and `inventory_stock_ledger` requires `base_quantity_kg > 0`. How should stock be represented for non-weight units? | Extend `IStockPostingService` to use the line unit + `entered_quantity`; define `base_quantity_kg` as product-normalized weight where a conversion exists and adjust the existing ledger check constraint for non-weight units (approved migration), rather than storing entered qty as kg silently | F19, schema, shared engine |
| OQ-S21 | Should input product categories reuse existing `SupplierCategory` (Fertiliser/Seed/Pesticide/OrganicInputs/Equipment/Other) or use a separate product-category enum matching the reference (Seeds/Fertiliser/Pesticide/Equipment/Tools/Farming inputs)? Must supplier selection be filtered by supplier category? | Separate product category enum for catalogue display; supplier category remains `SupplierCategory` and is shown on the supplier card; no hard supplier-category filter until business confirms | F15, F16, schema |
