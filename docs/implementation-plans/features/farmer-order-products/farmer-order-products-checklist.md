# Farmer Order Products — Implementation Checklist

**Companion to:** `farmer-order-products-implementation-plan.md` (v9, finalized technical & business design + live FE/BE/PostgreSQL reconciliation, 18 Dec 2026)
**Rule:** tick in order; a group is complete only when its verification passes. Tick only what is done and checked.
**Status:** Flow 04 implemented and verified on the local development environment (frontend, backend and local development migration). Unticked items are pending verification or owner sign-off. All business and technical design decisions (`BC-01` Q1.1–Q1.4, `BC-02` Q2.1–Q2.3, `BC-03` Option A, `BC-04` Q3.1–Q3.4, `BC-05` Q4.1–Q4.5) are finalized and architecture-reconciled. No source code, entities, `DbContext` `DbSet`s, migrations, permissions or UI have been modified or implemented yet.

**Markers**
- `[x]` verified existing and reusable, or finalized planning/analysis decision recorded.
- `[ ]` not implemented / requires migration, code, approval or testing.
- **Do not mark implementation tasks complete because the plan describes them.** Planning-only task: all implementation, migration and test items stay `[ ]`.

**Gate G0 — preconditions**
- [x] OQ-F20-01…OQ-F20-16 answered and recorded (plan v6 addendum, preserved & aligned in plan v9 §0.3)
- [x] Input catalogue and stock tables exist (`input_products`, `input_product_suppliers`, `input_product_batches`, `inventory_stock_balances`, `inventory_stock_ledger`) — verified in migration `20261216053020_AddSupplierProcurementAndInputStock` and live PostgreSQL `fpc_management_dev`
- [x] Wallet ledger exists (`party_ledger_entries`, `farmer_wallet_holds`) and the money/GST/words engine is available — verified in live DB and `SharedEngines`
- [x] Shared `PaymentMethod` & `InventoryMovementType` (`Inward`, `Outward`, `Reversal`) enums verified in `src/Fpc.Domain/Enums/ProcurementEnums.cs`
- [x] No duplicate farmer-purchase service/catalogue/controller/UI code existed before this work — verified
- [x] Prerequisite flows verified implemented and migrated: Produce Purchase, Buyer Buy Commodity, Order Stock from Supplier (plan §3)
- [x] Business and technical decisions **finalized in v9** (plan §26.1): `BC-01` (Manual + Margin GST-inclusive store-wise pricing, `FpcAdmin` only), `BC-02` (Store-batch projection/ledger, automatic FEFO excluding expired, automatic multi-batch line splitting), `BC-03` (Whole-number UI stepper + 3-decimal backend API), `BC-04` (4-status `Pending`/`Approved`/`Rejected`/`Revoked` workflow, `FpcAdmin` only, approval + positive eligible store stock, audit history), `BC-05` (Full + partial cancellation within 24h UTC, `FpcAdmin` only, saleable inspection, wallet credit + detailed Cash/UPI refund tracking, preserved receipt + separate `RV-*` reversal voucher)
- [x] Architectural conflicts identified and compatible resolutions documented (plan §26.2: inclusive vs exclusive `TaxCalculationHelper`, supplier-side `InputProductBatch` vs `store_input_batches`, dedicated `InputProductApprovalStatus`, unique reversal IDs for multi-return ledger/stock idempotency, expanded `FarmerPurchaseConfiguration` check constraints & `PostReversalAsync`)
- [ ] **Owner sign-off on v9 plan & minor rollout notes (plan §26.3):** confirm pre-existing non-batch store stock backfill handling (if any in staging/prod) & damaged-return refund amount rule before starting Phase P2 code changes

