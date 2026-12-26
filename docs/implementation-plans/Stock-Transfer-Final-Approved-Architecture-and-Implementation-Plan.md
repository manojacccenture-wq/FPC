# Stock Transfer Module — Final Consolidated Architecture & Implementation Plan

> **Document Status:** All 10 Business/Technical Decisions (`U-01`–`U-07`, `T-01`–`T-03`) **+ Technical Safeguards (`S-01`–`S-04`) + PostgreSQL Concurrency Audit + Automated Architecture Enforcement** Incorporated — **PLANNING ONLY: SEPARATE EXPLICIT IMPLEMENTATION APPROVAL STILL REQUIRED**  
> **Prepared Date:** 2026-12-22  
> **Frontend Repository:** `D:\Manoj_Space\projects\FPC`  
> **Backend Repository:** `D:\Manoj_Space\projects\FPC Backend`  
> **Local Database (Read-Only Inspected):** PostgreSQL `fpc_management_dev` (`localhost:5432`)  
> **Reference Screenshot:** `media_1797935695215_a6dcfbef.jpg` (**Stock Transfers** register)  
> **Historical Plans Preserved Unchanged:**
> - `Godown-Management-Updated-Implementation-Plan.md`
> - `Godown-Management-Permanent-Architecture-and-Implementation-Plan.md`
> - `Godown-Management-Implementation-Plan-Stock-Transfer-Deferred.md`
> - `Stock-Transfer-Permanent-Architecture-and-Implementation-Plan-Final-Review.md`

> [!IMPORTANT]
> **Strict Protection & Approval Gate:** Zero frontend source files, backend source files, components, routes, sidebar items, APIs, permissions, migrations, database records, store data, schemas, packages, or production resources were created or modified. Repository and PostgreSQL inspections were strictly read-only. This document is **self-contained and planning-only**. Implementation begins only after a separate, explicit authorization message.

### Evidence & Status Legend
- **`CONFIRMED EXISTING BEHAVIOUR`** — Directly verified in live source code (exact path & line cited) or read-only PostgreSQL queries (`fpc_management_dev`, 2026-12-22).
- **`APPROVED DECISION`** — Finalized owner decision (`U-01`–`U-07`, `T-01`–`T-03`, UI/navigation rules).
- **`FINALIZED SAFEGUARD`** — Finalized technical safeguard (`S-01`–`S-04`) and concurrency contract.
- **`PROPOSED IMPLEMENTATION`** — Target design awaiting explicit implementation approval.
- **`AUTOMATED ENFORCEMENT`** — CI/test gate failing the build on contract violations.
- **`FUTURE CONDITIONAL REQUIREMENT`** — Mandatory only if a disabled/unimplemented feature is introduced later.
- **`REMAINING LIMITATION`** — Honest blind spot / operational risk tracked without inventing guarantees.

---

## 1. Executive Summary & Decision / Safeguard Register

This self-contained specification defines the permanent **Stock Transfer Module** for both **Produce / Commodity (`kg`)** and **Input / Farmer Product (FEFO batch- and exact-value-tracked)** stock.

| ID | Topic | Final Decision / Safeguard | Label |
|---|---|---|---|
| **U-01** | Single-admin self-approval | Disabled by default (`allow_single_admin_self_approval = false`). Requires explicit enablement, ≥20-char justification, immutable audit, live `eligibleApproverCount == 1`. Auto-disabled when ≥2 eligible FPC Admins exist. | `APPROVED DECISION` |
| **U-02** | Expired Input batches | Excluded by default in `Standard` FEFO transfers. Separate `QuarantineDisposal` exception requires `inventory:approve`, ≥15-char reason, designated quarantine destination (`T-02`), and immutable audit. | `APPROVED DECISION` |
| **U-03** | Batch selection (v1) | **Automatic deterministic FEFO only** in v1 (`expiry ASC NULLS LAST`, `created_at_utc`, `batch_number`, `id`). Zero manual batch selection UI/API in v1; `IInputBatchSelector` seam preserved. | `APPROVED DECISION` |
| **U-04** | Partial reversal (v1) | Enabled in v1 alongside full reversal, capped by eligible remaining destination stock attributable to the original transfer. Preserves downstream lineage (`A → B → C`) and ledger immutability. | `APPROVED DECISION` |
| **U-05** | Godown page integration | Isolated **Phase 5** after transfer APIs are live: live pending counts on `GodownManagementPage` and history on `GodownDetailPage`, graceful fallback, zero fake records. | `APPROVED DECISION` |
| **U-06** | `Paddy` 25 kg gap & GRN bug | Preserve `Paddy` (`225 kg` balance vs `200 kg` batch pool) untouched; read-only reconciliation warning; block transfers > `200 kg` (`409 BATCH_POOL_SHORTFALL`). Fix `GoodsReceiptService.cs:448,473` (`??=`) separately (`BUG-GRN-NULLCOST`). | `APPROVED DECISION` |
| **U-07** | Draft handling | Drafts support Edit, Submit, and Cancel (mandatory reason ≥5 chars). **Never hard-delete** transfer requests, status history, lineage edges, or ledger rows. | `APPROVED DECISION` |
| **T-01** | Governance ownership | **FPC Admin exclusively** manages all Stock Transfer operations and policy configuration (own FPC only). Zero mandatory TSF Admin involvement. | `APPROVED DECISION` |
| **T-02** | Quarantine destination | Add `is_quarantine_location BOOLEAN NOT NULL DEFAULT FALSE` to **`stores`**. Only active, same-FPC stores with `is_quarantine_location = true` can receive `QuarantineDisposal` stock (validated server-side on Submit & Approve). | `APPROVED DECISION` |
| **T-03** | Draft visibility | All users with `inventory:view` in the same FPC can view all `Draft` transfers across list, detail, search, pagination, and KPI queries. Viewing grants zero mutation rights. | `APPROVED DECISION` |
| **S-01** | Quarantine Auth Safeguard | Dedicated **`store:manage_quarantine`** permission (`FpcAdmin`-only, hard-blocked for `TsfAdmin` even with `tsf:all`, **NOT** implied by `store:update`) + live DB `RoleType.FpcAdmin` check. Omitted from `CreateStoreRequest` / `UpdateStoreRequest`. | `FINALIZED SAFEGUARD` |
| **S-02** | Transactional Approval & Concurrency Safeguard | Shared **`inv-trf-policy:{fpcId}`** advisory lock + **`FOR SHARE OF m, r`** on live `user_fpc_memberships`/`roles` + **`FOR SHARE`** on policy & quarantine store + **`FOR UPDATE`** on transfer request inside `READ COMMITTED` tx. Verified against **every** membership/role mutation path in the repo (§3.2). | `FINALIZED SAFEGUARD` |
| **S-03** | DB Valuation Conservation Tests | Real-PostgreSQL integration suite (`StockTransferValuationConservationTests`) proving **exact `₹0.00` conservation** on persisted DB rows across normal, repeated partial, reversal, `NULL`-cost, `0.00` zero-value, rounding boundary, rollback, and concurrency scenarios. | `FINALIZED SAFEGUARD` |
| **S-04** | Automated Lock Enforcement | `IInventoryPolicySyncLock` contract + zero-new-package **`InventoryPolicySyncLockArchitectureTests.cs`** (matching `AuthorizationIntentAuditTests` convention) + synthetic negative scanner tests + real-PostgreSQL `pg_locks` verification. | `AUTOMATED ENFORCEMENT` |
| **UI** | Layout & navigation | Mirror **Farmer module** architecture. Add `Inventory → Transfers` (`/fpc/inventory/transfers`) to left sidebar; **no duplicate top header, no horizontal 7-pill bar**. | `APPROVED DECISION` |

