# Order Stock from Supplier — Implementation Checklist

**Companion to:** `order-stock-from-supplier-implementation-plan.md` (v6 validated)
**Rule:** tick in order. A group is complete only when its verification command/observation passes. Nothing here is done yet — every box starts unchecked.

## Gate G0 — before any code
- [x] OQ-S01…OQ-S21 answered and recorded in plan §26 (especially S01 ownership, S19 catalogue maintenance, S20 input units/`base_quantity_kg`, S21 product category)
- [x] Confirm no existing supplier purchase-order / input-stock code has appeared since this plan was written
- [x] Confirm the existing supplier, store, eligible-warehouse, tax-config and commodity endpoints still return the fields referenced in plan §10/§11
- [x] Re-verify the live database schema state (`fpc_management_dev` queried read-only)
- [x] Confirm `inventory_stock_ledger`, `inventory_stock_balances`, `fpc_document_sequences`, `commodity_tax_configs`, `AmountInWords` and `IStockPostingService` still exist with the same contracts

## 1. Reusable components (shared, frontend)
- [ ] **Reuse existing, do not rebuild:** `PageHeader`, `TabNav`, `StatCard`/`StatCardGrid`, `StatusBadge`, `MoneyValue`, `AmountInWords`, `Table`, `Card`, `Modal`, `Button`, `Alert`, `Badge`, `Select`, `Input`, `Textarea`, `DatePicker`, `FormField`, `Pagination`, `ConfirmationModal`, `InfoTooltip`, `RowActionsMenu`, `ProgressBar`, `useFpcForm`, `useApiErrorHandler`, `usePaginationState`, `useDebouncedValue`, `date.ts` (`formatDateToDMY`, `formatDateToISO`), `money.ts`, `financialYear.ts`
- [ ] **Reuse existing document/print shell:** `TransactionReceipt` + `Receipt*` components, `PrintPortal`, `useReceiptPrint`, `useFpcLetterhead`, `print.css` / `print-document.css` / `print-receipt.css`
- [ ] Build missing shared components: `QuantityStepper` — min/max, keyboard, unit label
- [ ] Build missing shared components: `ProductCard` — category chip, availability, name, pack, supplier, batch/expiry, price, GST chip, stepper/Add
- [ ] Build missing shared components: `CartPanel` — lines, per-line remove (OQ-S08), `Clear all`, totals, CTA
- [ ] Build missing shared components: `SupplierSummaryCard`, `StoreSummaryCard` — labelled fields + `Change`
- [ ] Build missing shared components: `NumberedSectionCard` — numbered header, icon, right badge
- [ ] Build missing shared components: `ReceiveQuantityTable` — ordered/received/remaining/receiving-now with unit suffix
- [ ] Build missing shared components: `InfoStrip`, `StockAvailabilityLabel`
- [ ] Build missing shared components (or compose from existing primitives): `FilterPills`, `EntitySelect`, `QuantityUnitField`, `ReadOnlyLineTable`, `TotalsCard`
- [ ] Export new components through `src/shared/components/index.ts`
- [ ] Component tests for new components
- [ ] **Do not create** `DocumentPreviewModal`/`DocumentLetterhead`; use the existing `TransactionReceipt` shell

## 2. Database / EF Core
- [x] Create new tables only: `input_products`, `input_product_suppliers`, `input_product_batches`
- [x] Create new tables only: `purchase_orders`, `purchase_order_lines`
- [x] Create new tables only: `goods_receipts`, `goods_receipt_lines`
- [x] **Do not create** `inventory_stock_ledger` or `inventory_stock_balances` — reuse existing tables with `StockDomain.Input` and `ItemRefId`
- [x] **Do not create** `inventory_events`, `input_stock_balances`, `InventoryEventType` or a new sequence table
- [ ] EF configurations: enums→string, money `18,2`, GST `5,2`, quantities `18,3`, unit prices `18,4`, unique/filtered indexes, `xmin` concurrency token
- [ ] New tables follow `IMustHaveTenant` (`fpc_id NOT NULL`), `IAuditableEntity`, `ISoftDeletableAudit`
- [ ] Migration `AddSupplierProcurementAndInputStock` creates the 7 new tables only
- [x] RLS `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` (same SQL as migrations `20261209070022` / `20261214112153`) on each new tenant table, with `Down()`
- [x] **Shared stock unit decision (OQ-S20):** extend `IStockPostingService`/`StockPostingService` to be unit-aware; migration `20261216053020_AddSupplierProcurementAndInputStock` alters `ck_inventory_stock_ledger_qty_pos` to `base_quantity_kg >= 0 AND entered_quantity > 0` (already applied in local `fpc_management_dev`; production untouched)
- [ ] Permissions added to `Permissions.cs` as a new `SupplierProcurement` group (`supplier_procurement:view|create|receive`), included in `IsFpcAdminOnlyPermission`
- [ ] Permissions seeded/allow-listed in `DbInitializer.GetCanonicalSystemRoles()`, `AuthHelpers.ResolveActiveAccess`, `AuthService.Workflows` (FpcAdmin role; TsfAdmin read-only `view` if approved)
- [ ] Verify: `dotnet ef migrations script` renders cleanly (not applied unless approved)