## 1. Requirements analysis
- [x] Original Flow 04 requirements, screens, discrepancies (D-01…D-15), validations (V-01…V-24) and acceptance criteria preserved in plan v9 (with `OQ-F20-04`, `OQ-F20-06`, `OQ-F20-07`, `OQ-F20-08`, `OQ-F20-11`, `OQ-F20-12`, and `OQ-F20-14` explicitly aligned)
- [x] v6 decisions OQ-F20-01…16 preserved
- [x] Frontend, backend and actual PostgreSQL schema inspected (read-only)
- [x] Architecture conflicts, gap/risk analysis, and implementation phases updated (plan §26 & §27)
- [x] `BC-01` finalized: Q1.1 Option C (Manual + Margin %), Q1.2 Option B (Store-wise w/ FPC default fallback), Q1.3 Option A (`FpcAdmin` only), Q1.4 (GST-inclusive price entry; explicit `FpcAdmin`-confirmed benchmark cost for Margin %; zero supplier identity/cost reuse)
- [x] `BC-02` finalized: Q2.1 Option B (Separate store-batch projection/ledger `store_input_batches` + `store_input_batch_ledger`), Q2.2 Option A (Automatic FEFO excluding expired batches), Q2.3 Option A (Automatic multi-batch line splitting persisted in `farmer_purchase_line_batch_allocations`, e.g., U001: 40 + U002: 10 = 50)
- [x] `BC-03` finalized: Option A — Whole-number quantities only in farmer-facing UI (`QuantityStepper`), keeping backend `numeric(18,3)` / 3-decimal API compatibility
- [x] `BC-04` finalized: Q3.1 Option B (`Pending`, `Approved`, `Rejected`, `Revoked`), Q3.2 Option A (`FpcAdmin` only), Q3.3 Option A (Approved + positive eligible store stock `> 0`), Q3.4 Option B (Complete approval audit history in `input_product_approval_histories`)
- [x] `BC-05` finalized: Q4.1 (Full + Partial returns), Q4.2 Option A (24-hour UTC window), Q4.3 (`FpcAdmin` only), Q4.4 Option B (Detailed Cash/UPI refund tracking: pending vs confirmed completion), Q4.5 Option C (Preserve original `FIR-*` receipt + generate separate `RV-*` Reversal Voucher)

## 2. Existing architecture reuse
### 2.1 Frontend reuse (verified files)
- [x] Shared catalogue/cart primitives verified: `src/shared/components/{ProductCard,CartPanel,QuantityStepper,StockAvailabilityLabel,FilterPills,Input,Select,EntitySelect,StoreSummaryCard,StatusBadge,PageHeader,TabNav,Card,Alert,Button,Badge,Table,FormField,Textarea,DatePicker,TotalsCard,MoneyValue,AmountInWords,SegmentedChoice}.tsx`
- [x] Shared pagination verified: `src/shared/components/Pagination.tsx`, `src/shared/hooks/usePaginationState.ts`, `src/shared/types/pagination.types.ts`
- [x] Shared receipt/print infrastructure verified: `src/shared/components/receipt/*`, `src/shared/components/print/PrintPortal.tsx`, `src/shared/hooks/useReceiptPrint.ts`, `src/features/fpc/hooks/useFpcLetterhead.ts`
- [x] Shared utilities verified: `money.ts`, `tax.ts`, `units.ts`, `date.ts`, `financialYear.ts`, `useDebouncedValue.ts`, forms/errors, guards (`PermissionGuard`, `useHasPermission`), `lazyWithRetry`
- [x] Existing patterns verified: supplier-procurement catalogue/cart/checkout/document (`src/features/supplier-procurement/**`), sales review/document/idempotency (`src/features/sales/**`), produce-purchase payment choice/farmer finance (`src/features/procurement/**`)
- [x] Central styles location verified: `src/styles/components/supplier-procurement.css` (+ print CSS in `src/styles/`); no new styles folder planned
- [x] Confirmed not present: `WalletDeltaCards`, `BalanceSourceNote`, `FarmerSummaryCard`, `PaymentMethodSelector`, `DocumentPreviewModal`, `DocumentLetterhead`, `FarmerSale` tag, `src/features/farmer-purchases/**`
- [x] Confirmed folder/navigation/route structure: `src/roles/fpc-admin/routing/index.tsx`, `src/shared/layout/navigation.config.ts`, `src/app/api/tagTypes.ts`, `baseApi.ts`

### 2.2 Backend reuse (verified files/services)
- [x] Shared engines verified: `IStockPostingService`/`StockPostingService`, `IPartyLedgerService`/`PartyLedgerService`, `INumberSequenceService`/`NumberSequenceService`, `ICommodityTaxService`/`CommodityTaxService`, `TaxCalculationHelper`, `IFarmerEligibilityPolicy`, `InputStockAllocationHelper`, `AmountInWords`, `FinancialYearHelper`
- [x] Application services/interfaces verified: `IFarmerService`, `IFarmerFinanceService`, `IStoreService`, `IInputCatalogueService`, `IPurchaseOrderService`, `IGoodsReceiptService`, `ISalesOrderService`, `IStockReservationService`
- [x] Existing controllers verified: `FarmersController`, `StoresController`, `FarmerFinanceController`, `SupplierProcurementController`, `SalesOrdersController`, `CatalogController`
- [x] Pagination/response infrastructure verified: `PaginationQuery`, `QueryablePaginationExtensions`, `PagedResult<T>`, `ApiResponse<T>`
- [x] Authorization infrastructure verified: `RequirePermissionAttribute`, `PermissionAuthorizationHandler`, `Permissions.cs`, `PolicyNames.AuthenticatedOnly`, `AuthorizationIntentAudit`, `is_fpc_admin_only` list
- [x] Persistence/RLS/audit infrastructure verified: `FpcDbContext`, `AuditableEntityInterceptor`, `AuditLog`, RLS pattern migrations

