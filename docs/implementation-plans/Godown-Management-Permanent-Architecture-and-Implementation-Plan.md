# Godown Management & Stock Transfer System — Permanent Architecture and Implementation Plan

> **Document Status:** Permanent Target Architecture — **PLANNING ONLY (Implementation Approval Pending)**  
> **Prepared Date:** 2026-12-22  
> **Companion Documents (Preserved Unchanged):**  
> - [Godown-Management-Updated-Implementation-Plan.md](./Godown-Management-Updated-Implementation-Plan.md)  
> - [Farmer-Product-Inventory-Updated-Implementation-Plan.md](./Farmer-Product-Inventory-Updated-Implementation-Plan.md)  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Local Database Inspected (Read-Only):** PostgreSQL `fpc_management_dev` (`localhost:5432`)

> [!IMPORTANT]
> **Strict Planning-Only Notice:** Zero frontend source files, backend source files, EF Core migrations, database records, schemas, environment variables, packages, or production resources were modified. This design delivers a **permanent, production-grade, domain-aware stock transfer architecture** supporting **BOTH** Produce/Commodity (`kg`) transfers **AND** Input/Farmer Product batch-aware transfers with full FEFO allocation, cost-basis conservation, controlled reversal, reconciliation, concurrency safety, idempotency, and forced PostgreSQL RLS.

---

## Status Labels
- **CONFIRMED** — Directly verified in live source code or read-only PostgreSQL queries.
- **PROPOSED** — Target permanent design awaiting implementation approval.
- **RECOMMENDED** — Engineering recommendation with justification.
- **DECISION REQUIRED** — Business policy needing explicit confirmation before coding.
- **OUT OF SCOPE** — Not authorized in this phase.

---

## 1. Executive Summary

Rather than disabling Farmer Product transfers or building two separate transfer workflows, this plan establishes **one permanent, domain-aware Godown Transfer Platform**:

1. **One shared transfer lifecycle** (`Create Request → Pending → Approve / Reject → Controlled Reversal`) with shared validation, `TRF-YYYY-####` numbering, idempotency (`idempotency_key` + SHA-256 payload hash), forced RLS, audit snapshots, and atomic transaction ownership.
2. **Pluggable domain-specific posting handlers** implementing `IStockTransferDomainHandler`:
   - `ProduceTransferHandler` — wraps the existing `IStockPostingService.PostTransferAsync` unchanged (zero duplication, full backward compatibility with Commodity Inventory).
   - `InputBatchTransferHandler` — atomically coordinates **all six** records in one transaction: `store_input_batches`, `store_input_batch_ledger`, `inventory_stock_balances`, `inventory_stock_ledger`, `inventory_transfer_requests`, and `inventory_transfer_request_batches` (lineage/audit table for cost preservation & reversal).
3. **Zero fake purchases or artificial GRNs:** Internal godown transfers **never** create `goods_receipts` or `purchase_orders`, and **never** alter total inventory valuation.
4. **Immutable ledger & controlled reversal:** Posted ledger rows are never edited or deleted. Reversals write compensating `Reversal` / opposing entries linked to `original_transfer_request_id`, validating destination stock/batch availability first.
5. **Read-only stock reconciliation engine:** Detects discrepancies across `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches`, and `store_input_batch_ledger` — including the **real 25 kg legacy gap confirmed live on `Paddy` in `fpc_management_dev`** — without ever silently mutating production stock.

---

## 2. Current Architecture & Verified Limitations (CONFIRMED)

| Component | Confirmed Live Implementation | Verified Limitation Requiring Permanent Solution |
|---|---|---|
| `StockPostingService.PostTransferAsync` (`SharedEngineServices.cs:305–449`) | Deterministic sorted advisory locks `stock:{fpcId}:{storeId}:{domain}:{itemRefId}`, idempotency check on `inventory_stock_ledger`, `ProtectReservedStock` check, atomic source debit + destination credit + 2 ledger rows (`Outward`/`Inward`). | Does **not** update `store_input_batches` or `store_input_batch_ledger`. Posts immediately with no approval workflow, requester/reviewer audit, or reversal support. |
| `InputStockAllocationHelper.cs:52–71` | Deterministic sorted batch locks `store-batch:{fpcId}:{storeId}:{productId}`. | Different lock namespace from `StockPostingService`; callers must lock in a single global order to prevent deadlocks. |
| `GoodsReceiptService.cs:397–456` | Canonical batch merge key `(fpc_id, store_id, input_product_id, unit, batch_number, expiry_date)` and weighted-average `OriginalUnitCost` (4 decimals, `MidpointRounding.AwayFromZero`). | When merging a valued batch with a `NULL`-cost batch, existing fallback uses `??=` which would misattribute one batch's unit cost to unvalued stock. Transfers must **prevent** silent cost distortion (see Section 5). |
| `FarmerPurchaseService.Workflows.cs:210–248` | Canonical FEFO sort: `ExpiryDate == null ? 1 : 0`, then `ExpiryDate`, `CreatedAtUtc`, `BatchNumber`; filters `ExpiryDate == null \|\| ExpiryDate >= today` (IST). | Existing FEFO logic is inline inside Farmer Purchase, not yet shared as a reusable helper. |
| `InventoryService.cs` | `ExecuteWithTenantRlsAsync` wraps raw ADO.NET commands in a short transaction with `SET LOCAL` (PgBouncer-safe). `PostTransferAsync` endpoint is Produce-only immediate transfer. | No transfer approval table, no stock-count verification table, no reconciliation endpoint/report. |
| `fpc_management_dev` live data (read-only) | `store_input_batches`: `7` rows (`6` active remaining, `2` with expiry, `5` no expiry, `0` expired with stock, `0` with `original_unit_cost`). Forced RLS `t/t` on all 8 core tables. | **Real live discrepancy confirmed during Farmer Products browser verification:** `Paddy` (`INP-2026-0002`) has `225 kg` in `inventory_stock_balances` vs `200 kg` across its 3 active `store_input_batches` (`99 + 1 + 100 kg`) — a `25 kg` pre-batch legacy gap! |
| Constraints confirmed in PostgreSQL | `ck_store_input_batches_balance` (`remaining = received - issued + returned`), `ck_store_input_batches_batch_non_empty`, `ck_store_input_batch_ledger_qty_positive`, `ck_store_input_batch_ledger_movement_type` (`Inward`/`Outward`/`Reversal`), `uq_store_input_batch_ledger_ref`, `ix_store_input_batches_fefo`, nullable `source_goods_receipt_line_batch_id`. | All constraints cleanly support internal transfer-created destination batches and compensating reversal entries without altering any existing constraint! |

