# Automatic Store Code Generation — Implementation Plan

**Status:** **IMPLEMENTED on `2026-12-21`.** This document is the original approved implementation plan; the implementation and verification results are recorded in the final implementation report.
**Date:** `2026-12-21`
**Scope:** Frontend (`D:\Manoj_Space\projects\FPC`) and Backend (`D:\Manoj_Space\projects\FPC Backend`).
**Evidence basis:** Static inspection of both repositories only. Live database rows, running services, and test execution were **not** inspected or run for this planning task. Every item below is labelled `[CONFIRMED]` (verified in code), `[PROPOSED]` (recommended change), `[ASSUMPTION]` (unverified premise), or `[DECISION NEEDED]` (business/technical decision that needs your approval).

---

## 1. Current Implementation Analysis

### 1.1 Backend

| Area | Verified finding | Evidence |
|---|---|---|
| Entity | `Store.StoreCode` is a non-null `string`, required. | `FPC Backend/src/Fpc.Domain/Entities/StoreEntities.cs` |
| Table / column | `stores.store_code` is `varchar(32) NOT NULL`. | `FPC Backend/src/Fpc.Infrastructure/Migrations/20261208123301_AddMultiStoreTablesAndRls.cs` (lines 16–21) |
| Unique constraint | Unique index `ux_stores_fpc_store_code` on `(fpc_id, store_code)` filtered by `is_deleted = false`. Uniqueness is **per FPC**, not global. | `FPC Backend/src/Fpc.Infrastructure/Persistence/Configurations/StoreConfigurations.cs` (lines 82–86); migration above (lines 170–175) |
| Tenant isolation | `stores` has PostgreSQL RLS enabled and forced with policy `fpc_tenant_isolation_policy` (`app.current_fpc_id`, plus read bypass for `app.is_tsf_admin`). `Store` implements `IMustHaveTenant`. | Migration above (lines 177–194); `StoreEntities.cs` |
| Create DTO | `CreateStoreRequest.StoreCode` is optional (`[StringLength(32)]`). | `FPC Backend/src/Fpc.Application/Features/Stores/Dtos/StoreDtos.cs` (lines 33–35) |
| Update DTO | `UpdateStoreRequest : CreateStoreRequest` — so updates also accept a client-supplied `StoreCode`. | Same file (lines 101–103) |
| Create service | `StoreService.CreateStoreAsync` uses `request.StoreCode` when supplied (trimmed, upper-cased); only calls `GenerateNextStoreCodeInternalAsync` when it is blank. It then does an `AnyAsync` duplicate check and saves the store. There is **no transaction and no execution strategy** around allocation + insert. | `FPC Backend/src/Fpc.Infrastructure/Features/Stores/StoreService.Workflows.cs` (lines 11–59) |
| Update service | `StoreService.UpdateStoreAsync` **allows changing `StoreCode`** when the request supplies a different value, after a duplicate check. | Same file (lines 69–86) |
| Current generator | `GenerateNextStoreCodeInternalAsync` loads **every** `StoreCode` for the FPC (including soft-deleted rows via `IgnoreQueryFilters()`), finds the max numeric `STR-<n>` (case-insensitive), and returns `STR-{max+1:D3}`. | `FPC Backend/src/Fpc.Infrastructure/Features/Stores/StoreService.Queries.cs` (lines 353–375) |
| Existing "next code" API | `GET /api/v1/stores/next-code` (permission `Store.Create`) returns a suggested code without reserving it. | `FPC Backend/src/Fpc.Api/Controllers/V1/StoresController.cs` (lines 56–62); `FPC Backend/src/Fpc.Application/Features/Stores/IStoreService.cs` (line 12) |
| Create API | `POST /api/v1/stores` (permission `Store.Create`) returns `201` with `ApiResponse<StoreDetailsDto>`; `StoreDetailsDto.StoreCode` is already part of the response. | `StoresController.cs` (lines 74–82); `StoreDtos.cs` (line 136) |
| Update API | `PUT /api/v1/stores/{id}` (permission `Store.Update`) returns `StoreDetailsDto`. | `StoresController.cs` (lines 84–90) |
| Read model | `StoreDetailsDto`, `StoreListItemDto`, `StoreSummaryDto`, and `StoreMonthlySaleItemDto` all include `StoreCode`. | `StoreDtos.cs` |
| Tenant resolution | Writes resolve the FPC from `ITenantContext`/`ActiveFpcId`; `TsfAdmin` is blocked from writes. | `FPC Backend/src/Fpc.Infrastructure/Features/Stores/StoreService.cs` (lines 27–44) |

### 1.2 Existing number-generation infrastructure in the backend `[CONFIRMED]`

| Mechanism | Format | Concurrency / transaction behaviour | Used by |
|---|---|---|---|
| `INumberSequenceService` / `NumberSequenceService` (`FpcDocumentSequence`, table `fpc_document_sequences`, PK `(fpc_id, document_type, financial_year)`) | `{prefix}-{financialYear}-{lastNumber:D4}` | `pg_advisory_xact_lock` keyed by SHA-256 of `seq:{fpcId}:{docType}:{fy}`; reads/updates row; requires an active transaction for the lock to hold | Farmer purchases (`PU`/`PR`/`RV`), procurement vouchers, sales orders, buyer/farmer finance, supplier procurement (`PO`, `INP`), input SKU |
| `FpcFarmerSequence` (table `fpc_farmer_sequences`, PK `fpc_id`) | `FRM-####` | Raw SQL atomic `INSERT ... ON CONFLICT (fpc_id) DO UPDATE SET last_number = fpc_farmer_sequences.last_number + 1 RETURNING last_number` on the caller's connection/transaction; RLS enabled+forced; migration backfills max from `farmers.member_code` matching `^FRM-[0-9]+$` | Farmer member codes (`Fpc.Infrastructure/Features/Farmers/FarmerService.cs`, lines 283–328) |
| `BuyerOrderReferenceSequence` (table `buyer_order_reference_sequences`, PK `(fpc_id, financial_year)`) | `BOR-{FY}-####` | Advisory xact lock + row increment + `SaveChangesAsync` inside a transaction | Buyer order references (`SalesOrderService.cs`, lines 276–322) |
| Store deletion lock | n/a | `pg_advisory_xact_lock(hashtextextended(id::text, 0))` inside an execution strategy + transaction | `DeleteStoreAsync` (`StoreService.Workflows.cs`, lines 116–140) |