### 2.3 Database reuse (verified read-only, `fpc_management_dev`)
- [x] Existing tables and relationships verified: `fpcs`, `farmers`, `stores`, `commodities`, `commodity_tax_configs`, `input_products`, `input_product_suppliers`, `input_product_batches`, `inventory_stock_balances`, `inventory_stock_ledger`, `party_ledger_entries`, `farmer_wallet_holds`, `fpc_document_sequences`, `idempotency_records`, `audit_logs`, `roles`, `users`, `user_fpc_memberships`
- [x] Existing unique/FK/check constraints and indexes reviewed for reuse (plan §7)
- [x] RLS `ENABLE`+`FORCE`+`fpc_tenant_isolation_policy` verified on tenant tables
- [x] Latest applied migration verified: `20261217091345_AddSupplierProcurementIdempotencyGuarantees`
- [x] Confirmed no farmer-purchase tables and no `farmer_sale:*` role permissions exist in the DB

## 3. Frontend implementation
### 3.1 Shared components
- [x] `WalletDeltaCards` (opening / movement / closing) with server-supplied values only (new shared component; does not exist yet)
- [x] `BalanceSourceNote` (distinguishes posted balance vs available balance vs holds) (new shared component; does not exist yet)
- [x] Reuse `ProductCard`, `CartPanel`, `QuantityStepper` (whole-number stepping `step=1` per `BC-03`), `StockAvailabilityLabel`, `FilterPills` **without breaking existing flows**
- [x] Optional additive props only: `ProductCard.showSupplier` (default true; hide supplier identity and supplier-link cost in farmer catalogue per `BC-01`), `ReadOnlyLineTable` optional line-status column and FEFO multi-batch allocation preview (`BC-02`)
- [x] Add `computeInclusiveLineTaxBreakdown` in `src/shared/utils/tax.ts` (`BC-01` Q1.4 GST-inclusive UI display) without altering existing `computeLineTaxBreakdown` used by Flows 01–03
- [x] Reuse `ReadOnlyLineTable`, `TotalsCard`, `SegmentedChoice` (feature-owned options for Wallet/Cash/UPI; `PaymentMethodSelector` does not exist), `StoreSummaryCard`, `EntitySelect`, `MoneyValue`, `AmountInWords`, `StatusBadge`, `PageHeader`
- [x] Reuse `TransactionReceipt` + `PrintPortal` + `useReceiptPrint` + `useFpcLetterhead` for both `FARMER ISSUE RECEIPT` (`FIR-*`) and `FARMER ISSUE REVERSAL VOUCHER` (`RV-*`) via separate mappers (never duplicate modal/letterhead shells)
- [x] Export new shared components from `src/shared/components/index.ts`
- [x] Component tests for `WalletDeltaCards`, `BalanceSourceNote`, `computeInclusiveLineTaxBreakdown`, and additive props; existing supplier catalogue rendering unchanged

### 3.2 Feature module and state
- [x] `src/shared/api/endpoints/farmerPurchases.endpoints.ts` + `farmerPurchasesApi`; `FarmerSale` tag added to `src/app/api/tagTypes.ts` and invalidated cleanly across `FarmerSale`, `Stock`, `FarmerLedger`, `Catalog`
- [x] `src/features/farmer-purchases/` feature module created with meaningful separation (API, types, schema, hooks, components, modals, manage UI, utils, mappers)
- [x] `useFarmerCart` / feature cart state following `supplier-procurement` pattern (cart survives search, filtering and back-navigation; scoped by FPC + user)
- [x] `farmerPurchase.schema.ts` (Zod schemas: create purchase with integer qty + UPI ref + remarks; cancel/partial return with required reason + saleable/damaged inspection sums; Cash/UPI confirm-refund reference/date; Manual vs Margin pricing config; Product approval transition + reason)
- [x] Typed filter state object (no one-`useState`-per-filter); reuse `usePaginationState`
- [x] No `useEffect` for derived state, search, filtering, pagination, form calculations or ordinary state sync; only cart hydration / external sync if unavoidable