---

## 2. Confirmed Existing Behaviour (Full Repository & Local DB Audit)

**Status:** `CONFIRMED EXISTING BEHAVIOUR`

### 2.1 Roles, Permissions, Auth & Database Facts
- **`DbInitializer.cs:19–125` & live `public.roles`:** `FpcAdmin` (`role_type = 2`) holds `fpc:update`, `store:view/create/update/delete`, `inventory:view/create/update/delete`. `TsfAdmin` (`role_type = 1`) holds `tsf:all`, `tsf:cross_tenant_read`, `tsf:manage_fpc`, `store:view`, `inventory:view`. All 5 legacy roles (`Accountant`, `BodMember`, `Ceo`, `FarmerMember`, `FieldOfficer`) have **zero** permissions. **Neither `inventory:approve` nor `store:manage_quarantine` exists today.**
- **`PermissionAuthorizationHandler.cs:17–120`:** Hard-blocks `TsfAdmin` on `Permissions.IsFpcAdminOnlyPermission(...)`. Caches live permissions briefly (`auth:live_role_perms:{userId}:{role}:{fpcId}`) — never trusted as authoritative approver count during approval transactions.
- **`user_fpc_memberships` live schema & unique constraint (`UserFpcMembershipConfiguration.cs:30–31`):** `id`, `user_id`, `fpc_id`, `role_id`, `is_active`, `assigned_at_utc`, `is_deleted`, `concurrency_token` (`bigint`). Unique index on **`(user_id, fpc_id)`**.
- **PostgreSQL `fpc_management_dev` live facts:** Quantities `numeric(18,3) NOT NULL`; `store_input_batches.original_unit_cost` `numeric(18,4) NULL` (no `remaining_value` col yet); `ck_store_input_batches_balance` enforced; **forced RLS (`t/t`)** on all 7 inspected core tables; **`17/18`** FPCs with admins have **`fpc_admin_count = 1`** (`Sahyadri Agro Producer Company Limited`: `0` admins, `3` members); **`Paddy` (`INP-2026-0002`)** = `225.000 kg` balance vs `200.000 kg` across 3 active batches (`+25.000 kg` legacy gap); all 7 active Input batches have `original_unit_cost IS NULL`.
- **Existing controllers (26 total):** No `UsersController` or runtime membership/role-management controller exists today.

### 2.2 Complete Membership & Role Mutation Workflow Inventory (Exhaustive Repo Scan)

Scanned all `.cs` files under `D:\Manoj_Space\projects\FPC Backend\src` (excluding `Migrations`, `obj`, `bin`) for `UserFpcMembership`, `PermissionsJson`, `.Roles.Add/Remove/Update`, and `BeginTransaction`:

| # | Workflow | Verified Source File & Method | Database Mutation | Lock Acquired Today? | Required Action |
|---|---|---|---|---|---|
| **1** | **FPC onboarding & initial admin membership creation** | `FpcInvitationService.CreateInvitationAsync` (`FpcInvitationService.cs:170–201`) | `INSERT` into `user_fpc_memberships` (`RoleId = fpcAdminRole.Id`, `IsActive = true`) for a brand-new `fpc.Id` in same tx | **No** | **Proposed:** Acquire `inv-trf-policy:{fpc.Id}` immediately after `BeginTransactionAsync` (defense-in-depth; zero contention because `fpc.Id` is newly generated). |
| **2** | **FPC soft-delete & membership revocation** | `FpcService.DeleteFpcAsync` (`FpcService.Workflows.cs:525–556`) | `UPDATE user_fpc_memberships SET is_deleted = true, is_active = false WHERE fpc_id = @id` | **No** | **Proposed:** Acquire `inv-trf-policy:{id}` immediately after `BeginTransactionAsync` (before reading/mutating memberships) so deletion never races with an in-flight approval. |
| **3** | **Startup system role permission sync** | `DbInitializer.SeedSystemRolesAsync` (`DbInitializer.cs:162–207`), invoked at **`Program.cs:195`** | `INSERT` / `UPDATE roles.permissions_json` | **No** | Runs synchronously **before** `app.Run()` (`Program.cs:326`) on single-instance boot. **Rolling-deploy safeguard:** wrap in `pg_advisory_xact_lock('rbac:seed_system_roles')` if multiple instances boot concurrently (`REMAINING LIMITATION`). Any **future** runtime role editor **must** acquire `IInventoryPolicySyncLock` sorted asc across affected FPCs (`FUTURE CONDITIONAL REQUIREMENT`). |
| **4** | **Dev-only demo seeding** | `DbInitializer.SeedDemoDataAsync` (`DbInitializer.cs:306`), invoked at **`Program.cs:223`** | `INSERT` into `user_fpc_memberships` | **No** | Development startup only (before `app.Run()`). No runtime lock needed. |
| **5** | **Direct invitation acceptance *(currently disabled)*** | `FpcInvitationService.CompleteInvitationAsync` (`FpcInvitationService.cs:362–369`) | **None** — unconditionally throws `ConflictException("Direct registration links have been disabled...")` | N/A | **Current:** verify non-mutating only (zero membership writes). **Future (`FUTURE CONDITIONAL REQUIREMENT`):** if re-enabled and creates/updates/activates/promotes a membership, **must** acquire `inv-trf-policy:{fpcId}` before mutating and pass a dedicated concurrent-acceptance test. |
| **6** | **Invitation revocation** | `FpcInvitationService.RevokeInvitationAsync` (`FpcInvitationService.cs:338–360`) | `UPDATE fpc_invitations SET status = Revoked` (**does NOT modify `user_fpc_memberships`**) | No | None for maker-checker (no membership mutation). |
| **7** | **2nd FPC Admin addition / role promotion / demotion / deactivation / reactivation / `role_id` change / bulk assignment** | **Not implemented in repository today** (verified across all 26 controllers & all services; no `UsersController` or runtime role editor exists) | N/A | N/A | **`FUTURE CONDITIONAL REQUIREMENT` + `AUTOMATED ENFORCEMENT`:** must route through shared **`IInventoryPolicySyncLock`** (sorted asc by `fpcId` for multi-FPC/bulk) inside the mutating tx, enforced by `InventoryPolicySyncLockArchitectureTests.cs` (§3.5). |