---

## 3. Target Permanent Architecture (PROPOSED)

```text
InventoryController (thin HTTP layer, auth + permissions + CancellationToken)
        │
        ▼
IGodownManagementService / InventoryService.Godowns.cs (read CTEs via ExecuteWithTenantRlsAsync)
IGodownTransferService (shared lifecycle: Create / Approve / Reject / Reverse / Query)
        │  owns: ExecutionStrategy, DB Transaction, Lifecycle Lock, Idempotency, Audit
        ▼
IStockTransferDomainHandler (selected by StockDomain)
   ├── ProduceTransferHandler (StockDomain.Produce)
   │      └── delegates to existing IStockPostingService.PostTransferAsync (unchanged!)
   └── InputBatchTransferHandler (StockDomain.Input)
          ├── reusable FefoBatchSelector (shared ordering rule with FarmerPurchase)
          ├── acquires sorted store-batch locks (InputStockAllocationHelper)
          ├── updates store_input_batches (source debit, dest create/merge with cost conservation)
          ├── writes store_input_batch_ledger (Outward / Inward / Reversal)
          ├── writes inventory_transfer_request_batches (exact lineage for valuation & reversal)
          └── delegates balance & main ledger posting to IStockPostingService.PostTransferAsync
```

### Transaction Ownership Rule (CRITICAL)
- **`IGodownTransferService`** is the **sole transaction owner** for Create, Approve, Reject, and Reverse.
- **`IStockTransferDomainHandler`** and **`IStockPostingService`** **never** start or commit their own transactions — they execute inside the caller's active transaction so **zero nested or split transactions** can ever occur.
- **`InventoryService.PostTransferAsync`** (existing immediate Produce endpoint) remains unchanged and continues to own its own transaction for backward compatibility.

---

## 4. Domain-Specific Stock Posting Design (PROPOSED)

```csharp
public interface IStockTransferDomainHandler
{
    StockDomain Domain { get; }
    Task ValidateAvailabilityAsync(InventoryTransferRequest request, CancellationToken ct);
    Task<IReadOnlyList<TransferBatchSliceResult>> ExecuteTransferAsync(
        InventoryTransferRequest request,
        Guid actingUserId,
        DateTime nowUtc,
        CancellationToken ct);
    Task ExecuteReversalAsync(
        InventoryTransferRequest originalRequest,
        InventoryTransferRequest reversalRequest,
        IReadOnlyList<InventoryTransferRequestBatch> originalSlices,
        Guid actingUserId,
        DateTime nowUtc,
        CancellationToken ct);
}
```
- **Dependency boundary:** Both handlers depend only on `IFpcDbContext` and `IStockPostingService` (plus `InputStockAllocationHelper` for Input locks). Controllers never call handlers directly.
- **No duplication:** Common validation (tenant ownership, active stores, `fromStoreId != toStoreId`, `quantity > 0`, unit normalization, idempotency, reviewer metadata, sequence generation) lives **once** in `GodownTransferService`.

---

## 5. Complete Batch-Aware Input Transfer Lifecycle (PROPOSED — Mandatory)

When approving a `StockDomain.Input` transfer request (quantity $Q$, normalized unit $U$, from store $S_{\text{src}}$ to store $S_{\text{dst}}$):

### 5.1 Preconditions & FEFO Allocation
1. Load all source `store_input_batches` matching `(fpc_id, from_store_id, input_product_id, lower(btrim(unit)) == U, is_active = true, is_deleted = false, remaining_quantity > 0)`.
2. **Expiry policy (`DEC-G02`):** Default **exclude expired batches** (`expiry_date == null || expiry_date >= todayIst`) matching `FarmerPurchaseService`. Optionally allow explicit `includeExpired = true` flag only for authorized quarantine/disposal transfers (marked `IsExpiredTransfer = true`).
3. **FEFO sort order (exact repo standard):**
   `ExpiryDate == null ? 1 : 0`, then `ExpiryDate ASC`, then `CreatedAtUtc ASC`, then `BatchNumber ASC`, then `Id ASC`.