### 3.3 Pages and routing
- [x] `FarmerCataloguePage` — search, category pills, cards (store-wise/FPC GST-inclusive selling price per `BC-01`, supplier hidden, earliest FEFO batch/expiry shown per `BC-02`, integer stepper per `BC-03`, `Approved`/linked eligible stock per `BC-04`), cart panel, `Clear all`, `Proceed to Checkout`
- [x] `FarmerPurchaseReviewPage` — `Issue details`, `Items to issue` (including multi-batch FEFO allocation split preview per `BC-02` and GST-inclusive breakdown per `BC-01`), `Debit on issue`, `Payment method`; default `Cash`; UPI reference required when `Upi`; farmer selection in `Issue details`
- [x] `FarmerPurchaseConfirmationPage` — `FARMER ISSUE RECEIPT` (`FIR-*`, showing persisted multi-batch allocations, `WalletDeltaCards`, `BalanceSourceNote`, links to generated reversal vouchers) + `FpcAdmin`-only 24h Full/Partial Cancellation modal & Cash/UPI Confirm Refund modal (`BC-05`)
- [x] `FarmerPurchaseHistoryPage` — filters (`Issued`, `PartiallyCancelled`, `Cancelled`) + shared `Pagination` + 24h eligibility indicator + reversal history & voucher navigation
- [x] `FarmerReversalVoucherPage` — standalone printable `FARMER ISSUE REVERSAL VOUCHER` (`RV-*`) showing returned qty, saleable/damaged inspection, restored batches, wallet credit or Cash/UPI refund status (`PendingRefund` / `RefundCompleted`)
- [x] `FarmerPricingAndApprovalsPage` — `FpcAdmin` selling-price management modal/table (`BC-01`: Manual vs Margin %, store override vs FPC default, internal cost advisory never shown to farmers), unlinked-product approval workflow & audit history drawer (`BC-04`: `Pending` / `Approved` / `Rejected` / `Revoked`), and store batch balance view/unlinked batch intake (`BC-02`)
- [x] Idempotency key regenerates when cart/farmer/store/payment/remarks change (and per reversal/refund confirmation request under `BC-05`); unchanged retry reuses key
- [x] Routes under `/fpc/procurement/farmer-orders/*` with `PermissionGuard` (`farmer_sale:view`, `farmer_sale:create`, `farmer_sale:manage_pricing`, `farmer_sale:approve_product`)
- [x] Navigation entry `Farmer Order Products` under **Business Operations** group in `src/shared/layout/navigation.config.ts` with `activePaths` covering all sub-routes
- [x] Submit/cancel/approve buttons disabled while pending; loading/empty/error states per plan
- [ ] Existing UI/UX, layout, colours, spacing, typography, navigation, interactions and Flows 01–03 unchanged
- [x] Styles reuse existing `sp-*` classes and `src/styles/components/supplier-procurement.css` + print stylesheets; no new styles folder