**Conclusion:** there is **no store-specific sequence table** and no existing convention that produces the `STR-001` format without a financial year. The existing `INumberSequenceService` always inserts a financial year and uses 4-digit padding, so it cannot be reused as-is without changing the established store code format.

### 1.3 Frontend

| Area | Verified finding | Evidence |
|---|---|---|
| Create/Edit page | `CreateStorePage` calls `useGetNextStoreCodeQuery` (skipped in edit mode) and passes `suggestedCode` to `StoreForm`. On create success it navigates to `/fpc/stores/{created.id}?created=1`. | `FPC/src/roles/fpc-admin/features/stores/pages/CreateStorePage.tsx` (lines 7, 23–25, 30–44, 82–90) |
| Store form | `StoreForm` renders an editable **Store Code** input with helper text `"Leave blank to auto-generate sequentially"` and placeholder `suggestedCode || 'STR-001'`. Default value is `initialData?.storeCode ?? suggestedCode ?? ''`. Submit payload sends `storeCode: values.storeCode?.trim() || suggestedCode || undefined`. | `FPC/src/features/stores/components/StoreForm.tsx` (lines 57, 92, 124–140) |
| Form schema | Zod schema contains optional `storeCode: z.string().trim().max(32).optional().or(z.literal(''))`. | `FPC/src/features/stores/schemas/store.schema.ts` (line 8) |
| Request types | `CreateStoreRequest` has optional `storeCode?: string`; `UpdateStoreRequest = CreateStoreRequest`. `StoreDetailsDto`/`StoreListItemDto` include required `storeCode` (read models). | `FPC/src/features/stores/types/store.types.ts` (lines 8, 108, 131–151) |
| RTK Query | `getNextStoreCode` query calls `/stores/next-code`; `createStore` POSTs to `/stores` and returns `StoreDetailsDto`; `updateStore` PUTs to `/stores/{id}`. `NEXT_CODE` cache tag is invalidated on create/delete. | `FPC/src/features/stores/api/storesApi.ts` (lines 64–102, 121–124); `FPC/src/shared/api/endpoints/stores.endpoints.ts` |
| Details display | Store Code is already displayed read-only on the details page header, in the Identity card, and in the acknowledgement document. | `StoreDetailsPage.tsx` (line 84); `StoreDetailsCards.tsx` (line 40); `StoreAcknowledgementDocument.tsx` (lines 41, 60) |
| Listing / search / other consumers | Store Code is shown as a table column and is part of server-side search; delete dialog and many downstream modules read `storeCode` from DTOs. No consumer edits it. | `StoresTableCard.tsx` (lines 37–40); `StoreService.Queries.cs` search (lines 63–68) |
| Demo mode | In-memory mock API has `GET /stores/next-code` (based on `state.stores.length + 1`), `POST /stores` prefers `body.storeCode` and falls back to `DEMO-STR-xx`, and `PUT /stores/{id}` accepts `body.storeCode`. This is demo/test-only code, not the production backend. | `FPC/src/features/home-tour/demo/demoApiBackend.ts` (lines 1478–1480, 1527–1533, 1584) |
| Tests | No dedicated `CreateStorePage`/`StoreForm` tests exist. Existing store tests use fixtures with `storeCode: 'STR-001'` for detail/list rendering, and `DemoRouteSmoke.test.tsx` renders `/fpc/stores/new`. | `StoreManagement.test.tsx`; `useStoreManagementState.test.ts`; `DemoRouteSmoke.test.tsx` (line 177) |

---

## 2. Existing Store Code Generation Mechanism

`[CONFIRMED]`
- Backend generation exists **only** as a fallback when `CreateStoreRequest.StoreCode` is null/blank.
- Algorithm: read all `store_code` values for the FPC (including soft-deleted stores), take the highest numeric suffix among values matching `STR-<digits>` after trim + upper-case, return `STR-{max+1:D3}`.
- Non-`STR-` legacy codes are ignored by the parser and preserved.
- The suggested code is exposed through `GET /api/v1/stores/next-code`; it is not reserved and is not tied to any transaction or lock.
- Saving a store uses the unique filtered index `ux_stores_fpc_store_code` as the final duplicate guard; on conflict, the request throws `ConflictException("DUPLICATE_STORE_CODE")`.
- Updating can overwrite `StoreCode` if the request supplies a new value.

---

## 3. Confirmed Root Cause of Current Manual-Entry Behaviour

`[CONFIRMED]` The manual entry exists because:

1. **API accepts a client-supplied code.** `CreateStoreRequest.StoreCode` and `UpdateStoreRequest.StoreCode` are optional request fields. `StoreService.CreateStoreAsync` uses the supplied value verbatim instead of generating one.
2. **UI exposes the field.** `StoreForm` always renders an editable **Store Code** input (create and edit). It pre-fills the value from `GET /stores/next-code` and also submits it.
3. **Frontend state/validation includes it.** `storeFormSchema`, `StoreForm` defaults/payload, `CreateStoreRequest`, and the RTK Query `getNextStoreCode` query all keep the code in the request path.
4. **Update path can change it.** `UpdateStoreAsync` allows replacing `StoreCode`, breaking the rule that the code stays fixed after creation.
5. **The backend allocator is race-prone.** `GenerateNextStoreCodeInternalAsync` reads the current maximum and computes `max + 1` without a lock, transaction, or atomic sequence. Two concurrent creates can compute the same code; one fails with a duplicate conflict (or two requests using the same prefetched suggestion collide). It is not `COUNT + 1`, but it has the same concurrency weakness because it is a read-then-write without locking.
6. **No transaction protects allocation + insert.** A failure after the code is computed but before save leaves no persistent store row today, but once a sequence table is added, the allocation must participate in the same transaction so failures do not advance or corrupt sequence state.