---

## 3. Technical Safeguards — Authorization, Concurrency & Exact Valuation

**Status:** `FINALIZED SAFEGUARD`

### 3.1 Safeguard `S-01` — Quarantine Designation Restricted Strictly to FPC Admin
- Add dedicated permission **`Permissions.Store.ManageQuarantine = "store:manage_quarantine"`** in both `IsMutationPermission` and `IsFpcAdminOnlyPermission` (hard-blocks `TsfAdmin`, even with `tsf:all`), seeded exclusively to `RoleType.FpcAdmin`.
- **Omit** `isQuarantineLocation` from `CreateStoreRequest` and `UpdateStoreRequest` — ordinary `store:create`/`store:update` callers can never touch quarantine status.
- Gate `PATCH /api/v1/stores/{id:guid}/quarantine` with `[RequirePermission(Permissions.Store.ManageQuarantine)]` (**no** `[AllowCrossTenant]`) + live DB check in `StoreService.UpdateStoreQuarantineAsync` confirming caller holds an active `RoleType.FpcAdmin` membership for `store.FpcId`.
- Block clearing when `Pending` inbound `QuarantineDisposal` transfers exist (`409 PENDING_QUARANTINE_TRANSFERS_EXIST`). Write immutable `AuditLog` (`StoreQuarantineDesignationChanged`). Existing Store Management APIs/permissions remain untouched.

### 3.2 Safeguard `S-02` — `IInventoryPolicySyncLock` Contract, Transactional Maker-Checker & Global Lock Order

#### Shared Locking Contract (`IInventoryPolicySyncLock` — `PROPOSED IMPLEMENTATION`)
```csharp
public interface IInventoryPolicySyncLock
{
    /// <summary>Acquires pg_advisory_xact_lock('inv-trf-policy:{fpcId}') inside the active PostgreSQL transaction.</summary>
    Task AcquireAsync(Guid fpcId, CancellationToken ct = default);

    /// <summary>Acquires policy locks for all distinct affected FPCs in strictly ascending Guid order (deadlock-free).</summary>
    Task AcquireSortedAsync(IEnumerable<Guid> fpcIds, CancellationToken ct = default);
}
```
- **Mandatory rules (enforceable via §3.5):**
  1. Every runtime operation affecting Stock Transfer approver eligibility **must** call `AcquireAsync` / `AcquireSortedAsync` **before** its mutation inside the **same** PostgreSQL transaction: adding an FPC Admin, promoting/demoting an FPC Admin, deactivating/reactivating a membership, revoking/deleting a membership, changing `role_id`, changing `roles.permissions_json` affecting `inventory:approve`, bulk membership/role assignments, and future membership-mutating invitation acceptance.
  2. Multi-FPC / bulk operations **must** call `AcquireSortedAsync` (strictly ascending `fpcId` order) **before** taking any Level 2–7 locks.
  3. `ApproveAsync` **must** call `AcquireAsync` **before** querying live eligible approvers.
  4. Never substitute cached permissions, JWT claims, frontend state, or in-memory locks for the PostgreSQL transaction-scoped advisory lock.
- **Startup role synchronization (`CONFIRMED EXISTING BEHAVIOUR` + `REMAINING LIMITATION`):** `DbInitializer.SeedSystemRolesAsync` executes synchronously at **`Program.cs:195`** before `app.Run()` (`Program.cs:326`), so single-instance startup has zero concurrent HTTP approvals. During **multi-instance rolling deploys**, an initializing instance can execute `UPDATE roles` while an existing instance serves approvals: existing `FOR SHARE OF m, r` protects in-flight approvals, and wrapping startup seeding in `pg_advisory_xact_lock('rbac:seed_system_roles')` prevents concurrent seeders from colliding.

#### Canonical Global Lock Order (Single Total Order Across ALL Workflows)
Every transaction acquires PostgreSQL locks strictly in this **acyclic top-to-bottom order**:

```text
Level 1: inv-trf-policy:{fpcId}                        (pg_advisory_xact_lock; sorted asc by fpcId for multi-FPC/bulk)
           Used by: ApproveAsync, PUT /transfer-policy, DeleteFpcAsync, CreateInvitationAsync,
                    and ALL future membership/role mutation & permission-editing services
Level 2: inv-trf-req:{fpcId}:{transferId}              (pg_advisory_xact_lock; or inv-trf-create:{fpcId}:{idemKey})
           Used by: Create/Edit/Submit/Approve/Reject/Cancel/Reverse
Level 3: seq:{fpcId}:INV_STK_TRF:{fy}                  (NumberSequenceService — Create/Submit only)
Level 4: Row locks on auth/policy/store metadata       (FOR UPDATE transfer_request; FOR SHARE memberships, roles, policy, dest store)
Level 5: stock-input:{fpcId}:{productId}               (Input only, sorted asc — matches GRN:120 & FP:201!)
Level 6: store-batch:{fpcId}:{storeId}:{productId}     (Input only, sorted asc by storeId, productId — matches GRN:365 & FP:202!)
Level 7: stock:{fpcId}:{storeId}:{domain}:{itemRefId}  (sorted asc by storeId, itemRefId — matches GRN, FP & PostTransferAsync!)
```

- **Multi-FPC bulk interaction:** A multi-FPC bulk membership/role operation acquires **all** Level 1 locks sorted ascending (`OrderBy(fpcId)`) upfront and does **not** touch Levels 2–7. Single-FPC approvals acquire only their own Level 1 lock before descending through `L2 → L4 → L5 → L6 → L7`. Zero cycle exists across any pair of workflows.
- **Verified compatibility with existing workflows:**
  - `GoodsReceiptService.cs`: `receipt-idem` → `po-lifecycle` → **Level 5 → Level 6 → Level 7** *(compatible — never touches Levels 1–4)*.
  - `FarmerPurchaseService.Workflows.cs`: `farmer-purchase-create-idem` → **Level 5 → Level 6** → `farmer-ledger` → **Level 7** *(compatible — Stock Transfer never touches `farmer-ledger`, and shared levels remain strictly `5 → 6 → 7`)*.
  - `StockPostingService.PostTransferAsync`: **Level 7** sorted by `storeId` *(compatible)*.
  - `FpcInvitationService.CreateInvitationAsync` & `FpcService.DeleteFpcAsync`: **Level 1** *(compatible — never touch Levels 2–7)*.