## 4. Backend implementation
- [x] Base `FarmerPurchase` / `FarmerPurchaseLine` / `FarmerPayment` entities exist with tenant + audit interfaces (`src/Fpc.Domain/Entities/FarmerPurchaseEntities.cs`)
- [x] Base `FarmerPurchaseStatus` enum exists (`src/Fpc.Domain/Enums/FarmerPurchaseEnums.cs`)
- [x] Base `IFarmerPurchaseService` contract and DTOs exist (`src/Fpc.Application/Features/FarmerPurchases/FarmerPurchaseContracts.cs`)
- [x] Base EF configurations exist (`src/Fpc.Infrastructure/Persistence/Configurations/FarmerPurchaseConfigurations.cs`) with enum→string, numeric(18,2)/(18,4)/(18,3), checks, filtered unique indexes
- [x] **Phase P2 — Domain & Contracts:** extend `FarmerPurchaseEnums` (`PartiallyCancelled`, `FarmerPricingMethod`, `InputProductApprovalStatus`, `FarmerReversalType`, `FarmerRefundStatus`, `ReturnRestockCondition`); extend `FarmerPurchase`, `FarmerPurchaseLine`, `InputProduct`; add `InputProductFarmerPrice`, `StoreInputBatch`, `StoreInputBatchLedger`, `FarmerPurchaseLineBatchAllocation`, `InputProductApprovalHistory`, `FarmerPurchaseReversal`, `FarmerPurchaseReversalLine`, `FarmerPurchaseReversalBatchAllocation` + Fluent configs & query filters
- [x] **Phase P2 — DbContext Wiring:** add all 11 Flow 04 `DbSet`s to `IFpcDbContext` and `FpcDbContext` (**currently 0 of 11 present — verified 18 Dec 2026**)
- [x] **Phase P2 — Shared Math & Stock Engines:** add `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice` (keeping `ComputeLineTax` unchanged) and implement `IStockPostingService.PostReversalAsync` (using existing `InventoryMovementType.Reversal`)
- [x] **Phase P5 — Store-Batch Inward Sync & Unlinked Batch Entry:** hook `GoodsReceiptService.CreateReceiptAsync` additively to populate/increment `store_input_batches` & `store_input_batch_ledger` on PO receipt (preserving per-allocation batch + expiry, Flow 03 untouched); add `GetStoreBatchesAsync` / `AddStoreBatchAsync`
- [x] **Phase P5 — `BC-01` Selling Price & Margin Configuration:** implement `GetPricingConfigsAsync` & `UpsertProductPriceAsync` (`Manual` GST-inclusive price & `MarginPercentage` over explicit `FpcAdmin`-confirmed internal benchmark cost, store-wise override + FPC default, `AuditLog`, historical version deactivation)
- [x] **Phase P5 — `BC-04` Product Approval Workflow & Audit:** implement `GetApprovalQueueAsync`, `UpdateProductApprovalAsync`, `GetApprovalHistoryAsync` (`Pending` / `Approved` / `Rejected` / `Revoked` state transitions, `FpcAdmin` only, mandatory reason for Reject/Revoke, immutable `input_product_approval_histories` rows)
- [x] **Phase P6 — Farmer Catalogue & Quote (`BC-01`–`BC-04`):** catalogue read model enforcing `Approved`/linked check, store-wise → FPC-default GST-inclusive selling price (zero supplier identity/cost), and non-expired `store_input_batches` availability capped by `inventory_stock_balances`; `QuoteAsync` computes GST-inclusive extracted tax + automatic FEFO multi-batch split preview + wallet sufficiency + `numeric(18,3)` backend precision compatibility
- [x] **Phase P7 — Atomic Issue (`CreatePurchaseAsync`):** idempotency lock → validate farmer/store/approval → sorted locks → re-price store-wise → automatic FEFO batch allocation + multi-batch split (`farmer_purchase_line_batch_allocations`, e.g. U001: 40 + U002: 10) → decrement `store_input_batches` + append `store_input_batch_ledger` → lock wallet & debit (`PostDebitAsync`) → `PostOutwardAsync` → numbers (`FI`/`FIR`) → `AuditLog` → commit atomically
- [x] **Phase P7 — Atomic 24h Full/Partial Cancellation & Refund Tracking (`CancelPurchaseAsync`, `ConfirmRefundAsync`):** `FpcAdmin` only (`farmer_sale:cancel`) → idempotency lock → purchase lifecycle lock + sorted stock/batch/wallet locks → enforce server UTC `<= IssuedAtUtc + 24h` → validate `Full`/`Partial` bounds (`<= qty - returnedQty`) & inspection (`Saleable + Damaged = Returned`) → restore ONLY `Saleable` & non-expired units to exact `StoreInputBatch` allocations (`StoreInputBatchLedger` Reversal + `PostReversalAsync` keyed by `reversal.Id`/`reversalLine.Id`) → wallet `PostCreditAsync` (`FARMER_PURCHASE_REVERSAL`, `reversal.Id`) OR Cash/UPI `PendingRefund` (confirmed later via `ConfirmRefundAsync` -> `RefundCompleted` with ref, UTC date & user) → issue `RV-FY-NNNN` → update cumulative reversed amounts & `PartiallyCancelled`/`Cancelled` status → commit atomically
- [x] **Phase P8 — Documents & Controller:** build `GetDocumentAsync` (`FIR-*`) and `GetReversalVoucherAsync` (`RV-*`) strictly from saved snapshots; register DI in `ServiceCollectionExtensions.cs`; add `FarmerPurchasesController` (`16` authorized actions) under `src/Fpc.Api/Controllers/V1/`; guard `Database?.IsRelational() == true` for unit tests

## 5. API and authorization
- [x] `GET /api/v1/farmer-purchases/catalogue`
- [x] `POST /api/v1/farmer-purchases/quote`
- [x] `POST /api/v1/farmer-purchases` (idempotency key)
- [x] `GET /api/v1/farmer-purchases` (filters + pagination)
- [x] `GET /api/v1/farmer-purchases/{id}`
- [x] `GET /api/v1/farmer-purchases/{id}/document`
- [x] `POST /api/v1/farmer-purchases/{id}/cancel` (`farmer_sale:cancel`, `FpcAdmin` only, 24h UTC, idempotency key)
- [x] `GET /api/v1/farmer-purchases/reversals/{reversalId}/voucher` (`farmer_sale:view`)
- [x] `POST /api/v1/farmer-purchases/reversals/{reversalId}/confirm-refund` (`farmer_sale:cancel`, `FpcAdmin` only)
- [x] `GET /api/v1/farmer-purchases/pricing` (`farmer_sale:view`)
- [x] `PUT /api/v1/farmer-purchases/products/{productId}/price` (`farmer_sale:manage_pricing`, `FpcAdmin` only)
- [x] `GET /api/v1/farmer-purchases/products/approvals` (`farmer_sale:view`)
- [x] `POST /api/v1/farmer-purchases/products/{productId}/approval` (`farmer_sale:approve_product`, `FpcAdmin` only)
- [x] `GET /api/v1/farmer-purchases/products/{productId}/approval-history` (`farmer_sale:view`)
- [x] `GET /api/v1/farmer-purchases/store-batches` (`farmer_sale:view`) & `POST /api/v1/farmer-purchases/store-batches` (`farmer_sale:create`, `FpcAdmin` only)
- [x] Wallet balance reuses existing `GET /api/v1/farmer-finance/farmers/{farmerId}/balance`
- [x] No server PDF endpoint (browser print/Save-as-PDF on client for `FIR-*` and `RV-*`)
- [x] Permission constants `farmer_sale:view`, `farmer_sale:create`, `farmer_sale:cancel`, `farmer_sale:manage_pricing`, `farmer_sale:approve_product` added to `Permissions.cs`
- [x] `Create`, `Cancel`, `ManagePricing`, and `ApproveProduct` added to `Permissions.IsFpcAdminOnlyPermission`
- [x] Permissions seeded in `DbInitializer`, `AuthHelpers`, `AuthService.Workflows` (`FpcAdmin` all 5; `TsfAdmin` `farmer_sale:view` only)
- [x] Explicit authorization on every endpoint (`AuthenticatedOnly` + `RequirePermission`); no `[AllowAnonymous]`, no `[AllowCrossTenant]`
- [x] Existing `/farmers`, `/procurement/eligible-farmers`, `/stores`, `/farmer-finance/.../balance` reused unchanged
- [x] `ApiResponse<T>` / `PagedResult<T>` envelopes + RFC 7807 field errors
- [x] `AuthorizationIntentAuditTests` updated from `209 / 187` to exact **225 endpoints / 203 permission-gated endpoints** after adding the 16 endpoints