---

## 4. Proposed Backend Architecture

### 4.1 Approaches evaluated

| Option | Fit | Verdict |
|---|---|---|
| A. Reuse `INumberSequenceService` / `fpc_document_sequences` | Format is `PREFIX-FY-####` (financial year + 4 digits). Would produce `STR--0001` or require changing shared formatting for all documents. | **Rejected as-is.** Changing shared document formatting risks other modules. |
| B. Reuse `GenerateNextStoreCodeInternalAsync` with advisory lock only | Minimal change, but still reads all store codes each time; no durable sequence row. | **Not chosen** as primary store; keep max-sync only as a legacy guard. |
| C. Dedicated per-FPC sequence table `fpc_store_sequences` + transactional allocation (recommended) | Matches existing `fpc_farmer_sequences` convention (per-tenant sequence table, RLS, backfill migration) and existing advisory-lock/transaction patterns. Preserves `STR-001` format. | **Recommended** |

### 4.2 Recommended design `[PROPOSED]`

1. **New entity `FpcStoreSequence`** (follow `FpcFarmerSequence`):
   - `FpcId` (`Guid`, primary key, FK to `fpcs`, cascade or restrict consistent with existing sequence tables — recommend `Cascade` as in `fpc_farmer_sequences`).
   - `LastNumber` (`int`, default `0`, check constraint `>= 0`).
   - `UpdatedAtUtc` (`DateTime`, default `now()`).
   - Implements `IMustHaveTenant` so tenant query filters apply.
   - Table name: `fpc_store_sequences`.
2. **Configuration** `FpcStoreSequenceConfiguration`:
   - Table, PK `pk_fpc_store_sequences`, check constraint `ck_fpc_store_sequences_last_number_non_negative`, FK `fk_fpc_store_sequences_fpcs_fpc_id`.
   - Add `DbSet<FpcStoreSequence> FpcStoreSequences` to `IFpcDbContext` and `FpcDbContext`.
3. **Generation helper** (in `StoreService`, new partial file or `StoreService.Workflows.cs`):
   - Called only from `CreateStoreAsync`; never from `UpdateStoreAsync` or status updates.
   - Runs **inside the same database transaction** as the store insert.
   - Acquires a transaction-scoped advisory lock per FPC, e.g. `pg_advisory_xact_lock(hashtextextended('store_seq:' || fpcId, 0))` or `NumberSequenceService.ComputeLockKey($"store_seq:{fpcId:N}")` (the helper is `internal static` in the same `Fpc.Infrastructure` assembly). The lock is per FPC, not global.
   - Reads/creates the `FpcStoreSequence` row for the FPC.
   - Computes `maxFromExisting = max numeric suffix among existing stores for that FPC (including soft-deleted, tenant-filtered by RLS) whose trimmed/upper-cased code matches ^STR-[0-9]+$`, then `next = max(seq.LastNumber, maxFromExisting) + 1`. The max-existing sync is a safety net for stores created outside the service (direct SQL, seeds, legacy rows); it is **not** a replacement for the sequence and is executed under the lock.
   - Sets `seq.LastNumber = next`, `seq.UpdatedAtUtc = now`.
   - Formats `storeCode = $"STR-{next:D3}"` (same format as today; values above 999 naturally become `STR-1000`, within `varchar(32)`).
   - Adds/updates the sequence row and the `Store` in the same `SavesChangesAsync` call (or sequential saves inside the same transaction) so both commit or roll back together.
4. **`CreateStoreAsync` changes**:
   - Remove all use of `request.StoreCode`.
   - Validate location first (invalid LGD fails before any allocation).
   - Wrap allocation + store insert in `_dbContext.Database.CreateExecutionStrategy()` and a transaction when relational and no transaction is already active (mirror the pattern in `DeleteStoreAsync`). Respect an existing transaction, because existing integration tests open an outer transaction.
   - Keep the duplicate `AnyAsync` check optional; the unique index remains the final constraint. Add bounded retry on Postgres unique violation (`SqlState == "23505"`, constraint `ux_stores_fpc_store_code`) for direct/out-of-band inserts, detaching failed entities between retries.
   - On failure before commit, the transaction rolls back both the store row and the sequence increment, so no inconsistent state remains.
   - Return `GetStoreByIdAsync(store.Id, ct)` as today; it already includes `StoreCode`.
5. **`UpdateStoreAsync` changes**:
   - Delete the block that reads/validates/assigns `request.StoreCode`.
   - Never assign `store.StoreCode` during update. The code remains exactly as created.
6. **Remove the "next code" API**:
   - Remove `GetNextStoreCodeAsync` from `IStoreService`.
   - Remove `GenerateNextStoreCodeInternalAsync` from `StoreService.Queries.cs` (its logic moves into the allocation helper).
   - Remove `GET /api/v1/stores/next-code` from `StoresController` (see `[DECISION NEEDED]` OQ-4).
7. **DTO separation** `[PROPOSED]`:
   - `CreateStoreRequest`: remove `StoreCode`.
   - `UpdateStoreRequest`: make it an explicit class (or base for shared editable fields) with **no** `StoreCode`.
   - Response DTOs (`StoreDetailsDto`, `StoreListItemDto`, `StoreSummaryDto`, `StoreMonthlySaleItemDto`) keep `StoreCode`.
   - Default ASP.NET Core JSON options ignore unknown incoming JSON properties (`Program.cs` only adds date converters; `UnmappedMemberHandling` is not set to disallow). So a legacy client that still sends `storeCode` will be accepted and the value will be ignored.