4. **Reserved stock check:** Read `inventory_stock_balances.reserved_quantity` for `S_src`. Require `(on_hand - reserved) >= Q` **AND** `SUM(eligible_batch.remaining_quantity) >= Q`. If `SUM(batch) < Q` even though `on_hand >= Q` (e.g., legacy `Paddy` 25 kg gap!), fail fast with HTTP `409 Conflict` (`BATCH_POOL_SHORTFALL`) rather than silently corrupting batch balances!
5. **Optional explicit batch selection:** Support either automatic FEFO (`BatchSelectionMode = FEFO`, default) or explicit user-selected batch slices (`BatchSelectionMode = Manual`) validated against remaining quantities in `S_src`.

### 5.2 Atomic Source Debit & Destination Create/Merge (Cost Conservation!)
For each allocated slice `(sourceBatch, sliceQty)`:
1. **Source batch (`S_src`):**
   - `IssuedQuantity = Round3(IssuedQuantity + sliceQty)`
   - `RemainingQuantity = Round3(RemainingQuantity - sliceQty)` *(strictly preserves `ck_store_input_batches_balance`)*
   - Append **`Outward`** row to `store_input_batch_ledger` (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = transferRequest.Id`, `LineId = slice.Id`, `RemainingQuantityAfter = sourceBatch.RemainingQuantity`).
2. **Destination batch (`S_dst`) — Matching & Weighted-Average Cost Rule:**
   - **Merge key (strictly cost-safe):** `(fpc_id, to_store_id, input_product_id, unit, batch_number, expiry_date, supplier_id, manufacturing_date)` **AND cost-presence compatibility** (`(original_unit_cost IS NULL) == (sourceBatch.OriginalUnitCost IS NULL)`).
   - **Why include cost-presence compatibility?** If one batch has `original_unit_cost = ₹50` and another has `NULL`, merging them would falsely apply `₹50` to unvalued stock or dilute ₹50 across unknown cost! Keeping NULL-cost and valued batches distinct guarantees **exact total valuation conservation**!
   - **When compatible batch exists in `S_dst`:**
     - If both have non-null `original_unit_cost`:
       $$\text{newCost} = \text{Round}_4\left(\frac{\text{prevRem} \times \text{prevCost} + \text{sliceQty} \times \text{srcCost}}{\text{prevRem} + \text{sliceQty}}\right)$$
     - `ReceivedQuantity = Round3(ReceivedQuantity + sliceQty)`
     - `RemainingQuantity = Round3(RemainingQuantity + sliceQty)`
     - `IsActive = true`
   - **When no compatible batch exists in `S_dst`:** Create new `StoreInputBatch` with:
     - `SourceInputProductBatchId = sourceBatch.SourceInputProductBatchId`
     - `SourceGoodsReceiptId = null` *(NEVER fake a Goods Receipt!)*
     - `SourceGoodsReceiptLineId = null`
     - `SourceGoodsReceiptLineBatchId = null` *(confirmed nullable!)*
     - Preserved verbatim: `BatchNumber`, `Unit`, `SupplierId`, `ManufacturingDate`, `ExpiryDate`, `IsBatchTracked`, `OriginalUnitCost`.
   - Append **`Inward`** row to `store_input_batch_ledger` (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = transferRequest.Id`, `LineId = slice.Id`, `RemainingQuantityAfter = destBatch.RemainingQuantity`).
