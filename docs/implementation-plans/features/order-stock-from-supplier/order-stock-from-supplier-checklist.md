# Order Stock from Supplier — Implementation Checklist

**Companion to:** `order-stock-from-supplier-implementation-plan.md`
**Rule:** tick in order. A group is complete only when its verification command/observation passes. Nothing here is done yet — every box starts unchecked.

Gate G0 — before any code
- [ ] OQ-S01…OQ-S18 answered and recorded in plan §26
- [ ] Confirm no existing purchase-order / input-stock code has appeared since this plan was written
- [ ] Confirm the suppliers, stores and commodities endpoints still return the fields referenced in §10/§11

## 1. Reusable components (shared, frontend)
- [ ] `QuantityStepper` — min/max, keyboard, unit label
- [ ] `ProductCard` — category chip, availability, name, pack, supplier, batch/expiry, price, GST chip, stepper/Add
- [ ] `CartPanel` — lines, per-line remove (OQ-S08), `Clear all`, totals, CTA
- [ ] `SupplierSummaryCard`, `StoreSummaryCard` — labelled fields + `Change`
- [ ] `NumberedSectionCard` — numbered header, icon, right badge
- [ ] `ReceiveQuantityTable` — ordered/received/remaining/receiving-now with unit suffix
- [ ] Reuse `MoneyValue`, `TotalsCard`, `AmountInWords`, `EntitySelect`, `ReadOnlyLineTable`, `DocumentPreviewModal`, `StatCard`, `FilterPills`, `StatusBadge`, `TabNav`
- [ ] Export everything through `src/shared/components/index.ts`
- [ ] Component tests

## 2. Database
- [ ] `input_products`, `input_product_suppliers`, `input_product_batches`
- [ ] `purchase_orders`, `purchase_order_lines`
- [ ] `goods_receipts`, `goods_receipt_lines`
- [ ] `inventory_stock_ledger`, `inventory_stock_balances`
- [ ] EF configurations: enums→string, precision 18,2 / 18,3, unique indexes, filtered `is_deleted`
- [ ] Migration `AddSupplierProcurementAndInputStock`
- [ ] RLS `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` per table, with `Down()`
- [ ] Permissions seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`
- [ ] Verify: `dotnet ef migrations script` renders cleanly (not applied unless approved)

## 3. Backend — catalogue & PO
- [ ] `InputProduct`/supplier/batch read model + availability source per OQ-S02
- [ ] `PurchaseOrderService.Queries` — catalogue, list, summary, detail, receivable lines
- [ ] `PurchaseOrderService.Workflows` — create with validation + snapshots + numbering + idempotency
- [ ] `PurchaseOrderService.Document` — snapshot + letterhead + words
- [ ] **Assert: create writes zero `inventory_stock_ledger` and zero stock changes**
- [ ] Reconciliation query: `Σ receipt lines = received_quantity`

## 4. Backend — goods receipt
- [ ] `GoodsReceiptService` — challan validation, ≤ remaining, unit lock, row lock
- [ ] Stock upsert + one `inventory_stock_ledger` row per line
- [ ] Status recompute `Pending Delivery → Partially Received → Received`
- [ ] Idempotent confirm; concurrent receipt safety
- [ ] Reject receipts on `Cancelled`

## 5. API layer
- [ ] Controller(s) with existing route conventions, `[RequirePermission]`, `AuthenticatedOnly`
- [ ] 12 endpoints per plan §14
- [ ] DTOs per plan §15, `ApiResponse<T>` / `PagedResult<T>`
- [ ] RFC 7807 field-level errors
- [ ] DI registration in `ServiceCollectionExtensions`

## 6. Frontend
- [ ] `supplierProcurement.endpoints.ts` + `purchaseOrdersApi`
- [ ] `PurchaseOrder` tag added and invalidated
- [ ] `useCart` (persists across tab switches)
- [ ] Schemas: checkout, receipt
- [ ] `PurchaseCataloguePage` (tabs, search, filters, grid, cart)
- [ ] `PurchaseOrderCheckoutPage` (4 numbered sections)
- [ ] `PurchaseOrderDocumentPage` / document modal (download, print, close)
- [ ] `PurchaseOrdersPage` (KPIs, search, status filter, table, pagination)
- [ ] `ReceiveGoodsModal` + `Receive All Remaining Outstanding`
- [ ] Routes under `fpc/procurement/*` + `RoleGuard`
- [ ] Navigation entry (OQ-S14)
- [ ] No `useEffect` beyond hydration/focus cases in plan §12.2

## 7. Validation
- [ ] V-01…V-18 implemented on both sides
- [ ] Server recomputes prices/tax/totals and rejects client mismatch
- [ ] Expected delivery ≥ order date
- [ ] Receiving-now > 0 and ≤ remaining; unit mismatch rejected
- [ ] Idempotency on create and receipt

## 8. Testing
- [ ] FE unit: cart maths, stepper bounds, filters, schemas
- [ ] FE component: `ProductCard`, `CartPanel`, `NumberedSectionCard`, `ReceiveQuantityTable`, KPI cards
- [ ] FE integration (MSW): full create flow; partial → received; `Receive` disappears
- [ ] BE unit: totals, words, status, remaining
- [ ] BE integration: no stock on create; correct stock/events on receipt; rollback on failure
- [ ] Concurrency: two receipts; duplicate idempotency keys
- [ ] Security: cross-tenant 404, missing permission 403, `TsfAdmin` read-only
- [ ] `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

## 9. Security
- [ ] RLS verified with a foreign-tenant session
- [ ] Supplier/store/product validated against the active FPC on every write
- [ ] Audit rows on create/receive
- [ ] No new public endpoint without a permission

## 10. Regression
- [ ] Suppliers, Stores, Buyers, Farmers screens unchanged visually and functionally
- [ ] Produce Purchase and Buyer Buy Commodity plans unimplemented code untouched
- [ ] Shared `Table`/`Badge`/`EntitySelect` contract changes are additive only

## 11. Deployment verification
- [ ] Migration applied in a non-production environment
- [ ] Create PO → listing → detail → document → partial receipt → full receipt → status `Received` walked end to end
- [ ] Stock and event counts match the receipts exactly
- [ ] Print/PDF output matches the reference document

## 12. Documentation
- [ ] Plan §26 updated with answered OQs
- [ ] `00-overall-feature-architecture.md` Flow 03 status updated
- [ ] `01-reusable-forms-and-components.md` updated if the shared component set changed
