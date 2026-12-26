# Godown Management — Implementation Plan (Stock Transfer Deferred)

> **Document Status:** Revised Scope — **PLANNING ONLY (Approval Pending)**  
> **Prepared Date:** 2026-12-22  
> **Current Implementation Scope:** **Phase A — Godown Management Only (Zero Database Migrations, Read-Only Stock View)**  
> **Deferred Scope:** **Phase B — Stock Transfer Platform (Separate Future Phase)**  
> **Previous Plans (Preserved Unchanged):**  
> - [Godown-Management-Updated-Implementation-Plan.md](./Godown-Management-Updated-Implementation-Plan.md)  
> - [Godown-Management-Permanent-Architecture-and-Implementation-Plan.md](./Godown-Management-Permanent-Architecture-and-Implementation-Plan.md)  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Local Database (Read-Only Inspected):** PostgreSQL `fpc_management_dev` (`localhost:5432`)

> [!IMPORTANT]
> **Strict Planning-Only Notice:** No frontend source files, backend source files, database migrations, database records, schemas, APIs, packages, configs, or existing planning documents were modified to produce this revision. **Stock Transfer is explicitly deferred** from the current implementation scope. Do not begin coding until separate explicit approval is granted.

---

## Status Labels
- **CONFIRMED** — Directly verified in live source files or read-only PostgreSQL queries.
- **PROPOSED (Phase A)** — Planned for the current Godown Management scope (awaiting implementation approval).
- **DEFERRED (Phase B)** — Explicitly postponed to the future Stock Transfer phase; **not** part of Phase A tasks.
- **ASSUMPTION** — Working assumption explicitly called out.
- **DECISION REQUIRED** — Remaining decision awaiting user confirmation.

---

## 1. Updated Scope and Objectives

### Objective
Deliver a clean, safe, low-risk **Godown Management** page under `/fpc/inventory/godowns` matching the non-transfer portions of the reference screenshot (`media_1797928735520_43337eb7.jpg`), displaying real storage locations, per-godown Commodity (`kg`) and unit-aware Farmer Product stock totals, low-stock alert counts, last movement timestamps, **Details** (`/fpc/stores/:storeId`), and **View Stock** — **with zero database migrations and zero changes to existing stock posting or transfer APIs**.