#### Exact `GodownTransferService.ApproveAsync` Algorithm (`READ COMMITTED`)
1. Reject immediately if `_tenantContext.IsTsfAdmin` (`403 FORBIDDEN`) or `fpcId == Guid.Empty` (`403`).
2. Inside `CreateExecutionStrategy().ExecuteAsync()`, begin PostgreSQL `READ COMMITTED` transaction:
   - Acquire **Level 1** `inv-trf-policy:{fpcId}`.
   - Acquire **Level 2** `inv-trf-req:{fpcId}:{transferId}`.
   - **Level 4a:** Reload `inventory_transfer_requests` row `FOR UPDATE` (same `fpc_id`, `!is_deleted`). Return `404` if missing; idempotent replay if `Completed` with same `idempotencyKey`; `409 INVALID_TRANSFER_STATUS` if not `Pending`.
   - **Level 4b:** Query live eligible approvers directly from PostgreSQL (bypassing cache) **with `FOR SHARE OF m, r`**:
     ```sql
     SELECT m.user_id
     FROM public.user_fpc_memberships m
     JOIN public.roles r ON r.id = m.role_id
     WHERE m.fpc_id = @fpcId
       AND m.is_active = true
       AND m.is_deleted = false
       AND r.is_deleted = false
       AND r.role_type = 2  -- RoleType.FpcAdmin
       AND (r.permissions_json::jsonb ? 'inventory:approve')
     FOR SHARE OF m, r;
     ```
   - Verify `currentUserId ∈ eligibleApproverIds` (else rollback + **`403 FORBIDDEN`**).
   - **Level 4c:** Read `fpc_inventory_transfer_policies` row `FOR SHARE` (missing row ⇒ `allow_single_admin_self_approval = false`).
   - Evaluate maker-checker:
     - `isMaker = (currentUserId == req.CreatedByUserId || currentUserId == req.SubmittedByUserId)`.
     - `!isMaker` → **allow** (`isSelfApproved = false`).
     - `isMaker && eligibleCount >= 2` → rollback + **`409 MAKER_CHECKER_VIOLATION`**.
     - `isMaker && eligibleCount == 1`:
       - `!policy.AllowSingleAdminSelfApproval` → rollback + **`409 SINGLE_ADMIN_APPROVAL_POLICY_REQUIRED`**.
       - `trimmed(selfApprovalJustification).Length < 20` → rollback + **`400 SELF_APPROVAL_JUSTIFICATION_REQUIRED`**.
       - Else → **allow** (`isSelfApproved = true`, `eligible_approver_count_snapshot = 1`, justification stored).
   - **Level 4d:** Re-read destination `stores` row `FOR SHARE`; verify active, same FPC, and if `QuarantineDisposal` verify `is_quarantine_location = true` (else **`409 DESTINATION_NOT_QUARANTINE_LOCATION`**).
   - Acquire **Levels 5 → 6 → 7** in exact canonical order.
   - Execute `ProduceTransferHandler` or `InputBatchTransferHandler` (FEFO + exact `numeric(18,2)` + lineage DAG).
   - Update request status (`Completed`), actor trail, policy snapshots; append immutable `inventory_transfer_status_history` + `AuditLog` (`StockTransferApproved` / `StockTransferSelfApproved`).
   - Commit atomically.

#### PostgreSQL `READ COMMITTED` Transaction Semantics Analysis
*(Why `READ COMMITTED` + Level 1 Advisory Lock + `FOR SHARE OF m, r` is recommended over blind `SERIALIZABLE`)*

| Scenario Under `READ COMMITTED` | Lock Acquired First | Who Waits? | When Change Becomes Visible | Can Count Be Stale / Bypassed? | Deadlock? | Expected Outcome |
|---|---|---|---|---|---|---|
| **1. Approval starts, acquires `inv-trf-policy`, reads admins** | Approval (`L1 → L2 → L4`) | Competing writers wait on `L1` | Snapshot read fresh **after** `L1` acquired (all prior commits visible!) | **No** | No | Exact live eligible count. |
| **2. Conforming tx inserts 2nd `FpcAdmin` membership** | Whichever gets `L1` first | Second tx blocks on `L1` | Immediately when first commits | **No** — second tx sees committed state (`count = 2`) | No | If insert wins: approval sees `2` → **`409`**. If approval wins: insert commits right after with full audit. |
| **3. Non-conforming/manual SQL inserts 2nd `FpcAdmin` (no `L1`)** | Approval holds `FOR SHARE` on *existing* rows only | **Insert does NOT wait!** | Committed after approval snapshot | **YES (phantom insert under `READ COMMITTED`)!** *(Mitigated: no runtime 2nd-admin INSERT endpoint exists today; documented blocking rule for future endpoints!)* | No | **Must enforce `L1` in every future membership writer via `IInventoryPolicySyncLock` + arch test.** |
| **4. Another tx revokes/deactivates current approver** | `L1` + `FOR SHARE OF m, r` | Second tx blocks on `L1` AND row lock (`FOR SHARE` blocks `UPDATE`/`DELETE` even without `L1`!) | After lock release | **No** — even rogue SQL cannot update row mid-approval! | No | If revoke wins: approval sees user absent → **`403`**. |
| **5. Another tx promotes existing user to `FpcAdmin`** | `L1` + `FOR SHARE OF m, r` | Second tx blocks on `L1` AND row lock | After lock release | **No** | No | If promotion wins: approval sees `count = 2` → **`409`**. |
| **6. `PUT /transfer-policy` disables self-approval** | `L1` + `FOR SHARE/UPDATE` | Second tx blocks on `L1` | After lock release | **No** | No | If disable wins: approval sees `false` → **`409 SINGLE_ADMIN_APPROVAL_POLICY_REQUIRED`**. |
| **7. Two approvals run simultaneously on different transfers** | Both serialize on `L1` | Second waits briefly (ms) on `L1` | After first commits | **No** | No | Both evaluate live count cleanly; zero stock overspend or race. |