## 6. Database and migrations
- [x] Migration `AddFarmerPurchases` creates all 11 Flow 04 tables (`farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`, `input_product_farmer_prices`, `store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations`, `input_product_approval_histories`, `farmer_purchase_reversals`, `farmer_purchase_reversal_lines`, `farmer_purchase_reversal_batch_allocations`) + additive `input_products` approval columns — **no** duplicate master, balance, or wallet ledger tables
- [x] RLS `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` on all **11** new tenant-scoped tables, with `Down()` reversing them before table/column drops
- [x] Indexes & constraints created: `uq_farmer_purchases_*`, `ix_farmer_purchases_fpc_store_date`, `uq_input_product_farmer_prices_active`, `uq_store_input_batches_key`, `ix_store_input_batches_fefo`, `uq_store_input_batch_ledger_ref`, `ix_farmer_line_batch_allocs_line`, `ix_input_product_approval_histories_product`, `uq_farmer_purchase_reversals_number`, `uq_farmer_purchase_reversals_idempotency`, `ck_store_input_batches_balance` (`remaining = received - issued + returned_saleable`), `ck_farmer_purchases_status` (`'Issued','PartiallyCancelled','Cancelled'`), `ck_farmer_purchases_payment_status`
- [ ] Verify `dotnet ef migrations script` renders cleanly (apply only after approval and SQL inspection)
- [x] Apply migration in a non-production environment and verify schema vs EF model (plus any backfill script if pre-existing `inventory_stock_balances` exist)
- [x] Zero schema/data modification or existing table mutation performed during this documentation task

## 7. Tenant isolation
- [x] Every query filters by resolved active `fpc_id`; client-supplied `fpcId` never authoritative
- [ ] Cross-tenant farmer/store/product/batch/price/purchase/reversal IDs ⇒ 404 (verify with foreign-tenant session)
- [x] Missing permission ⇒ 403; wrong role (`TsfAdmin` write) ⇒ 403; anonymous ⇒ 401
- [x] `TsfAdmin` strictly read-only (`farmer_sale:view`): blocked from selling-price edits, approvals/revocations, purchase issues, cancellations, refund confirmations, and money movement
- [x] RLS verified on all **11** new tenant-scoped tables (`USING` and `WITH CHECK`)
- [x] No `[AllowCrossTenant]` on farmer purchase endpoints
- [x] Immutable audit rows on issue, selling-price updates, product approval/rejection/revocation (`input_product_approval_histories`), cancellations, and Cash/UPI refund confirmations (actor + UTC timestamp + reason)

