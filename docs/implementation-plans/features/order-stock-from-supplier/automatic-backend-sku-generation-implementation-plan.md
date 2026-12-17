# Supplier Procurement – Automatic Backend SKU Generation (Implementation Plan)

**Document Status:** Planning Only (no source code, migrations, or database records modified)  
**Repositories:**
- Frontend: `D:\Manoj_Space\projects\FPC`
- Backend: `D:\Manoj_Space\projects\FPC Backend`

---

## 1. Current SKU Implementation and Findings

- **Frontend (`InputProductFormModal.tsx`, `inputCatalogue.schema.ts`):**
  - Currently requires the FPC Admin to manually type an `SKU` into an `<Input>` (`sku: z.string().trim().min(1).max(50)`), and sends `sku` in both `CreateInputProductRequest` and `UpdateInputProductRequest`.
- **Backend (`InputCatalogueService.cs:233–237, 273–284`):**
  - Currently accepts `request.Sku` from the client, checks for duplicate SKU (`p.FpcId == fpcId && !p.IsDeleted && p.Sku.ToLower() == sku.ToLower()`), and allows `UpdateInputProductAsync` to overwrite `product.Sku`.
- **Database (`SupplierProcurementConfigurations.cs:17, 24–27`):**
  - `input_products.sku` is `varchar(50) NOT NULL`.
  - Unique partial index `uq_input_products_fpc_sku` already enforces tenant-scoped uniqueness on `(fpc_id, sku)` WHERE `is_deleted = false AND sku <> ''`.

---

## 2. Existing SKU-Related Entities and APIs

- **Flow 03 (`InputProduct`):** `src/Fpc.Domain/Entities/SupplierProcurementEntities.cs:18` (`public string Sku { get; set; } = string.Empty;`).
- **Flow 03 (`InputProductSupplier`):** `SupplierSku` (`varchar(80)`) stores the supplier's own external SKU (defaults to `product.Sku` when omitted in `LinkSupplierAsync`, `L336`). This remains unchanged.
- **Flow 02 (`SalesProductSku`):** `PRD-001`, `PRD-002` (tenant-scoped produce sale SKUs, completely separate from `input_products`).
- **APIs:** `POST /api/v1/supplier-procurement/input-products` (`CreateInputProduct`) and `PUT /api/v1/supplier-procurement/input-products/{id}` (`UpdateInputProduct`) in `SupplierProcurementController.cs:156–175`.

---

## 3. Existing Sequence Infrastructure That Can Be Reused

- **`INumberSequenceService` / `NumberSequenceService` (`src/Fpc.Infrastructure/Features/SharedEngines/SharedEngineServices.cs:12–68`):**
  - Reuses the existing `fpc_document_sequences` table (`uq_fpc_document_sequences` on `(fpc_id, document_type, financial_year)`).
  - Serializes concurrent allocations per tenant and document type using PostgreSQL transaction-scoped advisory locks:
    `SELECT pg_advisory_xact_lock(ComputeLockKey($"seq:{fpcId:N}:{documentType}:{financialYear}"));`
  - Already reused by `PurchaseOrderService` (`PO-<FY>-####`), `ProcurementService` (`PUR-RCP-<FY>-####`), `SalesOrderService` (`SO-<FY>-####`), and `BuyerOrderReference` (`BOR-<FY>-####`).
- **Zero new sequence tables or migrations needed:** `fpc_document_sequences` already supports any `document_type` string.

---

## 4. Recommended SKU Format and Uniqueness Scope

