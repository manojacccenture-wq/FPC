# Stock Transfer Module — Permanent Architecture & Implementation Plan (Final Review)

> **Document Status:** Final Architecture Review — **PLANNING & DOCUMENTATION ONLY (Awaiting Explicit Approval)**  
> **Prepared Date:** 2026-12-22  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Local Database Inspected (Read-Only):** PostgreSQL `fpc_management_dev` (`localhost:5432`)  
> **Reference Screenshot:** `media_1797935695215_a6dcfbef.jpg` (**Stock Transfers** register)  
> **Historical Plans Preserved Unchanged:**
> - `Godown-Management-Updated-Implementation-Plan.md`
> - `Godown-Management-Permanent-Architecture-and-Implementation-Plan.md`
> - `Godown-Management-Implementation-Plan-Stock-Transfer-Deferred.md`

> [!IMPORTANT]
> **Strict Protection Compliance:** Zero frontend source files, backend source files, routes, sidebar items, APIs, permissions, EF Core migrations, database records, schemas, packages, or production resources were modified. Every finding labeled **CONFIRMED** or **OBSERVED DB FACT** was verified directly from live source code and read-only PostgreSQL queries on 2026-12-22.

### Evidence Classification Legend
- **CONFIRMED** — Directly verified in live source code (exact file & line cited).
- **OBSERVED DB FACT** — Directly queried read-only from local `fpc_management_dev` on 2026-12-22.
- **PROPOSED** — Permanent target architecture awaiting explicit approval.
- **ASSUMPTION** — Explicit premise stated for review.
- **UNRESOLVED DECISION** — Business/policy choice requiring owner approval before coding.

---

## 1. Executive Summary

This document delivers a **permanent, enterprise-grade Stock Transfer architecture** for the FPC application supporting both **Produce / Commodity (`kg`)** and **Input / Farmer Product (batch- and cost-lot-tracked)** transfers. It specifically resolves the three critical review concerns from the previous draft while preserving all five previously identified architectural safeguards:

1. **Maker-Checker Security & Single-Admin Policy (§4–§5):** Introduces dedicated `inventory:approve` permission (decoupled from `inventory:update`), an immutable `inventory_transfer_status_history` audit table, explicit actor snapshots, and a controlled, audited single-administrator exception that **never** silently bypasses maker-checker when ≥ 2 approvers exist (directly addressing the **OBSERVED DB FACT** that 17 of 18 FPCs with admins in `fpc_management_dev` have `fpc_admin_count = 1`).
2. **Permanent Multi-Hop Batch Lineage & Compensation (§8–§9):** Replaces the simple 1-to-1 source/destination mapping with an **append-only lot lineage DAG (`inventory_lot_lineage_edges`)** plus immutable `root_lot_id`, enabling exact traceability across `A → B → C → D`, partial allocations, farmer issues, partial reversals of remaining destination stock, and linked compensating transfers — never fabricating stock or mutating ledger rows.
3. **Exact Valuation Conservation (§10):** Replaces 4-decimal weighted-average merging with **Lot-Preserving Cost Layers (`Strategy B`) + Independent Exact `numeric(18,2)` Value Ledger with Remainder Absorption (`Strategy C`)**. Guarantees **exact `₹0.00` conservation** on full transfers, uneven splits, multi-hop transfers, partial reversals, and repeated cycles — zero unexplained `±₹0.01` drift.
4. **AB-BA Deadlock Bug Caught & Fixed (§12):** Live source inspection proved that `GoodsReceiptService` and `FarmerPurchaseService` lock **`stock-input` → `store-batch` → `stock`**, whereas the prior draft proposed `stock` → `store-batch` (inverted!). The corrected canonical lock order eliminates AB-BA deadlocks across all stock-mutating workflows.
5. **UI & Navigation Preservation (§16):** Mirrors the existing **Farmer module** architecture (`FarmersPage`, `FarmersTableCard`, `useFarmerDeletionActions`, `farmersApi`, `FarmersController`), matches the attached **Stock Transfers** screenshot inside `<main>`, integrates into the **existing left sidebar (`Inventory → Transfers`)**, and excludes both the duplicate global top header and the horizontal seven-pill bar.

---

## 2. Current Architecture & Verified Findings

### 2.1 Confirmed Existing Source Implementation

| Component | Exact Location | Confirmed Behavior | Identified Gap / Risk |
|---|---|---|---|
| **Transfer posting engine** | `SharedEngineServices.cs:302–449` | Sorted `stock:{fpcId}:{storeId}:{domain}:{itemRefId}` advisory locks; idempotency check; `ProtectReservedStock`; atomic source debit + dest credit + 2 immutable ledger rows (`Outward`/`Inward`). | Does **not** touch `store_input_batches` or `store_input_batch_ledger`; no `Draft`/`Pending`/approval/reversal lifecycle. |
| **GRN batch merge & cost** | `GoodsReceiptService.cs:365, 394–480, 576` | Locks `receipt-idem` → `po-lifecycle` → `stock-input` → `store-batch` → `stock`. Merges batches on `(input_product_id, unit, batch_number, expiry_date)` using 4dp weighted average (`MidpointRounding.AwayFromZero`). | **CONFIRMED BUG (lines 448 & 473):** `storeBatch.OriginalUnitCost ??= Math.Round(slice.UnitCost, 4, AwayFromZero)` silently copies a new slice's cost onto pre-existing `NULL`-cost legacy stock. Also no exact `remaining_value` column, so repeated merges drift. |
| **Farmer purchase FEFO** | `FarmerPurchaseService.Workflows.cs:125, 201–202, 210–256, 464` | Locks `farmer-purchase-create-idem` → `stock-input` → `store-batch` → `ledger` → `stock`. Excludes expired batches (`ExpiryDate == null \|\| ExpiryDate >= today`); orders null expiry last; caps available at `MIN(batchSum, balanceCap)`. | Inline FEFO logic not yet extracted as a shared selector helper. |
| **Batch lock helper** | `InputStockAllocationHelper.cs:15–71` | `AcquireSortedProductLocksAsync` (`stock-input:{fpcId}:{productId}`) and `AcquireStoreBatchLocksAsync` (`store-batch:{fpcId}:{storeId}:{productId}`). | Separate lock namespace from `StockPostingService`; callers **must** follow GRN/FP order (`stock-input` → `store-batch` → `stock`). |
| **Immediate Produce transfer API** | `InventoryService.cs:1392–1449` | `POST /api/v1/inventory/transfers` (`ReferenceType = "MANUAL_TRANSFER"`, Produce `kg` only, `ProtectReservedStock = true`). | Preserved unchanged for backward compatibility with Commodity Inventory. |
| **Permissions & roles** | `Permissions.cs:88–94`; `DbInitializer.cs:32, 79–82` | `Permissions.Inventory` defines only `View`, `Create`, `Update`, `Delete`. `FpcAdmin` gets all four; read roles get `View`. | **No `inventory:approve` permission exists today.** |
| **Farmer module reference** | `FarmersPage.tsx`, `FarmersTableCard.tsx`, `useFarmerDeletionActions.ts`, `farmersApi.ts`, `FarmersController.cs` | Thin container page, consolidated `filters` object, `usePaginationState`, `useDebouncedValue(300)`, `GlobalLoadingOverlay`, shared `Card`/`Input`/`Select`/`Table`/`Badge`/`Pagination`, cohesive mutation hook, thin permission-gated controller. | Direct reusable blueprint for Stock Transfers. |
| **RLS ADO.NET helper** | `InventoryService.cs` / `.Godowns.cs` | `ExecuteWithTenantRlsAsync` wraps raw SQL in a short transaction with PgBouncer-safe `SET LOCAL`. | Must be reused for any raw SQL reads on new transfer tables. |