- **Why NOT switch everything to `SERIALIZABLE`?** In PostgreSQL SSI, `SERIALIZABLE` only detects rw-antidependencies when **both** transactions run at `SERIALIZABLE`. Switching only `ApproveAsync` would *not* block a `READ COMMITTED` phantom `INSERT`, while adding `40001` retry storms and higher latency across unrelated inventory operations. Staying on **`READ COMMITTED` + mandatory `inv-trf-policy:{fpcId}` advisory lock + `FOR SHARE OF m, r`** is faster, simpler, and deterministic.
- **No `40P01` deadlock risk** because `L1 → L2 → L3 → L4 → L5 → L6 → L7` is strictly monotonic across all services (no writer ever acquires `L4`–`L7` before `L1`).

### 3.3 Safeguard `S-03` — Database-Level Exact Valuation Conservation Integration Tests
Dedicated real-PostgreSQL suite: **`StockTransferValuationConservationTests.cs`** (never EF InMemory; transaction rollback for single-connection tests; unique synthetic `fpc_id` + `try/finally` cleanup for multi-connection tests). Asserts **direct SQL queries on persisted rows**:
- **A. Normal transfers:** full, partial, uneven splits, multiple dest batches & cost layers (`₹30` vs `₹35`) → `src_before - src_after == dst_after - dst_before == edge.allocated_value`, `Δ = ₹0.00`.
- **B. Repeated partial transfers:** split `10 kg / ₹333.33` across 5–10 destinations → exact sum `₹333.33` after **every** step.
- **C. Reversals:** full, partial, multiple partial, reversing `PartiallyReversed`, multi-hop (`A→B→C→D`), idempotent retry → `0` duplicate edges/ledger rows, `Δ = ₹0.00`.
- **D. `NULL`-cost batches:** full/partial/reverse + transfer into store holding valued lot → stays `IS NULL`, never merged with valued lot, never fabricated.
- **E. Zero-value batches:** `0.00` value / `0.0000` unit cost → stays `NOT NULL (0.00)`, never becomes `NULL`, zero divide-by-zero.
- **F. Rounding & precision:** 3-way split (`₹100.00 / 3` → `33.33 + 33.34 + 33.33`), `0.001 kg`, 100× repeated transfer+reverse, `numeric(18,2)`/`(18,3)` high-magnitude boundary (`9999999.99`) → exact `Δ = ₹0.00`, final slice absorbs remainder, zero negative `remaining_value`.
- **G. Fault-injected rollback:** failure after source batch debit leaves `0` partial updates across all 6 tables.
- **H. Concurrency:** simultaneous transfers/reversals + concurrent `GRN` + `FarmerPurchase` + `GodownTransfer` → zero `40P01`, zero overspend, exact `Δ = ₹0.00`.

### 3.4 Real PostgreSQL Maker-Checker Concurrency Suite (`StockTransferMakerCheckerConcurrencyTests.cs`)
Uses **≥ 2 independent `NpgsqlConnection`s** with explicit **`TaskCompletionSource` / `SemaphoreSlim` synchronization barriers** (no arbitrary `Thread.Sleep`), capturing exact PostgreSQL `SqlState` (`40P01`, etc.), querying **`pg_locks` (`locktype = 'advisory'`)** to prove physical lock acquisition, deterministic unique-FPC cleanup, and repeated execution (`[Theory]` / loop iterations) — **never EF Core InMemory**:
- **A. Concurrent 2nd-admin insertion** *(via `IInventoryPolicySyncLock`)* — verifies `L1` serialization and exact post-commit maker-checker decision (`409` if 2nd admin committed first).
- **B. Concurrent role revocation** — revokes approver's `FpcAdmin` membership concurrently (both with `L1` and raw `UPDATE` proving `FOR SHARE` blocks mid-flight revocation); verifies revoked user gets `403`.
- **C. Concurrent role promotion** — promotes existing membership to `FpcAdmin` during approval; verifies live eligible count = `2` → `409`.
- **D. Current invitation creation vs disabled acceptance (explicitly separated!):**
  - **Current active workflow (`CreateInvitationAsync`):** verifies `inv-trf-policy:{fpc.Id}` is physically acquired inside the transaction via `pg_locks` during initial `FpcAdmin` membership creation.
  - **Current disabled workflow (`CompleteInvitationAsync`):** verifies it **throws `ConflictException` and performs zero inserts/updates on `user_fpc_memberships`** *(NOT claimed as a membership-mutation concurrency test!)*.
  - **Conditional future test (`FUTURE CONDITIONAL REQUIREMENT`):** if invitation acceptance is ever re-enabled and mutates memberships, a dedicated concurrent-acceptance vs approval test using `L1` becomes mandatory before merge.
- **E. Concurrent policy disable** — disables `allow_single_admin_self_approval` during approval; verifies strict serialization (`409` if disable wins).
- **F. Multiple simultaneous approvals** — runs concurrent approvals on different pending transfers in the same FPC; verifies consistent live eligibility and zero duplicate ledger rows.
- **G. Cross-workflow deadlock regression** — concurrent membership updates + transfer approvals + `GRN` + `FarmerPurchase` + `StockTransfer`; asserts **zero `40P01` deadlocks** and zero partial stock/audit writes.

### 3.5 Safeguard `S-04` — Automated Architecture Enforcement (`InventoryPolicySyncLockArchitectureTests.cs`)

**Status:** `AUTOMATED ENFORCEMENT` *(Zero new NuGet packages — matches existing `Fpc.Tests.csproj`: xUnit, FluentAssertions, Moq, and `AuthorizationIntentAuditTests.cs` convention!)*

#### Evaluated Approaches & Selected Hybrid Strategy
| Approach | Coverage | Fits Existing Repo? | Verdict |
|---|---|---|---|
| External Roslyn analyzer / `NetArchTest` package | High | Requires new NuGet packages & analyzer build pipeline | Deferred (avoid extra deps) |
| Centralized mutation gateway only | Strong for callers that use it | Leaves direct `DbContext` / raw SQL paths unguarded | Partial |
| **Pure xUnit/FluentAssertions Static Repo Scanner + Allowlist + `pg_locks` Runtime Tests + Centralized `IInventoryPolicySyncLock`** | **High across EF Core, direct SQL, ADO.NET, bulk, & new files** | **100% matches `AuthorizationIntentAuditTests` convention** | **RECOMMENDED** |