- **Recommended Format:** `INP-<FY>-<####>` (e.g., `INP-2026-0001`, `INP-2026-0002`) — generated directly by the existing `INumberSequenceService.NextFormattedNumberAsync(fpcId, "INPUT_PRODUCT_SKU", "INP", financialYear, ct)` with **zero changes** to `INumberSequenceService` or `fpc_document_sequences`.
  - Fits cleanly within `varchar(50)`.
  - Matches all other FPC auto-generated codes (`PO-2026-0001`, `BOR-2026-0001`, `SO-2026-0001`, `PUR-RCP-2026-0001`).
  - Readable, sequential, deterministic, and resets/scopes cleanly by Financial Year (`FinancialYearHelper.GetIndianFinancialYear(...)` or current FPC FY).
  - *(Alternative if a non-FY format like `INP-0001` is preferred: pass `financialYear = "ALL"` in a small `NextUnscopedNumberAsync` helper on `INumberSequenceService`; `INP-<FY>-####` is recommended for zero shared-engine changes.)*
- **Uniqueness Scope:** **Per FPC (`fpc_id`)** — matching `uq_input_products_fpc_sku` (`fpc_id, sku`) and tenant isolation.

---

## 5. Backend Generation Workflow

In `InputCatalogueService.CreateInputProductAsync`:
1. Receive `CreateInputProductRequest` (no `Sku` required; any client-supplied SKU ignored).
2. Resolve `fpcId = RequireFpcId()` from authenticated server-side `ITenantContext` (never from frontend).
3. Validate `Commodity` (`!IsDeleted && IsActive`), `Category`, `Name`, `PackDescription`, `Unit`.
4. Execute inside `_dbContext.Database.CreateExecutionStrategy().ExecuteAsync(...)` with `BeginTransactionAsync` (when `_dbContext.Database.IsRelational()`):
   - Allocate next SKU via `_numberSequenceService.NextFormattedNumberAsync(fpcId, "INPUT_PRODUCT_SKU", "INP", fy, ct)`.
   - Create `InputProduct` with `Sku = generatedSku`.
   - Write `AuditLog` (`Action = "InputProductCreated"`).
   - Call `SaveChangesAsync` and commit transaction.
5. Return `InputProductDto` containing the backend-generated `Sku`.

In `InputCatalogueService.UpdateInputProductAsync`:
- **Never** modify or regenerate `product.Sku`. Remove duplicate-SKU check and `product.Sku = sku;` assignment so existing SKUs remain immutable.

---

## 6. Frontend Changes Required

| File | Change | Reason |
|---|---|---|
| `src/features/supplier-procurement/types/supplierProcurement.types.ts` | Remove `sku` from `CreateInputProductRequest` and `UpdateInputProductRequest` (keep `sku: string` on `InputProductDto`) | Frontend must not send or edit SKU |
| `src/features/supplier-procurement/schemas/inputCatalogue.schema.ts` | Remove `sku` field from `inputProductSchema` | SKU is no longer a user-entered form field |
| `src/features/supplier-procurement/components/manage/InputProductFormModal.tsx` | Remove editable SKU `<Input>` from create/edit form; optionally display `product.sku` as a read-only `<Badge>` or muted label when editing | Users must never enter an SKU manually |
| `src/roles/fpc-admin/features/supplier-procurement/pages/ManageInputCataloguePage.tsx` | No table change needed — `SKU: {row.sku}` continues displaying the backend-generated SKU read-only | Preserves existing UI/UX |
| `src/features/supplier-procurement/SupplierProcurement.test.tsx` | Update `inputProductSchema` test expectations (no `sku` field) | Keep unit tests aligned |

---

## 7. Request and Response DTO Changes

**`src/Fpc.Application/Features/SupplierProcurement/SupplierProcurementContractsAndDtos.cs`:**
- `CreateInputProductRequest`: remove `string Sku` parameter → `(Guid CommodityId, string Name, string Category, string PackDescription, string Unit)`.
- `UpdateInputProductRequest`: remove `string Sku` parameter → `(Guid CommodityId, string Name, string Category, string PackDescription, string Unit, bool IsActive)`.
- `InputProductDto`: **unchanged** (`Sku` remains in the response DTO so the UI displays the generated SKU read-only).

---

## 8. Database Changes