### 2.2 Observed Local Database Facts (`fpc_management_dev`, Read-Only)

1. **Column precisions & nullability (`information_schema.columns`):**
   - All quantity columns across `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches`, and `store_input_batch_ledger` are **`numeric(18,3) NOT NULL`**.
   - `store_input_batches.original_unit_cost` is **`numeric(18,4) NULL`**.
   - **No** `remaining_value` / `original_value` monetary column currently exists on `store_input_batches`.
2. **Existing DB check constraint (`FarmerPurchaseSupportConfigurations.cs:56–62`):**
   - `ck_store_input_batches_balance`: `received_quantity >= 0 AND issued_quantity >= 0 AND returned_saleable_quantity >= 0 AND remaining_quantity >= 0 AND remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity`.
   - `ck_store_input_batches_batch_non_empty`: `length(trim(batch_number)) > 0`.
3. **Forced PostgreSQL RLS verified live (`rowsecurity = t` AND `force_rls = t` on all 7 tables):**
   - `stores`, `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches`, `store_input_batch_ledger`, `inventory_commodity_settings`, `inventory_farmer_product_settings`.
4. **Active `FpcAdmin` counts per FPC (critical for Maker-Checker policy!):**
   - Out of **18** non-deleted FPCs: **17 FPCs have `fpc_admin_count = 1` (`total_members = 1`)**; `1` FPC (`Sahyadri Agro Producer Company Limited`) has `fpc_admin_count = 0` (`total_members = 3`).
5. **Live Input stock balance vs batch pool (`StockDomain.Input`):**

| SKU | Product | Unit | `on_hand_quantity` | `batch_pool_remaining` | Active Batches | Valued Batches | Discrepancy |
|---|---|---|---:|---:|---:|---:|---|
| `INP-2026-0002` | **Paddy** | `kg` | **225.000** | **200.000** | 3 | 0 | **+25.000 kg legacy gap** |
| `INP-2026-0007` | Coconut V1 | `bag` | 120.000 | 120.000 | 2 | 0 | Balanced |
| `INP-2026-0008` | Neemo Pesticide | `litre` | 0.986 | 0.986 | 1 | 0 | Balanced |
| `INP-CONC-01a288fcaae` | Hybrid Seed Concurrency | `kg` | 6.000 | 6.000 | 1 | 0 | Balanced |

> **Observed fact:** All 7 live Input batches currently have `original_unit_cost IS NULL` (`valued_batch_count = 0`), reinforcing that `NULL`-cost separation must be strictly preserved so legacy stock never acquires fabricated values.

---

## 3. Complete Stock Transfer Lifecycle (PROPOSED)

Matches all statuses visible in the attached screenshot (`Draft`, `Pending approval`, `Completed`, `Cancelled`) plus enterprise governance states (`Rejected`, `PartiallyReversed`, `Reversed`):

```mermaid
stateDiagram-v2
    [*] --> Draft: Save Draft
    [*] --> Pending: Create & Submit
    Draft --> Draft: Edit Draft (Continue)
    Draft --> Pending: Submit for Approval
    Draft --> Cancelled: Cancel (reason required)
    Pending --> Completed: Approve (posts stock atomically)
    Pending --> Rejected: Reject (reason required)
    Pending --> Cancelled: Cancel (reason required)
    Completed --> PartiallyReversed: Partial Reversal (eligible dest stock only)
    Completed --> Reversed: Full Reversal (100% dest stock intact)
    PartiallyReversed --> PartiallyReversed: Further Partial Reversal
    PartiallyReversed --> Reversed: Remainder Reversed
    Rejected --> [*]
    Cancelled --> [*]
    Reversed --> [*]
```

| State | UI Label | Row Action | Stock Changed? | Terminal? |
|---|---|---|---|---|
| `Draft` | `Draft` | `Continue` | **No** | No |
| `Pending` | `Pending approval` | `Review` | **No** | No |
| `Completed` | `Completed` | `View` *(+ `Reverse` if authorized)* | **Yes** (once, atomic) | No (reversal allowed) |
| `PartiallyReversed` | `Partially reversed` | `View` *(+ `Reverse remaining` if eligible)* | Yes (net reduced) | No |
| `Reversed` | `Reversed` | `View` | Compensated back | **Yes** |
| `Rejected` | `Rejected` | `View` | **No** | **Yes** |
| `Cancelled` | `Cancelled` | `View` | **No** | **Yes** |

---

## 4. Maker-Checker Authorization Model (PROPOSED)

### 4.1 Role & Permission Matrix

Add **exactly one** new permission — **no redundant permissions**:
- `Permissions.Inventory.Approve = "inventory:approve"` (classified as a mutation permission in `Permissions.IsMutationPermission`, seeded to `FpcAdmin` in `DbInitializer`, **NOT** granted automatically to ordinary `inventory:create` / `inventory:update` roles).

| Action | Required Permission | Allowed From Status | Additional Service Checks |
|---|---|---|---|
| View register / detail / lineage / reconciliation | `inventory:view` | Any | Tenant-scoped (`TsfAdmin` read-only with `[AllowCrossTenant]`). |
| Create / Save Draft | `inventory:create` | New | Active FPC tenant only (`TsfAdmin` → `403`). |
| Edit Draft (`Continue`) | `inventory:update` | `Draft` | Creator or authorized updater in same FPC. |
| Submit (`Draft → Pending` or direct Submit) | `inventory:create` (new) or `inventory:update` (draft) | `Draft` / New | Validates stores, unit, non-zero qty, preliminary availability warning. |
| **Approve (`Pending → Completed`)** | **`inventory:approve`** | `Pending` | **Maker-checker policy (§5) enforced inside transaction!** |
| **Reject (`Pending → Rejected`)** | **`inventory:approve`** | `Pending` | Mandatory reason (min 5 chars); maker-checker applies if ≥ 2 approvers. |
| Cancel (`Draft`/`Pending → Cancelled`) | `inventory:update` (creator) or `inventory:approve` | `Draft`, `Pending` | Mandatory reason; never alters stock. |
| **Reverse (`Completed`/`PartiallyReversed → ...`)** | **`inventory:approve`** | `Completed`, `PartiallyReversed` | Mandatory reason; **requires eligible destination stock & lot checks (§9)**. |