#### Detection Scope (Scans ALL `.cs` under `src/`, excluding `Migrations`, `obj`, `bin`)
1. **EF Core mutations:** `UserFpcMemberships.(Add|AddRange|Remove|RemoveRange|Update|UpdateRange|ExecuteUpdate|ExecuteDelete)`, `Roles.(Add|AddRange|Remove|RemoveRange|Update|UpdateRange|ExecuteUpdate|ExecuteDelete)`, `Entity is (UserFpcMembership|Role)`, `.RoleId =`, `.PermissionsJson =`, and membership `.IsActive =` / `.IsDeleted =` mutations.
2. **Direct SQL / raw ADO.NET mutations:** case-insensitive `INSERT INTO`, `UPDATE`, `DELETE FROM` targeting `(public\.)?(user_fpc_memberships|roles)`.
3. **Ordering invariant:** For every allowlisted runtime method, verifies `IInventoryPolicySyncLock.AcquireAsync` or `AcquireSortedAsync` appears **before** the mutation call and `SaveChangesAsync` in the same method body.
4. **Multi-FPC bulk rule:** Any call to `AcquireSortedAsync` or bulk loop over memberships must sort distinct `fpcId`s ascending (`OrderBy`).
5. **Minimal explicit allowlist** (matching `AuthorizationIntentAuditTests.KnownAuthorizationDebt`):
   - `FpcInvitationService.CreateInvitationAsync` *(runtime — lock required before `UserFpcMemberships.Add`)*
   - `FpcService.DeleteFpcAsync` *(runtime — lock required before membership `IsDeleted`/`IsActive` updates)*
   - `DbInitializer.SeedSystemRolesAsync` & `DbInitializer.SeedDemoDataAsync` *(startup-only — before `app.Run()`)*
   - Any **future** membership/role mutation service added under an approved centralized gateway.

#### Required Test Cases in `InventoryPolicySyncLockArchitectureTests.cs`
- Scans the **real repository** and fails CI if any unallowlisted file/method introduces a membership or role mutation.
- Verifies existing `CreateInvitationAsync` and `DeleteFpcAsync` acquire `IInventoryPolicySyncLock` **before** mutating.
- Verifies `CompleteInvitationAsync` remains **non-mutating** (contains zero `UserFpcMemberships` / `Roles` writes).
- **Synthetic negative tests** run the scanner directly against inline C# strings proving it **rejects**:
  1. Simulated future 2nd-admin `INSERT` without lock.
  2. Simulated future role promotion (`.RoleId =`) without lock.
  3. Simulated future `inventory:approve` / `PermissionsJson` change without lock.
  4. Lock called **after** `SaveChangesAsync`.
  5. Raw SQL `UPDATE user_fpc_memberships ...` without lock.
  6. Multi-FPC bulk mutation without `AcquireSortedAsync` / ascending `fpcId` sort.

#### Honest Remaining Blind Spots (`REMAINING LIMITATION` — Defense in Depth)
Static C# scanning **cannot** automatically catch:
- Dynamically assembled SQL strings constructed across helper functions at runtime.
- External database procedures, triggers, or direct manual `psql` scripts.
- Reflection-based generic `DbContext.Set<T>()` mutations hiding the entity type at compile time.

**Defense-in-depth mitigations:** `FOR SHARE OF m, r` row locks still block uncoordinated `UPDATE`/`DELETE` on existing memberships/roles; code review checklist enforces `IInventoryPolicySyncLock` on any PR touching `DbSet<T>` or raw SQL; and real-PostgreSQL tests (`pg_locks`) verify actual runtime lock acquisition.

---

## 4. Lifecycle, Permission Matrix & Business Rules

### 4.1 Lifecycle States (`U-01`, `U-04`, `U-07`, `T-03`)
`Draft` (`Continue` / read-only `View`) → `Pending` (`Review` / `View`) → `Completed` (`View` + `Reverse`) → `PartiallyReversed` (`View` + `Reverse remaining`) → `Reversed` (`View`, terminal); plus `Rejected` (`View`, terminal) and `Cancelled` (`View`, terminal — valid from `Draft` & `Pending` with mandatory reason, **never hard-deleted**).

### 4.2 Permission Matrix (`+2` Permissions Only: `inventory:approve` & `store:manage_quarantine`)

| Action | Required Permission(s) | `TsfAdmin` | Non-Admin `store:update` / `inventory:update` | `FpcAdmin` (Own FPC) |
|---|---|---|---|---|
| Read register, **all `Draft`s (`T-03`)**, detail, lineage, reconciliation | `inventory:view` | Read-only (`200`) | Read-only (`200`) | `200` |
| Create / Save `Draft` | `inventory:create` | `403` | Per permission | `200` |
| Edit / Submit `Draft` | `inventory:update` | `403` | Per permission (cannot approve) | `200` |
| Cancel `Draft` / `Pending` (mandatory reason, `U-07`) | `inventory:update` (creator/editor) OR `inventory:approve` | `403` | Creator/editor only | `200` |
| Approve / Reject / Reverse transfer | **`inventory:approve`** | **`403`** | **`403`** | `200` (`S-02`!) |
| Configure `fpc_inventory_transfer_policies` (`T-01`) | **`fpc:update` + `inventory:approve`** | **`403`** | **`403`** | `200` (≥20-char reason + audit) |
| Designate / clear quarantine store (`T-02`, `S-01`) | **`store:manage_quarantine`** + live DB `FpcAdmin` | **`403`** | **`403`** | `200` (`409` if pending inbound) |
| Edit ordinary store details (`PUT /api/v1/stores/{id}`) | `store:update` | `403` | `200` *(no quarantine field!)* | `200` *(no quarantine field!)* |

### 4.3 Domain, FEFO, Lineage, Valuation & Legacy Rules
- **Quarantine (`U-02`, `T-02`):** `Standard` excludes expired batches (`ExpiryDate == null || ExpiryDate >= todayIst`) and rejects `includeExpired = true` (`400`). `QuarantineDisposal` requires active, same-FPC store with `is_quarantine_location = true`, `inventory:approve`, ≥15-char `expired_exception_reason`, and immutable `AuditLog`.
- **FEFO only (`U-03`):** Shared `FefoBatchSelector` (`ExpiryDate == null ? 1 : 0`, `ExpiryDate`, `CreatedAtUtc`, `BatchNumber`, `Id`). Manual batch selection rejected (`400`).
- **Produce handler:** Delegates to `IStockPostingService.PostTransferAsync` (`GODOWN_TRANSFER`, `kg`). Existing `POST /api/v1/inventory/transfers` (`MANUAL_TRANSFER`) untouched.
- **Input handler:** Zero fake GRNs; `BATCH_POOL_SHORTFALL` (`409`) if `batchPool < Q`; atomic updates across batches, batch ledger, lineage DAG, balances, stock ledger. Never reads `input_product_farmer_prices` or GST.
- **Exact valuation (Strategy B + C):** Cost-layer key includes `root_lot_id` + `original_unit_cost IS NOT DISTINCT FROM source.OriginalUnitCost`; `numeric(18,2)` remainder absorption (`V_rem == null → null`; `q == Q_rem → V_rem`; `V_rem == 0 → 0.00`; else `Round_2(V_rem * (q / Q_rem), AwayFromZero)`). Exact `Δ = ₹0.00`.
- **Full & partial reversal (`U-04`):** `MIN(edgeUnreversed, dstBatch.remaining_quantity, destBalance.on_hand - destBalance.reserved)`; unique `LineId = reversalOperationId`; restores `source.ReturnedSaleableQuantity`; preserves `A → B → C` lineage and Farmer issues; linked compensating transfers return onward stock.
- **Legacy `Paddy` 25 kg gap & GRN bug (`U-06`):** Preserved untouched (`409 BATCH_POOL_SHORTFALL` > `200 kg`, read-only reconciliation warning); `GoodsReceiptService.cs:448,473` logged separately as **`BUG-GRN-NULLCOST`**.