## 3. Backend — catalogue & PO
- [ ] `IInputCatalogueService`/`InputCatalogueService` + read model; availability source per OQ-S02 (not `StoreInventorySummary`)
- [ ] `PurchaseOrderService.Queries` — catalogue, list, summary, detail, receivable lines, receipts history
- [ ] `PurchaseOrderService.Workflows` — create with validation + snapshots + existing `INumberSequenceService` numbering (`PURCHASE_ORDER`, `PO`, FY) + idempotency replay
- [ ] Server resolves/validates line unit from `input_products` (not client-supplied)
- [ ] Server re-prices/re-taxes using `InputProductSupplier` and existing `CommodityTaxConfig`; rejects client mismatch
- [ ] `PurchaseOrderService.Document` — saved PO snapshot + FPC letterhead fields + existing `AmountInWords.ToIndianRupees`; JSON DTO only
- [ ] **Assert: create writes zero `inventory_stock_ledger` rows and zero stock balance changes**
- [ ] Reconciliation query: `Σ receipt lines = purchase_order_lines.received_quantity`

## 4. Backend — goods receipt
- [ ] `GoodsReceiptService` — challan validation, receiving-now ≤ remaining, unit locked/resolved from product
- [ ] Concurrency: `Database.CreateExecutionStrategy()` + transaction + `pg_advisory_xact_lock` keyed on `po-receipt:{fpcId:N}:{poId:N}` (not `SELECT ... FOR UPDATE`)
- [ ] Post stock through unit-aware `IStockPostingService` with `StockDomain.Input`, `ItemRefId = inputProductId`, `ReferenceType = "GOODS_RECEIPT"`, `ReferenceId = receiptId`, `LineId = receiptLineId`
- [ ] One `InventoryMovementType.Inward` ledger row per receipt line and correct `inventory_stock_balances` increment for the line unit
- [ ] Rely on existing unique key `uq_inventory_stock_ledger_ref` to prevent double-posting
- [ ] Status recompute `Pending Delivery → Partially Received → Received` from cumulative receipts
- [ ] Idempotent confirm; concurrent receipt safety
- [ ] Reject receipts on `Cancelled`; verify supplier/store match the PO (not user-selectable)

## 5. API layer
- [ ] Controller(s) inherit `BaseApiController`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, `[RequirePermission(Permissions.SupplierProcurement.*)]`
- [ ] Endpoints per plan §14: 11 active endpoints (the `.../document/download?format=pdf` endpoint is deferred — no server PDF generator exists)
- [ ] Existing endpoints reused for supplier (`/suppliers`, `/suppliers/{id}`), warehouse (`/procurement/eligible-warehouses` or `/stores` + `/{id}`), tax (`/procurement/tax-configs`) and FPC catalog (`/catalog/fpc-business-activities`) — no changes to them
- [ ] DTOs per plan §15, `ApiResponse<T>` / `PagedResult<T>`
- [ ] RFC 7807 field-level errors (e.g. `Lines[0].ReceivingNow`)
- [ ] DI registration in `ServiceCollectionExtensions`
- [ ] **Update `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` exact endpoint totals** and verify all new endpoints are classified `Permission`
- [ ] Audit rows (`AuditLog`) written on PO create and receipt confirm