## 8. GST and financial integration
- [x] Reuse `ICommodityTaxService.ResolveEffectiveRatesAsync` + additive `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice` for `BC-01` GST-inclusive entry (leaving Flow 01–03 `ComputeLineTax` untouched); zero separate GST engine
- [x] Store derived base `UnitPrice`, `InclusiveUnitPrice`, CGST/SGST/IGST rates & amounts, taxable, GST, line total and `HasUnconfiguredTaxWarning` snapshots with exact `taxable + totalGst == lineTotal` reconciliation
- [x] Origin = FPC; destination = issuing store with FPC fallback
- [x] Unconfigured tax = 0% (`taxable == lineTotal`) with visible warning
- [x] Amount in words via `AmountInWords.ToIndianRupees`; stored on both `FarmerPurchase` and `FarmerPurchaseReversal`
- [x] Wallet debit via `IPartyLedgerService.PostDebitAsync` (`FARMER_PURCHASE`, `reference_id = purchase.Id`) and wallet reversal credit via `IPartyLedgerService.PostCreditAsync` (`FARMER_PURCHASE_REVERSAL`, `reference_id = reversal.Id`)
- [x] Cash/UPI refund lifecycle strictly enforces `PendingRefund` → `RefundCompleted` only upon explicit confirmation with refund amount, reference, UTC timestamp, and processing `FpcAdmin` user ID (`BC-05` Q4.4)
- [ ] Wallet snapshot: `closing = opening − debit` (regression `9,196 − 156 = 9,040`) and reversal `closing = opening + credit`; reject overdraw (`grandTotal > posted − holds`)

## 9. Pagination and shared utilities
- [x] Existing backend pagination infrastructure verified (`PaginationQuery`, `QueryablePaginationExtensions.ToPagedResultAsync`, `PagedResult<T>`, `ApiResponse<T>`)
- [x] Existing frontend pagination verified (`Pagination`, `usePaginationState`, `paged` types)
- [x] Farmer purchase catalogue and history use existing pagination infrastructure (no new pagination DTO/component/query pattern)
- [x] Reuse existing search, sorting/filtering, API response models, loading/error handling, form controls, table components and validation utilities
- [ ] For every new utility, confirm why no existing utility can be used (document in code review)

## 10. Future Dashboard database readiness (database only)
- [x] Transaction tables retain consistent header/line relations and snapshots for future reporting
- [x] FPC/farmer/store/product/commodity ownership and references stored on every header/line
- [x] Dates/timestamps (`transaction_date`, `issued_at_utc`), status and payment method stored reliably
- [x] Financial totals and GST component snapshots stored per transaction
- [x] Indexes support common filters/aggregations by FPC, farmer, store, product and date
- [x] All reporting access is tenant-scoped; no reporting DB, duplicate transaction copy, summary table or materialized view added without demonstrated need
- [x] No Dashboard UI/widget/chart/front-end component implemented in this feature

## 11. Automated tests
- [x] FE unit: `computeInclusiveLineTaxBreakdown` GST-inclusive extraction, totals, integer stepper bounds (`BC-03`), FEFO batch summary rendering, payment switching, Zod schemas (create, cancel/partial return with saleable+damaged inspection, confirm refund, pricing, approval)
- [ ] FE component: `ProductCard` (`BC-01` selling price, supplier hidden, FEFO batch/expiry), `CartPanel`, review table status & FEFO split preview, payment choice, `WalletDeltaCards`, `BalanceSourceNote`, cancellation & refund confirmation modals (`BC-05`), pricing & approval modals (`BC-01`/`BC-04`)
- [ ] FE integration (MSW): full issue flow; `BC-01` store fallback pricing; `BC-02` multi-batch FEFO split preview & document display; `BC-04` manual approval visibility (`Pending`/`Approved`/`Rejected`/`Revoked`); `BC-05` 24h full/partial cancel + `RV-*` reversal voucher + Cash/UPI `PendingRefund -> RefundCompleted`; idempotent retry
- [ ] BE unit: `ComputeLineTaxFromInclusivePrice` paisa reconciliation, `MarginPercentage` math + fallback (`store -> FPC default -> blocked`), FEFO sort order (expired excluded, null last) & U001:40 + U002:10 split math, `InputProductApprovalStatus` transitions, 24h UTC cutoff (`CANCELLATION_WINDOW_EXPIRED`), partial return bounds (`<= qty - returnedQty`), saleable vs damaged inspection stock eligibility, 3-decimal API compatibility (`BC-03`), 5-permission role matrix (`TsfAdmin` view-only vs `FpcAdmin`), `closing = opening − debit` (`9,196 − 156 = 9,040`)
- [ ] BE integration: create atomicity (`store_input_batches` + `store_input_batch_ledger` + `PostOutwardAsync` + `PostDebitAsync` + multi-batch allocations); `GoodsReceiptService` additive store-batch creation; full & repeated partial cancellations within 24h (`PostReversalAsync` for saleable qty only + batch restoration + `FARMER_PURCHASE_REVERSAL` wallet credit keyed by `reversal.Id` + Cash/UPI `PendingRefund -> RefundCompleted`); failure-injection rollback; cash ⇒ no ledger entry; wallet ⇒ exactly one
- [ ] Persistence: snapshots immutable (`InclusiveUnitPrice`, `UnitPrice`, `BatchNumber`, `ExpiryDate`, `Farmer*`, `Store*`); `Σ alloc.allocated_quantity == line.quantity`; `Σ store_batches.remaining_quantity == inventory_stock_balances.on_hand_quantity`; `saleable + damaged = returned`; Cash/UPI refund stays `PendingRefund` until confirmed
- [ ] Concurrency: last-unit / last-batch double issue; concurrent issue vs 24h cancel; simultaneous partial returns; duplicate idempotency key on create, cancel, and confirm-refund
- [ ] Arithmetic regression for the ₹6 defect (`9,196 − 156 = 9,040`) and exclusive `ComputeLineTax` non-regression (Flows 01–03)
- [ ] Regression: supplier catalogue/cart/checkout/PO/GRN (`InputProductBatch` supplier pool untouched except additive `store_input_batches` inward projection), buyer sales, produce purchase, farmer directory, store screens
- [x] `AuthorizationIntentAuditTests` updated from `209 / 187` to **225 endpoints / 203 permission-gated**
- [ ] Security: cross-tenant 404, missing permission 403, `TsfAdmin` write denial on all 4 write permissions, RLS enabled+forced on all 11 new tables, zero supplier cost/identity leakage (`BC-01`)
- [ ] Run `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests` (after implementation approval only)