---

## 5. Proposed Frontend Changes

1. **`src/features/stores/types/store.types.ts`**
   - Remove `storeCode?: string` from `CreateStoreRequest`.
   - Make `UpdateStoreRequest` a separate interface without `storeCode`.
   - Keep `storeCode` on `StoreDetailsDto`, `StoreListItemDto`, and all downstream read DTOs unchanged.
2. **`src/features/stores/schemas/store.schema.ts`**
   - Remove the `storeCode` field and its manual validation.
3. **`src/features/stores/components/StoreForm.tsx`**
   - Remove the `suggestedCode` prop.
   - Remove `storeCode` from `defaultValues` and from the submit payload.
   - Remove the `FormField label="Store Code"` block (input, placeholder, helper text, error).
   - Preserve the existing `md:grid-cols-3` layout: Store Name and Store Type remain in the first row; the third column can stay empty, or an optional read-only code text can be shown in edit mode (see OQ-7).
4. **`src/roles/fpc-admin/features/stores/pages/CreateStorePage.tsx`**
   - Remove `useGetNextStoreCodeQuery` import and call.
   - Remove `suggestedCode={nextCode}` prop.
   - Keep create navigation to details page. The backend response (`created.storeCode`) is available in the mutation result; the details page fetches the saved store and displays the code. Optional: include the code in the success banner/message if desired.
5. **`src/features/stores/api/storesApi.ts`**
   - Remove `getNextStoreCode` endpoint and `useGetNextStoreCodeQuery` export.
   - Remove `NEXT_CODE` invalidations in `createStore` and `deleteStore`.
   - Keep `createStore` returning `StoreDetailsDto` and `updateStore` sending only editable fields.
6. **`src/shared/api/endpoints/stores.endpoints.ts`**
   - Remove `NEXT_CODE`.
7. **Details page** — no change required: `StoreDetailsCards` already shows `Store Code` read-only in the Identity card, the page header shows it, and the acknowledgement document shows it. Ensure the generated code is displayed after creation by the existing fetch-by-id flow.
8. **Demo mode** `src/features/home-tour/demo/demoApiBackend.ts` (demo-only, not production) `[PROPOSED]`
   - `POST /stores`: ignore `body.storeCode`; generate the next `STR-###` from existing demo stores (max suffix + 1) instead of `DEMO-STR-xx` / supplied value.
   - `PUT /stores/{id}`: keep `existing.storeCode` unchanged regardless of body.
   - `GET /stores/next-code`: remove or recompute from max suffix if retained for older tests; it is no longer called by the app.
   - Note: this mock runs in browser/demo memory. It is not the production code path; the acceptance rule "no frontend counter generation" applies to the real Create Store flow, which will call the backend.

**UI behaviour after change:** the Create New Store form has no Store Code field; the user cannot enter or edit it; on submit the backend generates and persists it; the details page shows the generated read-only code; the edit form does not expose or submit it.

---

## 6. Database Changes / Migration Requirement

**Migration required:** **Yes — one new EF Core migration** to create the sequence table, enable RLS, and backfill existing sequences. No changes to the `stores` table, columns, constraints, or indexes are required.

### 6.1 Proposed migration `AddStoreCodeSequenceTable`

Follows existing migration conventions (`20261130095716_AddFarmerMemberCodeSequenceTable.cs`, `20261215081034_AddBuyerOrderReferenceSequences.cs`):

1. Create table `fpc_store_sequences`:
   - `fpc_id uuid NOT NULL` (PK `pk_fpc_store_sequences`)
   - `last_number integer NOT NULL DEFAULT 0` (check `ck_fpc_store_sequences_last_number_non_negative`: `last_number >= 0`)
   - `updated_at_utc timestamptz NOT NULL DEFAULT now()`
   - FK `fk_fpc_store_sequences_fpcs_fpc_id` to `fpcs(id)`.
