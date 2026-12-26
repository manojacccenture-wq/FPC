# Godown Management Page — Updated Consolidated Implementation Plan

> **Document Status:** Updated Consolidated Plan — **PLANNING ONLY (Approval Pending)**  
> **Prepared Date:** 2026-12-22  
> **Target Route (Proposed):** `/fpc/inventory/godowns` *(preserving existing `/fpc/stores` untouched — see OQ-06)*  
> **Reference Screenshot:** `C:/Users/LHS/.gemini/antigravity/brain/323e4995-7037-4a28-86f0-b5ff4553147d/.user_uploaded/media_1797928735520_43337eb7.jpg`  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Local Database Inspected (Read-Only):** PostgreSQL `fpc_management_dev` (`localhost:5432`)

> [!IMPORTANT]
> **Strict Planning-Only Notice:** No frontend source files, backend source files, database records, migrations, configuration, environment variables, packages, or production resources were modified to produce this document. All six mandatory risk controls (`RISK-01` through `RISK-06`) are embedded as **non-negotiable engineering requirements** across the database, transaction, concurrency, idempotency, security, API, UI, and testing sections. **Do not begin coding until separate explicit implementation approval is granted.**

---

## Status Legend

- **CONFIRMED** — Directly verified in live repository source files or read-only PostgreSQL catalog queries.
- **PROPOSED** — Planned implementation artifact/design awaiting implementation approval.
- **RECOMMENDED** — Engineering recommendation with justification.
- **DECISION REQUIRED** — Business/product choice requiring explicit user confirmation (`OQ-01`–`OQ-06`).
- **OUT OF SCOPE** — Not authorized in this phase.

---

## 1. Executive Summary

This updated consolidated plan prepares the **Godown Management** page under the existing Inventory module while enforcing **six mandatory risk controls**:
- **`RISK-01` — Farmer Product Batch Inconsistency** (atomic batch + batch ledger + stock balance + stock ledger transfer, or Phase-1 Produce-only scoping until confirmed in `OQ-02`).
- **`RISK-02` — Mixed-Unit Quantity Inconsistency** (strict domain separation and normalized per-unit aggregation in SQL, DTOs, and React).
- **`RISK-03` — PostgreSQL RLS & Raw SQL Security** (mandatory reuse of `ExecuteWithTenantRlsAsync`, `SET LOCAL`, `ENABLE` + `FORCE ROW LEVEL SECURITY`, ownership checks, and `TsfAdmin` read-only enforcement).
- **`RISK-04` — Concurrent Transfer Approvals** (transaction-scoped advisory locks matching `PostTransferAsync`, in-tx status & available-stock revalidation, deterministic store locking, and atomic rollback).
- **`RISK-05` — Existing Functionality Regression** (preserve `POST /api/v1/inventory/transfers`, `/fpc/stores`, `/fpc/stores/:storeId`, Commodity Inventory, Farmer Products, Goods Receipt, Farmer Purchase, and all existing uncommitted work/applied migrations).
- **`RISK-06` — Duplicate Transfer Requests & Idempotency** (client-supplied idempotency key + payload SHA-256 hash + unique partial DB constraint + idempotent approval replay protection).

---

## 2. Reference Screenshot Analysis (CONFIRMED)

Based directly on `media_1797928735520_43337eb7.jpg`:

| Region | Exact Screenshot Content | Reuse / Layout Notes |
|---|---|---|
| **Breadcrumb** | `Inventory / Godown Management` | Existing shell — do **not** redesign global shell or sidebar. |
| **Top 7 Global Tabs** | `Overview` · `Commodity` · `Farmer products` · **`Godowns`** *(active dark green)* · `Transfers` · `Movements` · `Adjustments` | Directly reuses existing `InventoryPageTabs.tsx` (`aria-label="Inventory sections"`). |
| **Header** | Eyebrow: `INVENTORY MANAGEMENT`<br>Title: `Godown Management`<br>Subtitle: `View stock by storage location and manage transfers.` | Reuses `.inventory-page-eyebrow`, `.inventory-page-title`, `.inventory-page-subtitle`. |
| **4 KPI Summary Cards** | 1. `Total godowns` (`3` / `All active`)<br>2. `Active godowns` (`3` / `Operating normally`)<br>3. `Pending transfers` (`2` / `1 awaiting approval`)<br>4. `Pending verifications` (`1` / `Stock count due`) | Reuses `.inventory-stat-grid` (4-col desktop, 2-col `≤1100px`, 1-col `≤640px`). |
| **3-Column Godown Card Grid** | One card per godown (`Central Godown`, `North Godown`, `South Godown`):<br>• Title: Godown name<br>• Subtitle: `{StoreType/label} · Manager {ManagerName}`<br>• `COMMODITY STOCK`: bold qty in `kg` (`42,100 kg`)<br>• `FARMER PRODUCTS`: bold qty (`1,255 bags` — see `RISK-02` & `OQ-04`)<br>• Meta 1: `{N} items · {M} low-stock alert` (or `no alerts`)<br>• Meta 2: `Last movement · {DD MMM, HH:mm}`<br>• 3 Buttons: `Details` *(soft mint)* · `View Stock` *(soft mint)* · `Transfer` *(dark green solid)* | Reuses `.inventory-insight-grid`, `.inventory-panel`, `.inventory-pill-button.is-soft/.is-solid`. |
| **Pending Godown Transfers Table** | Heading: `Pending godown transfers`<br>Subtitle: `Stock changes only after approval`<br>**9 Columns:** `Reference` · `Item` · `Type` · `Source` · `Destination` · `Quantity` · `Requested by` · `Status` · `Action` (`Review` for `Pending`, `View` for `Completed`/`Rejected`) | Reuses `.inventory-table-card`, `.inventory-table`, `.inventory-status`, `.inventory-link-button`. |
| **Footer Caption** | `Commodity kg totals and farmer product quantities are shown separately on every godown.` | Reuses `.inventory-fp-footer__caption`. |