- **None required (0 migrations).**
  - `input_products.sku` (`varchar(50) NOT NULL`) already exists.
  - `uq_input_products_fpc_sku` (`(fpc_id, sku) WHERE is_deleted = false AND sku <> ''`) already enforces tenant-scoped uniqueness.
  - `fpc_document_sequences` (`uq_fpc_document_sequences`) already exists for concurrency-safe sequence storage.
  - Current `input_products` count in `fpc_management_dev` is `0`, so no existing records need migration/backfill.

---

## 9. Authorization and Tenant-Isolation Requirements

- `POST /api/v1/supplier-procurement/input-products` and `PUT /api/v1/supplier-procurement/input-products/{id}` retain:
  - Class-level `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`
  - Method-level `[RequirePermission(Permissions.SupplierProcurement.Create)]`
  - `RequireFpcId()` from server-side `ITenantContext` + PostgreSQL RLS (`fpc_tenant_isolation_policy`).
- No new endpoints, no `AuthorizationIntentAuditTests` count changes, and no permission relaxation.

---

## 10. Concurrency and Transaction-Safety Approach

- `CreateInputProductAsync` uses `Database.CreateExecutionStrategy()` + `BeginTransactionAsync` (matching `PurchaseOrderService.cs:56–60` and `SalesOrderService.cs`).
- `NumberSequenceService.NextFormattedNumberAsync` acquires `pg_advisory_xact_lock` keyed on `seq:{fpcId:N}:INPUT_PRODUCT_SKU:{fy}`, guaranteeing that concurrent product creations in the same FPC never receive duplicate SKUs.
- `uq_input_products_fpc_sku` acts as the final database-level uniqueness guard.

---

## 11. Backward Compatibility Considerations

- No external consumers call `POST /api/v1/supplier-procurement/input-products` yet (`ManageInputCataloguePage` is the only frontend consumer, updated in the same change).
- `InputProductDto` response shape is unchanged (`sku` still returned).
- `InputProductSupplier.SupplierSku` (optional per-supplier SKU) continues defaulting to `product.Sku` when omitted (`InputCatalogueService.cs:336`).

---

## 12. Testing and Acceptance Criteria

- **Backend (`SupplierProcurementTests.cs`):**
  - Verify `CreateInputProductAsync` generates `INP-<FY>-0001`, `INP-<FY>-0002` sequentially via `INumberSequenceService` without client-supplied SKU.
  - Verify `UpdateInputProductAsync` preserves the existing `Sku` unchanged.
  - Verify `AuditLog` is recorded and `FpcBackend.slnx` + `dotnet test` pass.
- **Frontend (`SupplierProcurement.test.tsx`, `npm run build`, `npx eslint`):**
  - Verify `inputProductSchema` validates without `sku`.
  - Verify `InputProductFormModal` has no editable SKU input and displays `product.sku` read-only on edit.
  - Verify `npm run build` and `npx eslint` pass with 0 errors.

---

## 13. Phased Implementation Checklist

- [ ] **Phase 1 (Backend):** Inject `INumberSequenceService` into `InputCatalogueService`; update `CreateInputProductRequest` & `UpdateInputProductRequest`; wrap `CreateInputProductAsync` in `CreateExecutionStrategy()` + transaction + `NextFormattedNumberAsync`; ensure `UpdateInputProductAsync` never overwrites `Sku`.
- [ ] **Phase 2 (Frontend):** Remove `sku` from `CreateInputProductRequest`, `UpdateInputProductRequest`, `inputProductSchema`, and `InputProductFormModal` (show read-only badge on edit).
- [ ] **Phase 3 (Tests & Verification):** Update `SupplierProcurementTests.cs` and `SupplierProcurement.test.tsx`; run `dotnet build`, `dotnet test`, `npm run build`, `npx eslint`, and `npx vitest run`.

---

**Ready for your review. Waiting for your approval before making any code changes.**