> **Why keep `inventory:approve` distinct from `inventory:update`?** Clerks/storekeepers can draft and submit transfers using `inventory:create` + `inventory:update` without gaining posting/approval authority.

---

## 5. Approval & Single-Administrator Policy (PROPOSED)

### Evaluation of Alternatives
| Option | Security | Usability for 1-Admin FPCs | Verdict |
|---|---|---|---|
| 1. Strict `approver != creator` always | Highest | **Deadlocks 17 of 18 real dev FPCs** | Unusable alone |
| 2. Silent self-approval bypass | Weak (hides lack of segregation) | Easy | Rejected |
| 3. **Strict Maker-Checker Default + Controlled Single-Approver Exception** | High | Operational for 1-admin FPCs with full auditability | **RECOMMENDED** |
| 4. Configurable value/qty threshold | Medium | Complex to maintain before cost data is populated (currently 0 valued batches) | Defer as optional future extension |

### Recommended Permanent Policy (`fpc_inventory_transfer_policies`)
Per-FPC configuration table (`require_independent_approver = true` by default; `allow_single_admin_self_approval` boolean, default **`false`** until explicitly enabled by FPC governance / TSF onboarding config — or see **Unresolved Decision U-01**).

| Scenario | Exact System Behavior | Audit Outcome |
|---|---|---|
| **A — Multiple approvers (A creates/submits, B approves)** | `B != A` and `B` has `inventory:approve` → **HTTP `200 Completed`**. Stock posted atomically. | `reviewed_by = B`, `is_self_approved = false`. |
| **B — Single-admin FPC (only 1 active member has `inventory:approve`)** | Checked live inside transaction (`activeApproverCount == 1`). If `allow_single_admin_self_approval == true`: **requires explicit `selfApprovalJustification` (≥ 20 chars)** → **HTTP `200 Completed`**. If `false`: **HTTP `409 SINGLE_ADMIN_APPROVAL_POLICY_REQUIRED`**. | `is_self_approved = true`, `eligible_approver_count_snapshot = 1`, `self_approval_justification`, immutable `AuditLog` (`StockTransferSelfApproved`). |
| **C — Same-user approval when ≥ 2 approvers exist** | **ALWAYS BLOCKED — HTTP `409 MAKER_CHECKER_VIOLATION`** (`"The creator or submitter cannot approve their own transfer when another authorized approver exists."`). Automatically activates the moment a 2nd approver is assigned! | Failed attempt logged (`SecurityEvent` / warning log with correlation ID). |
| **D — User with `inventory:view` or `inventory:update` (no `inventory:approve`)** | **BLOCKED — HTTP `403 FORBIDDEN`** by `[RequirePermission(Permissions.Inventory.Approve)]`. | Standard authorization denial audit. |
| **E — `TsfAdmin` / cross-tenant admin** | `GET` → `200 OK` (read-only); **ALL writes (`POST`/`PUT`/`Approve`/`Reject`/`Cancel`/`Reverse`) → HTTP `403 FORBIDDEN`** (no `[AllowCrossTenant]` + service guard). | Denied before transaction begins. |

### Immutable Actor Tracking & History
- On `inventory_transfer_requests`: separate non-overwritten columns for `created_by_*`, `last_edited_by_*`, `submitted_by_*`, `reviewed_by_*`, `cancelled_by_*`, `reversed_by_*` (each with `user_id`, `name_snapshot`, `at_utc`).
- On **`inventory_transfer_status_history` (append-only, never updated/deleted)**: `id`, `fpc_id`, `transfer_request_id`, `from_status`, `to_status`, `action` (`SaveDraft`, `EditDraft`, `Submit`, `Approve`, `Reject`, `Cancel`, `PartialReverse`, `FullReverse`), `actor_user_id`, `actor_name_snapshot`, `reason`, `is_self_approved`, `self_approval_justification`, `eligible_approver_count_snapshot`, `created_at_utc`.

---

## 6. Produce Transfer Architecture (`StockDomain.Produce`)