### Scope Split Summary
- **Phase A — Godown Management (Current Scope):** Read-only Godown Management page, KPI cards supported by existing data, godown cards with separate Produce/Input unit totals, `Details` & `View Stock` navigation, 7-tab global navigation integration.
- **Phase B — Stock Transfer (Deferred):** Complete transfer approval workflow, Produce/Input transfer handlers, FEFO batch transfers, reversal, locking/idempotency, reconciliation, and all 5 unresolved technical concerns preserved in [Section 12](#12-deferred-architecture-decisions--future-stock-transfer-implementation).

---

## 2. Confirmed Current Implementation Scope (Phase A)

| Area | Included in Phase A | Screenshot Alignment & Live Data Source |
|---|---|---|
| **Global 7-Tab Navigation** | **YES** (reused unchanged) | `InventoryPageTabs` renders `Overview`, `Commodity`, `Farmer products`, **`Godowns`** *(active)*, `Transfers`, `Movements`, `Adjustments`. |
| **Page Header** | **YES** | Eyebrow: `INVENTORY MANAGEMENT`, Title: `Godown Management`, Subtitle: `View stock by storage location.` *(drop "and manage transfers" wording until Phase B, or keep neutral subtitle)*. |
| **KPI Card 1: `Total godowns`** | **YES** | Count of non-deleted `stores` for tenant (`Active` + `Inactive`). Hint: `All active` or `{active} active`. |
| **KPI Card 2: `Active godowns`** | **YES** | Count of `stores` where `status = 'Active'`. Hint: `Operating normally` (or `{inactive} inactive`). |
| **KPI Card 3: `Pending transfers`** | **Marked Deferred** | **Deferred — Stock Transfer Phase.** Do **not** render hardcoded numbers (`2` / `1 awaiting approval`). Either omit or display muted label `Deferred` / `Not enabled` *(see Decision D-GM-02)*. |
| **KPI Card 4: `Pending verifications`** | **Marked Deferred / Not configured** | No stock-count verification table exists. Display `Not configured` (never fake `1` or `0`) — or omit until verification module is approved. |
| **3-Column Godown Cards Grid** | **YES** | One card per godown (`stores`):<br>• Title: `store_name`<br>• Subtitle: `{store_type label} · Manager {manager_name}` (`store_code` tooltip/badge)<br>• `COMMODITY STOCK`: sum of `inventory_stock_balances` (`StockDomain.Produce`, `unit = 'kg'`)<br>• `FARMER PRODUCTS`: unit-grouped `inventory_stock_balances` (`StockDomain.Input`) — **never sums incompatible units!** (primary unit + `+N more units` tooltip)<br>• Meta 1: `{N} items · {M} low-stock alert` (or `no alerts`, strictly comparing same-unit reorder levels from `inventory_commodity_settings` & `inventory_farmer_product_settings`)<br>• Meta 2: `Last movement · {DD MMM, HH:mm}` from `inventory_stock_ledger` (`MAX(posted_at_utc)`) |
| **Card Action: `Details`** | **YES** | Navigates to existing `/fpc/stores/:storeId` (`StoreDetailsPage`, requires `store:view`). Zero duplication. |
| **Card Action: `View Stock`** | **YES** | Navigates to `/fpc/inventory/commodity?storeId={storeId}` (or opens store-filtered selector/modal — see Decision D-GM-03). |
| **Card Action: `Transfer`** | **DEFERRED (Phase B)** | **Deferred — Stock Transfer Phase.** Do **not** implement modal or new transfer trigger. Leave disabled/omitted in Phase A (never fake it!). |
| **`Pending godown transfers` Table** | **DEFERRED (Phase B)** | **Deferred — Stock Transfer Phase.** Do **not** render hardcoded sample rows (`TRF-2026-002`, `TRF-2026-001`). Display clean empty/info notice `"Godown transfer approvals are planned for a future phase."` or omit section until Phase B *(see Decision D-GM-02)*. |
| **Footer Caption** | **YES** | `Commodity kg totals and farmer product quantities are shown separately on every godown.` |

---

## 3. Explicitly Excluded Stock Transfer Functionality (Phase B — DEFERRED)

The following items are **strictly excluded** from Phase A tasks, PRs, migrations, and checklists:
- Transfer request creation, editing, approval, and rejection workflow.
- `GodownTransferRequestModal` and `GodownTransferReviewModal` frontend components.
- Transfer approval/rejection/reversal buttons and table rows.
- `inventory_transfer_requests` and `inventory_transfer_request_batches` tables and EF Core migrations.
- New transfer endpoints (`POST /api/v1/inventory/transfer-requests`, `/approve`, `/reject`, `/reverse`, `GET /api/v1/inventory/transfer-requests`).
- `IGodownTransferService`, `IStockTransferDomainHandler`, `ProduceTransferHandler`, `InputBatchTransferHandler`, and `FefoBatchSelector`.
- Input batch allocation, merging, and transfer processing.
- Controlled transfer reversal logic.
- Transfer-specific idempotency keys, payload hashing, and advisory locking.
- Transfer-specific reconciliation service/endpoints (`GET /api/v1/inventory/reconciliation`).
- Any modification to existing `POST /api/v1/inventory/transfers` (Commodity immediate transfer remains **100% untouched**).

---

## 4. Existing Frontend Architecture & Reusable Components (CONFIRMED)

| Asset | Path | Reuse Role in Phase A |
|---|---|---|
| **7-Tab Navigation Bar** | `src/features/inventory/components/InventoryPageTabs.tsx` | Directly reused (`activeKey="godowns"`). Currently routes `godowns` → `/fpc/stores`; repointing to `/fpc/inventory/godowns` preserves `/fpc/stores` untouched under *Partners & Stores* (`D-GM-01`). |
| **Centralized Inventory CSS** | `src/styles/components/inventory.css` | Reuses `.inventory-page`, `.inventory-stat-grid`, `.inventory-insight-grid`, `.inventory-panel`, `.inventory-pill-button.is-soft/.is-solid`, `.inventory-fp-footer__caption`. Add minimal `.inventory-godown-*` classes only. |
| **Store Details Page** | `src/roles/fpc-admin/features/stores/pages/StoreDetailsPage.tsx` (`/fpc/stores/:storeId`) | Reused directly by the **`Details`** button on every godown card. |
| **Commodity & Farmer Products Pages** | `CommodityInventoryPage.tsx`, `InventoryItemsPage.tsx` | Reused by **`View Stock`** (with optional zero-`useEffect` `useSearchParams` initialization for `?storeId=`). |
| **Inventory API & Types** | `inventoryApi.ts`, `inventory.endpoints.ts`, `inventory.types.ts` | Add single read-only `getInventoryGodowns` RTK Query hook on existing `TAG_TYPES.Stock`. |
| **Format Utilities & Hooks** | `inventoryFormat.ts`, `farmerProductFormat.ts` (`formatPrimaryMovementKpi`), `useAppSelector`, `hasAnyPermission` | Reused verbatim — zero duplicate formatters. |
| **Existing Store API** | `src/features/stores/api/storesApi.ts` | Existing `/api/v1/stores` remains untouched. *(Note: `StoreListItemDto` does not carry authoritative live `inventory_stock_balances` kg/unit breakdowns or `lastMovementAtUtc` — it reads legacy `store_inventory_summaries`!)* |

---

## 5. Existing Backend APIs & Services Available for Reuse (CONFIRMED)

| Endpoint / Service | Auth | Current Capability & Limit |
|---|---|---|
| `GET /api/v1/stores` & `GET /api/v1/stores/{id}` (`StoresController`) | `store:view` + `[AllowCrossTenant]` | Returns `StoreListItemDto` (`storeName`, `storeCode`, `storeType`, `managerName`, `status`, `addressLine`, `district`, `state`, `capacityValue`, `capacityUnit`). Reads `store_inventory_summaries` (`TotalSkus`, `LowStockCount`) — **NOT** authoritative `inventory_stock_balances` or `inventory_stock_ledger`. |
| `GET /api/v1/inventory/overview` (`InventoryController`) | `inventory:view` + `[AllowCrossTenant]` | Already returns `totalGodowns`, `activeGodowns`, and basic `godownDistribution[]` (`storeId`, `storeName`, `commodityQuantity`, `farmerProductQuantity`, `farmerProductUnit`). **Missing:** `managerName`, `storeType`, `storeCode`, `status`, `itemCount`, `lowStockAlertCount`, `lastMovementAtUtc`, and unit-separated `farmerProductsByUnit[]` (currently sums mixed Input units on line 395!). |
| `ExecuteWithTenantRlsAsync` (`InventoryService.cs`) | Internal helper | PgBouncer-safe raw ADO.NET wrapper using `SET LOCAL` inside a short transaction for `app.current_fpc_id` / `app.is_tsf_admin`. Directly reused! |
| `POST /api/v1/inventory/transfers` (`InventoryController`) | `inventory:update` | Existing immediate Produce transfer — **kept 100% untouched**. |
| `GET /api/v1/inventory/movements` (`InventoryController`) | `inventory:view` + `[AllowCrossTenant]` | Existing ledger history (filters by `storeId`). |

---

## 6. Required Frontend Components & Page Structure (PROPOSED — Phase A)

```text
src/features/inventory/
├── pages/
│   └── GodownManagementPage.tsx          (New — /fpc/inventory/godowns; zero useEffect; read-only)
└── components/
    └── godowns/
        ├── GodownKpiGrid.tsx             (New — 4 cards: Total, Active, Pending transfers [Deferred], Pending verifications [Not configured])
        └── GodownCardGrid.tsx            (New — 3-col cards: Commodity kg, unit-aware Farmer Products, item/alert count, last movement, Details & View Stock buttons)
```

### Frontend Engineering Rules
- **Zero `useEffect`**: RTK Query fetches data; `useMemo` derives display labels; button clicks navigate synchronously.
- **No unnecessary state**: Optional single `storeStatusFilter` (`'' | 'Active' | 'Inactive'`) only if needed — no scattered `useState`.
- **Unit safety:** Reuse `formatPrimaryMovementKpi` so `FARMER PRODUCTS` on every godown card shows primary unit + `+N more units` with full hover breakdown tooltip (**never sums incompatible units**).
- **No fake transfer UI:** Do not hardcode sample transfer rows, fake KPI counts, or dead `Transfer` buttons.
- **Centralized styles:** Reuse existing `inventory.css` classes and add only minimal `.inventory-godown-*` rules.

---

## 7. Required Backend Changes (PROPOSED — Phase A, Read-Only Only)

Because `GET /api/v1/stores` reads `store_inventory_summaries` (not authoritative stock) and `GET /api/v1/inventory/overview` sums mixed Input units and omits manager/type/alerts/last-movement metadata, **exactly ONE small read-only endpoint** is justified for Phase A:

### `GET /api/v1/inventory/godowns`
- **Auth:** `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]` (`TsfAdmin` read-only; `fpcId` ignored for `FpcAdmin`).
- **Query:** `fpcId?: guid`, `status?: 'Active' | 'Inactive'`
- **Implementation:** New small partial file `Fpc.Infrastructure/Features/Inventory/InventoryService.Godowns.cs` executing a single-pass parameterized SQL CTE via **`ExecuteWithTenantRlsAsync`** across existing tables (`stores`, `inventory_stock_balances`, `inventory_stock_ledger`, `inventory_commodity_settings`, `inventory_farmer_product_settings`) — zero N+1 queries.
- **Response (`ApiResponse<InventoryGodownsDto>`):**
```json
{
  "data": {
    "summary": {
      "totalGodowns": 4,
      "activeGodowns": 2,
      "inactiveGodowns": 2
    },
    "godowns": [
      {
        "storeId": "0195...",
        "storeName": "Testing Store",
        "storeCode": "STR 003",
        "storeType": "Warehouse",
        "managerName": "Ravi Kumar",
        "status": "Active",
        "commodityQuantityKg": 662.0,
        "farmerProductsByUnit": [
          { "unit": "kg", "quantity": 225.0 },
          { "unit": "bag", "quantity": 120.0 },
          { "unit": "litre", "quantity": 0.986 }
        ],
        "itemCount": 7,
        "lowStockAlertCount": 0,
        "reorderConfiguredItemCount": 0,
        "lastMovementAtUtc": "2026-12-22T06:10:00Z"
      }
    ]
  }
}
```
- **Low-stock alert accuracy:** Compares `(on_hand - reserved)` strictly against same-unit reorder thresholds (`inventory_commodity_settings.reorder_level_kg` for Produce `kg`; `inventory_farmer_product_settings.reorder_level` for Input unit). Reports `reorderConfiguredItemCount` so UI shows `alerts not configured` when `0` rather than falsely claiming `no alerts`.
- **Auth audit update:** Increment `AuthorizationIntentAuditTests.cs` by `+1` (`TotalEndpoints: 249`, `PermissionCount: 222`, `Undeclared: 0`).
- **Existing APIs untouched:** `GET /api/v1/inventory/overview`, `commodities`, `farmer-products`, `items`, `movements`, `POST /transfers`, and all `StoresController` endpoints remain **100% unchanged**.

---

## 8. Database Changes (Phase A)

> **ZERO database tables, columns, indexes, constraints, or EF Core migrations are required for Phase A.**

All required data already lives in existing, forced-RLS tables:
- `public.stores` (`rls_enabled = t`, `rls_forced = t`)
- `public.inventory_stock_balances` (`t / t`)
- `public.inventory_stock_ledger` (`t / t`)
- `public.inventory_commodity_settings` (`t / t`)
- `public.inventory_farmer_product_settings` (`t / t`)

*(Existing WIP tables `inventory_items`, `inventory_item_stocks`, `inventory_movements` remain untouched and unused.)*

---

## 9. Permissions & Tenant-Isolation Requirements (Phase A)

- Route `/fpc/inventory/godowns` guarded by `<PermissionGuard requiredPermissions={['inventory:view']}>`.
- Endpoint `GET /api/v1/inventory/godowns` guarded by `[RequirePermission(Permissions.Inventory.View)]` + `[AllowCrossTenant]` (`TsfAdmin` read-only).
- `ResolveScopeFpcIdForRead(fpcId)` ignores `fpcId` for `FpcAdmin` (strictly scoped to active tenant).
- Raw SQL executes exclusively inside **`ExecuteWithTenantRlsAsync`** (`SET LOCAL` for `app.current_fpc_id` / `app.is_tsf_admin` — PgBouncer-safe).
- **`Details`** button visibility respects `useHasPermission('store:view')`.
- Zero PII exposed (business/manager display name only — no mobile, email, address, bank, or Aadhaar).
- Zero write endpoints added in Phase A.

---

## 10. Testing and Regression Strategy (Phase A)

- **Backend xUnit (`InventoryServiceTests.cs`):**
  - Accurate `totalGodowns`, `activeGodowns`, `inactiveGodowns`.
  - `commodityQuantityKg` separated strictly from `farmerProductsByUnit[]` (zero cross-unit summation!).
  - `itemCount`, `lastMovementAtUtc`, and same-unit `lowStockAlertCount` (`reorderConfiguredItemCount`).
  - Cross-tenant isolation: FPC A never sees FPC B's godowns or stock.
  - `TsfAdmin` read-only cross-tenant read works; `FpcAdmin` passing another `fpcId` still sees only own FPC.
  - `AuthorizationIntentAuditTests` passes (`249` / `222` / `0`).
  - `EXPLAIN (ANALYZE, BUFFERS)` confirms fast index-friendly execution on `fpc_management_dev`.
- **Frontend Vitest (`InventoryModule.test.tsx`):**
  - Renders 7 global tabs (`Godowns` active), header, 4 KPI cards (`Pending transfers` & `Pending verifications` honestly shown as Deferred / Not configured — zero hardcoded counts), 3-col godown cards, separate Commodity kg / Farmer Product unit tooltip, `Details` → `/fpc/stores/:storeId`, `View Stock` navigation, loading/empty/error states, zero `useEffect`.
- **Regression Checks:**
  - Inventory Overview (`/fpc/inventory`), Commodity Inventory (`/fpc/inventory/commodity`), Farmer Products Inventory (`/fpc/inventory/farmer-products`), Store Management (`/fpc/stores`), Store Details (`/fpc/stores/:storeId`), immediate `POST /api/v1/inventory/transfers`, Goods Receipt (Flow 03), Farmer Purchase (Flow 04).
- **Live Browser Verification:** Verify `/fpc/inventory/godowns` against local `Fpc.Api` + `fpc_management_dev`, confirm zero console/network errors, inspect real store cards (`Testing Store`, etc.).

---

## 11. Implementation Phases & Acceptance Criteria (Phase A Only)

### Phase A Steps
1. Confirm `D-GM-01`–`D-GM-03` (Section 13) + explicit implementation approval.
2. Backend: Add `InventoryGodownsDto` & `GetGodownsAsync` in `InventoryService.Godowns.cs` (using `ExecuteWithTenantRlsAsync`), expose `GET /api/v1/inventory/godowns`, update `AuthorizationIntentAuditTests.cs`.
3. Backend Verification: Add xUnit tests, run `dotnet test`, run `EXPLAIN ANALYZE` on `fpc_management_dev`.
4. Frontend: Update `inventory.endpoints.ts`, `inventory.types.ts`, `inventoryApi.ts`, `inventory.css`; create `GodownKpiGrid.tsx`, `GodownCardGrid.tsx`, `GodownManagementPage.tsx`; register `/fpc/inventory/godowns`; update `godowns` pill handler (and optional `?storeId=` init on Commodity/Farmer Products).
5. Frontend Verification: Add Vitest tests, run ESLint, `npm run build`, and Vitest.
6. Live Browser E2E Verification & Delivery Report.

### Phase A Acceptance Criteria
- [ ] `/fpc/inventory/godowns` renders cleanly with 7 global tabs (`Godowns` active), header, KPI cards, 3-col godown cards, `Details` & `View Stock` actions, and footer caption.
- [ ] Zero Stock Transfer workflow, modals, tables, migrations, or new write APIs introduced.
- [ ] Zero hardcoded sample counts or transfer rows (deferred elements clearly labeled or omitted per `D-GM-02`).
- [ ] Zero cross-unit summation in SQL, DTO, or UI (`farmerProductsByUnit[]` preserves every unit).
- [ ] All raw SQL runs through `ExecuteWithTenantRlsAsync`; forced RLS and tenant isolation verified.
- [ ] Zero database migrations created or applied in Phase A.
- [ ] Zero regressions on Overview, Commodity, Farmer Products, `/fpc/stores`, immediate `POST /transfers`, Goods Receipt, and Farmer Purchase.
- [ ] Zero unnecessary `useEffect`; centralized `inventory.css`; all uncommitted work preserved; zero production changes.
- [ ] `dotnet build`, `dotnet test`, ESLint, Vitest, `npm run build`, and live browser check all pass.

---

## 12. Deferred Architecture Decisions — Future Stock Transfer Implementation (Phase B)

> **DEFERRED — DO NOT IMPLEMENT IN PHASE A.**  
> All five architectural concerns below are preserved as **mandatory preconditions** before Phase B (Stock Transfer) implementation may begin. Detailed design context remains preserved in [Godown-Management-Permanent-Architecture-and-Implementation-Plan.md](./Godown-Management-Permanent-Architecture-and-Implementation-Plan.md).

### 12.1 Paddy Legacy Stock Discrepancy (25 kg Gap — CONFIRMED Live)
- **Observed Fact:** In `fpc_management_dev`, `Paddy` (`INP-2026-0002`) has **`225 kg`** on hand in `inventory_stock_balances` vs **`200 kg`** across its 3 active `store_input_batches` (`99 + 1 + 100 kg`) — a **`25 kg` pre-batch legacy gap**.
- **Phase B Must Resolve:**
  1. How existing non-batch legacy stock is represented (e.g., explicit `"UNBATCHED_LEGACY"` tracking bucket vs quarantined unallocated balance — **never** fabricating fake GRN batches automatically!).
  2. How legacy stock is identified and traced back to historical ledger rows (`SIB-*` / manual seed vs `GRN-*`).
  3. How authorized FPC administrators reconcile discrepancies through an audited, approval-gated adjustment workflow.
  4. How reconciliation preserves original stock, ledger, and accounting history (append-only compensating entries).
  5. How unauthorized stock creation, deletion, or silent balance mutation is blocked.
  6. Whether legacy non-batch stock can be transferred before reconciliation.

### 12.2 Reversal After Onward Movement
- **Problem:** Simply rejecting every reversal once stock moves onward (`A → B → C`) or is partially consumed is not a complete long-term enterprise policy.
- **Phase B Must Resolve:**
  1. Full original-transfer lineage graph (`A → B`, `B → C`, `B → Farmer`).
  2. Policy evaluation for full vs partial reversal across chained transfers and partial consumption.
  3. Compensating-movement semantics without mutating historical ledger rows.
  4. Behavior when original destination `B` lacks sufficient stock (blocked vs linked-chain reversal request).
  5. Complete auditability preserving original request, onward movement, and compensating reversal links.

### 12.3 Actual Database Lock Ordering
- **Confirmed Lock Namespaces Inspected:**
  - `GoodsReceiptService` (uses product/PO/store-batch locks)
  - `FarmerPurchaseService` (uses `InputStockAllocationHelper.AcquireStoreBatchLocksAsync` + `StockPostingService` locks)
  - `StockPostingService.PostTransferAsync` (`SharedEngineServices.cs:330–334` — sorted `stock:{fpcId}:{storeId}:{domain}:{itemRefId}`)
  - `InputStockAllocationHelper.cs:52–71` (`store-batch:{fpcId}:{storeId}:{productId}`)
- **Phase B Must Resolve:** Before writing transfer code, audit the **exact live line-by-line lock acquisition order** across all 4 services (not just the documented target order!) to mathematically prove zero AB-BA lock inversions or deadlocks between concurrent Goods Receipts, Farmer Purchases, Commodity Transfers, and Input Godown Transfers.

### 12.4 Exact Cost Rounding and Valuation Conservation
- **Problem:** Existing `GoodsReceiptService.cs` rounds weighted-average unit costs to 4 decimal places (`MidpointRounding.AwayFromZero`). Over repeated partial transfers and merges, small sub-paise residuals (`±₹0.01`) can accumulate.
- **Phase B Must Resolve:**
  1. Canonical cost precision (`numeric(18,4)` vs `numeric(18,6)`) and rounding mode.
  2. Exact weighted-average calculation formula when merging compatible batches.
  3. **Where rounding residuals are recorded** (dedicated residual column/lot value tracking vs FIFO lot-level cost conservation with zero re-averaging!).
  4. Proof of exact source-to-destination valuation conservation across chained transfers and reversals (**zero unexplained `₹0.01` drift**).
  5. Strict separation of valued vs `NULL`-cost legacy batches.

### 12.5 Permanent Batch Lineage
- **Phase B Must Resolve:** A normalized, append-only lineage model (`store_input_batch_lineage` / `inventory_transfer_request_batches` DAG) supporting:
  - Multiple transfers from the same original receipt batch.
  - Partial batch transfers across multiple godowns.
  - Multi-hop onward transfers (`A → B → C → D`).
  - Multiple permitted reversals (full or partial).
  - Immutable preservation of original receipt identity (`batch_number`, `supplier_id`, `manufacturing_date`, `expiry_date`, `original_unit_cost`, original GRN reference) from receipt to final sale/write-off — with zero mutation or deletion of historical ledger rows.

### Additional Deferred Items (Phase B)
- `inventory_transfer_requests` & lineage tables, EF Core migration, forced RLS.
- `IStockTransferDomainHandler` (`ProduceTransferHandler`, `InputBatchTransferHandler`), `FefoBatchSelector`, `GodownTransferService`, `InventoryReconciliationService`.
- Transfer request/approve/reject/reverse APIs, idempotency hashing, `Pending godown transfers` UI table, `Transfer` card button, request & review modals.
- Self-approval policy (`DEC-G01`), expired batch transfer policy (`DEC-G02`), partial reversal policy (`DEC-G04`).
- Physical stock-count verification workflow (`Pending verifications` KPI).

---

## 13. Risks, Assumptions & Decisions Still Requiring Approval (Phase A)

### Risks & Assumptions (Phase A)
- **Risk — Legacy `store_inventory_summaries` drift:** `GET /api/v1/stores` reads `store_inventory_summaries`, NOT `inventory_stock_balances`. Phase A avoids this completely by adding the single read-only `GET /api/v1/inventory/godowns` endpoint reading authoritative `inventory_stock_balances` & `inventory_stock_ledger` via `ExecuteWithTenantRlsAsync`.
- **Risk — Unconfigured reorder levels:** In local `fpc_management_dev`, most products have `reorder_level = NULL`. Displaying `reorderConfiguredItemCount` prevents falsely showing `"no alerts"` when thresholds aren't set yet.
- **Assumption:** All existing uncommitted Inventory work and applied migrations remain untouched.

### Decisions Still Requiring Approval Before Coding Phase A
| ID | Question | Recommended Default |
|---|---|---|
| **D-GM-01** | Repoint the global **`Godowns`** pill in `InventoryPageTabs` from `/fpc/stores` to `/fpc/inventory/godowns` (keeping `/fpc/stores` intact under *Partners & Stores*)? | **Yes.** |
| **D-GM-02** | For the deferred screenshot elements (`Pending transfers` KPI, `Transfer` card button, `Pending godown transfers` table): **hide/omit** them cleanly until Phase B, OR show **muted `"Deferred — Stock Transfer Phase"` placeholders**? | **Omit `Transfer` button; show `Not enabled (Phase B)` on `Pending transfers` KPI and a clean subtle notice in place of the table** (keeps layout balanced with zero fake data). |
| **D-GM-03** | **`View Stock` button destination:** Navigate to `/fpc/inventory/commodity?storeId={storeId}` (adding zero-`useEffect` `useSearchParams` initialization to `CommodityInventoryPage` & `InventoryItemsPage`), OR stay on a compact read-only stock breakdown modal? | Navigate to `/fpc/inventory/commodity?storeId={storeId}` (reuses existing full register pages). |