---

## 5. Database Schema (Single Additive Local Migration: `AddGodownTransferSystem`)

1. **`public.stores`:** `is_quarantine_location boolean NOT NULL DEFAULT false` + `ix_stores_fpc_quarantine`.
2. **`public.store_input_batches`:** `root_lot_id uuid NULL` (backfilled to `id`), `parent_batch_id uuid NULL` (FK `ON DELETE RESTRICT`), `original_value numeric(18,2) NULL`, `remaining_value numeric(18,2) NULL CHECK (remaining_value IS NULL OR remaining_value >= 0)`.
3. **`public.inventory_transfer_requests`:** header, `TRF-YYYY-####`, `stock_domain`, `transfer_purpose`, `expired_exception_reason`, `quantity`, `reversed_quantity`, `batch_selection_mode` (`FEFO`), `status`, separate actor snapshots (`created_by_*`, `last_edited_by_*`, `submitted_by_*`, `reviewed_by_*`, `cancelled_by_*`, `reversed_by_*`), `is_self_approved`, `self_approval_justification`, `eligible_approver_count_snapshot`, `linked_original_transfer_id`, `idempotency_key`, `idempotency_payload_hash`, audit/soft-delete columns, `xmin`, checks & indexes.
4. **`public.inventory_transfer_status_history`:** append-only immutable transition log.
5. **`public.inventory_lot_lineage_edges`:** append-only multi-hop DAG (`root_lot_id`, `parent_batch_id`, `child_batch_id`, `original_edge_id`, `allocated_value numeric(18,2)`).
6. **`public.fpc_inventory_transfer_policies`:** unique `fpc_id`, `require_independent_approver DEFAULT true`, `allow_single_admin_self_approval DEFAULT false`, `updated_by_user_id`, `updated_by_name_snapshot`, `updated_reason` (`>= 20` chars check when enabled), `updated_at_utc`.
7. **Forced RLS (`ENABLE` + `FORCE ROW LEVEL SECURITY` + `fpc_tenant_isolation_policy`)** on all 4 new tables.

---

## 6. API Contracts (`+13` Permission-Gated Endpoints; Existing APIs Untouched)

| Method & Route | Permission(s) | Purpose / Locks |
|---|---|---|
| `GET /api/v1/inventory/transfer-requests` | `inventory:view` + `[AllowCrossTenant]` | Filterable, sortable, paged list incl. **all same-FPC `Draft`s (`T-03`)** + 4 KPIs. |
| `GET /api/v1/inventory/transfer-requests/{id}` | `inventory:view` + `[AllowCrossTenant]` | Detail, actor trail, `statusHistory[]`, `lineageEdges[]`, `reversalEligibility`. |
| `POST /api/v1/inventory/transfer-requests` | `inventory:create` | Create `Draft` or `Pending` (`FEFO` only; `QuarantineDisposal` checks `is_quarantine_location`). |
| `PUT /api/v1/inventory/transfer-requests/{id}` | `inventory:update` | Edit/submit `Draft` only (`L2`). |
| `POST /api/v1/inventory/transfer-requests/{id}/approve` | **`inventory:approve`** | Transactional maker-checker **`S-02`** (`L1 → L2 → L4 → L5 → L6 → L7`). |
| `POST /api/v1/inventory/transfer-requests/{id}/reject` | **`inventory:approve`** | Reject `Pending` (`L2`, mandatory reason). |
| `POST /api/v1/inventory/transfer-requests/{id}/cancel` | `inventory:update` / `inventory:approve` | Cancel `Draft`/`Pending` (`L2`, mandatory reason, history retained `U-07`). |
| `POST /api/v1/inventory/transfer-requests/{id}/reverse` | **`inventory:approve`** | Full/partial reversal (`L2 → L5 → L6 → L7`, `U-04`, unique `idempotencyKey`). |
| `GET /api/v1/inventory/transfer-policy` | `inventory:view` + `[AllowCrossTenant]` | Informational policy + live count (never trusted by writes). |
| `PUT /api/v1/inventory/transfer-policy` | **`fpc:update` + `inventory:approve`** (`T-01`) | Acquires **`L1`** `inv-trf-policy:{fpcId}`; ≥20-char reason to enable; `AuditLog`; `TsfAdmin` → `403`. |
| `GET /api/v1/inventory/reconciliation` | `inventory:view` + `[AllowCrossTenant]` | Read-only 5-check discrepancy report. |
| `GET /api/v1/inventory/lots/{batchId}/lineage` | `inventory:view` + `[AllowCrossTenant]` | Full DAG trace from `root_lot_id`. |
| **`PATCH /api/v1/stores/{id}/quarantine`** (`T-02`, **`S-01`**) | **`store:manage_quarantine`** + live DB `FpcAdmin` | Toggle `is_quarantine_location`; blocks clear if pending inbound quarantine transfers (`409`); `AuditLog`; `TsfAdmin` → `403`. |

*Existing `CreateStoreRequest` / `UpdateStoreRequest` exclude `isQuarantineLocation`. `StoreListItemDto`, `StoreDetailsDto`, `StoreSummaryDto`, `InventoryGodownCardDto`, and `InventoryGodownDetailDto` expose it read-only. Update `AuthorizationIntentAuditTests` for `+13` endpoints.*

---

## 7. Frontend Architecture, Sidebar & Permission Behaviour