---

## 3. Confirmed Existing Architecture

### 3.1 Frontend Architecture (CONFIRMED)
- **Inventory Module (`D:\Manoj_Space\projects\FPC\src\features\inventory\`):**
  - Pages: `InventoryOverviewPage.tsx`, `CommodityInventoryPage.tsx`, `InventoryItemsPage.tsx` (upgraded Farmer Products Inventory).
  - Components: `InventoryPageTabs.tsx` (already renders all 7 global pills; `godowns` pill currently navigates to `/fpc/stores`), `MovementHistoryModal.tsx`, `MovementDetailsModal.tsx`, `StockMovementModal.tsx` (Produce-only), `CommoditySettingsModal.tsx`, `components/farmer-products/*`.
  - API & Types: `inventoryApi.ts` (`baseApi.injectEndpoints`, `TAG_TYPES.Stock`), `inventory.endpoints.ts`, `inventory.types.ts`.
  - Styling: Centralized `src/styles/components/inventory.css` (design tokens `--color-forest-*`, `--color-primary`, `--color-secondary`, `--color-default`, `--color-border-subtle`, `--color-warning-soft`, `--color-success-soft`, `--color-danger-soft`).
  - Existing Store Management: `src/features/stores/api/storesApi.ts` + routes `/fpc/stores`, `/fpc/stores/new`, `/fpc/stores/:storeId`, `/fpc/stores/:storeId/edit`.
- **Gap Confirmed:** Neither `CommodityInventoryPage.tsx` nor `InventoryItemsPage.tsx` currently initializes `storeId` from URL query parameters (`useSearchParams`).

### 3.2 Backend Architecture (CONFIRMED)
- **Controllers:**
  - `InventoryController.cs` (`api/v1/inventory`) — `overview`, `commodities`, `commodities/export`, `commodities/{id}/settings`, `farmer-products`, `farmer-products/{id}`, `farmer-products/{id}/settings`, `items`, `movements`, `stock-in`, `stock-out`, `transfers`.
  - `StoresController.cs` (`api/v1/stores`) — CRUD, `dashboard`, `summary`.
- **Existing Stock Transfer Engine (`SharedEngineServices.cs` lines 305–449):**
  - `StockPostingService.PostTransferAsync(StockTransferPostingRequest)`:
    - Validates `FromStoreId != ToStoreId`, `Quantity > 0`.
    - Normalizes `unit = request.Unit.Trim().ToLowerInvariant()`.
    - Acquires **deterministic sorted advisory locks** across both godowns:
      `new[] { request.FromStoreId, request.ToStoreId }.OrderBy(id => id)` → `pg_advisory_xact_lock(ComputeLockKey($"stock:{fpcId:N}:{storeId:N}:{stockDomain}:{itemRefId:N}"))` — prevents deadlocks between opposing `A → B` and `B → A` transfers!
    - Idempotency check on `inventory_stock_ledger` (`FpcId`, `ReferenceType`, `ReferenceId`, `LineId`).
    - Protects reserved stock (`available = onHand - (ProtectReservedStock ? reserved : 0)`); throws `ConflictException(..., "INSUFFICIENT_STOCK")`.
    - Atomically debits source balance, credits/creates destination balance, writes `Outward` and `Inward` rows in `inventory_stock_ledger`, and calls `SaveChangesAsync`.
  - **CRITICAL:** `PostTransferAsync` does **NOT** update `store_input_batches` or `store_input_batch_ledger`! It only updates `inventory_stock_balances` and `inventory_stock_ledger`.
- **Existing Batch Locking Helper (`InputStockAllocationHelper.cs`):**
  - Provides `AcquireSortedProductLocksAsync` and `AcquireStoreBatchLocksAsync` using deterministic sorted `pg_advisory_xact_lock`.
- **Existing Sequence Generator (`NumberSequenceService.cs`):**
  - `NextFormattedNumberAsync(fpcId, documentType, prefix, financialYear, ct)` protected by `pg_advisory_xact_lock(ComputeLockKey($"seq:{fpcId:N}:{documentType}:{financialYear}"))`. Already used by `InventoryService` for `INV_STK_TRF` / `TRF`.
- **Existing Raw SQL RLS Helper (`InventoryService.cs`):**
  - `ExecuteWithTenantRlsAsync<T>(action, ct)` opens via `_dbContext.Database.OpenConnectionAsync(ct)`, reuses active EF transaction if present, otherwise wraps commands in a short transaction executing `SELECT set_config('app.current_fpc_id', @fpcId, true), set_config('app.is_tsf_admin', @isTsfAdmin, true);` (`SET LOCAL` — PgBouncer-safe!).
- **Permissions (`Permissions.cs`):** `Permissions.Inventory.View` (`inventory:view`), `Permissions.Inventory.Update` (`inventory:update`), `Permissions.Store.View` (`store:view`).

---

## 4. Existing Frontend & Backend Assessment

- **CONFIRMED Reusable:** `InventoryPageTabs`, `MovementDetailsModal`, `MovementHistoryModal`, `Modal`, `Input`, `Select`, `Textarea`, `Button`, `Pagination`, `usePaginationState`, `useAppSelector`, `useHasPermission`, `formatInventoryQuantity`, `formatInventoryDateTime`, `inventory.css`, `IStockPostingService`, `INumberSequenceService`, `ExecuteWithTenantRlsAsync`, `InputStockAllocationHelper`, `StoresController`.
- **CONFIRMED Missing:**
  - `inventory_transfer_requests` entity/table/API (approval lifecycle: `Pending` → `Completed` / `Rejected`).
  - `inventory_stock_verifications` entity/table (no physical stock-count feature exists yet).
  - Batch-aware Input transfer helper (if `OQ-02` approves Option A).
  - `?storeId=` URL query initialization on `CommodityInventoryPage` / `InventoryItemsPage` (if `OQ-05` chooses URL filtering).
  - `/fpc/inventory/godowns` route and Godown Management components.

---

## 5. Database Schema Assessment (CONFIRMED — Read-Only Inspection)

Inspected directly on `fpc_management_dev`:
- **No transfer-request, stock-verification, or stock-count tables currently exist.**
- All 8 core tables verified with **`rls_enabled = true` AND `rls_forced = true`**:
  `fpc_document_sequences`, `inventory_commodity_settings`, `inventory_farmer_product_settings`, `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batch_ledger`, `store_input_batches`, `stores`.
- **Key Constraints Confirmed on Input Batch Tables (`FarmerPurchaseSupportConfigurations.cs`):**
  - `store_input_batches`:
    - `ck_store_input_batches_balance`: `received_quantity >= 0 AND issued_quantity >= 0 AND returned_saleable_quantity >= 0 AND remaining_quantity >= 0 AND remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity`.
    - `ck_store_input_batches_batch_non_empty`: `length(trim(batch_number)) > 0`.
    - `ix_store_input_batches_fefo`: `(fpc_id, store_id, input_product_id, unit, expiry_date) WHERE is_deleted = false`.
    - `original_unit_cost`: `numeric(18,4) NULL`.
    - `source_goods_receipt_line_batch_id`: **nullable** (allowing transfer-created destination batches without faking a GRN reference!).
  - `store_input_batch_ledger`:
    - `ck_store_input_batch_ledger_qty_positive`: `quantity > 0`.
    - `ck_store_input_batch_ledger_movement_type`: `movement_type IN ('Inward', 'Outward', 'Reversal')`.
    - `uq_store_input_batch_ledger_ref`: UNIQUE `(fpc_id, reference_type, reference_id, line_id, store_input_batch_id, movement_type)`.
- **WIP tables retained untouched:** `inventory_items`, `inventory_item_stocks`, `inventory_movements` (zero reads/writes/drops).

---

## 6. Six Mandatory Risk-Control Sections

### RISK-01: Farmer Product Batch Inconsistency
- **Failure Mode:** Calling `IStockPostingService.PostTransferAsync` for `StockDomain.Input` updates `inventory_stock_balances` and `inventory_stock_ledger`, leaving `store_input_batches` and `store_input_batch_ledger` completely out of sync (corrupting FEFO allocation, batch quantities, expiry tracking, and batch-based purchase valuation).
- **Mandatory Protection:**
  - **Never** call `PostTransferAsync` for `StockDomain.Input` independently of batch updates.
  - **If `OQ-02 = A` (Batch-aware Input transfers approved):** Implement an atomic `TransferInputBatchesAsync` helper executed inside the **exact same database transaction** as `PostTransferAsync`:
    1. Acquire sorted store-batch locks via `InputStockAllocationHelper.AcquireStoreBatchLocksAsync` for both `fromStoreId` and `toStoreId` (sorted `OrderBy(id)` to prevent deadlocks!) **and** `PostTransferAsync` stock locks.
    2. Query active source `store_input_batches` (`is_active = true`, `is_deleted = false`, `remaining_quantity > 0`, matching `unit`) ordered by **FEFO**: `expiry_date ASC NULLS LAST, created_at_utc ASC, id ASC`.
    3. Verify `SUM(remaining_quantity) >= requestedQuantity` (reject with `409 Conflict` if batch pool < requested qty!).
    4. For each allocated source batch slice `sliceQty`:
       - Source batch: `IssuedQuantity += sliceQty`, `RemainingQuantity -= sliceQty` (satisfies `ck_store_input_batches_balance`).
       - Write `Outward` row to `store_input_batch_ledger` (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = transferRequest.Id`, `LineId = sliceIndex/deterministicGuid`).
       - Destination batch: find matching existing active batch in `toStoreId` with identical `(input_product_id, unit, batch_number, manufacturing_date, expiry_date, supplier_id)` OR create new `StoreInputBatch` preserving **`batch_number`, `unit`, `is_batch_tracked`, `supplier_id`, `manufacturing_date`, `expiry_date`, and `original_unit_cost`** (recalculating weighted-average `original_unit_cost` when merging into an existing destination batch!).
       - Destination batch: `ReceivedQuantity += sliceQty`, `RemainingQuantity += sliceQty`.
       - Write `Inward` row to `store_input_batch_ledger`.
       - Persist slice audit record in `inventory_transfer_request_batches` (if `OQ-02 = A`, enabling full reversal/audit traceability).
    5. Call `IStockPostingService.PostTransferAsync` in the same transaction.
    6. Any failure rolls back **all four tables** (`store_input_batches`, `store_input_batch_ledger`, `inventory_stock_balances`, `inventory_stock_ledger`) + transfer request status!
  - **If `OQ-02 = B` (Recommended safest Phase 1 if batch transfers are deferred):** Restrict transfer requests to `StockDomain.Produce` (`Commodity`) only; reject `StockDomain.Input` transfer creation with HTTP `400` (`ValidationException`).

### RISK-02: Mixed-Unit Quantity Inconsistency
- **Failure Mode:** Summing `kg` + `bag` + `litre` + `unit` + `nos` + `kit` + `pack` into a single `FARMER PRODUCTS` scalar on a godown card produces corrupt totals.
- **Mandatory Protection:**
  - Aggregate `Produce` (`kg`) **strictly separately** from `Input` (grouped by `lower(btrim(unit))`).
  - Godown DTO returns `commodityQuantityKg: decimal` and `farmerProductsByUnit: InventoryUnitTotalDto[]` (ordered by `quantity DESC, unit ASC`) — **never** a single mixed-unit sum.
  - Per-godown low-stock alerts compare `(on_hand - reserved)` strictly against reorder levels defined in the **same unit** (`inventory_commodity_settings.reorder_level_kg` for Produce `kg`; `inventory_farmer_product_settings.reorder_level` for Input product's unit).
  - UI displays primary unit + `+N more units` with hover tooltip (or up to 2–3 separate lines per `OQ-04`).
  - Automated backend & frontend tests must assert mixed-unit datasets are never added together.

### RISK-03: PostgreSQL RLS and Raw SQL Security
- **Failure Mode:** Raw ADO.NET commands bypass EF Core's `TenantSessionDbConnectionInterceptor`, leaving `app.current_fpc_id` unset (returning empty rows, as previously caught live on Farmer Products!) or risking cross-tenant exposure.
- **Mandatory Protection:**
  - Route **every** raw SQL query in `InventoryService.Godowns.cs` through the existing **`ExecuteWithTenantRlsAsync`** helper (opens via `_dbContext.Database.OpenConnectionAsync`, wraps in transaction with `SET LOCAL` for `app.current_fpc_id` / `app.is_tsf_admin` — 100% PgBouncer-safe).
  - New `inventory_transfer_requests` (and conditional `inventory_transfer_request_batches`) table **must** have `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and `fpc_tenant_isolation_policy` (`FOR ALL`, `USING` allows `fpc_id = current` OR `is_tsf_admin = 'true'`, `WITH CHECK` enforces `fpc_id = current` strictly).
  - `TsfAdmin`: read-only via `[AllowCrossTenant]` on GET endpoints only; **never** allowed on `POST` create/approve/reject (`ResolveTargetFpcIdForWrite()` throws `ForbiddenException` `403`).
  - Explicitly verify `fromStoreId`, `toStoreId`, and `itemId` belong to the caller's resolved `fpcId` before creating any transfer request (never rely solely on `[Authorize]` or RLS!).
  - Positive & negative cross-tenant isolation tests mandatory.

### RISK-04: Concurrent Transfer Approvals
- **Failure Mode:** Two admins approve the same request simultaneously (double posting) or two different `Pending` requests race for the same source godown stock (negative stock or stolen reserved stock).
- **Mandatory Protection:**
  - Execute `ApproveTransferRequestAsync` inside `CreateExecutionStrategy().ExecuteAsync(...)` + explicit DB transaction:
    1. Acquire transfer-lifecycle advisory lock: `pg_advisory_xact_lock(ComputeLockKey($"inv-trf-req:{fpcId:N}:{transferRequestId:N}"))`.
    2. Reload `InventoryTransferRequest` **inside the transaction**; if `Status == Completed` return idempotently (no repost!); if `Status == Rejected` throw `ConflictException` (`409`); only proceed when `Status == Pending`.
    3. Acquire deterministic sorted store stock locks via `PostTransferAsync` (`OrderBy(id)` across `{fromStoreId, toStoreId}` — plus `AcquireStoreBatchLocksAsync` if `OQ-02 = A`).
    4. Revalidate unreserved available stock (`onHand - reserved >= quantity`) **inside the transaction**. Reject with `409 Conflict` (`INSUFFICIENT_STOCK`) if insufficient (leaving status `Pending` or optional failure note).
    5. Post stock movement (and batch transfers if `OQ-02 = A`) atomically.
    6. Set `Status = Completed`, `ReviewedByUserId`, `ReviewedByNameSnapshot`, `ReviewedAtUtc`, save changes, and commit.
    7. Any exception rolls back **all** changes cleanly.
  - Mandatory xUnit concurrency tests (see Section 17).

### RISK-05: Existing Functionality Regression
- **Mandatory Protection:**
  - **Do NOT alter** `POST /api/v1/inventory/transfers` (Commodity immediate transfer) or its DTO/response.
  - **Do NOT alter** `/fpc/stores`, `/fpc/stores/:storeId`, `StoreManagementPage`, `StoreDetailsPage`, `GoodsReceiptService`, or `FarmerPurchaseService`.
  - **Do NOT touch** applied migrations (`20261221122300_AddInventoryModule`, `20261222061019_AddCommodityInventorySettings`, `20261222075612_AddFarmerProductInventorySettings`).
  - Preserve **all existing uncommitted work** in both repos (no `reset`, `clean`, `stash`, `checkout`, or unrelated reformatting).
  - Full regression verification across Inventory Overview, Commodity Inventory, Farmer Products, Store Management, Store Details, Movement History, Supplier Procurement/GRN, Farmer Purchase, and 7-tab global navigation.

### RISK-06: Duplicate Transfer Requests & Idempotency
- **Failure Mode:** Double-clicks, browser retries, or network timeouts create duplicate `Pending` requests or post stock twice.
- **Mandatory Protection:**
  - Client generates a UUID `idempotencyKey` per logical submission (sent in request body `idempotencyKey`).
  - Backend stores `idempotency_key` + `idempotency_payload_hash` (SHA-256 of canonical `{ itemType, itemId, fromStoreId, toStoreId, quantity, unit }`) in `inventory_transfer_requests`.
  - Unique partial DB index: `ux_inventory_transfer_requests_fpc_idempotency` on `(fpc_id, idempotency_key) WHERE idempotency_key IS NOT NULL AND is_deleted = false`.
  - Acquire advisory lock `pg_advisory_xact_lock(ComputeLockKey($"inv-trf-create:{fpcId:N}:{idempotencyKey}"))` inside transaction before checking/inserting.
  - Same `idempotencyKey` + **same** payload hash → return existing request (HTTP `200`/`201`, no duplicate created).
  - Same `idempotencyKey` + **different** payload hash → throw `ConflictException` (`409`, `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD`).
  - `ApproveTransferRequestAsync` is **also idempotent** (re-calling approve on an already-`Completed` request returns the completed request without reposting — backed by both `Status` check and `uq_inventory_stock_ledger_ref` / `uq_store_input_batch_ledger_ref` DB unique indexes!).

---

## 7. Updated OQ-01 Through OQ-06 Decision Register

| ID | Decision Required | Status | Technical / DB / Security Implications | Recommended Option & Rationale |
|---|---|---|---|---|
| **OQ-01** | Transfer approval workflow & self-approval policy (can requester approve their own request?) | **DECISION REQUIRED** | Adds `inventory_transfer_requests` table (`Pending` → `Completed`/`Rejected`). Keeps `POST /api/v1/inventory/transfers` untouched. Single-admin FPCs need self-approval unless multi-user roles exist. | **RECOMMENDED:** Implement approval workflow matching screenshot; **allow self-approval for `FpcAdmin`** by default (record `requested_by` & `reviewed_by` for full auditability) so single-admin FPCs are never blocked. |
| **OQ-02** | Include Farmer Product (`Input`) transfers (`Urea · 20 bags`) in Phase 1, or Produce-only? | **DECISION REQUIRED** | **Option A:** Add atomic batch-aware transfer (`store_input_batches` + `store_input_batch_ledger` + `inventory_transfer_request_batches` + `inventory_stock_balances` + `inventory_stock_ledger`, FEFO selection, cost preservation). Higher complexity & test scope.<br>**Option B:** Produce-only transfers in Phase 1; reject Input transfer requests cleanly (`400`). | **RECOMMENDED:** **Option A** *only if* you want full screenshot parity right now (we have verified `store_input_batches` schema supports it cleanly!); **Option B** if you prefer faster, lower-risk Phase 1 delivery strictly preserving `DEC-08`. *(Depends on OQ-01.)* |
| **OQ-03** | `Pending verifications` (`Stock count due`) KPI | **DECISION REQUIRED** | **Option A:** Zero new table; display `Not configured` (hint: `Stock count not enabled`).<br>**Option B:** Build full `inventory_stock_verifications` physical stock-count module now. | **RECOMMENDED:** **Option A** (avoid scope creep & fake zeros; schedule physical stock counts as a dedicated follow-up feature). |
| **OQ-04** | Mixed-unit `FARMER PRODUCTS` display on godown cards | **DECISION REQUIRED** | **Option A:** Primary (largest) unit + `+N more units` hint with full hover breakdown tooltip (consistent with Farmer Products `DEC-03`).<br>**Option B:** Show up to 2–3 separate unit lines directly inside each card. | **RECOMMENDED:** **Option A** (compact card height matching reference screenshot while enforcing `RISK-02`). |
| **OQ-05** | `View Stock` button destination on godown cards | **DECISION REQUIRED** | **Option A:** Navigate to `/fpc/inventory/commodity?storeId={id}` (requires adding zero-`useEffect` `useSearchParams` init in `CommodityInventoryPage` & `InventoryItemsPage`).<br>**Option B:** Open a read-only godown stock breakdown modal showing both Commodity (`kg`) and Farmer Product (unit-wise) rows. | **RECOMMENDED:** **Option B** or **Option A**; **Option B** lets users inspect *both* Produce and Input stock for that godown without jumping pages, whereas **Option A** reuses existing full-featured register pages. |
| **OQ-06** | Route for `Godowns` pill in global 7-tab bar | **DECISION REQUIRED** | Adds `/fpc/inventory/godowns` route and updates `handleTabNavigate('godowns')` in Overview, Commodity, and Farmer Products. Leaves `/fpc/stores` untouched in sidebar (*Partners & Stores*). | **RECOMMENDED:** **Approve `/fpc/inventory/godowns`** while keeping `/fpc/stores` intact (`Details` button links to `/fpc/stores/:storeId`). |

---

## 8. Recommended Decisions Summary (At a Glance)
- **OQ-01:** Approval workflow ON; `FpcAdmin` self-approval allowed with full requester/reviewer audit trail.
- **OQ-02:** Your call — **A** (atomic FEFO batch-aware Input transfers) for full screenshot parity **or B** (Produce-only Phase 1) for lower risk.
- **OQ-03:** `Not configured` (no stock-count table yet).
- **OQ-04:** Primary unit + `+N more units` with full hover breakdown tooltip.
- **OQ-05:** URL `?storeId=` filtering on Commodity/Farmer Products (or dual-domain modal if preferred).
- **OQ-06:** New `/fpc/inventory/godowns` route; `/fpc/stores` preserved untouched.

---

## 9. Final UI Component Structure (PROPOSED)

```text
src/features/inventory/
├── pages/
│   └── GodownManagementPage.tsx                  (Route: /fpc/inventory/godowns)
├── components/godowns/
│   ├── GodownKpiGrid.tsx                         (4 KPI cards: Total, Active, Pending transfers, Pending verifications)
│   ├── GodownCardGrid.tsx                        (3-col cards: Commodity kg, Farmer Products unit-aware, items/alerts, last movement, Details/View Stock/Transfer)
│   ├── GodownTransfersTable.tsx                  (9-col table + Pagination + footer caption)
│   ├── GodownTransferRequestModal.tsx            (Create Pending request; generates UUID idempotencyKey once per submit session; unit-aware)
│   └── GodownTransferReviewModal.tsx             (Review Pending -> Approve/Reject with reason; View Completed/Rejected incl. batch slices if OQ-02=A)
```
Zero `useEffect`, consolidated `ui` state object, `usePaginationState`, centralized CSS in `src/styles/components/inventory.css`.

---

## 10. Backend Service & Entity Architecture (PROPOSED)

- **New Entity (`Fpc.Domain/Entities/InventoryEntities.cs`):** `InventoryTransferRequest` (`IMustHaveTenant`, `IAuditableEntity`, `ISoftDeletableAudit`), plus optional `InventoryTransferRequestBatch` (only if `OQ-02 = A`).
- **New Enum (`Fpc.Domain/Entities/InventoryEntities.cs`):** `InventoryTransferRequestStatus` (`Pending`, `Completed`, `Rejected`).
- **Partial Service (`Fpc.Infrastructure/Features/Inventory/InventoryService.Godowns.cs`):**
  - `GetGodownOverviewAsync` (single-pass CTE via `ExecuteWithTenantRlsAsync`).
  - `GetTransferRequestsAsync` (paginated, allowlisted sort, tenant-scoped).
  - `CreateTransferRequestAsync` (idempotency lock + hash check + ownership & stock checks + `TRF-YYYY-####` sequence).
  - `ApproveTransferRequestAsync` (lifecycle lock + status recheck + sorted store/batch locks + `PostTransferAsync` + optional atomic FEFO batch transfer).
  - `RejectTransferRequestAsync` (lifecycle lock + status recheck + mandatory reason).
- **Thin Controller (`InventoryController.cs`):** 5 new endpoints; existing endpoints untouched.

---

## 11. Database Migration Design (PROPOSED — Local Dev Only)

New additive, reversible migration: `AddInventoryTransferRequests`. *(Never edit applied migrations.)*

**Table: `public.inventory_transfer_requests`**
- `id uuid PK`, `fpc_id uuid NOT NULL FK→fpcs`, `reference_number varchar(48) NOT NULL`
- `stock_domain varchar(20) NOT NULL` (`'Produce' | 'Input'`)
- `item_ref_id uuid NOT NULL`, `commodity_id uuid NOT NULL FK→commodities`
- `item_name_snapshot varchar(200) NOT NULL`, `unit varchar(32) NOT NULL`
- `from_store_id uuid NOT NULL FK→stores`, `to_store_id uuid NOT NULL FK→stores`
- `quantity numeric(18,3) NOT NULL`
- `status varchar(20) NOT NULL` (`'Pending' | 'Completed' | 'Rejected'`)
- `requested_by_user_id uuid NULL`, `requested_by_name_snapshot varchar(150) NOT NULL`, `requested_at_utc timestamptz NOT NULL`
- `reviewed_by_user_id uuid NULL`, `reviewed_by_name_snapshot varchar(150) NULL`, `reviewed_at_utc timestamptz NULL`
- `remarks varchar(500) NULL`, `rejection_reason varchar(500) NULL`
- `idempotency_key varchar(120) NULL`, `idempotency_payload_hash varchar(64) NULL`
- Audit & soft-delete columns (`created_at_utc`, `created_by_user_id`, `last_modified_at_utc`, `last_modified_by_user_id`, `is_deleted`, `concurrency_token`)
- **Check Constraints:** `quantity > 0`, `from_store_id <> to_store_id`, `status IN ('Pending','Completed','Rejected')`, `stock_domain IN ('Produce','Input')`, `status <> 'Rejected' OR length(trim(coalesce(rejection_reason,''))) > 0`.
- **Indexes:** `ux_inventory_transfer_requests_fpc_ref` (`(fpc_id, reference_number) WHERE is_deleted = false`), `ux_inventory_transfer_requests_fpc_idempotency` (`(fpc_id, idempotency_key) WHERE idempotency_key IS NOT NULL AND is_deleted = false`), `ix_inventory_transfer_requests_fpc_status_date` (`(fpc_id, status, requested_at_utc)`).

*(If `OQ-02 = A`, also add `public.inventory_transfer_request_batches` capturing `source_batch_id`, `destination_batch_id`, `batch_number_snapshot`, `expiry_date_snapshot`, `original_unit_cost_snapshot`, `quantity`, with forced RLS.)*

---

## 12. RLS and Tenant-Isolation Design
Exact repo SQL policy template (matching `20261222061019_AddCommodityInventorySettings.cs` and `20261222075612_AddFarmerProductInventorySettings.cs`):
```sql
ALTER TABLE public.inventory_transfer_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transfer_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fpc_tenant_isolation_policy ON public.inventory_transfer_requests;
CREATE POLICY fpc_tenant_isolation_policy ON public.inventory_transfer_requests FOR ALL
    USING (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true')
    WITH CHECK (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid);
```
Every raw SQL query executes exclusively through `ExecuteWithTenantRlsAsync` (`SET LOCAL` inside transaction).

---

## 13. Transaction and Concurrency Design

| Operation | Transaction Flow | Stock / Ledger Change Timing |
|---|---|---|
| **Create Transfer Request** | `Strategy` → `BeginTx` → `advisory_lock(idempotencyKey)` → check existing key+hash → validate stores/item/ownership/active → check current unreserved available stock (and batch pool if `OQ-02=A`) → allocate `TRF-YYYY-####` → insert `Pending` row → `Commit` | **NONE** (stock unchanged while `Pending`). |
| **Approve Transfer Request** | `Strategy` → `BeginTx` → `advisory_lock(transferRequestId)` → reload row (if `Completed` return idempotently; if `Rejected` throw `409`) → sorted stock locks (`OrderBy(storeId)`) → *(if `OQ-02=A`: sorted `AcquireStoreBatchLocksAsync` + FEFO batch transfer + `store_input_batch_ledger`)* → `PostTransferAsync` (re-checks unreserved stock!) → update `Status=Completed`, reviewer, timestamp → `SaveChanges` → `Commit` | **ONLY inside Approve transaction** — atomic across all affected tables; full rollback on any error. |
| **Reject Transfer Request** | `Strategy` → `BeginTx` → `advisory_lock(transferRequestId)` → reload row (must be `Pending`) → validate `reason` → update `Status=Rejected`, reviewer, timestamp, reason → `SaveChanges` → `Commit` | **NONE**. |

---

## 14. Idempotency Design
- **Create:** Unique `(fpc_id, idempotency_key)` + `idempotency_payload_hash` (SHA-256). Same key + same hash returns original request; same key + different hash returns `409 CONFLICT`. Frontend generates one key per modal open and clears it on close/success (double-clicks never create duplicates).
- **Approve:** Guarded by `advisory_lock(transferRequestId)`, `Status` check (`Completed` returns existing without repost), `uq_inventory_stock_ledger_ref`, and `uq_store_input_batch_ledger_ref`.

---

## 15. API Contracts & DTOs (PROPOSED)

| Endpoint | Auth | Request | Response (`ApiResponse<T>`) | Errors |
|---|---|---|---|---|
| `GET /api/v1/inventory/godowns` | `inventory:view` + `[AllowCrossTenant]` | `?fpcId=&status=&pageNumber=1&pageSize=10` | `summary` (`totalGodowns`, `activeGodowns`, `pendingTransfersCount`, `awaitingApprovalCount`, `pendingVerificationsCount`), `godowns[]` (`storeId`, `storeName`, `storeCode`, `storeTypeLabel`, `managerName`, `status`, `commodityQuantityKg`, `farmerProductsByUnit[]`, `itemCount`, `lowStockAlertCount`, `lastMovementAtUtc`), `transfers` (`PagedResult<InventoryTransferRequestDto>`) | `400`, `401`, `403` |
| `GET /api/v1/inventory/transfer-requests` | `inventory:view` + `[AllowCrossTenant]` | `?status=&storeId=&fpcId=&pageNumber=1&pageSize=10&sortBy=&sortDirection=` | `PagedResult<InventoryTransferRequestDto>` | `400`, `401`, `403` |
| `POST /api/v1/inventory/transfer-requests` | `inventory:update` (FPC-only) | `{ itemType, itemId, fromStoreId, toStoreId, quantity, unit, remarks?, idempotencyKey? }` | `InventoryTransferRequestDto` (`status: "Pending"`) | `400`, `403`, `404`, `409` (`INSUFFICIENT_STOCK` / idempotency mismatch) |
| `POST /api/v1/inventory/transfer-requests/{id}/approve` | `inventory:update` (FPC-only) | `{ remarks? }` | `InventoryTransferRequestDto` (`status: "Completed"`) | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/reject` | `inventory:update` (FPC-only) | `{ reason }` (required, max 500) | `InventoryTransferRequestDto` (`status: "Rejected"`) | `400`, `403`, `404`, `409` |

*Allowlisted sort fields for transfer requests:* `requestedAt` (default DESC), `reference`, `item`, `quantity`, `status`. Invalid sort fields return HTTP `400`.

---

## 16. Security & Permission Matrix

| Action | `FpcAdmin` (`inventory:view`) | `FpcAdmin` (`inventory:view` + `update`) | `TsfAdmin` | Unauthenticated |
|---|---|---|---|---|
| `GET godowns` / `GET transfer-requests` | Own FPC only | Own FPC only | Read-only (optional `fpcId`) | `401` |
| `POST transfer-requests` / `approve` / `reject` | `403` | Own FPC only | **`403`** | `401` |
| `Details` button → `/fpc/stores/:storeId` | `store:view` | `store:view` | Read-only | `401` |

---

## 17. Testing Matrix

- **Backend xUnit (`Fpc.Tests`):**
  - KPI counts (`totalGodowns`, `activeGodowns`, `pendingTransfersCount`, `awaitingApprovalCount`, `pendingVerificationsCount`).
  - Commodity (`kg`) vs Farmer Product unit-grouped separation (**proving incompatible units are never summed**).
  - Per-godown low-stock alerts (only comparing same-unit reorder levels).
  - Create → Approve → Reject lifecycle (stock unchanged while `Pending` / `Rejected`, changes atomically on `Approve`).
  - Source == Destination, inactive store, cross-tenant store/item, insufficient unreserved stock.
  - **`RISK-01` (if `OQ-02=A`):** FEFO batch slicing, cost/expiry/supplier/mfg preservation, `store_input_batch_ledger` entries, rollback on failure.
  - **`RISK-03`:** Forced RLS isolation (FPC A cannot read/approve FPC B); `TsfAdmin` read-only (`403` on writes); `AuthorizationIntentAuditTests` updated (`+5` endpoints).
  - **`RISK-04`:** Two simultaneous approvals of same request (only 1 posts); two requests competing for limited stock (only 1 succeeds, other `409`); approval rollback on simulated failure.
  - **`RISK-06`:** Repeated create with same `idempotencyKey` + same payload returns original; different payload returns `409`; repeated approve is idempotent.
- **Frontend Vitest:**
  - 4 KPI cards, 3-col godown cards, separate Commodity kg / Farmer Product unit rendering, `Details` / `View Stock` / `Transfer` actions, 9-col pending table, `Review` (Approve/Reject) & `View` modals, loading/empty/error states, permission visibility (`TsfAdmin` read-only), double-submit protection (single key + disabled while loading), 7 global tabs.

---

## 18. Regression Plan
Verify zero regressions on: Inventory Overview, Commodity Inventory (all 7 inner tabs + settings + CSV + immediate `POST /transfers`), Farmer Products Inventory, Store Management (`/fpc/stores`), Store Details (`/fpc/stores/:storeId`), Movement History modal, Goods Receipt (Flow 03), Farmer Purchase (Flow 04), and global 7-tab `InventoryPageTabs`.

---

## 19. Implementation Phases & Dependencies
- **Phase 0:** Git safety & repository audit *(already baselined; re-verify before edits)*.
- **Phase 1:** Confirm `OQ-01`–`OQ-06` + final explicit implementation approval.
- **Phase 2:** DB entity, EF config, `AddInventoryTransferRequests` migration with forced RLS (local `fpc_management_dev` only) *(+ `inventory_transfer_request_batches` if `OQ-02=A`)*.
- **Phase 3:** Backend service (`InventoryService.Godowns.cs`) + thin controller endpoints + DTOs.
- **Phase 4:** Transaction safety, advisory locking, idempotency hash checks, RLS (`ExecuteWithTenantRlsAsync`), and `AuthorizationIntentAuditTests`.
- **Phase 5:** Backend xUnit tests (incl. concurrency, idempotency, batch integrity, tenant isolation) + `EXPLAIN ANALYZE`.
- **Phase 6:** Frontend endpoints, types, RTK Query hooks, `components/godowns/*`, `GodownManagementPage.tsx`, route `/fpc/inventory/godowns`, CSS additions, `godowns` pill wiring (`OQ-06`).
- **Phase 7:** Frontend Vitest tests, ESLint, `npm run build`, and full regression checks.
- **Phase 8:** Live browser E2E verification against local `Fpc.Api` + `fpc_management_dev` + screenshot comparison.
- **Phase 9:** Final verification & delivery report.

---

## 20. File-by-File Modification Matrix (PROPOSED)

| Repo | Path | Action | Responsibility |
|---|---|---|---|
| Backend | `src/Fpc.Domain/Entities/InventoryEntities.cs` | Modify | Add `InventoryTransferRequestStatus`, `InventoryTransferRequest` *(+ `InventoryTransferRequestBatch` if `OQ-02=A`)*. |
| Backend | `src/Fpc.Infrastructure/Persistence/Configurations/InventoryConfigurations.cs` | Modify | EF configs, check constraints, unique partial indexes, FKs. |
| Backend | `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs` & `FpcDbContext.cs` | Modify | Expose `DbSet<InventoryTransferRequest>`. |
| Backend | `src/Fpc.Infrastructure/Migrations/<ts>_AddInventoryTransferRequests.cs` | Create | Local additive reversible migration with forced RLS. |
| Backend | `src/Fpc.Application/Features/Inventory/InventoryDtos.cs` & `IInventoryService.cs` | Modify | Add Godown & Transfer Request DTOs/methods. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/InventoryService.Godowns.cs` | Create | CTE aggregation via `ExecuteWithTenantRlsAsync`, create/approve/reject, locks, idempotency, optional FEFO batch transfer. |
| Backend | `src/Fpc.Api/Controllers/V1/InventoryController.cs` | Modify | Add 5 new endpoints; leave existing endpoints unchanged. |
| Backend | `tests/Fpc.Tests/Features/Inventory/InventoryServiceTests.cs` & `AuthorizationIntentAuditTests.cs` | Modify | Full unit, concurrency, idempotency, RLS & auth tests. |
| Frontend | `src/shared/api/endpoints/inventory.endpoints.ts`, `types/inventory.types.ts`, `api/inventoryApi.ts` | Modify | Godowns & transfer-request endpoints/types/hooks/tags. |
| Frontend | `src/features/inventory/pages/GodownManagementPage.tsx` | Create | Main page at `/fpc/inventory/godowns`. |
| Frontend | `src/features/inventory/components/godowns/*` (5 files) | Create | KPI grid, card grid, transfers table, request & review modals. |
| Frontend | `src/roles/fpc-admin/routing/index.tsx` | Modify | Register `inventory/godowns` route (`inventory:view`). |
| Frontend | `src/features/inventory/pages/{InventoryOverviewPage,CommodityInventoryPage,InventoryItemsPage}.tsx` | Modify | Route `godowns` pill per `OQ-06` *(+ `?storeId=` init per `OQ-05`)*. |
| Frontend | `src/styles/components/inventory.css` | Modify | Minimal centralized `.inventory-godown-*` styles. |
| Frontend | `src/features/inventory/InventoryModule.test.tsx` | Modify | Godown Management & transfer modal tests. |

---

## 21. Acceptance Criteria
- [ ] Matches reference screenshot: 7 global tabs (`Godowns` active), header, 4 KPIs, 3-col godown cards with `Details`/`View Stock`/`Transfer`, 9-col `Pending godown transfers` table, footer caption.
- [ ] `RISK-01`: No Input stock balance ever updated without matching `store_input_batches` & `store_input_batch_ledger` (or Produce-only if `OQ-02=B`).
- [ ] `RISK-02`: Zero cross-unit summation in SQL, DTOs, or React.
- [ ] `RISK-03`: Forced RLS on new table(s); all raw SQL via `ExecuteWithTenantRlsAsync`; `TsfAdmin` strictly read-only (`403` on writes).
- [ ] `RISK-04`: Concurrent approval & competing-stock tests pass; zero double postings or negative stock; atomic rollback verified.
- [ ] `RISK-05`: Zero regressions on Overview, Commodity, Farmer Products, `/fpc/stores`, Goods Receipt, Farmer Purchase, and existing `POST /transfers`.
- [ ] `RISK-06`: Idempotency key + payload hash enforced via DB unique index; duplicate retries return original; mismatched payload returns `409`.
- [ ] Zero unnecessary `useEffect`, zero hardcoded sample values, centralized `inventory.css`, zero production changes.
- [ ] `dotnet build`, `dotnet test`, ESLint, Vitest, `npm run build`, `EXPLAIN ANALYZE`, and live browser check all pass.

---

## 22. Remaining Uncertainties & Out of Scope
- **OUT OF SCOPE:** Physical stock-count / verification workflow (`OQ-03` default: `Not configured`), redesigning `/fpc/stores`, changing `POST /api/v1/inventory/transfers`, production migrations/deployments, and any modifications to existing WIP tables (`inventory_items`, `inventory_item_stocks`, `inventory_movements`).
- **Remaining Uncertainties:** Final answers to `OQ-01` through `OQ-06` (especially `OQ-02` batch-aware Input transfers vs Produce-only Phase 1, and `OQ-01` self-approval policy).