2. **Backfill before enabling forced RLS** (safer than the farmer migration's order, because FORCE RLS can block the migration role if it does not bypass RLS):
   ```sql
   INSERT INTO public.fpc_store_sequences (fpc_id, last_number, updated_at_utc)
   SELECT
       s.fpc_id,
       COALESCE(MAX(
           CASE
               WHEN UPPER(BTRIM(s.store_code)) ~ '^STR-[0-9]{1,9}$'
               THEN SUBSTRING(UPPER(BTRIM(s.store_code)) FROM 5)::integer
               ELSE 0
           END
       ), 0),
       NOW()
   FROM public.stores s
   GROUP BY s.fpc_id
   ON CONFLICT (fpc_id) DO NOTHING;
   ```
   - Includes **all** stores, including `is_deleted = true`, so deleted codes are never reused.
   - Ignores non-`STR-` legacy codes and preserves them unchanged.
   - Digit length capped at 9 to avoid `integer` cast overflow (`StoreCode` max length is 32).
3. Enable and force RLS, and create `fpc_tenant_isolation_policy` using the same expression as `stores` / `fpc_farmer_sequences`. Decide whether `WITH CHECK` should allow `is_tsf_admin` (stores policy allows only `current_fpc_id`; `fpc_farmer_sequences` allows both; writes are blocked for TSF admin at service level anyway — match the stores policy for consistency).
4. `Down`: drop policy, `NO FORCE ROW LEVEL SECURITY`, `DISABLE ROW LEVEL SECURITY`, drop table. No store data is touched in either direction.
5. **Do not apply** the migration to any database (including development/production) without explicit approval. Do not hand-edit the generated Designer/snapshot files; generate them with EF.

### 6.2 Commands for implementation phase (not run now)

```bash
dotnet ef migrations add AddStoreCodeSequenceTable \
  --project src/Fpc.Infrastructure --startup-project src/Fpc.Api

dotnet ef migrations has-pending-model-changes \
  --project src/Fpc.Infrastructure --startup-project src/Fpc.Api
```
Then add the RLS and backfill SQL to the generated migration following existing migration files, rebuild, and run `has-pending-model-changes` to confirm the model snapshot is clean. Production application requires your explicit approval.

### 6.3 Pre-change database checks (read-only, implementation phase)

Before creating/applying the migration, run read-only queries on the target database to confirm:
- Existing `stores.store_code` values and formats per FPC (e.g., `STR-###`, legacy codes, any case/whitespace variants).
- Soft-deleted stores with codes (included in backfill).
- Any blank `store_code` values (column is `NOT NULL`, but empty strings are possible). Plan preserves them unchanged; flag them for manual business decision if found.
- No duplicate `(fpc_id, store_code)` among active stores (enforced by the existing unique index).

---

## 7. Sequence Generation and Concurrency Strategy

`[PROPOSED]`

- **Allocation point:** only inside `StoreService.CreateStoreAsync`, inside a database transaction, after location validation.
- **Scope:** per `fpc_id` (matches existing unique index and existing tests allowing the same code in different FPCs).
- **Cross-FPC concurrency:** advisory lock is keyed per FPC, so different FPCs do not block each other.
- **Same-FPC concurrency:** `pg_advisory_xact_lock` serialises allocation. Concurrent requests wait, then read the committed sequence value and receive consecutive distinct codes. The unique filtered index is the final safety net.
- **Transaction atomicity:** sequence row increment and store insert commit together. If store insert fails (validation, DB error, unique violation), the transaction rolls back the increment, leaving no orphan sequence advance and no partial store.
- **Must be inside a transaction:** `pg_advisory_xact_lock` is transaction-scoped. The service must begin a transaction when none exists (like `DeleteStoreAsync`). If an outer transaction already exists (tests), reuse it, and do not create nested transactions.
- **Existing/legacy data sync:** under the lock, compare `seq.LastNumber` with the max `STR-<n>` already present for that FPC (including soft-deleted) and use the higher value before incrementing. This prevents collisions with rows inserted outside the service (seeds, imports, direct SQL) without using `COUNT + 1`.
- **Failure retry:** if a unique violation occurs anyway (e.g., a concurrent direct insert bypassing the lock), retry bounded times (recommended 3) with a fresh transaction/context state; after retries, return the existing `ConflictException` style error. No duplicate or incorrect code is persisted.
- **Updates:** `UpdateStoreAsync` and `UpdateStoreStatusAsync` never call the allocator and never assign `StoreCode`.
- **Retries of the HTTP create request:** after a successful commit, a client retry of `POST /stores` will create another store with the next code, because there is no idempotency key on this endpoint. See OQ-5.

---

## 8. API Request / Response Changes

| Endpoint | Before | After (`[PROPOSED]`) |
|---|---|---|
| `POST /api/v1/stores` | Accepts optional `storeCode`; uses it if supplied, otherwise generates | Request body has **no** `storeCode` field; backend always generates and persists the code. `201` response body `data.storeCode` contains the generated code. Legacy clients sending `storeCode` are tolerated (unknown JSON ignored). |
| `PUT /api/v1/stores/{id}` | Accepts optional `storeCode`; can change code | `UpdateStoreRequest` has no `storeCode` field; service ignores any supplied value; code remains unchanged in response. |
| `GET /api/v1/stores/{id}` | Returns `storeCode` | Unchanged; returns persisted code for details page/refresh. |
| `GET /api/v1/stores` (list/search) | Returns/filters `storeCode` | Unchanged. |
| `GET /api/v1/stores/next-code` | Returns unreserved suggested code | **Recommended removed** (frontend stops calling it). Alternative: keep temporarily as deprecated if external consumers exist — see OQ-4. |
| `PATCH /api/v1/stores/{id}/status` | Does not touch code | Unchanged. |

**Deployment compatibility:** new frontend (omits `storeCode`) works with old backend because old backend auto-generates when code is blank. Old frontend (sends `storeCode`) works with new backend because the field is ignored and the backend generates. Either deploy order is safe, subject to the next-code endpoint decision.

---

## 9. Existing Data Migration and Compatibility Strategy

`[PROPOSED]` / `[CONFIRMED]` current data facts:

- Existing store rows and codes are **not modified** by any proposed change.
- Backfill creates one sequence row per FPC that has stores, seeded from the maximum existing `STR-<n>` suffix across all stores (including soft-deleted). Non-`STR-` codes are preserved and do not affect numbering.
- New stores always get a generated code; existing stores keep their manually assigned codes (including legacy formats such as `WH-01` or `GD-001`).
- Updates never regenerate or modify codes.
- Slow/legacy direct inserts after migration are handled by the max-existing sync and unique index.
- Blank/empty legacy codes: column is NOT NULL so none are expected from the schema; if found in live data, they stay untouched and are reported (OQ/risk).
- Downstream modules read `storeCode` snapshots in sales/procurement/farmer purchase records; no schema or contract change affects them.
- Demo fixtures (`DEMO-STR-01`, etc.) and backend test seeds remain valid because `Store.StoreCode` stays a normal required column; only service-level creation stops accepting input.

---

## 10. Authorization, Tenant Isolation, and Security

- `POST /stores` keeps `[RequirePermission(Permissions.Store.Create)]`; `PUT /stores/{id}` keeps `Store.Update`. No new permissions needed.
- The tenant is resolved by `ResolveTargetFpcIdForWrite()`; TSF Admin writes are forbidden. The client cannot choose another tenant's sequence because the sequence row and store are created for the resolved `fpcId`.
- `fpc_store_sequences` gets PostgreSQL RLS enabled and forced with the same tenant policy so no cross-tenant sequence reads/writes occur even at SQL level; the advisory lock is per FPC.
- No code is accepted from the client on create or update, removing the ability to inject arbitrary/duplicate codes.
- Audit logging continues via existing `SavedChanges`/audit infrastructure; the log message includes the generated code.
- Verify the migration connection role's RLS privileges (existing sequence migrations rely on this); perform backfill before enabling forced RLS to avoid permission surprises.

---

## 11. Error Handling and Duplicate Prevention

- **Validation errors** (invalid LGD hierarchy) are thrown before allocation; no sequence touch.
- **DB failure during create:** transaction rollback removes sequence advance and store insert; no partial row or skipped/inconsistent sequence state. Client receives the standard error response.
- **Concurrent create:** advisory lock + sequence row + unique index ensure unique codes. If an unexpected unique violation occurs, bounded retry; after retries, surface conflict via global exception middleware (no duplicate code persisted).
- **Update:** code block removed; update never touches `StoreCode`, so no duplicate risk from updates.
- **Failed duplicate check (`DUPLICATE_STORE_CODE`):** should not occur for generated codes; kept only as defensive handling.
- **Soft-deleted stores:** codes are not reused (sequence includes deleted rows and existing soft-deleted codes).
- **Request retry after commit:** creates a new store with the next code (current API has no idempotency guarantee); see OQ-5. Existing `IdempotencyRecord` infrastructure exists in the backend for other modules; adding a store create idempotency key would be a separate scope if approved.

---

## 12. Testing Strategy

### 12.1 Backend tests

Existing test setup (`tests/Fpc.Tests/Features/Stores/StoreServiceTests.cs`) runs against local PostgreSQL `fpc_management_dev` (`Host=localhost;Port=5432;Database=fpc_management_dev;Username=fpc_app_user`) and wraps tests in transactions. Concurrency tests must **not** share one transaction/context: create separate `FpcDbContext` instances/connections and set the session GUC per connection.

| Type | Test | Expected |
|---|---|---|
| Unit / integration (existing, update) | First store via `CreateStoreAsync` with no code; second store | `STR-001`, `STR-002` (existing test `CreateStore_SupportsMultipleStoresPerFpc_AutoGeneratesCode_AndMasksBankKyc` should still pass) |
| Integration (replace obsolete test) | Old `CreateStore_DuplicateCodeWithinSameFpcThrowsConflict_DifferentFpcAllowed` (manual codes removed from request) | Replace with per-tenant sequence test: FPC A's first store = `STR-001`, FPC B's first store = `STR-001`; FPC A's second = `STR-002` |
| Integration | Update store | Existing `StoreCode` unchanged; response returns same code |
| Integration | Refresh details (`GetStoreByIdAsync`) | Persisted generated code returned |
| Concurrency | Two (and preferably 5–10) parallel creates for same FPC, each own context/connection | All succeed; all codes distinct; set equals consecutive `STR-001..STR-00N` (order may vary) |
| Failure | Invalid district/state on create | Validation error; no store; next valid create receives the expected next code (sequence unchanged) |
| Failure | Simulate insert failure / duplicate guard | Transaction rolls back; no store and no sequence advance; no misleading code returned |
| Legacy data | Seed existing stores `STR-007`, `STR-009` (and soft-deleted `STR-010`, and non-STR `GD-001`) directly | Next create = `STR-011`; legacy codes preserved; no reuse of soft-deleted code |
| Tenant isolation | Cross-tenant read of sequence/store | Blocked by RLS/query filter; TSF Admin create forbidden |
| API | `POST /api/v1/stores` body without `storeCode` | `201`, response `data.storeCode` generated; persisted; `GET /stores/{id}` returns same |
| API | `PUT /api/v1/stores/{id}` | Response `storeCode` unchanged |
| API compatibility | `POST /api/v1/stores` with extra legacy `storeCode` property | Accepted; supplied value ignored; backend-generated code returned |
| Existing seeds | `CentralizedSortingIntegrationTests` (explicit `STR-001`/`STR-002` seeds), `CommodityTaxServiceTests`, `SupplierProcurementTests` | Unaffected; if they create via service after seeding, max-sync prevents collision |

Commands (implementation phase):
```bash
dotnet build FpcBackend.slnx
dotnet test tests/Fpc.Tests/Fpc.Tests.csproj --filter "FullyQualifiedName~StoreServiceTests"
# then targeted integration tests around stores/API
```

### 12.2 Frontend tests

Using existing Vitest + Testing Library setup:
- `StoreForm` in create mode: no "Store Code" label/input/placeholder/helper text; submitting sends a payload with no `storeCode` key.
- `StoreForm` in edit mode: no Store Code input; payload has no `storeCode`.
- `storeFormSchema` no longer requires/accepts `storeCode`.
- `CreateStorePage`: no request to `/stores/next-code`; create mutation response with generated `storeCode` is used; navigates to details.
- `StoreDetailsCards`/`StoreDetailsPage`: renders backend-returned `storeCode` read-only (extend existing `StoreManagement.test.tsx` assertions).
- Demo API (`demoApiBackend`): create ignores supplied code, increments sequence, update preserves code (demo-only test, if covered).
- Existing fixtures (`StoreManagement.test.tsx`, `useStoreManagementState.test.ts`) remain valid because read DTOs keep `storeCode`.

Commands (implementation phase):
```bash
npm run test -- src/features/stores
npm run test
npm run build
npm run lint
```

### 12.3 Scenario mapping (from requirements)

| Scenario | Expected result | How verified |
|---|---|---|
| Create first store | Backend generates `STR-001` or next available | Backend integration + API test |
| Create second store | Next sequential code (`STR-002`) | Backend integration test |
| Create without Store Code | Creation succeeds | Frontend payload test + API test (no field sent) |
| Two stores created concurrently | Both receive unique codes | Parallel backend integration test (separate contexts) |
| Edit existing store | Code unchanged | Backend update test + frontend form/payload test |
| Refresh store details | Generated code persisted and shown | Backend get-by-id test + details page render test |
| API creation failure | No incorrect/duplicate code; transaction rolled back | Backend failure/rollback test |
| Different FPC tenants | Each FPC sequence starts per tenant rules; RLS enforced | Per-tenant sequence + cross-tenant test |
| Manual verification (browser) | `/fpc/stores/new` has no Store Code input; after submit details page shows generated code; edit keeps code | Manual run during implementation; not executed in this planning task |

---

## 13. File-by-File Implementation Checklist

### Backend (`D:\Manoj_Space\projects\FPC Backend`)

- [ ] `src/Fpc.Domain/Entities/StoreEntities.cs` (or new `FpcStoreSequence.cs`): add `FpcStoreSequence` entity (`IMustHaveTenant`, `FpcId` PK, `LastNumber`, `UpdatedAtUtc`).
- [ ] `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs`: add `DbSet<FpcStoreSequence> FpcStoreSequences`.
- [ ] `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs`: add `public DbSet<FpcStoreSequence> FpcStoreSequences => Set<FpcStoreSequence>();` (global tenant filter applies automatically via `IMustHaveTenant`).
- [ ] `src/Fpc.Infrastructure/Persistence/Configurations/StoreConfigurations.cs` (or new configuration file): add `FpcStoreSequenceConfiguration` with table, PK, check constraint, FK.
- [ ] `src/Fpc.Infrastructure/Migrations/<timestamp>_AddStoreCodeSequenceTable.cs` + `.Designer.cs` and `FpcDbContextModelSnapshot.cs`: generate via `dotnet ef migrations add`; add RLS policy SQL + backfill SQL following existing migration convention. **Do not apply.**
- [ ] `src/Fpc.Application/Features/Stores/Dtos/StoreDtos.cs`: remove `StoreCode` from `CreateStoreRequest`; make `UpdateStoreRequest` a separate request class without `StoreCode`.
- [ ] `src/Fpc.Application/Features/Stores/IStoreService.cs`: remove `GetNextStoreCodeAsync`.
- [ ] `src/Fpc.Infrastructure/Features/Stores/StoreService.Workflows.cs`: always generate code inside transaction + advisory lock; remove duplicate/manual code path from create; remove code-change block from update; remove use of client code; add bounded unique-violation retry.
- [ ] `src/Fpc.Infrastructure/Features/Stores/StoreService.Queries.cs`: remove `GetNextStoreCodeAsync` and `GenerateNextStoreCodeInternalAsync`.
- [ ] `src/Fpc.Infrastructure/Features/Stores/StoreService.cs` (optional new partial `StoreService.StoreCodes.cs`): place allocation helper if split into a new partial file.
- [ ] `src/Fpc.Api/Controllers/V1/StoresController.cs`: remove `GET next-code` action (subject to OQ-4). Keep POST/PUT/GET responses unchanged; ensure POST returns `StoreDetailsDto` with generated code.
- [ ] `tests/Fpc.Tests/Features/Stores/StoreServiceTests.cs`: update obsolete manual-code test; add concurrency, rollback, update-preserves-code, legacy-code, tenant tests.
- [ ] Check `tests/Fpc.Tests/Pagination/CentralizedSortingIntegrationTests.cs`, `tests/Fpc.Tests/Features/CommodityTaxServiceTests.cs`, `tests/Fpc.Tests/Features/SupplierProcurementTests.cs` for direct store seeding interaction (no code change expected; run them).

### Frontend (`D:\Manoj_Space\projects\FPC`)

- [ ] `src/features/stores/types/store.types.ts`: remove `storeCode` from `CreateStoreRequest`; split `UpdateStoreRequest` without `storeCode`; keep read DTOs unchanged.
- [ ] `src/features/stores/schemas/store.schema.ts`: remove `storeCode` validation.
- [ ] `src/features/stores/components/StoreForm.tsx`: remove `suggestedCode` prop, store code default/payload/UI block; preserve layout.
- [ ] `src/roles/fpc-admin/features/stores/pages/CreateStorePage.tsx`: remove `useGetNextStoreCodeQuery`, `suggestedCode`; keep create/update flow.
- [ ] `src/features/stores/api/storesApi.ts`: remove `getNextStoreCode`/`useGetNextStoreCodeQuery` and `NEXT_CODE` invalidations.
- [ ] `src/shared/api/endpoints/stores.endpoints.ts`: remove `NEXT_CODE`.
- [ ] `src/features/home-tour/demo/demoApiBackend.ts` (demo-only): generate sequential code on POST ignoring `body.storeCode`; preserve `storeCode` on PUT; remove/adjust next-code mock.
- [ ] `src/features/stores/StoreManagement.test.tsx` (extend) and add `StoreForm`/store creation tests for missing input, payload shape, details display, edit preservation.
- [ ] No change required to `StoreDetailsPage.tsx`, `StoreDetailsCards.tsx`, `StoreAcknowledgementDocument.tsx`, `StoresTableCard.tsx`, `StoreManagementPage.tsx` (already read-only display/search of `storeCode`).

### Documentation

- [ ] This plan (already saved at `docs/implementation-plans/automatic-store-code-generation-implementation-plan.md`).
- [ ] Optional: add a short feature note/change log entry when implementation is approved.

---

## 14. Risks, Dependencies, and Unresolved Business Decisions

### Confirmed constraints
- Store codes are unique **per FPC** via `ux_stores_fpc_store_code` (filtered `is_deleted = false`) `[CONFIRMED]`.
- Existing format convention is `STR-###` with 3-digit padding `[CONFIRMED]` from current generator, seed fixtures, and tests.
- Existing store rows and codes must remain unchanged `[CONFIRMED requirement]`.
- RLS is enabled and forced on `stores`; new sequence table must follow the same policy pattern `[CONFIRMED infrastructure]`.

### Assumptions
- Store code scope should remain per-FPC (not globally unique across all FPCs). `[ASSUMPTION — confirm]`
- Soft-deleted store codes must not be reused. `[ASSUMPTION based on current `IgnoreQueryFilters` behaviour — confirm]`
- Legacy non-`STR-` codes (e.g., `WH-01`, `GD-001`) remain untouched and are not migrated to `STR-`. `[ASSUMPTION]`
- Sequence gaps are acceptable in general, but transaction design gives gap-free rollback semantics. `[ASSUMPTION]`
- Store creation does not need automatic idempotency on HTTP retry in this change. `[ASSUMPTION — see OQ-5]`

### Unresolved business decisions
| ID | Decision needed | Recommended default |
|---|---|---|
| **OQ-1** | Confirm Store Code uniqueness scope: per FPC (current index/tests) or global across all FPCs. | Keep per FPC unless business requires global uniqueness. |
| **OQ-2** | Confirm format remains `STR-###` with 3-digit padding, and that values above 999 use `STR-1000` etc. | Keep existing convention. |
| **OQ-3** | Should legacy non-`STR-` codes be left as-is, or normalized/migrated? | Leave as-is (preserve existing codes). |
| **OQ-4** | Remove `GET /api/v1/stores/next-code` entirely, or keep it deprecated for external consumers? | Remove after confirming no external consumers (none found in this repo). |
| **OQ-5** | Do we need request idempotency for `POST /stores` so a network retry does not create a second store with the next code? | Out of scope for this change; note as a separate improvement. |
| **OQ-6** | Should the edit form show a read-only Store Code label (non-input) for context, or omit it entirely (code visible only on details/list)? | Omit input; optional read-only display is acceptable. |
| **OQ-7** | In demo mode, should generated demo codes switch from `DEMO-STR-xx` to `STR-###`? | Keep demo format aligned with `STR-###` or leave `DEMO-STR-xx`; demo is non-production. |
| **OQ-8** | Migration approval to apply to development/production databases. | Do not apply without explicit approval; prepare migration only. |

### Risks
- **Transaction requirement:** `pg_advisory_xact_lock` does nothing useful outside a transaction. Implementation must ensure a transaction is active; forgetting this reintroduces the race.
- **RLS migration ordering:** backfill under `FORCE ROW LEVEL SECURITY` may fail if the migration role does not bypass RLS. Use create → backfill → enable/force RLS → policy, and verify with the actual migration role.
- **Model snapshot drift:** adding entity/DbSet/config requires EF migration generation; repo has `TreatWarningsAsErrors` and likely a pending-model check. Ensure `has-pending-model-changes` is clean.
- **Existing test assumptions:** `StoreServiceTests` currently expects manual duplicate-code rejection; that test must be replaced (not left failing or weakened). Tests that seed stores directly need no schema change but must be run for sequence/RLS side effects.
- **Demo mode divergence:** frontend demo data uses `DEMO-STR-xx`; update mock behavior separately so demo creation does not accept manual codes.
- **Concurrency test setup:** existing store tests share one outer transaction; parallel tests need separate connections/transactions and cleanup; local Postgres must be running.
- **Legacy/out-of-band inserts:** direct SQL or imports bypassing the sequence are handled by max-existing sync inside the lock plus unique index, but any external insert that ignores the unique index constraint cannot be protected by application code; monitor constraint violations.
- **Soft-deleted rows and filtered index:** the unique index only covers `is_deleted = false`; the sequence + backfill including deleted rows prevents reuse, but a manual direct insert of a deleted code would not be blocked by the index. Not reachable through the API.

---

## 15. Acceptance Criteria

- [ ] Users are never asked to enter or edit a Store Code in the Create New Store form or Edit Store form.
- [ ] Create Store form validation, state, payload, and RTK Query requests contain no `storeCode`.
- [ ] Backend alone generates the Store Code on create (format `STR-001`, `STR-002`, … per FPC sequence rules).
- [ ] Generated code is saved in `stores.store_code` and returned in the successful `POST /api/v1/stores` response (`StoreDetailsDto.storeCode`).
- [ ] Store Details/Profile page displays the generated code read-only after creation and after refresh.
- [ ] Editing a store never changes or regenerates its Store Code.
- [ ] Concurrent creates for the same FPC produce unique codes without duplicates or failed sequence state; different FPCs follow tenant-scoped sequences and RLS.
- [ ] Failed creation leaves no store row with an incorrect/duplicate code and no inconsistent sequence state.
- [ ] Existing stores keep their existing Store Codes; non-`STR-` legacy codes are preserved; soft-deleted codes are not reused.
- [ ] The frontend "Leave blank to auto-generate sequentially" input and helper text are removed.
- [ ] `GET /stores/next-code` is removed or explicitly deprecated per OQ-4, and the frontend no longer calls it.
- [ ] The new EF Core migration is written to the repository using existing conventions and is **not applied** without explicit approval.
- [ ] Relevant frontend tests, TypeScript build, and backend build/tests pass in the implementation phase; results are reported with exact commands and any unrun checks.

---

## 16. Out of Scope / Approval Gate

- No source code, DTOs, controllers, services, entities, configurations, migrations, database rows, or packages were changed in this task.
- No builds, tests, or database queries were executed for verification in this task.
- **Stop here.** Wait for your approval of this plan (including OQ-1 to OQ-8) before making any implementation changes. Do not apply any migration to production without explicit approval.