- **Route & Left Sidebar:** `/fpc/inventory/transfers` (`inventory:view`) under `Inventory` accordion (`Overview`, `Commodity`, `Farmer Products`, `Godowns`, `Transfers`). **No duplicate global top header, no horizontal 7-pill bar.**
- **Modular Structure (Farmer module pattern):** `StockTransfersPage.tsx`, `StockTransferKpiGrid.tsx`, `StockTransferFiltersBar.tsx`, `StockTransferTableCard.tsx`, `StockTransferFormModal.tsx`, `StockTransferReviewModal.tsx`, `StockTransferPolicyModal.tsx`, `useStockTransferActions.ts`, `stockTransferOptions.ts`, `stockTransferFormat.ts`.
- **Permission-gated UI (backend always authoritative):** `Continue` only with `inventory:update` (else read-only `View`); `Approve`/`Reject`/`Reverse` only with `inventory:approve`; `Transfer Policy` only with `fpc:update` + `inventory:approve`; Store `Quarantine Location` toggle only with **`store:manage_quarantine`** (calls `PATCH /api/v1/stores/{id}/quarantine`).
- **Footer:** `New Transfer` (primary) + `View Stock Movement` (opens existing `MovementHistoryModal` filtered to `movementType='Transfer'`).
- **Phase 5 Godown Sync (`U-05`):** Live pending counts on `GodownManagementPage` and history on `GodownDetailPage` with graceful fallback.

---

## 8. Implementation Phases, Acceptance Criteria & Remaining Risks

### Phases & Dependencies
1. **Phase 1 — DB Schema, Permissions & Lock Helper (Local Only):** Migration `AddGodownTransferSystem` + rollback script + `Permissions.Inventory.Approve` + `Permissions.Store.ManageQuarantine` (`IsFpcAdminOnlyPermission`) + `IInventoryPolicySyncLock` (`inv-trf-policy:{fpcId}`) wired into `FpcInvitationService.CreateInvitationAsync` & `FpcService.DeleteFpcAsync` + `PATCH /api/v1/stores/{id}/quarantine`.
2. **Phase 2 — Core Engines:** `FefoBatchSelector`, `ProduceTransferHandler`, `InputBatchTransferHandler` (exact `numeric(18,2)` + DAG lineage + lock order), `GodownTransferService` (`S-02` algorithm), `InventoryReconciliationService`.
3. **Phase 3 — APIs & Verification Suites:** 13 endpoints + `StockTransferValuationConservationTests` (**`S-03`**) + **`StockTransferMakerCheckerConcurrencyTests`** (2+ real PostgreSQL connections, `pg_locks` check, explicit barriers, `SqlState` capture, repeated runs, explicit disabled-acceptance non-mutation check) + **`InventoryPolicySyncLockArchitectureTests`** (**`S-04`** incl. synthetic negative scanner tests) + auth/quarantine/draft-visibility tests + `AuthorizationIntentAuditTests`.
4. **Phase 4 — Frontend, Sidebar & Store Toggle:** Modular `StockTransfersPage`, `StockTransferPolicyModal`, `/fpc/inventory/transfers`, left sidebar `Transfers`, Store `store:manage_quarantine` toggle/badge, Vitest + build + lint + live E2E.
5. **Phase 5 — Godown Live Sync (`U-05`):** Live transfer counts/history with graceful fallback.
6. **Separate Follow-Up Tasks:** `BUG-GRN-NULLCOST` (`GoodsReceiptService.cs:448, 473`) and legacy `Paddy` 25 kg onboarding/adjustment workflow.

### Acceptance Criteria
- [ ] Every existing runtime `user_fpc_memberships` mutation path (`CreateInvitationAsync`, `DeleteFpcAsync`) acquires `inv-trf-policy:{fpcId}` via `IInventoryPolicySyncLock` as Level 1 lock; `CompleteInvitationAsync` verified non-mutating.
- [ ] `InventoryPolicySyncLockArchitectureTests` (**`S-04`**) passes against the repository AND rejects all 6 synthetic negative violation snippets (no new NuGet packages).
- [ ] `ApproveAsync` acquires `L1 → L2 → L4 (FOR SHARE OF m, r) → L5 → L6 → L7`; frontend/cached counts never trusted.
- [ ] `store:manage_quarantine` created, `FpcAdmin`-only, blocked for `TsfAdmin`, omitted from `CreateStoreRequest`/`UpdateStoreRequest`, verified live in DB.
- [ ] Real-PostgreSQL `StockTransferValuationConservationTests` (`A–H`, exact `Δ = ₹0.00`) and `StockTransferMakerCheckerConcurrencyTests` (`A–G`, `pg_locks` verified, zero `40P01`, zero bypass) both pass repeatedly.
- [ ] All 10 decisions (`U-01`–`U-07`, `T-01`–`T-03`) implemented consistently; `Paddy` 25 kg gap and `GoodsReceiptService.cs` untouched; existing `POST /api/v1/inventory/transfers` preserved; zero production changes.

### Remaining Technical Risks
| Risk | Severity | Mitigation / Blocking Status |
|---|---|---|
| **Static scanner blind spots** (dynamic runtime SQL, external DB procedures/manual `psql`, reflection `Set<T>()`) | Low–Medium | Mitigated by `FOR SHARE OF m, r` row locks (blocks uncoordinated `UPDATE`/`DELETE`), PR code-review rule, and real-PostgreSQL `pg_locks` integration tests. |
| **Multi-instance rolling deploy during `DbInitializer.SeedSystemRolesAsync`** | Low | Runs before `app.Run()` (`Program.cs:195` vs `326`) on single-instance boot; wrap in `pg_advisory_xact_lock('rbac:seed_system_roles')` for safe multi-instance boot; `FOR SHARE` protects in-flight approvals. |
| **Future invitation acceptance / role-assignment endpoints** | Medium (Future) | Enforced by `InventoryPolicySyncLockArchitectureTests` (`S-04`) + mandatory conditional concurrent-acceptance test if `CompleteInvitationAsync` is ever re-enabled. |
| Single-admin FPCs blocked until policy enabled (`17/18` dev FPCs) | Medium (UX) | Inline explanation + FPC Admin self-service `StockTransferPolicyModal` (≥20-char reason + audit). |
| No store designated `is_quarantine_location = true` initially | Low (UX) | Clear validation message prompting FPC Admin to designate one via Store Management. |
| Existing GRN `??=` null-cost bug (`GoodsReceiptService.cs:448,473`) | Medium | Isolated as separate task `BUG-GRN-NULLCOST`. |
| Lineage DAG growth on high-volume lots | Low–Medium | Indexed `root_lot_id`, `original_edge_id`, `transfer_request_id`; paginate in v2 if needed. |
| Multi-connection concurrency test cleanup | Low | Unique synthetic `fpc_id` + `try/finally` cleanup verified. |
| Phase 5 transfer API outage affecting Godown pages | Low | Independent RTK Query call with graceful fallback. |

---

*End of final consolidated plan. All decisions, safeguards, and PostgreSQL concurrency audits are complete — awaiting **separate explicit authorization** to begin Phase 1 implementation.*