- `ProduceTransferHandler : IStockTransferDomainHandler` enforces `unit == "kg"` and validates commodity belongs to FPC's produce catalog.
- Executes inside `GodownTransferService`'s active DB transaction.
- Delegates balance debit/credit + dual ledger rows (`Outward`/`Inward`) directly to existing **`IStockPostingService.PostTransferAsync`** (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = request.Id`, `ReferenceNumber = request.ReferenceNumber`, `ProtectReservedStock = true`).
- **Existing `POST /api/v1/inventory/transfers`** (`ReferenceType = "MANUAL_TRANSFER"`) remains **100% intact and untouched** for Commodity Inventory backward compatibility.
- Daily external Stock IN/OUT KPIs in `InventoryOverview` and `FarmerProducts` exclude **both** `'MANUAL_TRANSFER'` and `'GODOWN_TRANSFER'` so internal transfers never inflate purchase/sale totals.

---

## 7. Input Batch Transfer Architecture (`StockDomain.Input`)

`InputBatchTransferHandler : IStockTransferDomainHandler`:
1. **No fake purchases / GRNs:** Internal destination batches always set `SourceGoodsReceiptId = null`, `SourceGoodsReceiptLineId = null`, `SourceGoodsReceiptLineBatchId = null`.
2. **Preconditions (inside transaction under locks §12):**
   - `(balance.on_hand - balance.reserved) >= Q`.
   - Load source `store_input_batches` matching `(fpc_id, from_store_id, input_product_id, lower(btrim(unit)) == U, is_active = true, is_deleted = false, remaining_quantity > 0)`.
   - Default exclude expired batches (`ExpiryDate == null || ExpiryDate >= todayIst`) via shared **`FefoBatchSelector`** (`ExpiryDate == null ? 1 : 0`, `ExpiryDate ASC`, `CreatedAtUtc ASC`, `BatchNumber ASC`, `Id ASC`). Optional `includeExpired` override governed by **Unresolved Decision U-02**.
   - Require `SUM(eligibleBatches.RemainingQuantity) >= Q`; otherwise throw **`409 BATCH_POOL_SHORTFALL`** with exact `balanceAvailable` vs `eligibleBatchPool` breakdown (protects against the live `Paddy` 25 kg gap!).
3. **Allocation:** Automatic FEFO (default) or validated Manual batch selection (**Unresolved Decision U-03**).
4. **Atomic Posting (all 6 tables in 1 transaction):**
   - Debit source `store_input_batches` (`IssuedQuantity += q`, `RemainingQuantity -= q`, `RemainingValue -= sliceValue` if valued).
   - Append `Outward` row to `store_input_batch_ledger`.
   - Find or create cost-identical destination `store_input_batches` (§10.2) (`ReceivedQuantity += q`, `RemainingQuantity += q`, `OriginalValue += sliceValue`, `RemainingValue += sliceValue`).
   - Append `Inward` row to `store_input_batch_ledger`.
   - Append `TransferOut` + `TransferIn` edge(s) to **`inventory_lot_lineage_edges`** (§8).
   - Call `IStockPostingService.PostTransferAsync` to update `inventory_stock_balances` and append `inventory_stock_ledger` (`GODOWN_TRANSFER`).
5. **Strict Prohibition:** Never reads or references `input_product_farmer_prices` (selling price) or GST.

---

## 8. Permanent Batch Lineage Data Model (PROPOSED)

To trace **A → B → C → D**, partial splits, merges, farmer issues, sales, write-offs, and reversals without loss of identity:

### Schema additions on `public.store_input_batches` (nullable/defaulted — additive only, local migration after approval!)
- `root_lot_id` (`uuid NULL` — backfilled to `id` for existing origin batches; copied verbatim from source batch on every transfer child batch!).
- `parent_batch_id` (`uuid NULL` FK → `store_input_batches.id`, `ON DELETE RESTRICT` — direct upstream batch if created by transfer).
- `original_value` (`numeric(18,2) NULL` — exact monetary value at creation/receipt for valued batches; `NULL` for legacy unvalued batches).
- `remaining_value` (`numeric(18,2) NULL` — exact remaining monetary value tracked independently of 4dp display cost; `CHECK (remaining_value IS NULL OR remaining_value >= 0)`).

### New append-only table: `public.inventory_lot_lineage_edges` (DAG!)
Supports 1→N splits, N→1 compatible merges, multi-hop chains, consumption, and multiple compensating reversals:

| Column | Type | Purpose |
|---|---|---|
| `id` | `uuid PK` | Edge identity. |
| `fpc_id` | `uuid NOT NULL` | Tenant ID (Forced RLS). |
| `root_lot_id` | `uuid NOT NULL` | Original GRN/origin lot identity (`A_lot`), preserved across unlimited hops. |
| `parent_batch_id` | `uuid NULL` | Source `store_input_batches.id` (FK `ON DELETE RESTRICT`). |
| `child_batch_id` | `uuid NULL` | Destination `store_input_batches.id` (`NULL` for terminal farmer issue / write-off). |
| `edge_kind` | `varchar(32) NOT NULL` | `OriginReceipt`, `Transfer`, `ReversalReturn`, `FarmerIssue`, `FarmerReturn`, `WriteOff`. |
| `transfer_request_id` | `uuid NULL` | FK → `inventory_transfer_requests.id` (`ON DELETE RESTRICT`). |
| `original_edge_id` | `uuid NULL` | FK → `inventory_lot_lineage_edges.id` (links reversal edges directly to the original edge!). |
| `movement_reference_type` | `varchar(40) NOT NULL` | `GOODS_RECEIPT`, `GODOWN_TRANSFER`, `GODOWN_TRANSFER_REVERSAL`, `FARMER_PURCHASE`, etc. |
| `movement_reference_id` | `uuid NOT NULL` | Source workflow ID. |
| `quantity` | `numeric(18,3) NOT NULL CHECK (> 0)` | Exact quantity moved on this edge. |
| `reversed_quantity` | `numeric(18,3) NOT NULL DEFAULT 0` | Cumulative quantity compensated via linked `ReversalReturn` edges (`CHECK <= quantity`). *(Wait: to stay purely append-only, compute reversed qty via `SUM` of child `ReversalReturn` edges indexed by `original_edge_id` instead of updating this column!)* |
| `unit` | `varchar(32) NOT NULL` | Normalized product unit. |
| `unit_cost_snapshot` | `numeric(18,4) NULL` | Snapshot cost per unit (display/audit). |
| `allocated_value` | `numeric(18,2) NULL` | Exact monetary value moved (`NULL` iff legacy unvalued lot). |
| `actor_user_id` | `uuid NULL` | User authorizing the edge. |
| `created_at_utc` | `timestamptz NOT NULL` | Immutable timestamp. |

> **Purely Append-Only Rule:** No `reversed_quantity` column is mutated on historical edges. Reversed quantity for any edge `E` is computed atomically under advisory lock as `SUM(quantity)` of `ReversalReturn` edges where `original_edge_id = E.id`.

---

## 9. Reversal & Compensation Architecture (PROPOSED)

### Evaluation of the 7 Required Scenarios (`A → B: 100 kg`, then `B → C: 40 kg`, `B → Farmer: 20 kg`, `B retains: 40 kg`)

| # | Scenario | Exact Policy & System Outcome | Approval? |
|---|---|---|---|
| 1 | **All 100 kg remains at B** | **Full Reversal allowed:** compensating `B → A` for `100 kg` (`GODOWN_TRANSFER_REVERSAL`). Status → `Reversed`. | `inventory:approve` + reason |
| 2 | **40 kg at B, 40 kg moved to C, 20 kg sold to Farmer** | **Full reversal of 100 kg BLOCKED (`409 DESTINATION_STOCK_ALREADY_CONSUMED`).**<br>**Authorized Partial Reversal of up to `40 kg` allowed** (restores **only** the `40 kg` still physically at B back to A; status → `PartiallyReversed`). `40 kg` at C and `20 kg` at Farmer remain intact and traceable! | `inventory:approve` + reason |
| 3 | **20 kg issued to Farmer** | **NEVER reversed via Stock Transfer.** Must use the real **Farmer Purchase Return/Reversal** workflow (financial + physical ledger). | Farmer Purchase workflow |
| 4 | **40 kg moved onward to C (`A → B → C`)** | To return C's `40 kg` to A: operator executes a **linked compensating transfer `C → B` (or `C → A`)** referencing `root_lot_id` + `original_transfer_request_id` (creates a new `Transfer` request approved through maker-checker; never silently rewrites `B → C`!). | `inventory:approve` (new linked transfer) |
| 5 | **Original batch merged with compatible stock** | Because **Strategy B (§10)** keeps distinct `(root_lot_id, original_unit_cost)` layers separate, **different-cost lots never merge ambiguously**. Same-`root_lot_id` + same-cost additions remain fungible within that exact cost layer up to `remaining_quantity`. | Automatic under lock |
| 6 | **Destination batch exhausted (`0 kg` remaining)** | **BLOCKED (`409 DESTINATION_STOCK_ALREADY_CONSUMED`)** — zero stock fabricated! Only linked compensating transfer from downstream location(s) or explicit audited adjustment applies. | N/A (blocked) |
| 7 | **Only part of original quantity eligible** | API returns exact breakdown: `{ originalQty: 100, alreadyReversedQty: 0, remainingAtDestQty: 40, onwardTransferredQty: 40, consumedByFarmerQty: 20, maxReversibleQty: 40 }` so the admin can intentionally execute a partial reversal of `≤ 40 kg` or choose a linked compensating transfer. | `inventory:approve` + reason |

### Concrete Transaction Example — `A → B (100 kg)` → `B → C (40 kg)` → `B → Farmer (20 kg)` → Partial Reversal (`40 kg` at `B`)
1. **T1 (`TRF-001`, A → B, 100 kg, ₹3,000.00):**
   - `Lot A` (`root=A`): `remaining: 100 → 0`, `remaining_value: ₹3,000.00 → ₹0.00`.
   - `Lot B` (`root=A, parent=Lot A`): `received: 100`, `remaining: 100`, `remaining_value: ₹3,000.00`.
   - Edge `E1` (`Transfer`, `A → B`, `100 kg`, `₹3,000.00`).
2. **T2 (`TRF-002`, B → C, 40 kg, ₹1,200.00):**
   - `Lot B`: `issued: 40`, `remaining: 60`, `remaining_value: ₹1,800.00`.
   - `Lot C` (`root=A, parent=Lot B`): `received: 40`, `remaining: 40`, `remaining_value: ₹1,200.00`.
   - Edge `E2` (`Transfer`, `B → C`, `40 kg`, `₹1,200.00`).
3. **T3 (`FP-001`, B → Farmer, 20 kg, ₹600.00 cost basis):**
   - `Lot B`: `issued: 60`, `remaining: 40`, `remaining_value: ₹1,200.00`.
   - Edge `E3` (`FarmerIssue`, `Lot B → null`, `20 kg`, `₹600.00`).
4. **T4 (Partial Reversal of `TRF-001` — 40 kg remaining at B):**
   - Guard checks: `Lot B.remaining = 40 >= 40`, `E1.qty (100) - reversed (0) = 100 >= 40`, `B.on_hand - B.reserved >= 40`.
   - `Lot B`: `issued: 100`, `remaining: 0`, `remaining_value: ₹0.00`.
   - `Lot A`: `returned_saleable: 40`, `remaining: 40`, `remaining_value: ₹1,200.00` *(satisfies `ck_store_input_batches_balance`!)*.
   - Edge `E4` (`ReversalReturn`, `original_edge_id = E1`, `parent = Lot B`, `child = Lot A`, `40 kg`, `₹1,200.00`).
   - `inventory_stock_ledger`: `Outward 40 kg` at B + `Inward 40 kg` at A (`GODOWN_TRANSFER_REVERSAL`).
   - `TRF-001.status` → **`PartiallyReversed`**.
   - **Conservation Check:** A (`40 kg / ₹1,200`) + B (`0 kg / ₹0`) + C (`40 kg / ₹1,200`) + Farmer (`20 kg / ₹600`) = **`100 kg / ₹3,000.00` EXACT!**

---

## 10. Exact Cost & Valuation Conservation Model (PROPOSED)

### 10.1 Strategy Comparison

| Strategy | Rounding Drift? | Keeps Lot Traceability? | Complexity | Verdict |
|---|---|---|---|---|
| **A — 4dp Weighted-Average Merge** | **YES** (silent drift on splits/merges; `100/3 = 33.3333`) | Lost on merge | Low | **Rejected** |
| **B — Preserve Original Lot Cost** | Reduced, still drifts if only 4dp unit cost stored | **YES** | Medium | Partial |
| **B + C — Lot-Preserving Cost Layers + Independent Exact `numeric(18,2)` Value Ledger (Remainder Absorption)** | **ZERO (`₹0.00` ALWAYS)** | **YES (exact `root_lot_id`)** | Medium (2 nullable cols) | **RECOMMENDED** |

### 10.2 Exact Monetary Precision, Layer Merge Key & Formula
- **Quantity precision:** `numeric(18,3)` (existing DB standard).
- **Monetary value precision:** **`numeric(18,2)`** (exact Indian paisa; matches `party_ledger_entries`, `purchase_orders`, `farmer_purchases`).
- **Display unit cost precision:** `numeric(18,4)` (`original_unit_cost` kept strictly for display/reference; **monetary transfers move `allocated_value`, NEVER recomputed from rounded `unit_cost`!**).
- **Lot Layer Merge Key (Input only):** `(fpc_id, to_store_id, input_product_id, unit, batch_number, expiry_date, supplier_id, manufacturing_date, root_lot_id)` **AND exact cost-presence/rate equality** (`original_unit_cost IS NOT DISTINCT FROM source.OriginalUnitCost`).
  - **Result:** A `NULL`-cost legacy lot **never** merges with a valued lot. Two lots with different purchase costs (`₹100.00` vs `₹120.00`) stay cleanly separated as distinct cost layers!
- **Exact Transfer Slice Allocation Formula (Remainder Absorption):**
  Given source lot `(Q_rem, V_rem)` and transfer quantity `q` (`0 < q <= Q_rem`):
  - If `V_rem IS NULL` (legacy unvalued lot): `sliceValue = NULL`.
  - Else if `q == Q_rem` (exhausts lot): **`sliceValue = V_rem`** *(exact remainder — zero drift!)*.
  - Else (`q < Q_rem`): **`sliceValue = Round_2(V_rem * (q / Q_rem), MidpointRounding.AwayFromZero)`**.
  - Update source: `Q_rem' = Q_rem - q`, `V_rem' = V_rem - sliceValue`.
  - Update destination: `Q_dst' = Q_dst + q`, `V_dst' = V_dst + sliceValue`.
  - **Proof of Exact Conservation:** `(V_rem - sliceValue) + (V_dst + sliceValue) == V_rem + V_dst` ⇒ **net FPC-wide delta is strictly `₹0.00` in every possible sequence!**
- **GST & Selling Price Rule:** `original_value` reflects purchase taxable/cost basis only (excl. GST), **never** `input_product_farmer_prices` (selling price).

### 10.3 Six Worked Numerical Examples

1. **Full transfer (`3 kg` @ total `₹100.00`, A → B):**
   - `q == Q_rem` → `sliceValue = ₹100.00`.
   - A: `0 kg / ₹0.00`. B: `3 kg / ₹100.00`. **Total: `3 kg / ₹100.00` (Δ = `₹0.00`).**
2. **Uneven 3-way partial transfers (`3 kg` @ `₹100.00`, `1 kg` each to B, C, D):**
   - Move 1 (A → B, 1 kg): `Round_2(100.00 × 1/3) = ₹33.33`. A left: `2 kg / ₹66.67`.
   - Move 2 (A → C, 1 kg): `Round_2(66.67 × 1/2) = ₹33.34`. A left: `1 kg / ₹33.33`.
   - Move 3 (A → D, 1 kg): `q == Q_rem` → **`₹33.33`**. A left: `0 kg / ₹0.00`.
   - **Sum B + C + D = `₹33.33 + ₹33.34 + ₹33.33 = ₹100.00` (Δ = `₹0.00`!)**
3. **Destination batch merge (B holds `2 kg / ₹60.00` from Lot X, receives `1 kg / ₹35.00` from Lot Y):**
   - Strategy B keeps **2 separate cost layers** at B:
     - Layer X (`root=X`, `₹30/kg`): `2 kg / ₹60.00`.
     - Layer Y (`root=Y`, `₹35/kg`): `1 kg / ₹35.00`.
   - **B total = `3 kg / ₹95.00` (exact, zero averaging drift, zero distortion!).**
4. **Multiple onward transfers (`A → B: 10 kg / ₹333.33` → `B → C: 3 kg` → `C → D: 1 kg`):**
   - `B → C (3 kg)`: `Round_2(333.33 × 3/10) = ₹100.00`. B: `7 kg / ₹233.33`. C: `3 kg / ₹100.00`.
   - `C → D (1 kg)`: `Round_2(100.00 × 1/3) = ₹33.33`. C: `2 kg / ₹66.67`. D: `1 kg / ₹33.33`.
   - **Sum B + C + D = `₹233.33 + ₹66.67 + ₹33.33 = ₹333.33` (Δ = `₹0.00`!).**
5. **Partial reversal (`A → B: 3 kg / ₹100.00`, `B → Farmer: 1 kg / ₹33.33`, reverse remaining `2 kg` from B → A):**
   - On reversal of remaining `2 kg` (`q == Q_rem` at B): moves exact remaining `₹66.67` back to A.
   - A: `2 kg / ₹66.67` + Farmer issued: `1 kg / ₹33.33` = **`3 kg / ₹100.00` (Δ = `₹0.00`!).**
6. **Repeated transfer & reversal (`A → B: 1 kg / ₹33.33`, reverse `B → A: 1 kg`, repeat 100×):**
   - Every forward leg moves exact `₹33.33`; every reversal returns exact `₹33.33`.
   - **After 100 cycles: A = `₹33.33`, B = `₹0.00` (cumulative drift = `₹0.00`!).**

> **Follow-up Note on Existing `GoodsReceiptService.cs:448,473`:** Fixing the existing GRN `??=` null-cost overwrite bug is **outside** Stock Transfer scope and recommended as a separate small bug-fix PR before valued batches start arriving in production.

---

## 11. Legacy Non-Batch Stock Representation & Reconciliation (`Paddy` 25 kg Gap)

- **Observed DB fact:** `Paddy` (`INP-2026-0002`, `kg`) has `inventory_stock_balances.on_hand_quantity = 225.000`, while `SUM(store_input_batches.remaining_quantity) = 200.000` (`3` batches, `0` valued) → **`25.000 kg` legacy unbatched gap**.
- **Permanent Rules:**
  1. **Never** fabricate a `goods_receipt` or silently alter `inventory_stock_balances`!
  2. **Transfers:** `InputBatchTransferHandler` checks `eligibleBatchPool >= Q`. Transferring `≤ 200 kg` succeeds cleanly from the 3 real batches. Attempting to transfer `201–225 kg` fails cleanly with **`409 BATCH_POOL_SHORTFALL`** detailing `onHand: 225, batchPool: 200, unbatchedLegacyGap: 25`.
  3. **Resolution path (separate authorized workflow — out of v1 auto-execution):** An admin reconciles the `25 kg` gap only via an explicit, audited **Opening/Legacy Batch Onboarding** or **Stock Adjustment** (`SourceGoodsReceiptId = null`, `IsLegacyOpening = true`, `OriginalUnitCost = null`, mandatory reason, `inventory:approve`).
  4. **Reconciliation UI:** Read-only `GET /api/v1/inventory/reconciliation` reports the `25 kg` gap honestly with severity `Warning` and suggested action.

---

## 12. Actual Lock-Order Analysis & Deadlock Prevention

### Confirmed Real Lock Sequences (Inspected 2026-12-22)

| Workflow | Actual Lock Sequence in Live Code |
|---|---|
| **`GoodsReceiptService.cs`** | `receipt-idem` (L52) → `po-lifecycle` (L56) → **`stock-input`** (L120) → **`store-batch`** (L365) → **`stock`** (`PostInwardAsync`, L576) |
| **`FarmerPurchaseService.Workflows.cs`** | `farmer-purchase-create-idem` (L125) → **`stock-input`** (L201) → **`store-batch`** (L202) → `farmer-ledger` (L299) → **`stock`** (`PostOutwardAsync`, L464) |
| **`StockPostingService.PostTransferAsync`** | **`stock`** (sorted by `storeId`, L330–334) only |
| **Previous draft Stock Transfer plan** | ~~`stock` → `store-batch`~~ *(**BUG: inverted vs GRN & Farmer Purchase → AB-BA deadlock!**)* |

### Corrected Canonical Global Lock Order (Deadlock-Free by Construction!)
Every transaction in `GodownTransferService` acquires `pg_advisory_xact_lock` in this **strict total order**:
1. **Transfer lifecycle / idempotency lock:** `inv-trf-req:{fpcId}:{transferRequestId}` (or `inv-trf-create:{fpcId}:{idempotencyKey}`).
2. **Sequence lock (Create/Submit only):** `seq:{fpcId}:INV_STK_TRF:{fy}`.
3. **Product lock (Input only, sorted ascending):** `stock-input:{fpcId}:{productId}` *(matches GRN:120 & FP:201)*.
4. **Store batch locks (Input only, sorted ascending by `storeId`, then `productId`):** `store-batch:{fpcId}:{storeId}:{productId}` *(matches GRN:365 & FP:202)*.
5. **Stock balance locks (sorted ascending by `storeId`, then `itemRefId`):** `stock:{fpcId}:{storeId}:{stockDomain}:{itemRefId}` *(matches GRN, FP, and PostTransferAsync!)*.

**Why deadlock-free:** Shared resources across GRN, Farmer Purchase, immediate `MANUAL_TRANSFER`, and `GODOWN_TRANSFER` (`stock-input` → `store-batch` → `stock`) form a strict acyclic DAG, and multi-store locks always sort ascending by `storeId`.

---

## 13. Idempotency & Concurrency Strategy

- **Create/Submit:** Client supplies UUID `idempotencyKey`. Backend computes canonical SHA-256 `idempotency_payload_hash` over `{ stockDomain, itemRefId, fromStoreId, toStoreId, quantity, unit, batchSelectionMode, manualBatchIds }`.
  - Same key + same hash → returns original request.
  - Same key + different hash → **`409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD`**.
- **Approve / Reject / Cancel / Reverse:** Protected by `inv-trf-req` lifecycle lock + state machine transition guard + `xmin` optimistic concurrency token + unique ledger indexes (`uq_inventory_stock_ledger_ref`, `uq_store_input_batch_ledger_ref`).
- **Execution strategy retries:** Wrapped cleanly inside `CreateExecutionStrategy().ExecuteAsync(...)` so transient DB failures roll back atomically and replay idempotently without duplicate stock or lineage rows.

---

## 14. Database Entities, Tables, Indexes, Constraints & Forced RLS (PROPOSED — Local Only)

Single additive, reversible migration (`AddGodownTransferSystem`) — **applied locally only after explicit approval; zero production changes**:

1. **`public.inventory_transfer_requests`** — header, `TRF-YYYY-####`, domain/item/stores/qty/unit, status (`Draft`, `Pending`, `Completed`, `PartiallyReversed`, `Reversed`, `Rejected`, `Cancelled`), `created_by_*`, `last_edited_by_*`, `submitted_by_*`, `reviewed_by_*`, `cancelled_by_*`, `reversed_by_*`, `is_self_approved`, `self_approval_justification`, `eligible_approver_count_snapshot`, reasons, `idempotency_key`, `idempotency_payload_hash`, audit/soft-delete columns, `xmin`.
   - Checks: `quantity > 0`, `from_store_id <> to_store_id`, valid statuses, mandatory reasons on `Rejected`/`Cancelled`/`Reversed`/`PartiallyReversed`, justification required when `is_self_approved = true`.
   - Unique indexes: `ux_inventory_transfer_requests_fpc_ref`, `ux_inventory_transfer_requests_fpc_idempotency` (partial).
   - Lookup index: `ix_inventory_transfer_requests_fpc_status_date`.
2. **`public.inventory_transfer_status_history`** — append-only immutable transition log (FK `transfer_request_id`, `ON DELETE RESTRICT`).
3. **`public.inventory_lot_lineage_edges`** — append-only multi-hop DAG (§8) with `root_lot_id`, `original_edge_id`, `allocated_value numeric(18,2)`.
   - Indexes: `ix_lot_lineage_root_lot`, `ix_lot_lineage_parent`, `ix_lot_lineage_child`, `ix_lot_lineage_transfer_req`, `ix_lot_lineage_original_edge`.
4. **`public.fpc_inventory_transfer_policies`** — per-FPC `require_independent_approver` (default `true`), `allow_single_admin_self_approval` (default `false`), audit columns.
5. **Additive nullable columns on `public.store_input_batches`:** `root_lot_id`, `parent_batch_id` (FK `ON DELETE RESTRICT`), `original_value numeric(18,2)`, `remaining_value numeric(18,2)` (`CHECK (remaining_value IS NULL OR remaining_value >= 0)`). Backfill `root_lot_id = id` for existing rows; `original_value`/`remaining_value` remain `NULL` where `original_unit_cost IS NULL`.
6. **Forced RLS (`ENABLE` + `FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy`)** on **all 4 new tables**.

---

## 15. API Contracts & Permissions (PROPOSED)

Existing APIs reused untouched: `GET /api/v1/inventory/godowns`, `/commodities`, `/farmer-products`, `/movements`, and `POST /api/v1/inventory/transfers`.

| Method & Route | Permission | Purpose | Key Errors |
|---|---|---|---|
| `GET /api/v1/inventory/transfer-requests` | `inventory:view` + `[AllowCrossTenant]` | Filterable (`search`, `dateFrom`, `dateTo`, `stockDomain`, `fromStoreId`, `toStoreId`, `status`), sorted, paged list + 4 KPI summary counts. | `400`, `401`, `403` |
| `GET /api/v1/inventory/transfer-requests/{id}` | `inventory:view` + `[AllowCrossTenant]` | Detail incl. actor trail, `statusHistory[]`, `lineageEdges[]`, `reversalEligibility` breakdown. | `404` |
| `POST /api/v1/inventory/transfer-requests` | `inventory:create` | Create `Draft` (`saveAsDraft=true`) or submit `Pending` transfer with `idempotencyKey`. | `400`, `403`, `409` |
| `PUT /api/v1/inventory/transfer-requests/{id}` | `inventory:update` | Edit/submit `Draft` only. | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/approve` | **`inventory:approve`** | Approve `Pending → Completed` (maker-checker enforced; atomic posting). | `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/reject` | **`inventory:approve`** | Reject `Pending → Rejected` (mandatory reason). | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/cancel` | `inventory:update` (creator) / `inventory:approve` | Cancel `Draft`/`Pending → Cancelled` (mandatory reason). | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/reverse` | **`inventory:approve`** | Full or partial reversal (`quantity`, mandatory reason) strictly within eligible remaining dest lot stock. | `400`, `403`, `404`, `409` |
| `GET /api/v1/inventory/reconciliation` | `inventory:view` + `[AllowCrossTenant]` | Read-only 5-check discrepancy report. | `401`, `403` |
| `GET /api/v1/inventory/lots/{batchId}/lineage` | `inventory:view` + `[AllowCrossTenant]` | Full upstream/downstream lineage trace from root receipt to current godowns/issues. | `404` |

*(Update `AuthorizationIntentAuditTests.cs` for `+10` permission-gated endpoints once implemented.)*

---

## 16. Frontend Page, Components, Routes & Left-Sidebar Integration (PROPOSED)

- **Route:** `/fpc/inventory/transfers` (guarded by `inventory:view`).
- **Sidebar:** Add **1** entry under existing `fpc-inventory` accordion in `navigation.config.ts`: `Transfers` (`/fpc/inventory/transfers`). Keeps 5 real links (`Overview`, `Commodity`, `Farmer Products`, `Godowns`, `Transfers`). **No horizontal 7-pill bar. No duplicate global header.**
- **Modular structure (mirroring Farmer module):**
  - `pages/StockTransfersPage.tsx` (mirrors `FarmersPage.tsx`)
  - `components/transfers/StockTransferKpiGrid.tsx` (4 KPIs matching screenshot)
  - `components/transfers/StockTransferFiltersBar.tsx` (Search, Date range, Type, Source, Dest, Status, Reset — single `filters` state object)
  - `components/transfers/StockTransferTableCard.tsx` (mirrors `FarmersTableCard.tsx`; 10 columns; `Continue` / `Review` / `View`)
  - `components/transfers/StockTransferFormModal.tsx` (`New Transfer` & `Continue Draft`; supports Produce & Input)
  - `components/transfers/StockTransferReviewModal.tsx` (Approve/Reject/Cancel/Reverse, self-approval justification prompt when eligible, lineage view, partial reversal breakdown)
  - `hooks/useStockTransferActions.ts` (mirrors `useFarmerDeletionActions.ts`)
  - `constants/stockTransferOptions.ts`, `utils/stockTransferFormat.ts`
- **Zero unnecessary `useEffect`**; RTK Query manages all server state; minimal `.inventory-transfer-*` classes in `inventory.css`.

---

## 17. Reconciliation & Audit Architecture (PROPOSED — Strictly Read-Only)

| # | Reconciliation Check | Comparison | Auto-Mutate? |
|---|---|---|---|
| 1 | Balance vs Stock Ledger | `inventory_stock_balances.on_hand` vs `SUM(Inward + Reversal - Outward)` | **Never** |
| 2 | Batch vs Batch Ledger | `store_input_batches.remaining_quantity` vs `SUM(store_input_batch_ledger)` | **Never** |
| 3 | Batch Pool vs Balance | `inventory_stock_balances.on_hand` vs `SUM(store_input_batches.remaining_quantity)` *(flags live `Paddy` 25 kg gap!)* | **Never** |
| 4 | Batch Value vs Lineage Value | `store_input_batches.remaining_value` vs `SUM(lineage_in - lineage_out)` (`numeric(18,2)`) | **Never** |
| 5 | Root Lot Conservation | `root_lot.received_qty` vs `SUM(current_active_remaining) + SUM(terminal_issues) + SUM(write_offs)` | **Never** |

---

## 18. Security & Tenant Isolation

- Centralized `DefaultPolicy`/`FallbackPolicy` + explicit `[RequirePermission(...)]` on every endpoint.
- Forced PostgreSQL RLS + `ExecuteWithTenantRlsAsync` on all new tables and raw SQL.
- Explicit `fpc_id` checks on `fromStoreId`, `toStoreId`, `itemRefId`, and every `batchId`.
- `TsfAdmin` strictly read-only (`403` on all writes).
- Maker-checker enforced server-side inside the DB transaction (never UI-only!).

---

## 19. Automated Testing Matrix (PROPOSED)

- **Unit & Integration:** Produce lifecycle (`Draft → Pending → Approve/Reject/Cancel`); Input FEFO transfer (all 6 tables + zero GRN); **all 6 exact valuation conservation scenarios** (Δ = `₹0.00` assertion!); `NULL`-cost separation; `Paddy` `BATCH_POOL_SHORTFALL`; `A → B → C` + Farmer issue lineage trace + partial reversal + blocked full reversal; linked compensating transfer.
- **Security & Auth:** Scenario A (multi-admin pass), Scenario B (single-admin policy off → `409`, on + justification → `200` + `is_self_approved`), Scenario C (same-user with ≥ 2 approvers → `409`), Scenario D (`inventory:update` without `approve` → `403`), Scenario E (`TsfAdmin` `200`/`403`), cross-tenant `404`, `AuthorizationIntentAuditTests`.
- **Concurrency:** Simultaneous double-approve (idempotent, 2 ledger rows); competing requests (1 wins, 1 `409`); opposing `A↔B` (zero deadlock); **concurrent `FarmerPurchase` + `GodownTransfer` on same `(storeId, productId)`** (zero AB-BA deadlock!).
- **Regression:** Existing `POST /api/v1/inventory/transfers`, `/fpc/stores`, Overview, Commodity, Farmer Products, Godown Management, Godown Detail, Goods Receipt, Farmer Purchase.
- **Frontend:** `StockTransfersPage.test.tsx`, `navigationMatcher.test.ts`, `npm run build`, ESLint, `useEffect` check, live browser E2E.

---

## 20. Phased Implementation & Acceptance Criteria

1. **Phase 1 — Schema & Policies (local dev only):** Additive migration `AddGodownTransferSystem` + rollback script + `Permissions.Inventory.Approve` + `DbInitializer` sync.
2. **Phase 2 — Core Engine:** `FefoBatchSelector`, `ProduceTransferHandler`, `InputBatchTransferHandler` (exact `numeric(18,2)` + lineage DAG + corrected lock order), `GodownTransferService`, `InventoryReconciliationService`.
3. **Phase 3 — APIs & Tests:** Endpoints + full xUnit/concurrency/accounting/security test suite passing.
4. **Phase 4 — Frontend & Sidebar:** Modular `StockTransfersPage` + left sidebar `Transfers` entry + live godown sync (if approved in U-05).
5. **Phase 5 — Verification:** Builds, ESLint, Vitest, local `Fpc.Api` runtime check, full live browser E2E.

---

## 21. Final Self-Challenge (Approval Gate)

| Critical Requirement | Exact Solution | Depends On | DB Changes | Key Failure Mode | Concurrency Protection | Audit | Proof Tests | Needs Approval? |
|---|---|---|---|---|---|---|---|---|
| **Maker-checker & 1-admin FPCs** | `inventory:approve` + `fpc_inventory_transfer_policies` + live approver count check | `Permissions.cs`, `DbInitializer.cs`, `user_fpc_memberships` | `fpc_inventory_transfer_policies`, `inventory_transfer_status_history` | 2nd approver added mid-approval | Checked inside tx under FPC policy | `is_self_approved`, justification, status history | Scenarios A–E tests | **Yes (U-01)** |
| **Multi-hop lineage & reversals** | Append-only `inventory_lot_lineage_edges` + `root_lot_id` + partial reversal of dest remaining | `store_input_batches`, `StockPostingService` | `inventory_lot_lineage_edges`, `root_lot_id`, `parent_batch_id` | Reversing consumed/moved stock | Lifecycle lock + dest batch remaining check | `original_edge_id`, reversal reason | `A→B→C` + Farmer + partial rev tests | **Yes (U-04)** |
| **Exact `₹0.00` valuation** | Cost layers (`Strategy B`) + independent `numeric(18,2)` value + remainder absorption (`Strategy C`) | `store_input_batches` | `original_value`, `remaining_value` | Mixing `NULL` & valued stock | Exact layer merge key (`IS NOT DISTINCT FROM`) | `allocated_value` on every edge | 6 worked examples (Δ=`₹0.00`) | **Confirm** |
| **AB-BA deadlock safety** | Corrected order: `stock-input` → `store-batch` → `stock` | `InputStockAllocationHelper`, `SharedEngineServices` | None | Opposing transfers / GRN+Transfer race | Sorted `pg_advisory_xact_lock` | Correlation ID + retry logs | Parallel GRN+FP+Transfer test | No (mandatory) |
| **Legacy `Paddy` 25 kg gap** | Block > batch pool (`409 BATCH_POOL_SHORTFALL`), read-only reconciliation | `inventory_stock_balances`, `store_input_batches` | None | Trying to transfer 225 kg when batches = 200 | Checked under `store-batch` lock | Reconciliation report | Gap shortfall & recon tests | **Yes (U-06)** |

### Unresolved Decisions Requiring Your Explicit Approval
- **U-01 — Single-admin default:** For existing FPCs with strictly 1 `FpcAdmin` (17 of 18 in dev), should `allow_single_admin_self_approval` default to **`true`** (still requiring ≥20-char justification + enhanced audit, automatically revoked when a 2nd approver exists) or **`false`** (explicitly enabled per FPC before single-admin self-approval works)?
- **U-02 — Expired Input batches:** Default exclude expired batches (`ExpiryDate == null || ExpiryDate >= todayIst`). Allow an explicit `includeExpired` override for quarantine/disposal transfers?
- **U-03 — Input batch selection:** Automatic **FEFO** only in v1, or also **Manual batch selection** in `StockTransferFormModal`?
- **U-04 — Partial reversal in v1:** Enable **partial reversal** of remaining eligible destination stock in v1 (as designed in §9), or keep v1 full-reversal-only and defer partial reversal to v1.1?
- **U-05 — Godown pages sync & `View Stock Movement`:** Once shipped, replace `"Deferred"` on `GodownManagementPage` / `GodownDetailPage` with live pending transfer counts/rows, and wire `View Stock Movement` to existing `MovementHistoryModal` filtered to `movementType='Transfer'`?
- **U-06 — `Paddy` 25 kg gap & `GoodsReceiptService.cs:448,473` bug:** Confirm leaving the live `25 kg` gap untouched (read-only reconciliation warning) and handling the GRN `??=` null-cost overwrite fix as a separate follow-up task.
- **U-07 — `Draft` delete vs `Cancel`:** Screenshot shows `Draft → Continue` and `Cancelled → View`. Confirm keeping drafts cancellable with a reason (never hard-deleted for audit trail).

*Awaiting your review and explicit decisions on **U-01 through U-07** before beginning Phase 1 implementation.*