## 6. Frontend
- [ ] `supplierProcurement.endpoints.ts` + `purchaseOrdersApi` using `baseApi.injectEndpoints`
- [ ] `PurchaseOrder` tag added to `src/app/api/tagTypes.ts` and invalidated on create/receipt (plus `Stock`/catalogue availability on receipt)
- [ ] `useCart` persists across tab switches; cart is not an order
- [ ] Schemas: checkout, receipt (Zod)
- [ ] `PurchaseCataloguePage` (tabs, search, filters, grid, cart) — filters use typed state objects; no unnecessary `useEffect`
- [ ] `PurchaseOrderCheckoutPage` (4 numbered sections; supplier card loads `SupplierProfileDto`; store card loads store details)
- [ ] `PurchaseOrderDocumentPage` / modal — wrapper mapping to existing `TransactionReceipt`, download/print via `useReceiptPrint` + `PrintPortal`, Close does not cancel
- [ ] `PurchaseOrdersPage` (KPIs, search, status filter, table, pagination)
- [ ] `ReceiveGoodsModal` + `Receive All Remaining Outstanding` + `ReceiveQuantityTable`
- [ ] Routes under `fpc/procurement/*` + `RoleGuard(['FpcAdmin'])`; existing routes unchanged
- [x] Navigation entry inside existing `Business Operations` group (OQ-S14)
- [ ] No `useEffect` beyond hydration/focus cases in plan §12.2
- [ ] Reuse existing centralized styles; no new styles folder; avoid unnecessary inline styles

## 7. Validation
- [ ] V-01…V-18 implemented on both sides
- [ ] Server recomputes prices/tax/totals and rejects client mismatch
- [ ] V-08: GST resolved from existing `CommodityTaxConfig` effective on order date (or approved override); unconfigured-tax warning consistent with Produce Purchase
- [ ] V-10: PO number generated by existing `INumberSequenceService`; preview does not consume the sequence
- [ ] Expected delivery ≥ order date
- [ ] Receiving-now > 0 and ≤ remaining; unit mismatch rejected; unit resolved server-side (V-14)
- [ ] V-18 precision: money `18,2`, unit price `18,4`, GST `5,2`, quantity `18,3`; rounding away from zero
- [ ] Idempotency on create and receipt (SalesOrder-style `IdempotencyKey` replay)

## 8. Testing / verification
- [ ] FE unit: cart maths, stepper bounds, filters, schemas, input unit display
- [ ] FE component: `ProductCard`, `CartPanel`, `NumberedSectionCard`, `ReceiveQuantityTable`, KPI cards, `PurchaseOrderDocument` wrapper
- [ ] FE integration (MSW): full create flow; partial → received; `Receive` disappears; print path uses `useReceiptPrint`
- [ ] BE unit: totals, rounding, `AmountInWords`, status, remaining, unit resolution
- [ ] BE integration: no stock/ledger on create; correct stock/ledger on receipt; rollback on failure
- [ ] **Shared-engine regression:** existing Produce Purchase and Buyer Buy Commodity kg stock posting/reservation still pass after unit-aware extension
- [ ] Concurrency: two receipts; duplicate idempotency keys; concurrent PO numbering unique
- [ ] Security/authorization: cross-tenant 404, missing `supplier_procurement:*` permission 403, `TsfAdmin` read-only cannot create/receive
- [x] Authorization intent audit updated and passing
- [ ] RLS test on new tables (foreign-tenant session sees nothing)
- [ ] Commands: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

## 9. Security
- [ ] RLS verified with a foreign-tenant session on all new tables
- [ ] Supplier/store/product validated against the active FPC on every write
- [ ] Audit rows on create/receive
- [ ] No new public endpoint without a permission
- [ ] New permission group wired in all four places (`Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`)

## 10. Regression
- [ ] Suppliers, Stores, Buyers, Farmers screens unchanged visually and functionally
- [ ] Produce Purchase (`PurchaseVoucher`, approval stock posting) and Buyer Buy Commodity (`SalesOrder`, reservations) unchanged
- [ ] `sales_product_skus` untouched and not reused for input products
- [ ] Shared `Table`/`Badge`/`Select`/`TransactionReceipt` contract changes (if any) are additive only
- [ ] Existing shared inventory ledger/balances rows for `Produce` are unaffected

## 11. Deployment verification
- [x] Migration applied in a non-production environment (`fpc_management_dev` — `20261216053020_AddSupplierProcurementAndInputStock`)
- [ ] Create PO → listing → detail → document → partial receipt → full receipt → status `Received` walked end to end
- [ ] Stock balance and `inventory_stock_ledger` rows match receipts exactly (one inward row per receipt line)
- [ ] Print/PDF (browser print) output matches the reference document
- [ ] Database state snapshot recorded; existing Produce/Sales data unchanged

## 12. Documentation
- [ ] Plan §26 updated with answered OQs
- [ ] `00-overall-feature-architecture.md` Flow 03 status updated (only if approved in a separate change)
- [ ] `01-reusable-forms-and-components.md` updated if the shared component set changed (only if approved in a separate change)