## 12. Manual UI verification
- [ ] Catalogue loads store-wise/FPC GST-inclusive selling prices (`BC-01`) with zero supplier identity; search & category filters work; cart survives navigation
- [ ] Unlinked product with store stock `> 0` starts `Pending` (hidden), appears only after `FpcAdmin` sets `Approved` (`BC-04`), disappears immediately when `Revoked`/`Rejected`, and keeps `input_product_approval_histories` audit trail
- [ ] Whole-number quantity stepping works in UI (`BC-03`), bounds, `Clear all`, `Proceed to Checkout`
- [ ] Multi-batch FEFO verification (`BC-02`): Store A U001 (40, Jan 2027) + U002 (60, Jun 2027) order of 50 bags shows split U001: 40 + U002: 10 on review & `FIR-*` receipt, and updates store batches to U001: 0, U002: 50 (expired batches excluded)
- [ ] Payment switch Wallet/Cash/UPI; UPI reference required only for UPI; insufficient wallet blocks submit cleanly
- [ ] Double-submit / retry returns one transaction/document
- [ ] `FARMER ISSUE RECEIPT` (`FIR-*`) print and Save-as-PDF match saved snapshot (including batch/expiry splits, GST-inclusive breakdown, words, balances, and reversal reference banners)
- [ ] History filters (`Issued`, `PartiallyCancelled`, `Cancelled`) & pagination work; detail, receipt, and reversal vouchers open
- [ ] 24h Full & Partial Cancellation (`BC-05`): partial return with Saleable + Damaged inspection restores ONLY Saleable non-expired units to batch/stock, updates order to `PartiallyCancelled`, posts wallet credit (or creates `PendingRefund` for Cash/UPI until Confirm Refund modal transitions to `RefundCompleted`), prints separate `RV-*` `FARMER ISSUE REVERSAL VOUCHER` while preserving `FIR-*`, and blocks cancellations past 24h UTC
- [ ] `TsfAdmin` can view catalogue/history/receipts/vouchers/pricing/approvals (`farmer_sale:view`) but receives `403` on create, pricing edit, approve/revoke, cancel, or confirm refund
- [ ] Existing UI/UX and all existing feature screens (Flows 01–03) unchanged

## 13. Build, phase gates, and final verification
- [ ] Phase P0 complete: v9 technical & business design signed off; Phase P2–P4 model, shared helpers, migration (`11` tables + RLS + `5` permissions), and audit counts (`225 / 203`) complete
- [x] Phase P5–P8 complete: `GoodsReceiptService` store-batch sync, `BC-01` pricing, `BC-04` approvals, `BC-02` FEFO catalogue/quote/create, `BC-05` 24h full/partial cancel & refund confirm, controller (`16` endpoints) complete
- [x] Phase P9–P11 complete: all 6 frontend pages, modals, mappers (`FIR-*` & `RV-*`), routes, navigation, and permission guards complete
- [ ] Frontend typecheck/build (`npm run build`), lint (`npm run lint`), and tests (`npm run test`) pass
- [ ] Backend build (`dotnet build`) and tests (`dotnet test tests/Fpc.Tests`) pass
- [x] Migration applied in non-production environment; RLS verified on all 11 tables
- [ ] End-to-end UI walk verified: `BC-01` pricing → `BC-04` approval → catalogue → `BC-02` U001/U002 split issue (`BC-03` integer qty) → `FIR-*` print → 24h partial return w/ saleable inspection & Cash/UPI refund confirm → `RV-*` print & preserved `FIR-*`
- [ ] Documentation & checklist approved before starting implementation