3. **Lineage audit record:** Insert `InventoryTransferRequestBatch` capturing `TransferRequestId`, `SourceBatchId`, `DestinationBatchId`, `BatchNumberSnapshot`, `SupplierIdSnapshot`, `ManufacturingDateSnapshot`, `ExpiryDateSnapshot`, `OriginalUnitCostSnapshot`, `Quantity`, `LineValueSnapshot` (`sliceQty * originalUnitCost` if non-null).
4. **Main balance & ledger:** Call `IStockPostingService.PostTransferAsync` (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = transferRequest.Id`, `ReferenceNumber = transferRequest.ReferenceNumber`, `ProtectReservedStock = true`).
5. **Valuation Conservation Proof:**
   - Source value delta = $-(\text{sliceQty} \times c)$
   - Destination value delta = $+(\text{sliceQty} \times c)$
   - Net FPC-wide valuation delta = **$0.00$** *(up to ±₹0.01 rounding on merged weighted-avg 4dp cost)*.
   - **Zero** reference to `input_product_farmer_prices` anywhere.

---

## 6. Commodity Transfer Integration (PROPOSED)

- `ProduceTransferHandler` validates `Commodity` is `PRODUCE` and unit is `"kg"`, then delegates straight to `IStockPostingService.PostTransferAsync` inside the orchestrator's active transaction (`ReferenceType = "GODOWN_TRANSFER"`, `ReferenceId = transferRequest.Id`, `ReferenceNumber = transferRequest.ReferenceNumber`).
- **Existing `POST /api/v1/inventory/transfers`** (`ReferenceType = "MANUAL_TRANSFER"`) remains **100% untouched** for backward compatibility with Commodity Inventory.
- In `InventoryOverview` / `FarmerProducts` daily IN/OUT queries, exclude **both** `'MANUAL_TRANSFER'` and `'GODOWN_TRANSFER'` from daily external IN/OUT totals so internal godown moves never inflate purchase/sale KPIs!

---

## 7. Transaction, Concurrency & Deadlock Prevention (PROPOSED)

### Canonical Global Lock Acquisition Order (Deadlock-Proof!)
Every transaction touching stock acquires PostgreSQL `pg_advisory_xact_lock` in this **strict total order**:
1. **Lifecycle / Idempotency lock:** `inv-trf-req:{fpcId}:{transferRequestId}` (Approve/Reject/Reverse) or `inv-trf-create:{fpcId}:{idempotencyKey}` (Create).
2. **Sequence lock (Create only):** `seq:{fpcId}:INV_STK_TRF:{fy}` (inside `NumberSequenceService`).
3. **Stock balance locks (sorted ascending by `storeId`):** `stock:{fpcId}:{storeId}:{stockDomain}:{itemRefId}` (exact `PostTransferAsync` order).
4. **Store batch locks (Input only, sorted ascending by `storeId`, then `productId`):** `store-batch:{fpcId}:{storeId}:{productId}` (exact `InputStockAllocationHelper` key format).

### Race-Condition Analysis
- **Two admins approving the same request simultaneously:** Serialized by Lock #1. Second transaction reloads `Status == Completed` and returns idempotently without reposting.
- **Two competing `Pending` requests from same godown for limited stock:** Serialized by Lock #3 (and Lock #4 for Input). First commits, reducing `on_hand` and `batch.remaining_quantity`; second revalidates inside its transaction and throws `409 INSUFFICIENT_STOCK`.
- **Opposing transfers (`A → B` and `B → A`):** Both acquire Lock #3 (and Lock #4) in `OrderBy(storeId)` ascending order → **deadlock-free by construction**.
- **Transfer competing with Farmer Purchase / Goods Receipt:** Shares exact `store-batch:{fpcId}:{storeId}:{productId}` and `stock:{fpcId}:{storeId}:{domain}:{itemRefId}` lock keys!

---

## 8. Idempotency Design (PROPOSED)
- **Request creation:** Client passes UUID `idempotencyKey`. Backend computes canonical SHA-256 `idempotency_payload_hash` over `{ stockDomain, itemRefId, fromStoreId, toStoreId, quantity, unit, batchSelectionMode, manualBatchIds }`.
  - Unique partial index: `ux_inventory_transfer_requests_fpc_idempotency` on `(fpc_id, idempotency_key) WHERE idempotency_key IS NOT NULL AND is_deleted = false`.
  - Same key + same hash → returns original request.
  - Same key + different hash → HTTP `409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD`.
- **Approval & Reversal:** Guarded by lifecycle lock + status state machine + DB unique indexes (`uq_inventory_stock_ledger_ref`, `uq_store_input_batch_ledger_ref`).

---

## 9. Permanent Reversal & Audit Architecture (PROPOSED)

- **Immutable Ledger Rule:** Posted rows in `inventory_stock_ledger` and `store_input_batch_ledger` are **NEVER** updated or deleted.
- **Status State Machine:**
  - `Pending` → `Completed` (Approve) or `Rejected` (Reject, requires reason).
  - `Completed` → `Reversed` (Controlled Reversal, requires reason — **never** back to `Pending`).
  - `Rejected` / `Reversed` → terminal (cannot approve or reverse again).
- **Controlled Reversal Flow (Full reversal in v1; partial reversal flagged `DEC-G04`):**
  1. Verify `original.Status == Completed` and `original.ReversedByTransferId == null`.
  2. Lock original request, then acquire sorted store & batch locks (`OrderBy(storeId)`).
  3. **Destination availability check:** Require unreserved available stock in `S_dst` `>= original.Quantity`.
  4. **Input batch check:** For **every** `InventoryTransferRequestBatch` slice, require `destinationBatch.RemainingQuantity >= slice.Quantity`. If **any** portion was already sold to a farmer, reserved, or transferred onward → **reject reversal with HTTP `409 Conflict` (`DESTINATION_STOCK_ALREADY_CONSUMED`)** with exact remaining vs required batch breakdown!
  5. Execute compensating movements:
     - Debit `destinationBatch.IssuedQuantity += slice.Quantity`, `RemainingQuantity -= slice.Quantity` + write `Reversal` / `Outward` row to `store_input_batch_ledger` (`ReferenceType = "GODOWN_TRANSFER_REVERSAL"`).
     - Restore `sourceBatch.ReturnedSaleableQuantity += slice.Quantity`, `RemainingQuantity += slice.Quantity` *(satisfies `ck_store_input_batches_balance` without touching historical `received_quantity` or `issued_quantity`!)* + write `Reversal` row to `store_input_batch_ledger`.
     - Call `IStockPostingService.PostTransferAsync` in reverse direction (`S_dst → S_src`, `ReferenceType = "GODOWN_TRANSFER_REVERSAL"`).
  6. Record `ReversedAtUtc`, `ReversedByUserId`, `ReversedByNameSnapshot`, `ReversalReason`, and link `Status = Reversed`.
- **Complete Audit Trail:** Every request stores `requested_by_*`, `reviewed_by_*`, `reversed_by_*`, timestamps, reasons, and immutable `inventory_transfer_request_batches` lineage snapshots.

---

## 10. Stock Reconciliation & Data Integrity Design (PROPOSED)

Read-only reconciliation service (`IInventoryReconciliationService`) + endpoint `GET /api/v1/inventory/reconciliation` (`inventory:view` + `[AllowCrossTenant]`):

| Check | Formula / Comparison | Authoritative Source |
|---|---|---|
| **Balance vs Ledger (Produce & Input)** | `inventory_stock_balances.on_hand_quantity` vs `SUM(Inward + Reversal - Outward)` from `inventory_stock_ledger` per `(fpc_id, store_id, stock_domain, item_ref_id, unit)` | `inventory_stock_ledger` |
| **Input Balance vs Active Batch Pool** | `inventory_stock_balances.on_hand_quantity` vs `SUM(store_input_batches.remaining_quantity)` per `(fpc_id, store_id, input_product_id, unit)` | Flags legacy gaps (e.g. confirmed live **`Paddy` 225 kg balance vs 200 kg batch pool = +25 kg gap**!) |
| **Batch vs Batch Ledger** | `store_input_batches.remaining_quantity` vs `SUM(Inward + Reversal - Outward)` from `store_input_batch_ledger` per `store_input_batch_id` | `store_input_batch_ledger` |
| **Batch Arithmetic Invariant** | `remaining == received - issued + returned_saleable` (DB check-enforced) | `store_input_batches` |

- **Strict Rule:** Reconciliation **NEVER** auto-modifies stock. Discrepancies are reported as `InventoryReconciliationIssueDto[]` (severity, delta, suggested cause) and corrected only via an audited, explicitly approved adjustment workflow (out of scope for auto-fixing!).

---

## 11. RLS and Authorization Design (CONFIRMED Pattern + PROPOSED Tables)
- Every raw SQL query uses existing **`ExecuteWithTenantRlsAsync`** (`SET LOCAL`, PgBouncer-safe).
- Both new tables (`inventory_transfer_requests`, `inventory_transfer_request_batches`) enforce:
  - `ENABLE ROW LEVEL SECURITY`
  - `FORCE ROW LEVEL SECURITY`
  - `fpc_tenant_isolation_policy` (`USING`: `fpc_id = current OR is_tsf_admin = 'true'`; `WITH CHECK`: `fpc_id = current`).
- **Permissions:**
  - Read endpoints (`godowns`, `transfer-requests`, `reconciliation`): `inventory:view` + `[AllowCrossTenant]` (`TsfAdmin` read-only).
  - Write endpoints (`create`, `approve`, `reject`, `reverse`): `inventory:update` (NO `[AllowCrossTenant]`; `TsfAdmin` → `403`).
  - Explicit service-layer ownership checks on `fromStoreId`, `toStoreId`, `itemId`, and `batchId` before any read/write.

---

## 12. Database Entity & Migration Design (PROPOSED — Local Dev Only)

Single additive, reversible migration: **`AddGodownTransferSystem`** *(never modify applied migrations)*:

1. **`public.inventory_transfer_requests`**: `id`, `fpc_id`, `reference_number`, `stock_domain`, `item_ref_id`, `commodity_id`, `item_name_snapshot`, `unit`, `from_store_id`, `to_store_id`, `quantity`, `batch_selection_mode` (`FEFO`/`Manual`), `include_expired`, `status` (`Pending`/`Completed`/`Rejected`/`Reversed`), `requested_by_user_id`, `requested_by_name_snapshot`, `requested_at_utc`, `reviewed_by_user_id`, `reviewed_by_name_snapshot`, `reviewed_at_utc`, `reversed_by_user_id`, `reversed_by_name_snapshot`, `reversed_at_utc`, `remarks`, `rejection_reason`, `reversal_reason`, `idempotency_key`, `idempotency_payload_hash`, audit/soft-delete columns, `xmin` concurrency token.
   - Checks: `quantity > 0`, `from_store_id <> to_store_id`, valid `status`/`stock_domain`/`batch_selection_mode`, required reasons on `Rejected`/`Reversed`.
   - Unique indexes: `ux_inventory_transfer_requests_fpc_ref`, `ux_inventory_transfer_requests_fpc_idempotency`.
   - Lookup index: `ix_inventory_transfer_requests_fpc_status_date`.
   - Forced RLS policy.
2. **`public.inventory_transfer_request_batches`**: `id`, `fpc_id`, `transfer_request_id` (FK → `inventory_transfer_requests`, `ON DELETE RESTRICT`), `source_batch_id` (FK → `store_input_batches`), `destination_batch_id` (FK → `store_input_batches`), `batch_number_snapshot`, `supplier_id_snapshot`, `manufacturing_date_snapshot`, `expiry_date_snapshot`, `original_unit_cost_snapshot` (`numeric(18,4)`), `quantity` (`numeric(18,3)` > 0), `unit`, `is_reversed`, `created_at_utc`.
   - Unique index: `ux_inventory_transfer_request_batches_req_src_dest` (`(fpc_id, transfer_request_id, source_batch_id, destination_batch_id)`).
   - Forced RLS policy.
3. **Existing tables reused unchanged:** `stores`, `inventory_stock_balances`, `inventory_stock_ledger`, `store_input_batches`, `store_input_batch_ledger`, `inventory_commodity_settings`, `inventory_farmer_product_settings`, `fpc_document_sequences`.

---

## 13. API Contracts (PROPOSED — Existing APIs Unchanged)

| Endpoint | Auth | Purpose | Key Errors |
|---|---|---|---|
| `GET /api/v1/inventory/godowns` | `inventory:view` + `[AllowCrossTenant]` | 4 KPIs, godown cards (`commodityQuantityKg` + separate `farmerProductsByUnit[]`, `itemCount`, `lowStockAlertCount`, `lastMovementAtUtc`), paged `transfers`. | `400`, `401`, `403` |
| `GET /api/v1/inventory/transfer-requests` | `inventory:view` + `[AllowCrossTenant]` | Filterable (`status`, `storeId`, `stockDomain`, `search`), sortable, paged transfer list. | `400`, `401`, `403` |
| `GET /api/v1/inventory/transfer-requests/{id}` | `inventory:view` + `[AllowCrossTenant]` | Full detail incl. batch lineage slices (`batches[]`), requester/reviewer/reversal audit. | `401`, `403`, `404` |
| `POST /api/v1/inventory/transfer-requests` | `inventory:update` (FPC-only) | Create `Pending` transfer request (`Produce` or `Input`) with `idempotencyKey`, optional `batchSelectionMode` (`FEFO`/`Manual`) + `manualBatches[]`, `includeExpired`. | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/approve` | `inventory:update` (FPC-only) | Atomically approve & execute domain handler (idempotent replay if already `Completed`). | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/reject` | `inventory:update` (FPC-only) | Reject `Pending` request with mandatory `reason`. | `400`, `403`, `404`, `409` |
| `POST /api/v1/inventory/transfer-requests/{id}/reverse` | `inventory:update` (FPC-only) | Controlled compensating reversal of `Completed` request with mandatory `reason` (full batch check). | `400`, `403`, `404`, `409` |
| `GET /api/v1/inventory/reconciliation` | `inventory:view` + `[AllowCrossTenant]` | Read-only discrepancy report across balances, ledger, batches, and batch ledger. | `401`, `403` |

*(Update `AuthorizationIntentAuditTests.cs`: `+8` permission-gated endpoints.)*

---

## 14. Frontend Component Architecture (PROPOSED)

```text
src/features/inventory/
├── pages/GodownManagementPage.tsx                (/fpc/inventory/godowns; zero useEffect; consolidated ui state)
└── components/godowns/
    ├── GodownKpiGrid.tsx                         (4 KPI cards: Total, Active, Pending transfers, Pending verifications)
    ├── GodownCardGrid.tsx                        (3-col cards: Commodity kg + unit-aware Farmer Products + 3 buttons)
    ├── GodownTransfersTable.tsx                  (9-col table + status pills Pending/Completed/Rejected/Reversed + Review/View)
    ├── GodownTransferRequestModal.tsx            (Supports Produce & Input! Shows FEFO preview / optional batch selector; UUID idempotencyKey)
    └── GodownTransferReviewModal.tsx             (Review Approve/Reject, View batch lineage slices, Controlled Reverse action)
```
- Reuses `InventoryPageTabs`, `Modal`, `Input`, `Select`, `Textarea`, `Button`, `Pagination`, `usePaginationState`, `inventory.css`.
- Zero `useEffect`, zero hardcoded sample data, zero changes to global shell or `/fpc/stores`.

---

## 15. Detailed Testing Matrix

| Test Area | Expected Result |
|---|---|
| Commodity transfer Create → Approve | Stock unchanged while `Pending`; on `Approve`, source `-Q`, dest `+Q`, 2 ledger rows (`GODOWN_TRANSFER`), valuation unchanged. |
| Input FEFO batch-aware transfer | Allocates earliest non-expired expiry first, null-expiry last; preserves `batch_number`, `unit`, `supplier_id`, `manufacturing_date`, `expiry_date`, `original_unit_cost`; updates all 4 tables + lineage table; **zero** GRN created. |
| Batch merge & cost conservation | Merging two valued batches computes exact 4dp weighted average; merging valued + `NULL`-cost creates separate batch row (no cost distortion!); total FPC valuation delta = `₹0.00`. |
| Expired batch validation | Excluded from FEFO by default; rejected unless explicit `includeExpired` (if authorized per `DEC-G02`). |
| Reserved & insufficient stock | Rejects when `onHand - reserved < Q` or `SUM(eligibleBatch) < Q` (`BATCH_POOL_SHORTFALL`, e.g., legacy `Paddy` 25 kg gap). |
| Mixed units | `commodityQuantityKg` and `farmerProductsByUnit[]` never summed in SQL, DTO, or UI. |
| Concurrent approval (same request) | 1 succeeds (`Completed`), 1 returns idempotently; ledger count = exactly 2 rows. |
| Competing requests (limited stock) | Exactly 1 succeeds; other gets `409 INSUFFICIENT_STOCK`; zero negative stock. |
| Opposing transfers (`A→B` & `B→A`) | Both succeed cleanly with **zero deadlocks**. |
| Idempotent create (same/mismatched payload) | Same hash returns original request; mismatched hash returns `409`. |
| Transaction rollback on mid-way failure | All 4 tables + request status roll back atomically (zero orphaned ledger or batch rows). |
| Controlled reversal (intact & consumed) | Intact: compensating ledger rows, source `ReturnedSaleableQuantity` restored, status `Reversed`. Partially consumed at destination: HTTP `409 DESTINATION_STOCK_ALREADY_CONSUMED`, zero mutation. |
| Reconciliation | Read-only report flags balance-vs-ledger, balance-vs-batch-pool (`Paddy` 25 kg gap!), and batch-vs-batch-ledger deltas without modifying stock. |
| RLS & Authorization | FPC A cannot view/approve/reverse FPC B; `TsfAdmin` gets `200` on GET and `403` on all POST writes; `AuthorizationIntentAuditTests` passes. |
| Regressions | `POST /api/v1/inventory/transfers`, `/fpc/stores`, Overview, Commodity, Farmer Products, Goods Receipt, Farmer Purchase all pass unchanged. |
| Frontend Vitest & Live Browser | All 4 KPIs, 3-col cards, unit separation, transfer modal (both domains), review/reverse modal, duplicate-submit guard, 7 global tabs, zero console/network errors. |

---

## 16. Regression Protection
Strictly untouched: `POST /api/v1/inventory/transfers`, `/fpc/stores`, `/fpc/stores/:storeId`, `CommodityInventoryPage` inner 7 tabs, `InventoryItemsPage` register/read-only history, `GoodsReceiptService`, `FarmerPurchaseService`, all applied migrations, all WIP tables (`inventory_items`, `inventory_item_stocks`, `inventory_movements`), and all existing uncommitted work in both repos.

---

## 17. Phased Implementation Plan
- **Phase 0:** Read-only Git & DB baseline verification.
- **Phase 1:** Confirm `DEC-G01`–`DEC-G06` (Section 20) + explicit implementation approval.
- **Phase 2:** Entities, EF configs, `AddGodownTransferSystem` migration (forced RLS) applied to local `fpc_management_dev` only.
- **Phase 3:** Reusable `FefoBatchSelector`, `ProduceTransferHandler`, `InputBatchTransferHandler`, `GodownTransferService`, `InventoryReconciliationService`.
- **Phase 4:** `InventoryService.Godowns.cs` (via `ExecuteWithTenantRlsAsync`), 8 thin endpoints in `InventoryController.cs`, update `MANUAL_TRANSFER`+`GODOWN_TRANSFER` exclusions in daily KPIs.
- **Phase 5:** Comprehensive xUnit test suite (Section 15) + `AuthorizationIntentAuditTests` + `EXPLAIN ANALYZE`.
- **Phase 6:** Frontend endpoints, types, RTK Query hooks, `components/godowns/*`, `GodownManagementPage.tsx`, route `/fpc/inventory/godowns`, `inventory.css`, `Godowns` pill wiring.
- **Phase 7:** Frontend Vitest, ESLint, `npm run build`, and full regression verification.
- **Phase 8:** Live browser E2E verification + screenshot comparison against reference image.
- **Phase 9:** Final verification & delivery report.

---

## 18. File-by-File Modification Matrix (PROPOSED)

| Repo | Path | Action | Responsibility |
|---|---|---|---|
| Backend | `src/Fpc.Domain/Entities/InventoryEntities.cs` | Modify | `InventoryTransferRequestStatus`, `InventoryTransferRequest`, `InventoryTransferRequestBatch`. |
| Backend | `src/Fpc.Infrastructure/Persistence/Configurations/InventoryConfigurations.cs` | Modify | Table configs, checks, unique indexes, FKs. |
| Backend | `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs` & `FpcDbContext.cs` | Modify | Expose both new `DbSet`s. |
| Backend | `src/Fpc.Infrastructure/Migrations/<ts>_AddGodownTransferSystem.cs` | Create | Additive reversible migration with forced RLS. |
| Backend | `src/Fpc.Application/Features/Inventory/GodownTransferContracts.cs` | Create | `IStockTransferDomainHandler`, `IGodownTransferService`, `IInventoryReconciliationService`, DTOs. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/Transfers/FefoBatchSelector.cs` | Create | Shared FEFO ordering & expiry filter helper. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/Transfers/ProduceTransferHandler.cs` | Create | Produce handler wrapping `IStockPostingService.PostTransferAsync`. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/Transfers/InputBatchTransferHandler.cs` | Create | Full atomic batch-aware Input transfer & reversal handler. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/Transfers/GodownTransferService.cs` | Create | Shared lifecycle, tx ownership, locks, idempotency, audit. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/InventoryReconciliationService.cs` | Create | Read-only 4-table reconciliation engine. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/InventoryService.Godowns.cs` | Create | Godown KPIs & card CTEs via `ExecuteWithTenantRlsAsync`. |
| Backend | `src/Fpc.Infrastructure/Features/Inventory/InventoryService.cs` & `InventoryService.FarmerProducts.cs` | Modify | Exclude `GODOWN_TRANSFER` from daily IN/OUT KPIs alongside `MANUAL_TRANSFER`. |
| Backend | `src/Fpc.Api/Controllers/V1/InventoryController.cs` | Modify | Add 8 thin endpoints; register services in DI. |
| Backend | `tests/Fpc.Tests/Features/Inventory/GodownTransferTests.cs` & `AuthorizationIntentAuditTests.cs` | Create/Modify | Complete test suite (Section 15). |
| Frontend | `src/shared/api/endpoints/inventory.endpoints.ts`, `types/inventory.types.ts`, `api/inventoryApi.ts` | Modify | Godown, transfer request, reverse, reconciliation hooks. |
| Frontend | `src/features/inventory/pages/GodownManagementPage.tsx` | Create | Main page at `/fpc/inventory/godowns`. |
| Frontend | `src/features/inventory/components/godowns/*` (5 files) | Create | KPI grid, card grid, transfers table, request & review/reverse modals. |
| Frontend | `src/roles/fpc-admin/routing/index.tsx` | Modify | Register `inventory/godowns`. |
| Frontend | `src/features/inventory/pages/{InventoryOverviewPage,CommodityInventoryPage,InventoryItemsPage}.tsx` | Modify | Repoint `godowns` pill (+ optional `?storeId=` init). |
| Frontend | `src/styles/components/inventory.css` | Modify | Centralized `.inventory-godown-*` classes. |
| Frontend | `src/features/inventory/InventoryModule.test.tsx` | Modify | Godown & transfer workflow tests. |

---

## 19. Acceptance Criteria
- [ ] Both **Produce/Commodity (`kg`)** AND **Input/Farmer Product (batch-aware FEFO)** godown transfers work permanently through one shared approval workflow.
- [ ] Atomic coordination across `store_input_batches`, `store_input_batch_ledger`, `inventory_stock_balances`, `inventory_stock_ledger`, `inventory_transfer_requests`, and `inventory_transfer_request_batches` verified.
- [ ] Total inventory valuation conserved across transfers (net delta `₹0.00`); zero GRNs fabricated; zero farmer selling price used.
- [ ] Deadlock-proof global lock order, concurrent approval safety, idempotent create/approve, and controlled compensating reversal verified via automated tests.
- [ ] Read-only reconciliation detects balance-vs-ledger, balance-vs-batch-pool (`Paddy` 25 kg gap), and batch-vs-batch-ledger deltas without mutating stock.
- [ ] Forced PostgreSQL RLS, `ExecuteWithTenantRlsAsync`, ownership checks, and `TsfAdmin` read-only (`403` on writes) verified.
- [ ] Reference screenshot UI matched cleanly with zero unnecessary `useEffect`, zero hardcoded values, and zero regressions across existing pages/APIs/migrations/uncommitted work.
- [ ] `dotnet build`, `dotnet test`, ESLint, Vitest, `npm run build`, `EXPLAIN ANALYZE`, and live browser check all pass.

---

## 20. Remaining Business Decisions & Risks

| ID | Decision Required | Status | Recommended Default |
|---|---|---|---|
| **DEC-G01** | **Self-approval policy:** Can the `FpcAdmin` who created a transfer request approve it? | **DECISION REQUIRED** | **Yes** (single-admin FPCs would deadlock otherwise); always audit `requested_by` & `reviewed_by`. |
| **DEC-G02** | **Expired Input batches:** Block expired batch transfers completely, or allow with explicit `includeExpired` quarantine flag? | **DECISION REQUIRED** | Block by default in FEFO; allow explicit `includeExpired` only with warning + audit flag. |
| **DEC-G03** | **`Pending verifications` KPI:** Display `Not configured` now vs build separate physical stock-count module? | **DECISION REQUIRED** | **`Not configured`** now (separate follow-up module). |
| **DEC-G04** | **Partial transfer reversal:** Full reversal only in v1 vs partial reversal? | **DECISION REQUIRED** | **Full reversal only** in v1 (cleaner batch lineage & invariant guarantees). |
| **DEC-G05** | **`View Stock` button destination:** Navigate to `?storeId=` filtered Commodity/Farmer Products page vs dual-domain read-only modal? | **DECISION REQUIRED** | Navigate to `/fpc/inventory/commodity?storeId={id}` (with `?storeId=` URL init added to both pages) — or dual-domain modal if preferred. |
| **DEC-G06** | **Global `Godowns` pill route:** Move pill target to `/fpc/inventory/godowns` while keeping `/fpc/stores` intact? | **DECISION REQUIRED** | **Yes.** |
| **Key Risk** | **Legacy non-batch stock (`Paddy` 25 kg gap)** | **CONFIRMED** | Input transfer approval fails fast with `409 BATCH_POOL_SHORTFALL` instead of corrupting batches; surfaced transparently by `GET /api/v1/inventory/reconciliation`. |
