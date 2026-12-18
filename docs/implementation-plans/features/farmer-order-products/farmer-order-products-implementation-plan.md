# Farmer Order Products — Implementation Plan (Flow 04)

**Feature ID:** F20–F22
**Plan version:** v9 — technical design decisions for BC-01, BC-02, BC-04 & BC-05 finalized and architecture-reconciled (documentation only)
**Verified on:** 18 Dec 2026 against the actual frontend, backend and PostgreSQL database (`fpc_management_dev`).
**Status:** Authoritative implementation plan (documentation only — all business and technical design decisions for BC-01…BC-05 are finalized; ready for owner sign-off on §26.3 to start Phase P2 implementation). See §0 for verified current state and §26 for finalized designs, architectural reconciliations, and outstanding owner approvals.
**Sources:** original Flow 04 requirements (v1–v8 preserved below); live inspection of `D:\Manoj_Space\projects\FPC`, `D:\Manoj_Space\projects\FPC Backend` and `fpc_management_dev` PostgreSQL schema.
**Companions:** `farmer-order-products-checklist.md`, `../produce-purchase/*`, `../buyer-buy-commodity/*`, `../order-stock-from-supplier/*`.

> **Documentation-only notice.** This v9 update modified only this plan and its companion checklist. No frontend source, backend source, API, entity, DTO, migration, permission, seed, configuration or database row was modified, and implementation has not started.

---

## 0. Verified state and corrections (read this first)

### 0.1 Verification snapshot

| Area | Verified fact |
|---|---|
| Frontend | React 19 + TypeScript + Redux Toolkit + RTK Query + React Hook Form + Zod + Tailwind. Feature modules already exist for Produce Purchase, Buyer Buy Commodity (sales), Order Stock from Supplier (supplier-procurement), Farmer Finance, Farmers, Stores and Business Partners. **No farmer-order-products feature, API, route, tag, cart or page exists.** |
| Backend | ASP.NET Core .NET 10 solution with `Fpc.Api`, `Fpc.Application`, `Fpc.Domain`, `Fpc.Infrastructure`. Shared engines for GST, money words, numbering, stock posting and party ledger already exist. **No `FarmerPurchaseService`, `FarmerPurchasesController`, DI registration, permission constant, role permission, seed entry or migration exists.** |
| PostgreSQL | Latest applied migration: `20261217091345_AddSupplierProcurementIdempotencyGuarantees`. **No `farmer_purchases`, `farmer_purchase_lines` or `farmer_payments` table exists.** No `farmer_sale:*` permission is granted to any role. |
| Existing operational data in `fpc_management_dev` | 32 FPC rows; 19 users; 20 memberships; 5 commodity tax configs; **0 farmers, 0 stores, 0 input products, 0 stock balances/ledger rows, 0 party ledger rows, 0 sales orders, 0 purchase orders, 0 purchase vouchers**. Feature testing needs seeded/created data. |

### 0.2 Correction to v6 work-state statement

v6 recorded that DbSets were added. Live inspection on 18 Dec 2026 found:

- **Present:** `src/Fpc.Domain/Entities/FarmerPurchaseEntities.cs`, `src/Fpc.Domain/Enums/FarmerPurchaseEnums.cs`, `src/Fpc.Application/Features/FarmerPurchases/FarmerPurchaseContracts.cs`, `src/Fpc.Infrastructure/Persistence/Configurations/FarmerPurchaseConfigurations.cs`.
- **NOT present:** `DbSet<...>` registrations in `IFpcDbContext` and `FpcDbContext` for any of the 11 planned Flow 04 tables (`FarmerPurchase`, `FarmerPurchaseLine`, `FarmerPayment`, `InputProductFarmerPrice`, `StoreInputBatch`, `StoreInputBatchLedger`, `FarmerPurchaseLineBatchAllocation`, `InputProductApprovalHistory`, `FarmerPurchaseReversal`, `FarmerPurchaseReversalLine`, `FarmerPurchaseReversalBatchAllocation`); the EF model snapshot has zero references to these entities; no migration `AddFarmerPurchases`.
- **Not present:** service implementation, controller, permission constants (`farmer_sale:view`, `farmer_sale:create`, `farmer_sale:cancel`, `farmer_sale:manage_pricing`, `farmer_sale:approve_product`), role seeding, DI registration, tests, frontend.
- **Also note:** the existing entity and configuration already contain GST component fields (`CgstRatePercent`, `SgstRatePercent`, `IgstRatePercent` and amounts), `SupplyType`, `HasUnconfiguredTaxWarning`, `FinancialYear` and wallet snapshot columns. These are consistent with the existing centralised GST model and are retained.

### 0.3 Resolved decisions (OQ-F20-01…16 — preserved)

| OQ | Resolution |
|---|---|
| OQ-F20-01 | Farmer is selected on the review screen inside `Issue details`. |
| OQ-F20-02 | One ledger. `postedBalance` = posted net; `availableBalance` = posted net − active holds. Values come from `GET /api/v1/farmer-finance/farmers/{farmerId}/balance`. |
| OQ-F20-03 | Always settled at issue. No farmer receivables. |
| OQ-F20-04 | Farmer catalogue shows no supplier identity. **BC-01 & BC-04 Finalized:** `input_product_farmer_prices` stores manual fixed or margin-based **GST-inclusive** selling prices store-wise (with FPC-wide fallback), managed strictly by `FpcAdmin`; supplier-link cost and supplier identity are never reused or exposed. Products without active supplier links require `InputProductApprovalStatus.Approved` plus positive eligible store stock (`BC-04`). |
| OQ-F20-05 | `MemberCode` is shown and snapshotted. |
| OQ-F20-06 | **BC-03 Confirmed:** Backend retains `decimal` precision rounded to 3 places (`numeric(18,3)`) for API compatibility; farmer-facing UI uses whole-number quantities only via the integer `QuantityStepper`. |
| OQ-F20-07 | Document title defaults to `FARMER ISSUE RECEIPT`; separate post-issue reversal voucher (`RV-<FY>-<seq>`) uses title `FARMER ISSUE REVERSAL VOUCHER` (`BC-05` Q4.5 Option C). |
| OQ-F20-08 | Single atomic issue. Create, payment, wallet debit (when applicable), outward store stock, FEFO store-batch allocations with multi-batch split (`BC-02`), numbers and audit commit together. |
| OQ-F20-09 | UPI is a manually recorded reference and is required when the method is `Upi`. Cash reference is optional / none. |
| OQ-F20-10 | No farmer credit. |
| OQ-F20-11 | Reuse `ICommodityTaxService` and `TaxCalculationHelper` (additive GST-inclusive helper for `BC-01` Q1.4). Origin = FPC; destination = issuing store with FPC fallback. Unconfigured tax falls back to 0% with a warning. |
| OQ-F20-12 | One transaction number (`FI`) and one receipt number (`FIR`), both unique; post-issue reversals issue a distinct reversal voucher number (`RV`). |
| OQ-F20-13 | Navigation: under the existing **Business Operations** group; route `/fpc/procurement/farmer-orders`. |
| OQ-F20-14 | Historical initial decision ("Cancellation is not built") — **Superseded by finalized BC-05:** full-order & partial line-item cancellation/returns allowed within a server-enforced **24-hour** window by **FpcAdmin** only, with saleable inspection, FEFO batch restore, wallet credit or detailed Cash/UPI refund tracking, and separate reversal voucher. |
| OQ-F20-15 | Build a history list (showing issued, partially cancelled, cancelled orders and reversal vouchers). |
| OQ-F20-16 | Store attendant = the logged-in operator (audit user). |

### 0.4 Other approved decisions (preserved & updated for v9)

- Status enum: `FarmerPurchaseStatus { Issued = 0, Cancelled = 1, PartiallyCancelled = 2 }`. `Draft` and `Placed` are not used. Both `Cancelled` and `PartiallyCancelled` are active under `BC-05`.
- Payment method: shared `PaymentMethod` enum (`FarmerWallet`, `Cash`, `Upi`, `BankTransfer`). Farmer flow allows `FarmerWallet`, `Cash`, `Upi` only.
- Reused engines: `IStockPostingService` (extended with `PostReversalAsync`), `IPartyLedgerService`, `INumberSequenceService`, `ICommodityTaxService`, `IFarmerEligibilityPolicy`, `AmountInWords`, `TaxCalculationHelper` (extended with additive GST-inclusive helper `ComputeLineTaxFromInclusivePrice`), `InputStockAllocationHelper`.
- Availability & store batch tracking (`BC-02` Q2.1–Q2.3): Dedicated **store-level batch projection/balance** (`store_input_batches` + `store_input_batch_ledger`) populated atomically on `GoodsReceiptService` receipt (and store opening/unlinked batch entry) paired with `inventory_stock_balances` (`stock_domain = Input`). Allocation is automatic **FEFO** (`ExpiryDate == null` last, earliest valid `ExpiryDate >= todayIst` first), excluding expired batches and automatically splitting one purchase line across multiple batches into `farmer_purchase_line_batch_allocations`.
- Selling price & margin (`BC-01` Q1.1–Q1.4): Dedicated `input_product_farmer_prices` supporting both **Manual** fixed GST-inclusive price and **MarginPercentage** over explicit FPC-confirmed internal `BenchmarkCostPrice`, configured **store-wise** (falling back to FPC-wide default if store override absent), managed strictly by `FpcAdmin`. Zero supplier-link price/identity reuse or exposure.
- Manual product approval (`BC-04` Q3.1–Q3.4): Status workflow **`InputProductApprovalStatus { Pending, Approved, Rejected, Revoked }`** + immutable `input_product_approval_histories` audit log; `FpcAdmin` only. Products without active supplier links must be `Approved` **and** have positive eligible store stock (`> 0`).
- Wallet lock: ledger advisory lock plus `hashtextextended('farmer-wallet:{fpcId:N}:{farmerId:N}', 0)` before balance check and posting (and during wallet reversal under `BC-05`).
- Numbering: transaction prefix `FI` (`FARMER_PURCHASE`); receipt prefix `FIR` (`FARMER_PURCHASE_RECEIPT`); reversal voucher prefix `RV` (`FARMER_PURCHASE_REVERSAL`); FY via `FinancialYearHelper`.
- Ledger references: issue uses `party_ledger_entries.reference_type = 'FARMER_PURCHASE'`, `reference_id = purchase.Id`, `Debit`; reversal uses `reference_type = 'FARMER_PURCHASE_REVERSAL'`, `reference_id = reversal.Id`, `Credit` (unique reversal ID guarantees multiple partial returns never collide with `uq_party_ledger_entries_ref`). Stock uses `inventory_stock_ledger.reference_type = 'FARMER_PURCHASE'` (`Outward`) and `'FARMER_PURCHASE_REVERSAL'` (`InventoryMovementType.Reversal`, keyed by `reversalLine.Id`).
- Payment & refund tracking: `farmer_payments` remains the immutable 1-to-1 collection record (`wallet_closing_balance = wallet_opening_balance - wallet_debit_amount`). Reversal refunds/credits live on **`farmer_purchase_reversals`** (`RefundStatus`: `NotApplicable` | `PendingRefund` | `RefundCompleted`), ensuring Cash/UPI refunds are never marked completed until actually confirmed with reference, date, and processing user (`BC-05` Q4.4).
- Default payment method: `Cash`.
- Idempotency: client key regenerated when cart, farmer, store, payment method or remarks change. Separate scoped idempotency keys apply to each reversal/cancellation request (`farmer_purchase_reversals.idempotency_key`) and refund confirmation.
- Permissions (`Permissions.FarmerSale`): `farmer_sale:view` (`FpcAdmin` + `TsfAdmin` read-only), plus `FpcAdmin`-only write permissions (`IsFpcAdminOnlyPermission`): `farmer_sale:create`, `farmer_sale:cancel`, `farmer_sale:manage_pricing`, `farmer_sale:approve_product`.
- Endpoints: 16 permission-gated endpoints (`GET /catalogue`, `POST /quote`, `POST /`, `GET /`, `GET /{id}`, `GET /{id}/document`, `POST /{id}/cancel`, `GET /reversals/{reversalId}/voucher`, `POST /reversals/{reversalId}/confirm-refund`, `GET /pricing`, `PUT /products/{productId}/price`, `GET /products/approvals`, `POST /products/{productId}/approval`, `GET /products/{productId}/approval-history`, `GET /store-batches`, `POST /store-batches`). See §10 & §11.
- Document download: browser print and Save-as-PDF on the client for both `FARMER ISSUE RECEIPT` and `FARMER ISSUE REVERSAL VOUCHER`. No server PDF endpoint.
- New tables: `farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`, plus finalized extension tables (`input_product_farmer_prices`, `store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations`, `input_product_approval_histories`, `farmer_purchase_reversals`, `farmer_purchase_reversal_lines`, `farmer_purchase_reversal_batch_allocations`) — see §7.3 & §9.

---

## 1. Feature scope

An FPC operator browses the FPC's agricultural **input** catalogue (showing only products with a configured GST-inclusive farmer selling price per `BC-01`, active non-expired store batch stock per `BC-02`, and either an active supplier link with non-rejected/non-revoked status or explicit `Approved` manual FPC status per `BC-04`), adds whole-number product quantities (`BC-03`) to a cart, reviews the purchase against a **registered farmer** and an **issuing store**, chooses payment (`FarmerWallet`, `Cash`, `Upi`), and submits. Submission creates a farmer purchase, records payment, debits the farmer wallet when selected, allocates and deducts store batches outward using automatic FEFO with multi-batch splitting (`BC-02`) alongside `inventory_stock_balances`, and produces a printable `FARMER ISSUE RECEIPT` showing batch allocations. A history list and **full or partial post-issue cancellation/reversal within 24 hours by FPC Admin** (`BC-05`) — with saleable stock inspection, batch restoration, wallet credit or tracked Cash/UPI refund confirmation, and a separate `FARMER ISSUE REVERSAL VOUCHER` — are in scope; Dashboard UI remains out of scope.

**Direction:** FPC → Farmer (outward issue + farmer debit). It is the mirror of Supplier → FPC (inward receipt + supplier payable) and is different from Farmer → FPC produce purchase.

**Primary role:** `FpcAdmin`. `TsfAdmin` is read-only (view permission only).

---

## 2. Confirmed business requirements (preserved)

### 2.1 Business operation

- Farmers purchase seeds, fertiliser, pesticides, equipment, tools and other input products directly from their registered FPC.
- The FPC maintains the input catalogue; the farmer selects products; products go into a cart; the FPC prepares the issue against the farmer's account.
- Products are issued from an FPC store; the farmer is charged; payment is recorded; a purchase/issue document is generated; transaction and financial balance are recorded.
- This is an outward stock issue and farmer debit, not supplier procurement.

### 2.2 Screen 01 — Product Catalogue & Cart

- Catalogue tab, search by product name (`Search seed, fertiliser, pesticide, equipment...`), category filters `All, Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming inputs`; cart preserved while searching/filtering.
- Visibility rule (`BC-04`): products without active supplier links appear **only** when `InputProduct.FarmerApprovalStatus == Approved` **and** eligible non-expired store stock `> 0` (never auto-listed merely because store stock > 0; `Pending`, `Rejected`, and `Revoked` are hidden from farmers, and `Rejected`/`Revoked` blocks farmer sale even if a supplier link exists).
- Product card: category badge, available eligible store-batch quantity, name, description/packaging, earliest-expiring FEFO batch/expiry summary (`BC-02`), store-resolved GST-inclusive farmer selling price (`BC-01`, falling back to FPC default if store override absent; unpriced items blocked), GST % badge, whole-number quantity selector (`BC-03`), Add. *Supplier name, supplier SKU, and supplier purchase price are never shown (`OQ-F20-04`, `BC-01`).*
- Quantity `− n +`: whole-number increments only via existing integer `QuantityStepper` (`step = 1`, `min = 0`), never negative, update cart, validate against available stock.
- Cart: product, price, GST, quantity, amount; totals (lines/units, subtotal, applicable GST, grand total); `Clear all`; `Proceed to Checkout`.

### 2.3 Screen 02 — Review Purchase

- `Issue details`: farmer account, issue location, available before issue. Farmer is loaded from existing records by ID; balance comes from the server, not frontend state. Issue location is an eligible active FPC store; stock is deducted from that store.
- `Items to issue` table: Product, SKU, Grade/category, Quantity, Unit rate, Amount, Line status (all `Ready to issue` when valid). No product quantity editing on review.
- `Debit on issue`: server-computed grand total.
- `Payment method`: Wallet available hint; `Take from Wallet`, `Cash`, `UPI`.
- `Submit order`: validate farmer, store, lines, stock, total, payment method and wallet balance; submit atomically.
- UPI reference is required when UPI is selected (OQ-F20-09).

### 2.4 Screen 03 — Purchase Confirmation and document

- Success banner; document header (FPC logo, legal name, registered office, CIN, GSTIN, PAN, contact); title `FARMER ISSUE RECEIPT` (OQ-F20-07); transaction/receipt numbers; date/time; status `Issued`.
- FPC store and sale details; farmer/member details; product table (SL, description/packing, category, allocated batch(es) & expiry date(s) including multi-batch splits per `BC-02`, quantity, GST-inclusive/taxable rate, GST %, GST amount, total); amount in words; subtotal/applicable GST/grand total; remarks; wallet transaction summary (opening, movement, closing); linked reversal summary & links to separate `FARMER ISSUE REVERSAL VOUCHER` document(s) when partially/fully cancelled (`BC-05`); `Download File`, `Print`, `Close`.
- Both original receipt (`FIR-...`) and separate reversal vouchers (`RV-...`) are built from immutable saved transaction/reversal snapshots, never from live catalogue or cart state.

### 2.5 Business logic and calculations

- Farmer association (ID, member code, name, mobile, account/wallet, FPC, transaction reference); store association; product/stock/batch/approval/selling-price/GST validation before confirming; never issue more than eligible non-expired store batch stock & `inventory_stock_balances`.
- GST-inclusive pricing (`BC-01` Q1.4): `lineTotal = round(quantity × inclusiveSellingPrice, 2)`, `taxableAmount = round(lineTotal / (1 + totalGstRate / 100), 2)` (or `lineTotal` when tax unconfigured), `totalGst = lineTotal - taxableAmount` split into CGST/SGST (`IntraState`) or IGST (`InterState`), preserving exact `taxableAmount + totalGst == lineTotal` reconciliation.
- Wallet: validate available balance, prevent overdraw, record debit, link it to the purchase, preserve opening and closing, prevent duplicate debit on repeated submission.
- Cash and UPI: record the payment, associate it with the purchase, preserve reference where applicable. No wallet debit.
- Outward stock movement and automatic FEFO multi-batch allocation decrement on issue (`BC-02`); stock, batches, and money move in one atomic transaction.
- Post-issue full/partial cancellation (`BC-05` within 24h by `FpcAdmin`): only returned goods verified `Saleable` (and non-expired) are restored to `store_input_batches` + `inventory_stock_balances` via `StockPostingService.PostReversalAsync`; wallet orders receive compensating `PartyLedgerEntry` credits (`FARMER_PURCHASE_REVERSAL`); Cash/UPI orders track detailed refund lifecycle (`PendingRefund` → `RefundCompleted`) and never mark refunded until confirmed; original purchase/receipt stay preserved alongside generated reversal vouchers (`RV-...`).
- **Reference defect fixed as a rule:** closing = opening − debit exactly (the old reference example `9,196 − 156 = 9,046` is wrong; correct is `9,040`). Balances are server-computed and stored as snapshots.

### 2.6 Original discrepancies (kept as record)

D-01 different transactions across screens; D-02 three balance figures used interchangeably; D-03 wallet arithmetic off by ₹6; D-04 `Purchase Amount` showed unit rate; D-05 mobile mismatch; D-06 store mismatch; D-07 supplier PO wording for a farmer sale; D-08 status vs action contradiction; D-09 unexplained `SAL-IN` references; D-10 supplier identity and purchase price exposure; D-11 unlabelled date; D-12 role label as attendant; D-13 product/SKU mismatch; D-14 demo breadcrumb; D-15 workflow numbering conflict. Each is resolved or controlled by the decisions in §0 and the rules in §21.

### 2.7 Final scope (original §12)

Catalogue & discovery, category filter & search, quantity selection, cart, farmer identification, issuing-store selection, availability validation, review, amount + GST, wallet validation, Wallet/Cash/UPI, transaction creation, wallet debit recording, store outward movement, receipt generation, download/print, reference management, purchase & issue history.

---

## 3. Existing architecture analysis (verified)

### 3.1 Frontend architecture

- `src/app/`: `api/baseApi.ts` (root RTK Query with `injectEndpoints`), `api/baseQueryWithReauth.ts`, `api/tagTypes.ts`, `router/`, `store/`.
- `src/shared/`: `api/endpoints/*`, `components/*` (+ `components/receipt/*`, `components/print/PrintPortal.tsx`, `components/profile/*`, `components/wizard/*`), `forms/*`, `guards/*`, `hooks/*`, `layout/navigation.config.ts`, `types/*`, `utils/*`, `validation/*`.
- `src/features/`: `procurement` (Produce Purchase + Farmer Finance), `sales` (Buyer Buy Commodity), `supplier-procurement` (Order Stock from Supplier), `farmers`, `stores`, `business-partners`, `farmer-surveys`, `shareholders`, `onboarding`, etc.
- `src/roles/fpc-admin/`: layout, routing (`roles/fpc-admin/routing/index.tsx`) and page components; role page folders exist for supplier-procurement, business-partners, farmers, stores, etc.
- `src/styles/`: tokens, semantic, base, components, print styles.

### 3.2 Previously implemented features available as dependencies

| Feature | Frontend | Backend | Database | Status |
|---|---|---|---|---|
| Produce Purchase (Flow 01) | `src/features/procurement/**`, `ProducePurchasePage`, `FarmerFinancePage`; `procurementApi` | `ProcurementService`, `FarmerFinanceService`, `SharedEngines` | `purchase_vouchers`, `purchase_voucher_lines`, `purchase_settlements`, `party_ledger_entries`, `farmer_wallet_holds`, `withdrawal_requests` | **Implemented and migrated** |
| Buyer Buy Commodity (Flow 02) | `src/features/sales/**`; `salesApi`; pages enter/review/document | `SalesOrderService`, `SalesProductSkuService`, `StockReservationService` | `sales_orders`, `sales_order_lines`, `sales_product_skus`, `stock_reservations`, `buyer_payments`, `buyer_payment_allocations`, `buyer_order_reference_sequences` | **Implemented and migrated** |
| Order Stock from Supplier (Flow 03) | `src/features/supplier-procurement/**`; `purchaseOrdersApi`; catalogue/checkout/orders/document pages | `InputCatalogueService`, `PurchaseOrderService`, `GoodsReceiptService`, `InputStockAllocationHelper` | `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `purchase_order_stock_allocations`, `goods_receipts`, `goods_receipt_lines`, `inventory_stock_ledger`, `inventory_stock_balances` | **Implemented and migrated** |
| Centralised GST | `src/shared/utils/tax.ts` | `CommodityTaxService`, `TaxCalculationHelper`, `ICommodityTaxService` | `commodity_tax_configs` (gst + cgst/sgst/igst) | **Implemented and migrated** |
| Shared money / words | `money.ts`, `AmountInWords.tsx`, `numberToIndianWords.ts` | `AmountInWords.ToIndianRupees` | — | **Implemented** |

### 3.3 Dependency conclusion

All prerequisites that v1–v6 marked "missing — planned in Flows 01/03" now **exist in code and in the live database**. Flow 04 is no longer a prerequisite-blocked feature. The remaining work is Flow 04 itself, plus wiring the already-written entity/config files into the EF model and migration.

---

## 4. Frontend reusable components and files

### 4.1 Verified reusable items

| Need | Existing file | Existing responsibility | Flow 04 reuse | Extension needed? |
|---|---|---|---|---|
| Catalogue card | `src/shared/components/ProductCard.tsx` | sp-* card with badge, stock, name, pack, supplier, batch, expiry, price, GST, stepper, Add | Reuse for farmer catalogue | **Additive:** allow hiding supplier line (`showSupplier?: boolean`, default true so Flow 03 is unchanged). Displays store-resolved GST-inclusive farmer selling price (`BC-01`, never supplier-link cost), integer `QuantityStepper` (`BC-03`), earliest FEFO eligible batch/expiry (`BC-02`), and pricing-method/approval hints where applicable (`FpcAdmin` manage views only). No UI/UX change for Flow 03. |
| Cart | `src/shared/components/CartPanel.tsx` | Cart lines, totals, Clear all, Proceed to Checkout | Reuse unchanged | No |
| Quantity stepper | `src/shared/components/QuantityStepper.tsx` | Integer − / + bounded stepper | Reuse unchanged | No |
| Stock label | `src/shared/components/StockAvailabilityLabel.tsx` | `n unit available` | Reuse unchanged | No |
| Category filters | `src/shared/components/FilterPills.tsx` | Pill filter group | Reuse unchanged | No |
| Search input | `src/shared/components/Input.tsx` + `src/shared/hooks/useDebouncedValue.ts` | Input and debounce | Reuse unchanged | No |
| Review table | `src/shared/components/ReadOnlyLineTable.tsx` | Read-only product lines with GST/total columns | Reuse for `Items to issue` | **Additive:** optional line-status column and FEFO multi-batch allocation preview sub-rows/metadata (`BC-02`). Do not change Flow 02/03 rendering. |
| Totals | `src/shared/components/TotalsCard.tsx`, `MoneyValue.tsx`, `AmountInWords.tsx` | Subtotal, GST, grand total, words | Reuse for debit card and summary | No |
| Payment choice | `src/shared/components/SegmentedChoice.tsx` | Segmented radio-style choice | Use with feature-owned options for Wallet/Cash/UPI | No new shared selector required; do **not** create `PaymentMethodSelector` unless reuse proves insufficient |
| Entity pickers | `src/shared/components/EntitySelect.tsx`, `src/shared/components/Select.tsx` | Select controls | Farmer and store selection | Reuse; `Select` searchable variant may be used for long farmer lists |
| Store card | `src/shared/components/StoreSummaryCard.tsx` | Store details card | Issuing store summary | No |
| Status | `src/shared/components/StatusBadge.tsx` | Mapped status badge | Line/document status | Add `issued` mapping if needed (additive) |
| Page chrome | `PageHeader.tsx`, `TabNav.tsx`, `Card.tsx`, `Alert.tsx`, `Button.tsx`, `Badge.tsx`, `FormField.tsx`, `Textarea.tsx`, `DatePicker.tsx`, `Table.tsx` | Existing UI primitives | All screens | No |
| Pagination | `src/shared/components/Pagination.tsx`, `src/shared/hooks/usePaginationState.ts`, `src/shared/types/pagination.types.ts` | Shared paging UI and zero-useEffect state | History list | No — mandatory reuse |
| Receipt/document | `src/shared/components/receipt/*` (`TransactionReceipt`, `ReceiptHeader`, `ReceiptPartyGrid`, `ReceiptItemsTable`, `ReceiptTotals`, `ReceiptFooter`, `receipt.types.ts`), `src/shared/components/print/PrintPortal.tsx`, `src/shared/hooks/useReceiptPrint.ts`, `src/features/fpc/hooks/useFpcLetterhead.ts` | Printable transaction document shell (`ReceiptLineItemModel` already supports `descriptionMeta`, `quantityMeta`, `gstMeta`) and print flow | Confirmation receipt (`FARMER ISSUE RECEIPT`) & separate Reversal Voucher (`FARMER ISSUE REVERSAL VOUCHER`) | Reuse unchanged; map `FarmerPurchaseDocumentDto` and `FarmerPurchaseReversalVoucherDto` (rendering multi-batch allocations in `descriptionMeta`/`quantityMeta`) to `TransactionReceiptModel` in feature mappers |
| Form/errors | `src/shared/forms/useFpcForm.ts`, `useApiErrorHandler.ts`, `apiErrors.ts`, `FormServerError.tsx` | Form helpers and RFC 7807 field errors | Review form | No |
| Guards | `src/shared/guards/PermissionGuard.tsx`, `RoleGuard.tsx`, `permissions.ts` (`useHasPermission`) | Route/action permission checks | New routes and buttons | No |
| Auth/tenant state | `src/app/store/hooks.ts`, `features/auth/slices/authSlice.ts` | Active FPC, user, permissions | Idempotency scoping, cart scoping | No |
| Cart pattern | `src/features/supplier-procurement/hooks/useCart.ts`, `store/cartSlice.ts`, `store/cartPersistence.ts` | Redux cart and sessionStorage scoped by FPC + user | Reuse the **pattern** only | Do not share supplier cart state/business fields. Build a farmer-purchase cart slice or feature hook with same persistence approach. |
| Idempotency helpers | `src/features/supplier-procurement/utils/supplierProcurement.utils.ts` (`buildStablePayloadFingerprint`, `getOrCreateScopedIdempotencyKey`, `clearScopedIdempotencyKey`) | Fingerprint and scoped key helpers | Reuse helpers or move them to shared utils only if needed | Check exports before reuse; do not duplicate logic |
| Category constants | `src/features/supplier-procurement/constants/catalogueCategories.ts` | Input category filter options and labels | Reuse labels/options | Yes: import from one place; do not duplicate category definitions |
| Money/tax/date/units | `src/shared/utils/money.ts`, `tax.ts`, `date.ts`, `financialYear.ts`, `units.ts` | Formatting and GST math helpers | Reuse | No |
| Styles | `src/styles/components/supplier-procurement.css` (imported by `src/styles/components/index.css` → `globals.css`), `src/styles/print-receipt.css`, `src/styles/print-document.css` | Layout, card, cart, totals, document styles | Reuse existing classes | **Add only missing classes to existing stylesheet if needed**; no new styles folder |

### 4.2 Missing components/items (genuinely new)

- `WalletDeltaCards` (opening / movement / closing) — not present in `src/shared/components`.
- `BalanceSourceNote` (separates posted balance, active holds and available balance) — not present.
- Farmer purchase feature module: API endpoints/slice, types, schema, cart hook/slice, catalogue/review/confirmation/history components, FEFO batch breakdown viewer (`BC-02`), FpcAdmin selling-price configuration modal/tab (`BC-01`), FpcAdmin unlinked-product approval & history UI (`BC-04`), FpcAdmin 24h full/partial cancellation & Cash/UPI refund-confirmation modals (`BC-05`), and document mappers for both Issue Receipt and Reversal Voucher.
- `FarmerSale` RTK Query tag — not in `src/app/api/tagTypes.ts`.
- `PaymentMethod` frontend type is currently defined in the procurement types; define a feature/shared type matching the backend enum without changing existing procurement behaviour.
- No `FarmerSummaryCard`, `DocumentPreviewModal` or `DocumentLetterhead` exists; use `TransactionReceipt` + existing profile/card primitives instead of inventing them.

### 4.3 Existing pages and route structure (verified)

- `src/roles/fpc-admin/routing/index.tsx` guards routes with `RoleGuard` or `PermissionGuard` and lazy loads pages.
- Navigation lives in `src/shared/layout/navigation.config.ts` under `FpcAdmin → Business Operations`; add one item `Farmer Order Products` with path `/fpc/procurement/farmer-orders`.
- Supplier procurement route pattern to copy: `/fpc/procurement/input-catalogue`, `/fpc/procurement/input-catalogue/checkout`, `/fpc/procurement/purchase-orders`.

### 4.4 Recommended frontend reuse strategy

- Reuse shared primitives without behaviour change. Only additive optional props are allowed.
- Follow the existing flow pattern in `src/features/supplier-procurement/**` and `src/features/sales/**` (catalogue → review/checkout → confirmation document; typed local filter state; RTK Query; mapper to `TransactionReceipt`).
- Keep farmer-purchase business rules separate from supplier-procurement rules. Do not reuse `purchaseOrdersApi` types, `supplierId`, PO numbering, approval wording or supplier catalogue availability logic.

---

## 5. Backend reusable services and files

### 5.1 Verified reusable items

| Need | File / interface / method | Responsibility | Reuse in Flow 04 |
|---|---|---|---|
| Tenant resolution | `src/Fpc.Infrastructure/Security/TenantContext.cs` (via `ITenantContext`), `src/Fpc.Api/Middleware/TenantResolutionMiddleware.cs` | Resolve/validate active FPC | Same as other services; no change |
| Current user | `ICurrentUserService` (`src/Fpc.Application/Common/Interfaces/ICurrentUserService.cs`) | Actor id, correlation id | Actor snapshots, audit, ledger/stock posted-by |
| Farmer eligibility | `IFarmerEligibilityPolicy.EnsureEligibleForPurchaseAsync` in `src/Fpc.Infrastructure/Features/SharedEngines/SharedEngineServices.cs` | Farmer exists in FPC, not deleted, `Approved` and `IsActive` | **Reuse directly** |
| Store | `IStoreService` (`src/Fpc.Application/Features/Stores/IStoreService.cs`), `StoresController` | Store listing/details/status | Validate issuing store and load store snapshot |
| Farmer | `IFarmerService` (`src/Fpc.Application/Features/Farmers/IFarmerService.cs`), `FarmersController` | Farmer paging/detail | Farmer selection/read |
| Farmer finance | `IFarmerFinanceService` (`src/Fpc.Application/Features/FarmerFinance/FarmerFinanceContractsAndDtos.cs`), `FarmerFinanceService` | Balance summary, ledger, holds, withdrawals | Balance source; wallet-lock pattern; **reuse balance endpoint** |
| Input catalogue | `IInputCatalogueService` (`src/Fpc.Application/Features/SupplierProcurement/SupplierProcurementContractsAndDtos.cs`), `InputCatalogueService` | Supplier-facing catalogue, input product management | **Do not call as-is** for farmer catalogue because it exposes supplier identity/cost and uses supplier ordering batches; reuse its product queries cleanly and pair with BC-01 selling-price configuration and BC-04 manual approval checks |
| Input stock | `IStockPostingService` (`SharedEngineContracts.cs`), `StockPostingService` | `PostInwardAsync`, `PostOutwardAsync`, `GetOnHandQuantityAsync` with advisory lock and idempotent ledger unique key (`InventoryMovementType.Reversal` enum already exists in `ProcurementEnums.cs`, method not yet implemented) | **Reuse `PostOutwardAsync`** per issued line and **extend with `PostReversalAsync`** (utilizing existing `InventoryMovementType.Reversal`) for `BC-05` saleable return restoration; pair atomically with `store_input_batches` & `store_input_batch_ledger` (`BC-02`) |
| Stock helper | `src/Fpc.Infrastructure/Features/SupplierProcurement/InputStockAllocationHelper.cs` | Lock acquisition and FEFO batch allocation/release pattern for supplier POs (`InputProductBatch` supplier-side only) | Reuse sorted product lock helper (`AcquireSortedProductLocksAsync`) and add store-batch lock + automatic FEFO allocation/multi-batch split/restore logic for `store_input_batches` (`BC-02`, `BC-05`) |
| Party ledger | `IPartyLedgerService` / `PartyLedgerService` | `PostCreditAsync`, `PostDebitAsync`, posted/available balance, advisory lock, idempotent unique `(fpc_id, reference_type, reference_id, entry_type)` | **Reuse `PostDebitAsync`** for wallet issue (`reference_type='FARMER_PURCHASE'`, `reference_id=purchase.Id`) and **`PostCreditAsync`** (`reference_type='FARMER_PURCHASE_REVERSAL'`, **`reference_id=reversal.Id`** so multiple partial returns never collide on unique constraint); **reuse `GetAvailableFarmerBalanceAsync`/`GetPostedBalanceAsync`** |
| Tax | `ICommodityTaxService` (`CommodityTaxContracts.cs`), `CommodityTaxService`; `TaxCalculationHelper` | Resolve effective CGST/SGST/IGST; supply type; existing `ComputeLineTax` (GST-exclusive) | **Reuse** rate resolution and add **additive `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`** for `BC-01` Q1.4 GST-inclusive entry; no change to Flow 01–03 exclusive math |
| Numbering | `INumberSequenceService.NextFormattedNumberAsync` (`NumberSequenceService`) | FY sequence per FPC/document type with advisory lock | **Reuse** for `FI` (`FARMER_PURCHASE`), `FIR` (`FARMER_PURCHASE_RECEIPT`), and `RV` (`FARMER_PURCHASE_REVERSAL`) |
| Amount in words | `src/Fpc.Application/Common/Money/AmountInWords.cs` (`ToIndianRupees`) | Indian-numbering INR words | **Reuse** for stored `GrandTotalInWords` |
| Financial year / date | `src/Fpc.Application/Common/Dates/FinancialYearHelper.cs` | Indian date/FY helpers | Transaction date and numbering FY |
| Pagination | `PaginationQuery`, `QueryablePaginationExtensions.ToPagedResultAsync`, `PagedResult<T>`, `ApiResponse<T>` (`src/Fpc.Application/Common/...`) | Query paging and response envelopes | **Mandatory reuse** |
| Idempotency | `IdempotencyRecord` entity + `FarmerPurchase` unique filter + advisory lock pattern in `PurchaseOrderService` | Replay safety | Reuse pattern; add unique idempotency index on `farmer_purchases` |
| Audit | `AuditableEntityInterceptor`, `AuditLog`, `IAuditableEntity`, `ISoftDeletableAudit` | Automatic audit rows | Reuse; `FarmerPurchase` already implements both |
| EF config pattern | `src/Fpc.Infrastructure/Persistence/Configurations/SupplierProcurementConfigurations.cs`, `SalesConfigurations.cs`, `FarmerFinanceConfigurations.cs` | Table/constraint/index conventions | Follow for `FarmerPurchaseConfigurations.cs` |
| RLS migration pattern | `src/Fpc.Infrastructure/Migrations/20261208123301_AddMultiStoreTablesAndRls.cs`, `20261214112153_AddProduceProcurementAndFarmerFinance.cs` | `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` | Copy for all 11 Flow 04 tenant-scoped tables |
| Authorization | `RequirePermissionAttribute`, `PermissionAuthorizationPolicyProvider`, `PermissionAuthorizationHandler`, `Permissions.cs`, `PolicyNames.AuthenticatedOnly` | Permission policy enforcement, FpcAdmin/TsfAdmin rules | Add permission group and seed; no new policy framework |
| Error contract | RFC 7807 middleware + `ProblemDetailsAuthorizationMiddlewareResultHandler` | 401/403/404/409/422 envelopes | Reuse |
| Controller conventions | `BaseApiController` (`Success`, `CreatedSuccess`), `[Authorize(Policy = AuthenticatedOnly)]`, `[RequirePermission(...)]` | API shape | Follow |

### 5.2 Existing application/infrastructure files that are relevant but not to copy

- `SalesOrderService` — buyer order with draft/submit and produce stock reservation. Different business flow; reuse only patterns (transaction/execution strategy, idempotency, snapshot mapping), not sales-specific logic.
- `PurchaseOrderService` & `GoodsReceiptService` — `PurchaseOrderService` allocates supplier POs using `InputProductBatch` (supplier-side stock); `GoodsReceiptService` decrements `InputProductBatch.AvailableQuantity` upon receipt and calls `PostInwardAsync` (`InventoryStockBalance`). Flow 04 **must additively hook `GoodsReceiptService`** to create/increment `store_input_batches` when supplier PO goods are accepted into a store (preserving exact supplier batch number and expiry date per allocation) without modifying Flow 03 PO math.
- `ProcurementService` — farmer produce purchase (credit posting, inward stock). Different direction; reuse money/GST integration and transaction pattern only.
- `ApprovalHistory` / `ApprovalStatus` — existing `ApprovalStatus` enum (`Draft, Submitted, Approved, Rejected, OnHold`) does not include `Pending` or `Revoked`; use a dedicated `InputProductApprovalStatus` enum + `input_product_approval_histories` table so existing Farmer/Shareholder/Voucher workflows remain untouched.

### 5.3 New backend files (required)

- `src/Fpc.Application/Features/FarmerPurchases/IFarmerPurchaseService.cs` and DTOs (contracts file already exists; add interface if not in it or keep in existing `FarmerPurchaseContracts.cs`).
- `src/Fpc.Infrastructure/Features/FarmerPurchases/FarmerPurchaseService.cs` (+ partials if needed: Queries, Workflows, Document, Mapping).
- `src/Fpc.Api/Controllers/V1/FarmerPurchasesController.cs`.
- `AddFarmerPurchases` EF migration (after adding DbSets).
- Tests under `tests/Fpc.Tests/Features/FarmerPurchases/` and updates to `AuthorizationIntentAuditTests`.

Existing files to edit additively (when implementation is authorized): `IFpcDbContext.cs` and `FpcDbContext.cs` (`DbSet`s for core + finalized BC-01/02/04/05 tables + query filters), `GoodsReceiptService.cs` (additive store-batch inward hook), `StockPostingService.cs` (`PostReversalAsync`), `TaxCalculationHelper.cs` (`ComputeLineTaxFromInclusivePrice`), `Permissions.cs`, `DbInitializer.cs`, `AuthHelpers.cs`, `AuthService.Workflows.cs`, `ServiceCollectionExtensions.cs` (DI), `FarmerPurchaseEntities.cs` / `FarmerPurchaseEnums.cs` / `FarmerPurchaseContracts.cs` / `FarmerPurchaseConfigurations.cs`, and `AuthorizationIntentAuditTests.cs`.

---

## 6. Existing API integrations

### 6.1 Existing endpoints to reuse unchanged

| Endpoint | Handler | Permission | Use in Flow 04 |
|---|---|---|---|
| `GET /api/v1/farmers` | `FarmersController.GetFarmers` | `farmer:view` | Farmer picker/list |
| `GET /api/v1/farmers/{id}/details` | `FarmersController` | `farmer:view` | Farmer snapshot source |
| `GET /api/v1/procurement/eligible-farmers` | `ProcurementController` / `ProcurementService.GetEligibleFarmersAsync` | `procurement:view` | Approved+active farmer options (search by name/member code) |
| `GET /api/v1/stores` | `StoresController.GetStores` | `store:view` | Active store picker |
| `GET /api/v1/stores/{id}` | `StoresController` | `store:view` | Store details/snapshot |
| `GET /api/v1/farmer-finance/farmers/{farmerId}/balance` | `FarmerFinanceController.GetBalanceSummary` | `farmer_finance:view` | Posted balance, active holds, available balance (authoritative) |
| `GET /api/v1/farmer-finance/farmers/{farmerId}/ledger` | `FarmerFinanceController.GetLedger` | `farmer_finance:view` | History/ledger consistency checks |
| `GET /api/v1/catalog/commodities/paged` | `CatalogController` | `tsf:manage_fpc` (not usable for FpcAdmin; is TSF-only) | Not used by farmer catalogue |
| `GET /api/v1/supplier-procurement/input-products` | `SupplierProcurementController` | `supplier_procurement:view` | **Not reused for farmer catalogue** (supplier identity); its backend service logic is a reference only |

> Note: `CatalogController` catalogue endpoints require `tsf:manage_fpc` and are platform-admin scoped. Do not call them from the FPC farmer flow. Use the new farmer catalogue endpoint.

### 6.2 New endpoints (16)

See §10 for methods, request/response and §11 for authorization.

---

## 7. Database schema analysis (actual `fpc_management_dev`)

### 7.1 Tables and relationships that exist and can be reused

| Table | PK | Important columns | Key FKs | Unique / indexes | Tenant + RLS | Can support Flow 04? |
|---|---|---|---|---|---|---|
| `fpcs` | `id` | `name, cin, pan, gstin, state, state_code, district, ...` | — | PK | Not tenant-scoped | Yes — letterhead, GST origin state |
| `users`, `user_fpc_memberships`, `roles` | `id`; roles composite | membership `fpc_id, role_id`; `roles.permissions_json` | role/membership | role code unique | RLS on membership/roles as existing | Yes — actor and permission source |
| `farmers` | `id` | `fpc_id, member_code, full_name, mobile_number, village, district, state, status (int), is_active, is_deleted, deleted_at_utc, person_id` | `fpc_id` | `uq_farmers_fpc_person_active`, `ix_farmers_fpc_id_member_code` unique, `ix_farmers_fpc_id_status` | RLS enabled+forced; policy `fpc_tenant_isolation_policy` | Yes — farmer identity, eligibility and snapshots |
| `stores` | `id` | `fpc_id, store_code, store_name, store_type, address_line, state, state_code, district, district_code, pin_code, manager_name, contact_number, status, is_deleted` | `fpc_id`, LGD refs | `ux_stores_fpc_store_code` unique, `ix_stores_fpc_status_deleted` | RLS enabled+forced | Yes — issuing store and snapshot |
| `commodities` | `id` | `code, exact_name, display_name, item_kind, is_active, is_deleted` | `primary_sector_id` | unique code/name indexes | Global (no RLS) | Yes — line commodity reference |
| `commodity_tax_configs` | `id` | `commodity_id, gst_rate_percent, cgst_rate_percent, sgst_rate_percent, igst_rate_percent, effective_from_date, effective_to_date, is_active` | `commodity_id` → commodities | `ix_commodity_tax_configs_lookup` | Global (no RLS) | Yes — central GST |
| `input_products` | `id` | `fpc_id, commodity_id, name, category, pack_description, unit, sku, is_active, is_deleted` | `fpc_id` → fpcs, `commodity_id` → commodities | `uq_input_products_fpc_sku`, `uq_input_products_fpc_commodity_variant`, `ix_input_products_fpc_category_active` | RLS enabled+forced | Yes — catalogue product master. **Has no selling price column.** |
| `input_product_suppliers` | `id` | `fpc_id, input_product_id, supplier_id, supplier_sku, unit_price numeric(18,4), is_preferred, is_deleted` | product, supplier | `uq_input_product_suppliers_product_supplier` | RLS enabled+forced | Yes — current price source; **supplier identity must not be exposed** |
| `input_product_batches` | `id` | `fpc_id, input_product_id, supplier_id, batch_number, expiry_date, available_quantity numeric(18,3), is_deleted` | product, supplier | unique batch per product, indexes | RLS enabled+forced | Partial — supplier ordering availability and expiry display; **not updated by outward stock posting** |
| `inventory_stock_balances` | `id` | `fpc_id, store_id, stock_domain, item_ref_id, commodity_id, unit, on_hand_quantity numeric(18,3), reserved_quantity numeric(18,3)` | store, commodity | `uq_inventory_stock_balances_key (fpc_id, store_id, stock_domain, item_ref_id, unit)`, check non-negative | RLS enabled+forced | Yes — authoritative store on-hand for input (`stock_domain='Input'`) |
| `inventory_stock_ledger` | `id` | `fpc_id, store_id, stock_domain, item_ref_id, commodity_id, unit, entered_quantity, entered_unit, base_quantity_kg, movement_type (Inward/Outward/Reversal), reference_type, reference_id, line_id, posted_by_user_id, posted_at_utc` | store, commodity | `uq_inventory_stock_ledger_ref (fpc_id, reference_type, reference_id, line_id, movement_type)` | RLS enabled+forced | Yes — outward event per line |
| `party_ledger_entries` | `id` | `fpc_id, party_type, party_id, entry_date, reference_type, reference_id, entry_type (Credit/Debit), description, credit_amount, debit_amount, running_balance, posted_by_user_id, posted_at_utc` | none (polymorphic party) | `uq_party_ledger_entries_ref (fpc_id, reference_type, reference_id, entry_type)`, `ix_party_ledger_entries_party_date` | RLS enabled+forced | Yes — wallet ledger and balances |
| `farmer_wallet_holds` | `id` | `fpc_id, farmer_id, amount, reference_type, reference_id, is_active, released_at_utc` | farmer | `ix_farmer_wallet_holds_active` | RLS enabled+forced | Yes — available balance calculation |
| `fpc_document_sequences` | `(fpc_id, document_type, financial_year)` | `last_number, updated_at_utc` | fpc | PK composite | RLS enabled+forced | Yes — FI/FIR numbering |
| `purchase_orders`, `purchase_order_lines`, `purchase_order_stock_allocations`, `goods_receipts`, `goods_receipt_lines` | `id` | supplier procurement data | supplier/store/product/batch | unique PO/challan/idempotency indexes | RLS enabled+forced | Not for farmer transactions; used only as patterns and upstream stock source |
| `sales_orders`, `sales_order_lines`, `sales_product_skus`, `stock_reservations`, `buyer_payments`, `buyer_payment_allocations`, `buyer_order_reference_sequences` | `id` | buyer sales data | buyer/store/commodity | unique order number | RLS enabled+forced | Not for farmer purchases; reuse snapshot/transaction patterns only |
| `purchase_vouchers`, `purchase_voucher_lines`, `purchase_settlements`, `withdrawal_requests` | `id` | farmer produce purchase | farmer/store/commodity | unique voucher/request number | RLS enabled+forced | Not for farmer purchases; prove wallet/ledger/stock engines work |
| `idempotency_records` | `id` | `fpc_id, key, ...` | — | — | RLS enabled+forced | Existing generic idempotency support |
| `audit_logs` | `id` | `fpc_id, table_name, record_id, action, old/new json, user_id, correlation_id, created_at_utc` | — | indexes on fpc/table/record/date | RLS enabled+forced | Yes — audit trail |
| `business_partners`, `buyers`, `suppliers` | `id` | partner data | fpc | unique codes | RLS enabled+forced (buyers/suppliers/BP) | Not directly needed for farmer purchase; suppliers link input products |

### 7.2 Existing schema facts relevant to the design

- All tenant business tables use snake_case column names and `fpc_id`; `__EFMigrationsHistory` uses snake_case (`migration_id`, `product_version`).
- RLS policy pattern on every tenant table:
  - `USING (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true')`
  - `WITH CHECK (fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid)`
  - `ENABLE` and `FORCE ROW LEVEL SECURITY`.
- `inventory_stock_balances` has a non-negative check and a unique key that includes `unit`; `StockPostingService` normalises input unit to lower case.
- `party_ledger_entries` running balance semantics: Credit increases balance, Debit decreases balance; posting is idempotent per `(fpc_id, reference_type, reference_id, entry_type)` under a ledger advisory lock.
- `inventory_stock_ledger` outward posting is idempotent per `(fpc_id, reference_type, reference_id, line_id, movement_type)` under a stock advisory lock; insufficient stock raises a conflict.
- `input_product_suppliers.unit_price` is `numeric(18,4)` and has a `> 0` check. `farmer_purchase_lines.unit_price` is also `numeric(18,4)`.
- The database currently has no farmer-purchase tables; actual row counts for operational tables are zero (except 5 tax configs and 32 FPCs).

### 7.3 Minimum database changes

| Category | Object | Change | Justification |
|---|---|---|---|
| Core table (extended v9) | `farmer_purchases` | Create per `FarmerPurchaseConfigurations.cs` updated for v9 (`PartiallyCancelled`, expanded `payment_status`, cumulative `reversed_*` columns) | Header transaction with immutable snapshots, totals, GST summary, status, cancellation tracking, idempotency and audit/soft-delete columns |
| Core table (extended v9) | `farmer_purchase_lines` | Create per updated `FarmerPurchaseConfigurations.cs` (adding `inclusive_unit_price` + `returned_quantity`) | Line snapshots, quantity, returned qty, inclusive & taxable price, GST components, line total, product/commodity links |
| New table | `farmer_payments` | Create as configured | One payment row per purchase; method, reference, actor/time, wallet opening/debit/closing snapshot |
| Reuse | `farmers`, `stores`, `fpcs`, `commodities`, `input_products`, `inventory_stock_balances`, `inventory_stock_ledger`, `party_ledger_entries`, `farmer_wallet_holds`, `fpc_document_sequences`, `idempotency_records`, `audit_logs`, `roles` | No schema change | Existing tables already support the approved design |
| Extension (`input_product_farmer_prices` — BC-01 Q1.1–Q1.4) | New tenant-scoped table `input_product_farmer_prices` (`Id`, `FpcId`, `InputProductId`, `StoreId` nullable, `PricingMethod` `Manual`/`MarginPercentage`, `ManualInclusivePrice`, `BenchmarkCostPrice`, `CostBasisSource`, `MarginPercent`, `EffectiveInclusivePrice`, `EffectiveFromDate`, `EffectiveToDate`, `IsActive`, audit + `xmin` concurrency) | **Finalized v9** | Stores **GST-inclusive** selling prices store-wise (falling back to `StoreId IS NULL` FPC default when store override is absent). Supports manual fixed price and margin % over explicit FPC-confirmed internal benchmark cost (`BenchmarkCostPrice`). Filtered unique active index per `(fpc_id, input_product_id, COALESCE(store_id, '00000000-0000-0000-0000-000000000000'))`. |
| Extension (`store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations` — BC-02 Q2.1–Q2.3) | Three new tenant-scoped tables + additive `InclusiveUnitPrice` & `ReturnedQuantity` columns on `farmer_purchase_lines` | **Finalized v9** | Preserves existing supplier-side `input_product_batches` for Flow 03 untouched; introduces store-scoped batch projection (`store_input_batches` keyed on `(fpc_id, store_id, input_product_id, unit, batch_number, normalized_expiry)`), append-only `store_input_batch_ledger`, and child `farmer_purchase_line_batch_allocations` so one line can persist multiple FEFO batch splits (e.g. U001: 40 + U002: 10). |
| Extension (`input_products` approval + `input_product_approval_histories` — BC-04 Q3.1–Q3.4) | Additive approval columns on `input_products` (`farmer_approval_status` varchar(24) check `'Pending','Approved','Rejected','Revoked'`, `farmer_approval_updated_at_utc`, `farmer_approval_updated_by_user_id`, `farmer_approval_reason`) + new tenant-scoped audit table `input_product_approval_histories` | **Finalized v9** | Keeps existing `Common/ApprovalStatus` untouched; records complete actor/timestamp/reason history across `Pending`/`Approved`/`Rejected`/`Revoked`. |
| Extension (`farmer_purchase_reversals`, `farmer_purchase_reversal_lines`, `farmer_purchase_reversal_batch_allocations` + header updates — BC-05 Q4.1–Q4.5) | Update `farmer_purchases` status check to `('Issued','PartiallyCancelled','Cancelled')`, expand `payment_status` check (`'Recorded','PartiallyRefunded','RefundPending','Refunded','WalletCredited','PartiallyWalletCredited'`), add `reversed_subtotal_amount`, `reversed_gst_amount`, `reversed_total_amount`, `cancelled_at_utc`, `last_reversed_at_utc`; add 3 reversal child tables | **Finalized v9** | Enables full & partial cancellations within 24h, saleable inspection split (`SaleableReturnedQuantity` vs `DamagedOrUnsaleableQuantity`), per-batch restoration, non-colliding `FARMER_PURCHASE_REVERSAL` ledger/stock IDs, detailed Cash/UPI refund confirmation tracking, and separate `RV-FY-NNNN` reversal vouchers while keeping original `farmer_purchases`/`farmer_payments` intact. |
| Indexes to reuse | Existing farmer/store/product/ledger/sequence indexes | — | Already support lookups and locking |
| New indexes | Core `farmer_purchases`/`lines`/`payments` indexes (`uq_farmer_purchases_fpc_transaction_number`, `uq_farmer_purchases_fpc_receipt_number`, `uq_farmer_purchases_fpc_idempotency_key`, `ix_farmer_purchases_fpc_date`, `ix_farmer_purchases_fpc_farmer_date`, `ix_farmer_purchases_fpc_store_date`) + `uq_input_product_farmer_prices_active`, `uq_store_input_batches_key`, `ix_store_input_batches_fefo`, `uq_store_input_batch_ledger_ref`, `ix_farmer_line_batch_allocs_line`, `ix_input_product_approval_histories_product`, `uq_farmer_purchase_reversals_number`, `uq_farmer_purchase_reversals_idempotency`, `ix_farmer_purchase_reversals_purchase` | Create in migration | Uniqueness, FEFO batch lookup, idempotent multi-return ledger/stock posting, history filters, and reporting |
| Constraints | Expand `ck_farmer_purchases_status` (`'Issued','PartiallyCancelled','Cancelled'`); expand `ck_farmer_purchases_payment_status`; check `returned_quantity >= 0 AND returned_quantity <= quantity`; `store_input_batches` check `remaining_quantity >= 0 AND remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity`; reversal check `saleable_returned_quantity + damaged_or_unsaleable_quantity = returned_quantity` | Create with tables | Enforce financial, batch conservation, non-negative stock, and lifecycle invariants at DB level |

**Scope Clarification on New Tables:** Rather than flattening store batches, price overrides, approval history, or multi-return reversals onto existing unrelated tables (which would break Flow 03 supplier batches or cause unique-key collisions in `party_ledger_entries`/`inventory_stock_ledger`), the **v9 finalized design** isolates Flow 04 neatly into the 3 core tables + these 8 normalized extension tables (11 tenant-scoped tables total), all with `ENABLE + FORCE ROW LEVEL SECURITY`. No second product master, store master, farmer master, or aggregate stock balance/wallet ledger table is created.

---

## 8. Entity relationships

### 8.1 Existing relationships used

```text
fpcs 1─n farmers            fpcs 1─n stores            fpcs 1─n input_products
input_products n─1 commodities
input_products 1─n input_product_suppliers n─1 suppliers
input_products 1─n input_product_batches
stores 1─n inventory_stock_balances (stock_domain, item_ref_id)
stores 1─n inventory_stock_ledger
commodities 1─n commodity_tax_configs
farmers 1─n farmer_wallet_holds
farmers 1─n party_ledger_entries (party_type = Farmer, party_id = farmer_id)
fpcs 1─n fpc_document_sequences
```

### 8.2 New relationships

```text
farmers 1─n farmer_purchases n─1 stores
farmers 1─n farmer_purchases n─1 fpcs
farmer_purchases 1─n farmer_purchase_lines n─1 input_products
farmer_purchase_lines n─1 commodities
farmer_purchases 1─1 farmer_payments
farmer_purchases 1─n party_ledger_entries      (reference_type='FARMER_PURCHASE', Debit, reference_id=purchase.Id)
farmer_purchases 1─n inventory_stock_ledger     (reference_type='FARMER_PURCHASE', Outward, line_id=line.Id)
farmer_purchase_lines 1─n farmer_purchase_line_batch_allocations n─1 store_input_batches
stores + input_products 1─n store_input_batches 1─n store_input_batch_ledger
input_products (+ optional store) 1─n input_product_farmer_prices
input_products 1─n input_product_approval_histories
farmer_purchases 1─n farmer_purchase_reversals 1─n farmer_purchase_reversal_lines
farmer_purchase_reversal_lines 1─n farmer_purchase_reversal_batch_allocations n─1 farmer_purchase_line_batch_allocations
farmer_purchase_reversals 1─n party_ledger_entries (reference_type='FARMER_PURCHASE_REVERSAL', Credit, reference_id=reversal.Id)
farmer_purchase_reversals 1─n inventory_stock_ledger (reference_type='FARMER_PURCHASE_REVERSAL', Reversal, line_id=reversalLine.Id)
```

FK policies: purchase → farmer/store/fpc `Restrict`; lines → purchase `Cascade`; line batch allocations → line `Cascade` and store batch `Restrict`; reversals → purchase `Restrict`; reversal lines/batch allocations → reversal `Cascade`; input product prices & approval histories → product/store `Restrict` (or `SetNull` only never on required FK).

### 8.3 Integrity invariants

1. `Σ farmer_purchase_lines.line_total_amount = farmer_purchases.grand_total_amount`.
2. For each `farmer_purchase_lines` row: `Σ farmer_purchase_line_batch_allocations.allocated_quantity = farmer_purchase_lines.quantity`.
3. For each active `(fpc_id, store_id, input_product_id, unit)` with tracked store batches: `Σ store_input_batches.remaining_quantity == inventory_stock_balances.on_hand_quantity` (`StockDomain = Input`).
4. Never negative: `store_input_batches.remaining_quantity >= 0` and `inventory_stock_balances.on_hand_quantity >= 0`.
5. One `farmer_payments` row per purchase; its amount equals the original grand total; `wallet_opening_balance − wallet_debit_amount = wallet_closing_balance`.
6. Repeated partial returns bounded strictly: `farmer_purchase_lines.returned_quantity <= farmer_purchase_lines.quantity`, and cumulative allocation returns `<= allocated_quantity`.
7. Return inspection invariant (`BC-05`): `saleable_returned_quantity + damaged_or_unsaleable_quantity = returned_quantity`; only `saleable_returned_quantity` on non-expired batches restores `store_input_batches.remaining_quantity` and `inventory_stock_balances.on_hand_quantity`.
8. Cash/UPI refund confirmation invariant: `RefundStatus` only transitions to `RefundCompleted` when refund amount, reference, UTC date, and processing `FpcAdmin` user ID are explicitly recorded.
9. Exactly one wallet debit per wallet-paid purchase (`reference_id = purchase.Id`), and at most one wallet credit per reversal (`reference_id = reversal.Id`).
10. Snapshots (`UnitPrice`, `InclusiveUnitPrice`, GST components, `BatchNumber`, `ExpiryDate`, `Farmer*`, `Store*`) remain immutable after later master-data or price edits.

---

## 9. Required entities (core + finalized BC-01/BC-02/BC-04/BC-05)

Base transaction entities (`FarmerPurchase`, `FarmerPurchaseLine`, `FarmerPayment`) already exist under `src/Fpc.Domain/Entities/FarmerPurchaseEntities.cs` and `src/Fpc.Infrastructure/Persistence/Configurations/FarmerPurchaseConfigurations.cs`. Based on finalized **BC-01, BC-02, BC-04 & BC-05**, the authoritative domain model comprises:

1. **Core issue entities (existing files to extend):**
   - `FarmerPurchase`: add `ReversedSubtotalAmount`, `ReversedGstAmount`, `ReversedTotalAmount`, `CancelledAtUtc`, `LastReversedAtUtc`; status enum `{ Issued, Cancelled, PartiallyCancelled }`; payment status supporting `{ Recorded, PartiallyRefunded, RefundPending, Refunded, WalletCredited, PartiallyWalletCredited }`.
   - `FarmerPurchaseLine`: add `InclusiveUnitPrice` (`numeric(18,4)`) alongside base `UnitPrice`, plus `ReturnedQuantity` (`numeric(18,3)`).
   - `FarmerPayment`: unchanged immutable collection snapshot (`wallet_closing = wallet_opening - wallet_debit`).
2. **BC-01 Selling price entity:**
   - `InputProductFarmerPrice` (`input_product_farmer_prices`): `FpcId`, `InputProductId`, `StoreId?` (null = FPC default, non-null = store override), `PricingMethod` (`Manual` | `MarginPercentage`), `ManualInclusivePrice?`, `BenchmarkCostPrice?`, `CostBasisSource?`, `MarginPercent?`, `EffectiveInclusivePrice`, `EffectiveFromDate`, `EffectiveToDate?`, `IsActive`, audit + `ConcurrencyToken`.
3. **BC-02 Store-level batch & multi-batch allocation entities:**
   - `StoreInputBatch` (`store_input_batches`): `FpcId`, `StoreId`, `InputProductId`, `CommodityId`, `Unit`, `SourceInputProductBatchId?`, `SourceGoodsReceiptId?`, `SourceGoodsReceiptLineId?`, `BatchNumber`, `ExpiryDate?`, `ReceivedQuantity`, `IssuedQuantity`, `ReturnedSaleableQuantity`, `RemainingQuantity`, `IsActive`, audit + `ConcurrencyToken`.
   - `StoreInputBatchLedger` (`store_input_batch_ledger`): append-only batch movement trail (`Inward`, `Outward`, `Reversal`) preserving reference ID, line ID, and remaining quantity after posting.
   - `FarmerPurchaseLineBatchAllocation` (`farmer_purchase_line_batch_allocations`): `FpcId`, `FarmerPurchaseLineId`, `StoreInputBatchId`, `BatchNumberSnapshot`, `ExpiryDateSnapshot`, `AllocatedQuantity`, `ReturnedQuantity`, `RestoredToSaleableQuantity`, `DamagedOrUnsaleableQuantity`.
4. **BC-04 Approval history entity (+ `InputProduct` status columns):**
   - Additive fields on `InputProduct`: `FarmerApprovalStatus` (`InputProductApprovalStatus { Pending, Approved, Rejected, Revoked }`), `FarmerApprovalUpdatedAtUtc`, `FarmerApprovalUpdatedByUserId`, `FarmerApprovalReason`.
   - `InputProductApprovalHistory` (`input_product_approval_histories`): `FpcId`, `InputProductId`, `FromStatus`, `ToStatus`, `ActionByUserId`, `ActionByDisplayNameSnapshot`, `Reason`, `CreatedAtUtc`.
5. **BC-05 Cancellation / partial return / refund / reversal voucher entities:**
   - `FarmerPurchaseReversal` (`farmer_purchase_reversals`): reversal header (`RV-FY-NNNN`), `ReversalType` (`Full` | `Partial`), 24h validated `ReversedAtUtc`, `ReversedByUserId`, `Reason`, reversed subtotal/GST/total/words, wallet credit snapshots, detailed Cash/UPI `RefundStatus`/`RefundMethod`/`RefundAmount`/`RefundReference`/`RefundedAtUtc`/`RefundProcessedByUserId`/`RefundRemarks`, idempotency key & payload hash.
   - `FarmerPurchaseReversalLine` (`farmer_purchase_reversal_lines`): line-level returned qty, `SaleableReturnedQuantity`, `DamagedOrUnsaleableQuantity`, `RestockCondition`, `InspectionNotes`, reversed GST breakdown & total.
   - `FarmerPurchaseReversalBatchAllocation` (`farmer_purchase_reversal_batch_allocations`): exact per-allocation reversal quantities linked to `FarmerPurchaseLineBatchAllocation` and `StoreInputBatch`.

**Not created:** duplicate product master, store master, farmer master, supplier master, aggregate `InventoryStockBalance`, or aggregate `PartyLedgerEntry` tables. Existing shared entities remain single sources of truth.

---

## 10. Required API endpoints

Base route: `/api/v1/farmer-purchases`. Controller requires authentication via `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]` at class level and explicit `[RequirePermission]` on every action.

| # | Method and path | Purpose | Request | Response |
|---|---|---|---|---|
| 1 | `GET /catalogue` | Farmer-facing input catalogue (only `Approved`/linked eligible products with store-resolved `BC-01` selling price & non-expired `BC-02` batch stock) | Query: `search?`, `category?`, `storeId?`, `pageNumber`, `pageSize` | `ApiResponse<PagedResult<FarmerCatalogueItemDto>>` — earliest FEFO batch/expiry, store-wise GST-inclusive price; zero supplier identity or supplier cost |
| 2 | `POST /quote` | Server-side validation, FEFO split preview & GST-inclusive breakdown | `farmerId`, `storeId`, `lines[{ inputProductId, quantity, unit }]` | `FarmerPurchaseQuoteDto` — inclusive & extracted taxable/CGST/SGST/IGST amounts (`BC-01`), projected multi-batch FEFO splits (`BC-02`), wallet balance, blocking issues |
| 3 | `POST /` | Atomic create + issue | `CreateFarmerPurchaseRequest` (farmer, store, payment method, UPI ref?, remarks, lines, idempotency key) | `ApiResponse<FarmerPurchaseDetailDto>` (201) with persisted `BatchAllocations` per line |
| 4 | `GET /` | History list | Query: `search?`, `farmerId?`, `storeId?`, `paymentMethod?`, `status?`, `fromDate?`, `toDate?`, `pageNumber`, `pageSize` | `ApiResponse<PagedResult<FarmerPurchaseListItemDto>>` (shows `Issued`, `PartiallyCancelled`, `Cancelled`, refundable/window info) |
| 5 | `GET /{id}` | Transaction detail | route `id` | `ApiResponse<FarmerPurchaseDetailDto>` (batch allocations, returned qty remaining per line, reversal history & refund status) |
| 6 | `GET /{id}/document` | Printable issue receipt payload | route `id` | `ApiResponse<FarmerPurchaseDocumentDto>` (`FARMER ISSUE RECEIPT`, letterhead, multi-batch line splits, linked reversal voucher summaries) |
| 7 | `POST /{id}/cancel` | Atomic 24h full or partial cancellation/reversal (`BC-05`) | `CancelFarmerPurchaseRequest` (`reversalType`, `reason`, `lines[{ lineId, returnQty, saleableQty, damagedQty, condition, notes }]`, `confirmImmediateRefund?`, `refundReference?`, `refundRemarks?`, `idempotencyKey`) | `ApiResponse<FarmerPurchaseReversalDto>` (200) with generated `RV-FY-NNNN` |
| 8 | `GET /reversals/{reversalId}/voucher` | Printable separate reversal voucher (`BC-05` Q4.5) | route `reversalId` | `ApiResponse<FarmerPurchaseReversalVoucherDto>` (`FARMER ISSUE REVERSAL VOUCHER`, original `FI`/`FIR` refs, returned qty + saleable/damaged inspection, restored batches, wallet/refund details) |
| 9 | `POST /reversals/{reversalId}/confirm-refund` | Confirm Cash/UPI refund payout (`BC-05` Q4.4) | `ConfirmFarmerRefundRequest` (`refundReference`, `refundedAtUtc`, `refundRemarks`, `idempotencyKey`) | `ApiResponse<FarmerPurchaseReversalDto>` (200) transitions `PendingRefund -> RefundCompleted` |
| 10 | `GET /pricing` | List product/store selling price configs & internal cost advisory (`FpcAdmin` / `TsfAdmin` view) | Query: `search?`, `storeId?`, `productId?`, `pageNumber`, `pageSize` | `ApiResponse<PagedResult<FarmerSellingPriceConfigDto>>` |
| 11 | `PUT /products/{productId}/price` | Configure/update manual or margin GST-inclusive price (`BC-01` FPC-wide or store override) | `UpsertFarmerSellingPriceRequest` (`storeId?`, `pricingMethod`, `manualInclusivePrice?`, `benchmarkCostPrice?`, `marginPercent?`, `effectiveFromDate?`, `remarks?`) | `ApiResponse<FarmerSellingPriceConfigDto>` (200) |
| 12 | `GET /products/approvals` | List products & approval status for `FpcAdmin`/`TsfAdmin` review (`BC-04`) | Query: `approvalStatus?`, `hasSupplierLink?`, `search?`, `pageNumber`, `pageSize` | `ApiResponse<PagedResult<InputProductApprovalItemDto>>` |
| 13 | `POST /products/{productId}/approval` | Transition `Pending/Rejected/Revoked -> Approved/Rejected/Revoked` (`BC-04`) | `UpdateInputProductApprovalRequest` (`toStatus`, `reason`) | `ApiResponse<InputProductApprovalItemDto>` (200) |
| 14 | `GET /products/{productId}/approval-history` | Immutable approval audit history (`BC-04` Q3.4) | route `productId`, paging params | `ApiResponse<PagedResult<InputProductApprovalHistoryDto>>` |
| 15 | `GET /store-batches` | View store-level batch balances (`BC-02`) | Query: `storeId?`, `inputProductId?`, `includeExpired?`, `pageNumber`, `pageSize` | `ApiResponse<PagedResult<StoreInputBatchDto>>` |
| 16 | `POST /store-batches` | Record opening/unlinked store stock batch intake (`BC-02` / `BC-04` unlinked stock without PO) | `CreateStoreInputBatchRequest` (`storeId`, `inputProductId`, `batchNumber`, `expiryDate?`, `quantity`) | `ApiResponse<StoreInputBatchDto>` (201) |

- Client never sends prices, tax or totals in quote/purchase/cancel requests; server computes from authoritative `input_product_farmer_prices` and `commodity_tax_configs` (and original line snapshots for reversals).
- Backend APIs retain `decimal` quantity compatibility up to 3 decimal places (`numeric(18,3)`), while frontend catalogue/review UI enforces whole-number quantities (`BC-03`).
- Document download/print is client-side print/Save-as-PDF for both `FARMER ISSUE RECEIPT` and `FARMER ISSUE REVERSAL VOUCHER`. No server PDF endpoint.
- All list requests use existing `PagedResult<T>` and `PaginationQuery` limits (default page size 10, max 100; catalogue uses 24 as supplier catalogue does).

---

## 11. Authorization declarations

### 11.1 Existing authorization architecture verified

- `PolicyNames` only defines `AuthenticatedOnly`; controllers are `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`.
- Fine-grained authorization is `[RequirePermission(Permissions.X)]` → policy `Perm:<permission>` created by `PermissionAuthorizationPolicyProvider` and checked by `PermissionAuthorizationHandler`.
- There is no configured ASP.NET `DefaultPolicy` or `FallbackPolicy`; instead `AuthorizationIntentAudit` fails any endpoint that lacks `[RequirePermission]` or explicit `AuthenticatedOnly` intent.
- `PermissionAuthorizationHandler` allows only `FpcAdmin` and `TsfAdmin`; it hard-denies `TsfAdmin` for permissions listed in `Permissions.IsFpcAdminOnlyPermission`.
- `AuthHelpers.ResolveActiveAccess`, `AuthService.Workflows` and `DbInitializer` build role permission lists. `TsfAdmin` currently gets view permissions only.
- Current `AuthorizationIntentAuditTests` asserts **209 endpoints / 187 permission-gated endpoints**. Adding all **16 new Flow 04 endpoints** in §10 updates the exact expected counts to **225 endpoints / 203 permission-gated endpoints** (every new action carries `[RequirePermission(...)]` under class-level `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`).
- Live database roles: `FpcAdmin` has all current role permissions; `TsfAdmin` has view permissions including `farmer_finance:view`. Neither has `farmer_sale:*`.

### 11.2 Permission definitions to add

Add `Permissions.FarmerSale` in `src/Fpc.Application/Common/Security/Permissions.cs`:

- `farmer_sale:view` — farmer catalogue, purchase list/detail/document, reversal voucher, price config view, approval list/history view, store batch view (**`FpcAdmin` + `TsfAdmin` read-only**).
- `farmer_sale:create` — quote, create/issue, and record unlinked/opening store batches (**`FpcAdmin` only**).
- `farmer_sale:cancel` — full/partial cancellation/reversal within 24h and Cash/UPI refund confirmation (**`FpcAdmin` only**, `BC-05` Q4.3).
- `farmer_sale:manage_pricing` — configure/edit manual or margin farmer selling prices per FPC or store (**`FpcAdmin` only**, `BC-01` Q1.3).
- `farmer_sale:approve_product` — approve, reject, or revoke input products for farmer visibility (**`FpcAdmin` only**, `BC-04` Q3.2).

Seeding updates (`DbInitializer.GetCanonicalSystemRoles`, `AuthHelpers.ResolveActiveAccess`, `AuthService.Workflows`): grant all 5 `Permissions.FarmerSale.*` constants to `FpcAdmin`; grant only `Permissions.FarmerSale.View` to `TsfAdmin`; add `Create`, `Cancel`, `ManagePricing`, and `ApproveProduct` to `Permissions.IsFpcAdminOnlyPermission`. (Also note: `FarmerCatalogue` & review/management flows for `FpcAdmin` retain existing read dependencies `farmer:view`, `store:view`, `farmer_finance:view`.)

### 11.3 Endpoint declarations

| Endpoint | Method | Intended user role | Required permission | Policy | Tenant ownership checks | Expected unauthorized response |
|---|---|---|---|---|---|---|
| `/api/v1/farmer-purchases/catalogue` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `[Authorize(AuthenticatedOnly)]` + `Perm:farmer_sale:view` | Active `fpc_id`; `storeId` verified in tenant; excludes supplier fields | 401 unauthenticated; 403 missing permission or wrong role |
| `/api/v1/farmer-purchases/quote` | POST | FpcAdmin | `farmer_sale:create` | `AuthenticatedOnly` + `Perm:farmer_sale:create` | Farmer, store, products, batches, prices all in active FPC; foreign IDs ⇒ 404 | 401/403 |
| `/api/v1/farmer-purchases` | POST | FpcAdmin | `farmer_sale:create` | `AuthenticatedOnly` + `Perm:farmer_sale:create` | Same checks plus store batch, stock, and wallet locks in tenant | 401/403 |
| `/api/v1/farmer-purchases` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Query restricted to tenant `fpc_id`; RLS | 401/403 |
| `/api/v1/farmer-purchases/{id}` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped lookup; foreign id ⇒ 404 | 401/403 |
| `/api/v1/farmer-purchases/{id}/document` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped lookup; foreign id ⇒ 404 | 401/403 |
| `/api/v1/farmer-purchases/{id}/cancel` | POST | **FpcAdmin only** | `farmer_sale:cancel` | `AuthenticatedOnly` + `Perm:farmer_sale:cancel` | Purchase/lines/batches/store/wallet all in active FPC; 24h UTC server check | 401/403 |
| `/api/v1/farmer-purchases/reversals/{reversalId}/voucher` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Reversal & purchase in active FPC; foreign id ⇒ 404 | 401/403 |
| `/api/v1/farmer-purchases/reversals/{reversalId}/confirm-refund` | POST | **FpcAdmin only** | `farmer_sale:cancel` | `AuthenticatedOnly` + `Perm:farmer_sale:cancel` | Reversal in active FPC, Cash/UPI `PendingRefund` state verified | 401/403 |
| `/api/v1/farmer-purchases/pricing` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped pricing configs (never exposed on farmer catalogue) | 401/403 |
| `/api/v1/farmer-purchases/products/{productId}/price` | PUT | **FpcAdmin only** | `farmer_sale:manage_pricing` | `AuthenticatedOnly` + `Perm:farmer_sale:manage_pricing` | Product & optional `storeId` verified in active FPC | 401/403 |
| `/api/v1/farmer-purchases/products/approvals` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped product approval list | 401/403 |
| `/api/v1/farmer-purchases/products/{productId}/approval` | POST | **FpcAdmin only** | `farmer_sale:approve_product` | `AuthenticatedOnly` + `Perm:farmer_sale:approve_product` | Product in active FPC; valid state transition verified | 401/403 |
| `/api/v1/farmer-purchases/products/{productId}/approval-history` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped history; foreign product ⇒ 404 | 401/403 |
| `/api/v1/farmer-purchases/store-batches` | GET | FpcAdmin; TsfAdmin read-only | `farmer_sale:view` | `AuthenticatedOnly` + `Perm:farmer_sale:view` | Tenant-scoped store batches | 401/403 |
| `/api/v1/farmer-purchases/store-batches` | POST | **FpcAdmin only** | `farmer_sale:create` | `AuthenticatedOnly` + `Perm:farmer_sale:create` | Store & product in active FPC; updates `store_input_batches` + `PostInwardAsync` | 401/403 |

Never rely on authentication alone. Do not add `[AllowAnonymous]`. Do not add `[AllowCrossTenant]` for this feature. `TsfAdmin` must never be able to configure farmer selling prices, approve/revoke products, issue stock, cancel/reverse purchases, confirm refunds, or move money.

---

## 12. Tenant isolation

- All new reads/writes resolve the active FPC from `ITenantContext`; never accept `fpcId` from the client as authority.
- Every query filters by `fpc_id` and relies additionally on PostgreSQL RLS with `ENABLE` + `FORCE ROW LEVEL SECURITY` and `fpc_tenant_isolation_policy` on all 11 Flow 04 tables (`farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`, `input_product_farmer_prices`, `store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations`, `input_product_approval_histories`, `farmer_purchase_reversals`, `farmer_purchase_reversal_lines`, `farmer_purchase_reversal_batch_allocations`).
- Cross-tenant IDs (farmer, store, product, batch, purchase, reversal) must return 404 (not 403) where existing services use `EntityNotFoundException`.
- `TsfAdmin` read-only access is allowed by the RLS `USING` policy and `farmer_sale:view`; write `WITH CHECK` restricts writes to the active tenant context, while `IsFpcAdminOnlyPermission` hard-blocks `TsfAdmin` from `Create`, `Cancel`, `ManagePricing`, and `ApproveProduct` at `PermissionAuthorizationHandler`.
- No cross-tenant bypass attribute or direct SQL bypass for convenience.
- New child rows carry the same `fpc_id` as the header; child FKs to farmer/store/product are validated in the same tenant.

---

## 13. GST integration

- Reuse `ICommodityTaxService.ResolveEffectiveRatesAsync(commodityIds, effectiveDate)` and `TaxCalculationHelper` for supply type and component calculation.
- **Architectural Reconciliation for GST-Inclusive Price Entry (`BC-01` Q1.4):** Existing `TaxCalculationHelper.ComputeLineTax` (backend) and `computeLineTaxBreakdown` (`src/shared/utils/tax.ts`) calculate **GST-exclusive** line amounts (`taxable = qty * unitPrice; lineTotal = taxable + gst`) and must remain unchanged so Flows 01–03 are completely unaffected. For Flow 04, add an additive helper **`TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`** (and frontend **`computeInclusiveLineTaxBreakdown`**) using the resolved CGST/SGST/IGST rates:
  - `lineTotal = round(quantity × inclusiveSellingPrice, 2)`
  - If tax is unconfigured (`0%`): `taxable = lineTotal`, `cgst = sgst = igst = totalGst = 0`, `HasUnconfiguredTaxWarning = true`.
  - If configured (`totalRate = IntraState ? cgstRate + sgstRate : igstRate`): `taxable = round(lineTotal / (1 + totalRate / 100), 2)`, `totalGst = lineTotal - taxable`; split `IntraState` proportionally (`cgst = round(totalGst * cgstRate / totalRate, 2)`, `sgst = totalGst - cgst`) or `InterState` (`igst = totalGst`). This guarantees `taxable + totalGst == lineTotal` to the exact paisa with zero rounding drift.
- Origin = FPC (`fpcs`); destination = issuing store (`stores`, fallback to FPC). Tax configuration resolves for `FinancialYearHelper.GetIndianToday()`.
- Persist line-level `InclusiveUnitPrice`, derived base `UnitPrice`, `GstRatePercent`, component rates/amounts, taxable, GST, line total; persist header `GstAmount`, `SupplyType`, warning flag, and `AmountInWords.ToIndianRupees(grandTotal)`.
- Frontend uses `computeInclusiveLineTaxBreakdown` for display only; server numbers are authoritative.

---

## 14. Financial calculation design

| Quantity | Rule (`BC-01` GST-Inclusive + `BC-05` Proportional Reversal) |
|---|---|
| Line total (gross inclusive) | `round(quantity × inclusiveSellingPrice, 2)` (`InclusiveUnitPrice` resolved store-wise per `BC-01`) |
| Line taxable amount (extracted) | `round(lineTotal / (1 + effectiveGstRate / 100), 2)` (equals `lineTotal` if tax unconfigured) |
| Line GST (extracted) | `lineTotal − taxable`; split to CGST + SGST (`IntraState`) or IGST (`InterState`) |
| Base ex-GST unit price | Derived/stored on `FarmerPurchaseLine.UnitPrice` (`round(taxable / quantity, 4)`) alongside `InclusiveUnitPrice` (`numeric(18,4)`) |
| Subtotal | `Σ line taxable amounts`, rounded 2 |
| Applicable GST | `Σ line GST amounts`, rounded 2 |
| Grand total / debit | `round(subtotal + applicableGst, 2)`; equals `Σ lineTotal` and must match review and document |
| Margin pricing formula (`BC-01` Q1.1) | When `PricingMethod == MarginPercentage`: `effectiveInclusivePrice = round(benchmarkCostPrice × (1 + marginPercent / 100), 2)` where `benchmarkCostPrice > 0` is explicitly confirmed by `FpcAdmin` (advisory average from accepted PO/GRN cost if available in admin UI, mandatory manual benchmark entry for unlinked/opening products; **never** auto-read from supplier links into farmer APIs) |
| Store price fallback (`BC-01` Q1.2) | Store-specific active price `(productId, storeId)` on effective date → else FPC-wide default `(productId, storeId = null)` → else **unpriced (blocked)** |
| Partial reversal amounts (`BC-05` Q4.1) | If returning full remaining unreversed quantity of a line, reverse exact remaining `lineTotal − Σ priorReversals` (eliminating rounding residual); else `round(returnQty × inclusiveUnitPrice, 2)` with proportional taxable/GST extraction |
| Wallet opening / available / closing | Issue: `available = postedBalance − activeHolds`; `closing = opening − debit` (**regression `9,196 − 156 = 9,040`**); Reversal (`FARMER_PURCHASE_REVERSAL`): `closing = opening + walletCredit` |
| Non-wallet payment (`Cash` / `Upi`) | Issue: `walletDebit = 0`, no ledger entry; Reversal: **no wallet credit**; tracked via `FarmerPurchaseReversal.RefundStatus` (`PendingRefund` → `RefundCompleted` on confirmation) |
| Stock & batch balance | Issue: `storeBatch.RemainingQuantity − allocatedQty` and `onHandQuantity − issuedQty`; Reversal: only `SaleableReturnedQuantity` (non-expired) restores `storeBatch.RemainingQuantity` and `onHandQuantity` |

Wallet debit uses `IPartyLedgerService.PostDebitAsync` with `party_type=Farmer`, `reference_type='FARMER_PURCHASE'`, `reference_id=purchase.Id`, description including transaction number. Reversal wallet credit uses `IPartyLedgerService.PostCreditAsync` with `reference_type='FARMER_PURCHASE_REVERSAL'`, `reference_id=reversal.Id` so repeated partial returns never collide on `uq_party_ledger_entries_ref`.

---

## 15. Order lifecycle

- Lifecycle states (`FarmerPurchaseStatus`): `Issued` (initial), `PartiallyCancelled` (after ≥ 1 partial line-item reversal while remaining quantity > 0), and `Cancelled` (after full cancellation or final remaining return). No `Draft` or `Placed`.
- **Create flow (inside an execution strategy + transaction):**
  1. Validate request and idempotency key/payload hash under an advisory lock (`farmer-purchase-create-idem:{fpcId:N}:{key}`).
  2. Check existing purchase by `(fpc_id, idempotency_key)`; matching payload replays the same `FarmerPurchaseDetailDto`; mismatch ⇒ `409 Conflict` (`IDEMPOTENCY_KEY_REUSED`).
  3. Validate farmer with `IFarmerEligibilityPolicy`; load active store in FPC; load products with supplier-link count and `FarmerApprovalStatus`.
  4. Verify eligibility (`BC-04`): product must be `IsActive && !IsDeleted`; if no active supplier link exists, require `FarmerApprovalStatus == Approved`; `Rejected` or `Revoked` fails validation/conflict regardless of stock or links.
  5. Lock stock in sorted `(InputProductId)` order using `InputStockAllocationHelper.AcquireSortedProductLocksAsync` + store stock lock.
  6. Query eligible `store_input_batches` for `(fpcId, storeId, productId, unit)` where `IsActive && RemainingQuantity > 0 && (ExpiryDate == null || ExpiryDate >= todayIst)`, sorted automatically **FEFO**: `ExpiryDate == null ? 1 : 0`, then `ExpiryDate ASC`, `CreatedAtUtc ASC`, `BatchNumber ASC` (`BC-02` Q2.2).
  7. Allocate requested quantity automatically across eligible batches (`Q2.3` multi-batch split — e.g. 50 bags ⇒ U001: 40 + U002: 10), updating `IssuedQuantity` & `RemainingQuantity`, creating `FarmerPurchaseLineBatchAllocation` snapshots and `StoreInputBatchLedger` (`Outward`) entries. Reject with `409 Conflict` (`INSUFFICIENT_ELIGIBLE_BATCH_STOCK` / `INSUFFICIENT_STOCK`) if eligible store batches or `inventory_stock_balances.on_hand_quantity` cannot cover the line.
  8. Resolve store-wise GST-inclusive farmer selling price (`input_product_farmer_prices` store override → FPC default; block if missing per `BC-01`); extract GST components via `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`; compute subtotal, GST, grand total, and words. Reject with `422` on invalid values.
  9. If payment is `FarmerWallet`, acquire wallet advisory lock (`ledger:{fpcId:N}:Farmer:{farmerId:N}`), check `grandTotal <= available`, require sufficiency.
  10. Insert `farmer_purchases` (`Issued`, `PaymentStatus = 'Recorded'`), `farmer_purchase_lines`, `farmer_purchase_line_batch_allocations`, `store_input_batch_ledger`, and `farmer_payments` (opening/debit/closing wallet snapshots).
  11. Post wallet debit via `IPartyLedgerService.PostDebitAsync` (`FarmerWallet` only).
  12. Post aggregate outward stock per line via `IStockPostingService.PostOutwardAsync` (`StockDomain.Input`, `reference_type='FARMER_PURCHASE'`, `reference_id=purchase.Id`, `line_id=line.Id`).
  13. Generate sequence numbers `FI` (`FARMER_PURCHASE`) and `FIR` (`FARMER_PURCHASE_RECEIPT`) via `INumberSequenceService`.
  14. Audit (`AuditLog`) and commit atomically (any exception rolls back all batch/stock/wallet/order writes).
- **Full & Partial Cancellation / Reversal flow (`BC-05` Q4.1–Q4.5 — inside an execution strategy + transaction):**
  1. Require `FpcAdmin` with `farmer_sale:cancel` (`Q4.3`); validate reversal idempotency key/payload hash under advisory lock (`farmer-purchase-cancel-idem:{fpcId:N}:{id}:{key}`); return replay on matching key/payload, `409` on mismatch.
  2. Lock purchase lifecycle (`farmer-purchase-lifecycle:{fpcId:N}:{purchaseId:N}`), sorted product locks, and wallet lock (if `FarmerWallet`).
  3. Load purchase (404 if missing/cross-tenant); verify `Status IN ('Issued', 'PartiallyCancelled')` (`Cancelled` ⇒ `409 Conflict`).
  4. **Enforce 24-hour window (`Q4.2` Option A):** check `DateTime.UtcNow <= purchase.IssuedAtUtc.AddHours(24)` using server UTC clock (if expired ⇒ `409 Conflict` `CANCELLATION_WINDOW_EXPIRED`).
  5. Require non-empty trimmed `Reason` (`3..500` chars).
  6. For `Full` cancellation (allowed only if no prior partial return occurred, or cancels all remaining unreturned quantities cleanly): resolve each line's remaining unreturned quantity (`line.Quantity - line.ReturnedQuantity`). For `Partial` return: validate every requested return line belongs to the purchase and `0 < returnQty <= (line.Quantity - line.ReturnedQuantity)`; verify total saleable + damaged == returnQty (`inspection required`).
  7. **Batch restoration (`BC-02` + `BC-05`):** Match returned quantities against the line's `FarmerPurchaseLineBatchAllocation` rows (`AllocatedQuantity - ReturnedQuantity > 0`) in reverse allocation order (or explicit batch attribution). For the **Saleable** portion of each allocation, only if the original `StoreInputBatch` is not expired (`ExpiryDate == null || ExpiryDate >= todayIst`), increment `ReturnedSaleableQuantity` & `RemainingQuantity`, append `StoreInputBatchLedger` (`Reversal`), and call `IStockPostingService.PostReversalAsync` for `SaleableReturnedQuantity` (and record `FarmerPurchaseReversalBatchAllocation` for both saleable and damaged/expired inspection counts without restoring damaged/expired units into sellable store inventory!).
  8. **Financial reversal:** compute proportional/exact remaining line amounts so total reversed across all reversals never exceeds `GrandTotalAmount`.
     - `FarmerWallet`: call `IPartyLedgerService.PostCreditAsync` (`reference_type='FARMER_PURCHASE_REVERSAL'`, `reference_id=reversal.Id`), snapshot `WalletOpeningBalance`, `WalletCreditAmount`, `WalletClosingBalance`; `RefundStatus = NotApplicable`.
     - `Cash` / `Upi`: **never** post wallet credit; record `RefundMethod = Cash/Upi`, `RefundAmount = reversal.TotalReversedAmount`, `RefundStatus = PendingRefund` (or transition to `RefundCompleted` only if explicit refund confirmation + `RefundReference` + `RefundedAtUtc` + `ProcessedByUserId` are recorded; otherwise confirmed later via `POST /reversals/{reversalId}/confirm-refund`).
  9. Generate unique reversal voucher number `RV-<FY>-<NNNN>` (`FARMER_PURCHASE_REVERSAL` via `INumberSequenceService`).
  10. Update `FarmerPurchaseLine.ReturnedQuantity`, header cumulative `Reversed*` amounts, transition `FarmerPurchase.Status` to `Cancelled` (if all lines fully returned) or `PartiallyCancelled` (if remaining qty > 0), update `PaymentStatus`, write `AuditLog`, and commit atomically.
- **Document & Voucher immutability:** `GET /{id}/document` preserves the original `FARMER ISSUE RECEIPT` snapshot (`FIR-...`, with banner/links showing reversal references if partially/fully cancelled). `GET /reversals/{reversalId}/voucher` renders the separate `FARMER ISSUE REVERSAL VOUCHER` (`RV-...`) from the saved `FarmerPurchaseReversal` snapshot (`Q4.5` Option C).

---

## 16. Inventory integration

- Stock domain: `StockDomain.Input`; item reference: `InputProductId`; commodity: `InputProduct.CommodityId`; unit: product `unit`.
- **Store balance + batch/lot consistency (`BC-02` Q2.1–Q2.3 Finalized Architecture):**
  - Existing architecture conflict reconciled: `input_product_batches` has no `store_id` and is consumed on Flow 03 Goods Receipt (`GoodsReceiptService.cs:241-243`); `inventory_stock_balances` & `inventory_stock_ledger` track aggregate `(fpc_id, store_id, stock_domain, item_ref_id, unit)` only.
  - **Solution (`Option B` Store-Batch Projection/Ledger):**
    1. Keep `input_product_batches` & `purchase_order_stock_allocations` exclusively for Flow 03 supplier ordering.
    2. Add `store_input_batches` (store/product/unit/batch/expiry balances) + `store_input_batch_ledger` (append-only batch trail).
    3. Hook `GoodsReceiptService.CreateReceiptAsync` additively inside the same transaction so every accepted supplier PO batch creates/increments `store_input_batches` (normalized per consumed PO batch allocation + expiry) alongside `PostInwardAsync`; provide `POST /store-batches` for unlinked/opening batch intake.
    4. **FEFO Eligibility & Auto-Split:** Catalogue availability & quote/create allocation sum only active `store_input_batches` where `RemainingQuantity > 0 && (ExpiryDate == null || ExpiryDate >= todayIst)`, capped by `inventory_stock_balances.on_hand_quantity − reserved_quantity`. Automatic FEFO allocates earliest non-null `ExpiryDate` first and splits one purchase line cleanly into multiple `farmer_purchase_line_batch_allocations` rows (e.g., 50 bags ⇒ U001: 40 + U002: 10).
- **Reversal & Inspection Eligibility (`BC-05`):** Implement `StockPostingService.PostReversalAsync` (using existing `InventoryMovementType.Reversal` in `ProcurementEnums.cs`), incrementing `inventory_stock_balances.on_hand_quantity` and logging `inventory_stock_ledger` (`ReferenceType='FARMER_PURCHASE_REVERSAL'`, `ReferenceId=reversal.Id`, `LineId=reversalLine.Id`) **only for returned units marked `Saleable` whose batch has not expired**. Damaged/unsaleable/expired returned units stay excluded from available store stock while recorded on `FarmerPurchaseReversalLine`.
- Do not mutate `inventory_stock_balances` or `inventory_stock_ledger` outside `IStockPostingService`.
- **Manual Approval Visibility (`BC-04` Q3.1–Q3.4):** `InputProduct.FarmerApprovalStatus` (`Pending`, `Approved`, `Rejected`, `Revoked`) controls farmer catalogue visibility: unlinked products require explicit `Approved` status + positive eligible store batch stock (`> 0`), and `Rejected`/`Revoked` products are hidden even if stock exists (`> 0`) without disturbing historical purchases/receipts. Every transition writes an immutable `InputProductApprovalHistory` row (who, timestamp, from/to status, reason).

---

## 17. Pagination reuse

- Backend: request models derive from `PaginationQuery` or expose `PageNumber`/`PageSize` compatible with existing filters; query extension `ToPagedResultAsync` (`src/Fpc.Application/Common/Pagination/QueryablePaginationExtensions.cs`); response `PagedResult<T>` and `ApiResponse<T>`. Existing `FarmerCatalogueFilterRequest` and `FarmerPurchaseFilterRequest` in `FarmerPurchaseContracts.cs` already carry `PageNumber`/`PageSize`; normalise/clamp to `PaginationQuery` limits (max 100) and use the extension. Do **not** create a separate paged DTO or query pattern.
- Frontend: `src/shared/components/Pagination.tsx`, `src/shared/hooks/usePaginationState.ts`, `src/shared/types/pagination.types.ts`, and the RTK Query pattern `PagedResult<T>` in `purchaseOrdersApi`/`procurementApi`. Use existing `usePaginationState` (zero-useEffect) and `Pagination` for history; catalogue uses the same query-param paging pattern as `PurchaseCataloguePage`.
- Shared utilities to reuse instead of creating new ones: `urlBuilder`, `money.ts`, `tax.ts`, `units.ts`, `date.ts`, `financialYear.ts`, `numberToIndianWords` (frontend, or move/reuse one words converter consistently with backend), `useDebouncedValue`, `apiErrors`/`useApiErrorHandler`, `useReceiptPrint`, `useFpcLetterhead`, `PrintPortal`, `lazyWithRetry`.

---

## 18. Modular frontend architecture

### 18.1 Mandatory UI/UX and code rules

- Do **not** change existing UI, UX, layouts, navigation, interactions, colours, spacing, typography, functionality or behaviour.
- Build only the UI required for Farmer Order Products and follow the existing FPC design system and `sp-*` style classes.
- **Avoid `useEffect` completely where possible.** Use it only for external API calls/synchronisation (e.g. cart hydration from storage or wallet external sync if unavoidable). Do not use it for derived state, search, filtering, pagination, form calculations, ordinary state sync, RTK Query fetching or render-time values. Prefer RTK Query and existing patterns. Existing `useCatalogueFilters`, `usePaginationState` and `useCart` are zero-effect references.
- **State consolidation:** use typed filter state objects (like `CatalogueFiltersState` and `PurchaseOrdersFiltersState` in `useCatalogueFilters.ts`) instead of one `useState` per filter. Keep unrelated state separate. Use Redux only for genuinely shared state (e.g. cart survives navigation; use existing pattern of a feature cart slice with sessionStorage scoping, or keep cart in feature state if it is not shared globally). Do not put ephemeral form fields in Redux.
- **Centralized styles:** reuse `src/styles/components/supplier-procurement.css` and existing print receipt/document CSS. Do not create another styles folder or duplicate definitions.
- **Meaningful modules:** separate page orchestration, presentation components, business/cart logic, state, API integration, validation, data mapping and shared utilities. Avoid JSX-block splitting with no separation benefit and avoid excessive abstraction.

### 18.2 Proposed folder structure (new)

```text
src/features/farmer-purchases/
  api/farmerPurchasesApi.ts                         (injectEndpoints: all §10 queries & mutations)
  components/catalogue/CatalogueFilters.tsx         (reuse FilterPills & debounced Input)
  components/catalogue/FarmerCatalogueGrid.tsx      (ProductCard with showSupplier=false + FEFO batch badge + GST-inclusive price)
  components/cart/FarmerCartPanel.tsx               (shared CartPanel wrapper)
  components/review/IssueDetailsCard.tsx            (Farmer/Store selection + server wallet note)
  components/review/ReviewItemsTable.tsx            (shared ReadOnlyLineTable + line status + FEFO batch split preview)
  components/review/PaymentMethodCard.tsx           (shared SegmentedChoice: Wallet/Cash/UPI)
  components/confirmation/FarmerPurchaseDocument.tsx       (TransactionReceipt mapper for FIR-*)
  components/confirmation/FarmerReversalVoucherDocument.tsx (TransactionReceipt mapper for RV-*)
  components/history/FarmerPurchaseTable.tsx        (history table + 24h eligibility badge + reversal history rows)
  components/modals/CancelFarmerPurchaseModal.tsx   (full/partial qty + saleable/damaged inspection inputs + reason)
  components/modals/ConfirmRefundModal.tsx          (Cash/UPI refund reference, date & remarks confirmation)
  components/manage/FarmerPricingModal.tsx          (FPC-wide & store override; Manual vs Margin % GST-inclusive entry; FPC Admin only)
  components/manage/ProductApprovalModal.tsx        (Pending/Approved/Rejected/Revoked workflow + audit history drawer)
  components/manage/StoreBatchIntakeModal.tsx       (Opening/unlinked batch entry when needed for BC-04 items)
  hooks/useFarmerCatalogueFilters.ts                (typed state; no useEffect)
  hooks/useFarmerCart.ts                            (feature cart slice; whole-number bounds; survives navigation)
  hooks/useFarmerPurchaseReview.ts                  (quote/wallet/idempotency orchestration)
  schemas/farmerPurchase.schema.ts                  (Zod: create, cancel/partial return, confirm refund, pricing, approval)
  types/farmerPurchase.types.ts
  utils/farmerPurchaseReceiptModel.ts               (DocumentDto & ReversalVoucherDto -> TransactionReceiptModel)
  utils/farmerPurchase.utils.ts                     (idempotency fingerprint/key helpers)
src/shared/components/WalletDeltaCards.tsx          (new shared)
src/shared/components/BalanceSourceNote.tsx         (new shared)
src/shared/api/endpoints/farmerPurchases.endpoints.ts
src/roles/fpc-admin/features/farmer-purchases/pages/
  FarmerCataloguePage.tsx
  FarmerPurchaseReviewPage.tsx
  FarmerPurchaseConfirmationPage.tsx
  FarmerPurchaseHistoryPage.tsx
  FarmerReversalVoucherPage.tsx
  FarmerPricingAndApprovalsPage.tsx
```

### 18.3 Routing and navigation

Add lazy-loaded routes in `src/roles/fpc-admin/routing/index.tsx`:

- `fpc/procurement/farmer-orders` — catalogue + cart (`PermissionGuard` `farmer_sale:view`).
- `fpc/procurement/farmer-orders/review` — review (`farmer_sale:create`).
- `fpc/procurement/farmer-orders/history` — history & reversal management (`farmer_sale:view`).
- `fpc/procurement/farmer-orders/:id/confirmation` — confirmation/receipt + 24h full/partial cancel & refund actions (`farmer_sale:view`).
- `fpc/procurement/farmer-orders/reversals/:reversalId` — standalone `FARMER ISSUE REVERSAL VOUCHER` print/view (`farmer_sale:view`).
- `fpc/procurement/farmer-orders/manage` — selling-price configuration, unlinked-product approval & approval history, and store-batch view/intake (`PermissionGuard` any of `farmer_sale:view` / `farmer_sale:manage_pricing` / `farmer_sale:approve_product`; actions gated by exact FPC-only permissions).

Add one navigation item under `FpcAdmin → Business Operations` in `src/shared/layout/navigation.config.ts`: `Farmer Order Products`, path `/fpc/procurement/farmer-orders`, `activePaths` covering its sub-routes. Do not alter existing items.

### 18.4 RTK Query

- Add `FarmerSale: 'FarmerSale'` to `src/app/api/tagTypes.ts`.
- Add `farmerPurchasesApi.injectEndpoints` (queries: `getFarmerCatalogue`, `quoteFarmerPurchase`, `getFarmerPurchases`, `getFarmerPurchase`, `getFarmerPurchaseDocument`, `getFarmerReversalVoucher`, `getFarmerPricingConfigs`, `getProductApprovalList`, `getProductApprovalHistory`, `getStoreBatches`; mutations: `createFarmerPurchase`, `cancelFarmerPurchase`, `confirmFarmerRefund`, `upsertFarmerSellingPrice`, `updateInputProductApproval`, `createStoreBatchEntry`). Provide/invalidate `FarmerSale`, `Stock`, `FarmerLedger`, and `Catalog` (`INPUT_CATALOGUE`) as appropriate. Follow existing `purchaseOrdersApi` envelope (`transformResponse: res.data`).
- Reuse existing `farmersApi`/stores/farmer-finance queries where they exist; do not duplicate GET endpoints that already exist.

---

## 19. Modular backend architecture

### 19.1 Layering and responsibilities

- **API layer:** `Fpc.Api/Controllers/V1/FarmerPurchasesController.cs` only handles HTTP, `[RequirePermission(...)]` attributes, model binding and envelopes. No business logic.
- **Application layer:** contracts/DTOs and interfaces under `Fpc.Application/Features/FarmerPurchases/` (`FarmerPurchaseContracts.cs`), updated with finalized `IFarmerPurchaseService` methods (`GetCatalogueAsync`, `QuoteAsync`, `CreatePurchaseAsync`, `GetPurchasesAsync`, `GetPurchaseByIdAsync`, `GetDocumentAsync`, `CancelPurchaseAsync`, `GetReversalVoucherAsync`, `ConfirmRefundAsync`, `GetPricingConfigsAsync`, `UpsertProductPriceAsync`, `GetApprovalQueueAsync`, `UpdateProductApprovalAsync`, `GetApprovalHistoryAsync`, `GetStoreBatchesAsync`, `AddStoreBatchAsync`).
- **Domain layer:** `Fpc.Domain/Entities/FarmerPurchaseEntities.cs` (+ new BC-01/BC-02/BC-04/BC-05 entities or cohesive domain files under `Entities/`), `Fpc.Domain/Enums/FarmerPurchaseEnums.cs` (`FarmerPurchaseStatus`, `FarmerPricingMethod`, `InputProductApprovalStatus`, `FarmerReversalType`, `FarmerRefundStatus`, `ReturnRestockCondition`); shared `PaymentMethod` & `InventoryMovementType` remain in `ProcurementEnums.cs`.
- **Infrastructure/persistence:** `Fpc.Infrastructure/Features/FarmerPurchases/FarmerPurchaseService.cs` (+ clean partial files: `Queries`, `Workflows`, `Reversals`, `PricingAndApprovals`, `Mapping`) + additive extensions in `GoodsReceiptService.cs`, `StockPostingService.cs`, and `InputStockAllocationHelper.cs`.
- **DTO mapping:** inside infrastructure mapping (snapshots → DTO), never expose entities or supplier pricing/identity directly.
- **Validation:** explicit service validations returning RFC 7807 field-keyed errors (`ValidationException`, `ConflictException`, `EntityNotFoundException`).
- **External integrations:** use existing `ICommodityTaxService`, `TaxCalculationHelper` (additive inclusive helper), `INumberSequenceService`, `IPartyLedgerService`, `IStockPostingService`.
- **DI:** register `IFarmerPurchaseService` in `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs`.
- **DbContext wiring:** add all 11 Flow 04 `DbSet`s (plus EF configurations + query filters) to `IFpcDbContext` and `FpcDbContext`; verify model & create migration when implementation is authorized.

### 19.2 Create/quote/cancel transaction design

Quote is read-only: validate farmer/store/lines, check BC-04 approval, resolve BC-01 store/FPC GST-inclusive price & GST breakdown, compute FEFO batch allocation preview (no mutation), check wallet availability, and return blocking issues.

Create, Cancel/Partial Reversal, Confirm Refund, Upsert Price, and Update Product Approval execute inside `Database.CreateExecutionStrategy()` when relational + transaction, with `Database?.IsRelational() == true` guards for unit tests. Atomic Create and Atomic Cancel update `store_input_batches`, `store_input_batch_ledger`, `IStockPostingService` (`PostOutwardAsync`/`PostReversalAsync`), `IPartyLedgerService` (`PostDebitAsync`/`PostCreditAsync`), headers/lines/reversals, and `AuditLog` in a single committed transaction.

### 19.3 Error handling

Reuse existing exceptions and RFC 7807 mapper: `ValidationException` for field errors (422), `EntityNotFoundException` for cross-tenant/not-found (404), `ConflictException` for stock/idempotency/status conflicts (409). Field keys like `farmerId`, `storeId`, `paymentMethod`, `paymentReference`, `lines[0].quantity`.

---

## 20. State-management strategy

- **Server state:** RTK Query only. No manual fetch in `useEffect`. Catalogue, quote, history, detail, document and balance are query endpoints; create is a mutation. Invalidate relevant tags after create (history/detail, stock/catalogue availability, farmer finance).
- **Cart state:** feature-scoped (Redux slice and/or hook following `supplier-procurement` cart slice) with persistence scoped by FPC + user, so cart survives search, filter, pagination and navigation. Keep cart business fields separate from supplier-procurement cart fields (no `supplierId`, no PO fields). Do not use Redux for unrelated ephemeral UI state.
- **Review state:** group form values into one typed object (farmerId, storeId, paymentMethod, upiReference, remarks). Compute derived totals from server quote; do not store derived values in separate state.
- **Idempotency:** generate a key when the cart/farmer/store/payment method/remarks payload changes (and a separate action key per cancellation/reversal request under `BC-05`); use stable fingerprint helpers. Unchanged retry reuses the key. Clear on success.
- **Pagination/filter state:** use `usePaginationState` and typed filter objects; reset page on search/filter change synchronously (existing pattern).
- **No global duplication of auth/FPC context:** read from existing `auth` slice.

---

## 21. Validation strategy

| # | Rule | Side | Implementation |
|---|---|---|---|
| V-01 | Cart has ≥ 1 line before checkout | client + server | Zod + service |
| V-02 | Farmer-facing UI accepts whole-number quantities only (`> 0` integer, `≤ issuing store available`); backend retains `numeric(18,3)` decimal precision for API compatibility (BC-03) | client (whole number) + server (3-decimal compatibility) | `QuantityStepper` (`step=1`) + Zod integer check in UI; server 3-decimal rounding + quote/create check |
| V-03 | Stepper never negative | client | Existing `QuantityStepper` |
| V-04 | Farmer required, `Approved`, active, same FPC | server (+ client picker) | `IFarmerEligibilityPolicy` |
| V-05 | Store required, active, same FPC | server | Load `stores` with tenant filter/status |
| V-06 | Payment method required and one of shared enum, restricted to Wallet/Cash/Upi for this flow | client + server | Zod enum + service check/table check |
| V-07 | Prices/GST/totals recomputed server-side; client mismatch ⇒ 422 | server | Quote/create |
| V-08 | Wallet: grand total ≤ available (posted − active holds) | client + server | Balance endpoint + locked check |
| V-09 | Holds excluded from available balance | server | `GetAvailableFarmerBalanceAsync` |
| V-10 | Unit matches product unit; no mixing | server | Validate line unit equals `input_products.unit` normalised |
| V-11 | Store stock re-checked under lock inside transaction | server | Stock advisory lock/`PostOutwardAsync` |
| V-12 | Idempotent submit: one purchase/debit/outward per submit | server | Idempotency key + unique indexes + advisory lock |
| V-13 | Cash/Upi no wallet debit; wallet no cash collection | server | Branch in workflow |
| V-14 | Money numeric(18,2), unit price (18,4), quantity numeric(18,3); no float | schema + code | EF config + decimal arithmetic |
| V-15 | Document numbers unique per FPC (and FY) | server/schema | `INumberSequenceService` + unique filtered indexes |
| V-16 | Full & partial cancellations (`BC-05`): allowed **only within 24 hours** of `IssuedAtUtc` (server UTC clock), by **FpcAdmin** (`farmer_sale:cancel`), with required reason (`3..500` chars); repeated partial returns bounded by `line.Quantity − line.ReturnedQuantity`; only `Saleable` & non-expired returned qty restores `store_input_batches` and `inventory_stock_balances`; `Cancelled` orders cannot be cancelled again | client (eligibility UI) + server (authoritative 24h UTC window, permission, bounds, atomic reversal) | Status/time check + reversal advisory locks + atomic transaction |
| V-17 | Non-Approved farmer surfaces as blocked field, not silent failure | client + server | Picker filter + service message |
| V-18 | Wallet debit equals grand total exactly, never unit price | server | Snapshot/assert |
| V-19 | UPI reference required when method = `Upi`; trimmed; ≤ 100/64 chars (match entity 100 max; UI message) | client + server | Zod + service |
| V-20 | Remarks ≤ 500 chars | client + server | Zod + entity config |
| V-21 | Store availability equals `inventory_stock_balances` **and** non-expired active `store_input_batches.remaining_quantity`; expired batches (`ExpiryDate < todayIst`) automatically excluded (`BC-02`) | server | Catalogue, quote & FEFO allocator |
| V-22 | Farmer GST-inclusive selling price resolved store-wise (store override → FPC default); Margin % requires explicit `FpcAdmin`-confirmed `BenchmarkCostPrice > 0`; never auto-reuse supplier-link price (`BC-01`) | server (+ `FpcAdmin` manage UI) | `input_product_farmer_prices` + quote/create check |
| V-23 | Products without active supplier links require `InputProduct.FarmerApprovalStatus == Approved` + store stock `> 0`; `Rejected`/`Revoked` blocks farmer sale immediately with audit trail (`BC-04`) | server (+ `FpcAdmin` approval UI) | Catalogue/quote check + `InputProductApprovalHistory` |
| V-24 | Cash/UPI refunds (`BC-05` Q4.4): `RefundStatus` cannot be marked `RefundCompleted` without explicit refund amount, reference, UTC date, and processing `FpcAdmin` user ID | server (+ confirm refund UI) | Reversal & confirm-refund endpoint validation |

Client validation does not replace server validation. Return RFC 7807 field errors and show inline where the existing forms pattern does.

---

## 22. Future Dashboard database readiness (database only)

No Dashboard UI, widgets, charts or frontend components are planned or implemented here. The transactional tables must support future reporting reliably:

- Every purchase has `fpc_id`, `farmer_id` (plus code/name snapshots), `store_id` (plus code/name snapshot), `transaction_date`, `issued_at_utc`, `status` (`Issued` / `PartiallyCancelled` / `Cancelled`), `payment_method`, `subtotal_amount`, `gst_amount`, `grand_total_amount`, `reversed_subtotal_amount`, `reversed_gst_amount`, `reversed_total_amount`, `has_unconfigured_tax_warning`, `supply_type`, and `created_at_utc`.
- Every line has `fpc_id`, `farmer_purchase_id`, `input_product_id`, `commodity_id`, snapshots, `quantity`, `returned_quantity`, `unit`, `inclusive_unit_price`, base `unit_price`, taxable/GST/line total, GST component rates/amounts, plus normalized `farmer_purchase_line_batch_allocations` & `farmer_purchase_reversals`/`lines` for batch-level and return analytics.
- `farmer_payments` stores collection method/amount/wallet snapshots, while `farmer_purchase_reversals` captures reversal vouchers, wallet reversal credits, and Cash/UPI refund confirmation metrics (`RefundStatus`, `RefundAmount`, `RefundedAtUtc`).
- Future reporting needs: net sales (gross − reversed), return/damage rates, batch expiry attrition, margin realization, store-wise sales, and Cash/UPI pending vs completed refunds.
- Indexes: existing/planned `(fpc_id, transaction_date, issued_at_utc)`, `(fpc_id, farmer_id, transaction_date)`, `(fpc_id, store_id, transaction_date)` on `farmer_purchases`, `(fpc_id, input_product_id)` on lines, `(fpc_id, store_id, input_product_id, expiry_date)` on `store_input_batches`, and `(fpc_id, refund_status, reversed_at_utc)` on `farmer_purchase_reversals`. Avoid extra summary tables, materialised views, reporting databases or denormalised copies unless real performance testing later justifies them.
- All dashboard queries must remain tenant-scoped (`fpc_id` + RLS) and use transactional data; snapshots preserve historical accuracy after master-data changes.

---

## 23. Migration strategy

Prerequisites are already migrated through `20261217091345_AddSupplierProcurementIdempotencyGuarantees`; do not recreate existing master/ledger tables.

One cohesive migration `AddFarmerPurchases` (or modular companion migration if team prefers) executes during **Phase P4** after owner approval:
1. First wire all 11 Flow 04 `DbSet`s into `IFpcDbContext`/`FpcDbContext` and finalize EF Fluent configurations + query filters (`FarmerPurchase`, `FarmerPurchaseLine`, `FarmerPayment`, `InputProductFarmerPrice`, `StoreInputBatch`, `StoreInputBatchLedger`, `FarmerPurchaseLineBatchAllocation`, `InputProductApprovalHistory`, `FarmerPurchaseReversal`, `FarmerPurchaseReversalLine`, `FarmerPurchaseReversalBatchAllocation`, plus additive `InputProduct` approval columns).
2. Create core transaction tables (`farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`) updated with `PartiallyCancelled` status check, expanded `payment_status` check, `InclusiveUnitPrice` + `ReturnedQuantity` line columns, and cumulative `Reversed*` header columns.
3. Add `input_products` approval columns (`farmer_approval_status` default `'Pending'`, `farmer_approval_updated_at_utc`, `farmer_approval_updated_by_user_id`, `farmer_approval_reason`) with check constraint `('Pending', 'Approved', 'Rejected', 'Revoked')`, plus `input_product_approval_histories`.
4. Create `input_product_farmer_prices`, `store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations`, `farmer_purchase_reversals`, `farmer_purchase_reversal_lines`, and `farmer_purchase_reversal_batch_allocations` with full snake_case columns, `Restrict`/`Cascade` FKs, check constraints (`remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity`, `returned_quantity <= quantity`, `saleable + damaged = returned`), and FEFO/idempotency indexes.
5. Add RLS block (`ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` with standard `USING` and strict tenant `WITH CHECK`) on **all 11 new tenant-scoped tables** (matching `20261214112153_AddProduceProcurementAndFarmerFinance.cs`).
6. Ensure all 5 `Permissions.FarmerSale.*` permissions are seeded idempotently via `DbInitializer`/auth workflows.
7. `Down()` drops RLS policies on all 11 tables, drops tables and indexes in reverse dependency order, and removes additive `input_products` approval columns cleanly.
8. Verify with `dotnet ef migrations script` and inspect SQL in non-production first. Note: No source files, migrations, or DB changes are made in this documentation task.

Migration risks: DO NOT recreate `input_products`, `input_product_batches` (Flow 03 supplier pool), `inventory_stock_balances`, or `party_ledger_entries`. If any pre-existing `inventory_stock_balances` (`StockDomain = Input`) rows exist before migration without `store_input_batches` entries, run an explicit verified backfill or require initial batch assignment during Phase P4 rollout so `Σ store_input_batches.remaining_quantity == on_hand_quantity`. Ensure filtered unique idempotency indexes follow existing SQL guard patterns.

---

## 24. Testing strategy

| Layer | Cases |
|---|---|
| FE unit | inclusive-to-taxable/GST extraction (`computeInclusiveLineTaxBreakdown`), integer stepper bounds (`BC-03`), availability guard, FEFO batch summary rendering, payment switching, Zod schemas (create, cancel/partial return with saleable+damaged inspection, confirm refund, pricing manual vs margin, product approval transitions) |
| FE component | farmer catalogue card (`BC-01` GST-inclusive selling price, supplier hidden, FEFO batch/expiry shown), cart panel, review table status & FEFO split preview, payment choice, wallet cards, cancellation modal (`Full`/`Partial`), refund confirmation modal, `FpcAdmin` pricing & approval modals |
| FE integration (MSW) | catalogue (`BC-04` `Pending`/`Approved`/`Rejected`/`Revoked` visibility + `BC-01` store fallback) → cart (`BC-03` whole numbers) → review → submit → receipt (`FIR-*`) → 24h partial return + refund confirmation + reversal voucher (`RV-*`); wallet insufficient; cash; UPI; idempotent retry |
| BE unit | `ComputeLineTaxFromInclusivePrice` exact paisa reconciliation (no regression to exclusive `ComputeLineTax`); Margin % math + fallback (`store -> FPC default -> blocked`); FEFO sort order (expired excluded, earliest date first, null date last) & multi-batch split math (`U001: 40 + U002: 10 = 50`); `InputProductApprovalStatus` transitions; 24h UTC server cutoff (`CANCELLATION_WINDOW_EXPIRED`); partial return bounds (`returnQty <= qty - returnedQty`); saleable vs damaged stock eligibility; 3-decimal API compatibility (`BC-03`); `closing = opening - debit` (`9,196 - 156 = 9,040`) |
| BE integration | create atomicity (store batches + `store_input_batch_ledger` + `StockPostingService.PostOutwardAsync` + `PartyLedgerService.PostDebitAsync` + headers/lines/allocations); `GoodsReceiptService` inward receipt populates `store_input_batches` (leaving Flow 03 PO math intact); full & multiple partial cancellations within 24h (`StockPostingService.PostReversalAsync` for saleable qty only + batch restoration + `FARMER_PURCHASE_REVERSAL` wallet credits using distinct `reversal.Id` + Cash/UPI `PendingRefund -> RefundCompleted`); failure-injection rollback; concurrent last-batch & simultaneous issue/cancel locks; cross-tenant 404 |
| Persistence | snapshots immutable after later product/price/farmer/store edits; `Σ line_total = grand_total`; `Σ allocation.allocated_quantity = line.quantity`; `Σ store_batches.remaining_quantity == inventory_stock_balances.on_hand_quantity`; no negative stock/batches; Cash/UPI `RefundStatus` stays `PendingRefund` until explicitly confirmed |
| Security | permission matrix across all 5 `farmer_sale:*` permissions: `FpcAdmin` full access; `TsfAdmin` strictly limited to `farmer_sale:view` (denied pricing edit, approval/revoke, issue, cancel, refund confirmation via `IsFpcAdminOnlyPermission`); anonymous 401; cross-tenant 404; RLS enabled+forced on all 11 new tables; zero supplier identity/cost serialization in farmer APIs |
| Regression | Flow 01 produce purchase, Flow 02 buyer sales, Flow 03 supplier procurement (PO batch allocation & Goods Receipt untouched except additive `store_input_batches` creation), shared `ProductCard`/`ReadOnlyLineTable`/`TaxCalculationHelper.ComputeLineTax` outputs unchanged |
| Authorization audit | Update `AuthorizationIntentAuditTests` expected counts from **209 endpoints / 187 permission-gated** to **225 endpoints / 203 permission-gated** for the 16 new actions in §10 |
| Commands | `npm run test`, `npm run lint`, `npm run build` in frontend; `dotnet build`, `dotnet test tests/Fpc.Tests` in backend |

Tests must be added during implementation; this planning task only defines them.

---

## 25. Manual UI test scenarios

1. Open `/fpc/procurement/farmer-orders`; catalogue loads searchable products; category pills filter without losing cart.
2. Add products, adjust stepper, verify cart totals; click `Clear all`; verify reset.
3. Click `Proceed to Checkout` with an empty cart (disabled) and with lines (navigates with lines intact).
4. Review: select an approved active farmer and active store; verify issue details show server balance; verify items table shows product, SKU, category, quantity, unit rate, amount and `Ready to issue`.
5. Switch payment Wallet/Cash/UPI; verify wallet available hint; verify UPI reference required only for UPI; verify submit disabled while pending and on invalid state.
6. Submit wallet payment: confirmation shows `FARMER ISSUE RECEIPT`, transaction/receipt numbers, farmer/store snapshots, amounts in words, wallet opening/debit/closing; closing = opening − debit; print and download (attempt) produce the same document; stock and history updated.
7. Submit a cash payment and a UPI payment: no wallet debit appears in farmer ledger; payment row/reference recorded; stock decreases.
8. Insufficient wallet balance: submit blocked with exact available amount; no stock or ledger change.
9. Duplicate-click submit / retry after network error: one purchase only, same document returned.
10. History: filter by farmer/store/date/payment/status (`Issued`, `PartiallyCancelled`, `Cancelled`) with pagination; open detail; verify original receipt (`FIR-*`) preserves multi-batch allocations and links to reversal vouchers.
11. Multi-batch FEFO split (`BC-02`): seed Store A with U001 (40 bags, Jan 2027) and U002 (60 bags, Jun 2027); order 50 bags; verify catalogue shows 100 eligible bags, confirmation & `FIR-*` persist U001: 40 + U002: 10 against one line, and Store A remaining quantities become U001: 0, U002: 50. Verify expired batches are excluded.
12. Selling price & margin (`BC-01`): configure both Manual fixed GST-inclusive price and Margin % (with FPC-confirmed benchmark cost), including store override & FPC default fallback; verify GST-inclusive total equals `qty * sellingPrice` cleanly, and verify no supplier identity/cost appears anywhere in farmer screens.
13. Manual product approval (`BC-04`): verify an unlinked product with store stock `> 0` starts `Pending` (hidden from farmer catalogue), becomes visible only after `FpcAdmin` approves (`Approved`), is immediately hidden upon `Revoked`/`Rejected`, preserves approval audit log (`who/when/reason`), and preserves prior historical receipts.
14. Full & partial cancellation within 24h (`BC-05`):
    - Perform partial return on 50-bag order (e.g. return 15 bags: 12 Saleable, 3 Damaged); verify only 12 bags restore to store batch + stock balance, 3 damaged are recorded without adding to sellable stock, order becomes `PartiallyCancelled`, wallet credits (or Cash/UPI reversal shows `PendingRefund` until explicitly confirmed via Confirm Refund modal -> `RefundCompleted`), and separate `FARMER ISSUE REVERSAL VOUCHER` (`RV-*`) opens & prints while original `FIR-*` remains preserved.
    - Attempt second partial return > remaining qty (blocked); perform valid second partial return within 24h; verify reversal past 24h UTC cutoff is rejected (`409 CANCELLATION_WINDOW_EXPIRED`).
15. Cross-role: `TsfAdmin` can view catalogue/history/receipts/reversal vouchers/price/approval logs (`farmer_sale:view`) but cannot create orders, edit prices, approve/revoke products, cancel, or confirm refunds (`403`); `FpcAdmin` without `farmer_sale:*` cannot access route; verify `401`/`403`.
16. Regression: Flow 01 Produce Purchase, Flow 02 Buyer Buy Commodity, and Flow 03 Supplier Purchase catalogue/cart/checkout/PO/GRN keep identical UI/UX & behavior.

---

## 26. Finalized decisions, architectural reconciliations, and outstanding owner approvals

### 26.1 Finalized business and technical decisions (`BC-01`…`BC-05` — ALL RESOLVED in v9)

All business clarifications and technical design decisions are finalized:

| Area | Decision IDs | Finalized Specification Summary | Plan Section(s) |
|---|---|---|---|
| **BC-01** Selling Price & Margin | Q1.1 (`Option C`), Q1.2 (`Option B`), Q1.3 (`Option A`), Q1.4 (`GST-inclusive`) | Support both **Manual** fixed price and **Margin %** (over explicit `FpcAdmin`-confirmed internal benchmark cost; zero auto-reuse/exposure of supplier-link cost), store-wise overrides with FPC-wide default fallback, `FpcAdmin`-only (`farmer_sale:manage_pricing`), **GST-inclusive** price entry extracted cleanly via additive `ComputeLineTaxFromInclusivePrice`. | §7.3, §9, §10, §11, §13, §14 |
| **BC-02** Store-Level Batch Tracking | Q2.1 (`Option B`), Q2.2 (`Option A`), Q2.3 (`Option A`) | Dedicated **store-batch projection/balance + ledger** (`store_input_batches`, `store_input_batch_ledger`, `farmer_purchase_line_batch_allocations`) keeping `input_product_batches` supplier-only; automatic **FEFO** excluding expired batches; automatic **multi-batch line split** (e.g. U001: 40 + U002: 10 = 50) persisted against one `FarmerPurchaseLine`; kept consistent with `inventory_stock_balances`. | §7.3, §8, §15, §16 |
| **BC-03** Quantity Precision | `Option A` | Farmer-facing UI uses whole-number quantities only (`QuantityStepper` step=1); backend retains `numeric(18,3)` 3-decimal API compatibility. | §0.3, §2.2, §21 |
| **BC-04** Manual Product Approval | Q3.1 (`Option B`), Q3.2 (`Option A`), Q3.3 (`Option A`), Q3.4 (`Option B`) | Four-status workflow **`Pending` / `Approved` / `Rejected` / `Revoked`** (`InputProductApprovalStatus`), **`FpcAdmin` only** (`farmer_sale:approve_product`), requires **both** valid approval and eligible non-expired store stock `> 0`, plus immutable approval audit history (`input_product_approval_histories`). Prior historical purchases remain intact if later revoked/rejected. | §2.2, §7.3, §9, §15, §16 |
| **BC-05** Cancellation & Reversal | Q4.1 (`Full & Partial`), Q4.2 (`24h`), Q4.3 (`FpcAdmin`), Q4.4 (`Option B`), Q4.5 (`Option C`) | Both full-order cancellation and partial line returns allowed **strictly within 24 hours** of `IssuedAtUtc` (server UTC), **`FpcAdmin` only** (`farmer_sale:cancel`), required reason, saleable vs damaged inspection (only saleable non-expired units restore stock/batches via `PostReversalAsync`), compensating wallet credits (`FARMER_PURCHASE_REVERSAL`), detailed Cash/UPI refund tracking (`PendingRefund` → `RefundCompleted` only after explicit confirmation), and original receipt preserved alongside separate `RV-FY-NNNN` reversal voucher (`FARMER ISSUE REVERSAL VOUCHER`). | §7.3, §8, §10, §11, §14, §15, §16 |

### 26.2 Architectural conflicts discovered and compatible resolutions

Live inspection of `D:\Manoj_Space\projects\FPC`, `D:\Manoj_Space\projects\FPC Backend`, and `fpc_management_dev` identified five conflicts where naive integration would have broken existing Flows 01–03 or caused data bugs. Each is resolved cleanly in this v9 design:

1. **Exclusive vs GST-Inclusive Shared Tax Helpers:** `TaxCalculationHelper.ComputeLineTax` and `src/shared/utils/tax.ts` (`computeLineTaxBreakdown`) compute GST *on top of* an exclusive base price. **Resolution:** Keep existing functions untouched for Flows 01–03; add additive `ComputeLineTaxFromInclusivePrice` / `computeInclusiveLineTaxBreakdown` so GST-inclusive farmer prices extract base taxable & CGST/SGST/IGST without paisa rounding drift.
2. **`InputProductBatch` (`input_product_batches`) Is Supplier-Side, Not Store On-Hand:** `input_product_batches` has no `store_id` and is *decremented* on Goods Receipt (`GoodsReceiptService.cs:241-243`); `GoodsReceiptLine` saves only one `BatchNumber` and no `ExpiryDate`. **Resolution:** Leave `input_product_batches` unchanged for Flow 03; introduce `store_input_batches` + `store_input_batch_ledger`, populated additively inside `GoodsReceiptService.CreateReceiptAsync` (preserving per-allocation batch + expiry) and `POST /store-batches`.
3. **Existing `ApprovalStatus` Enum Lacks `Pending` & `Revoked`:** `Common/ApprovalStatus` is `{ Draft, Submitted, Approved, Rejected, OnHold }`. **Resolution:** Introduce `InputProductApprovalStatus { Pending, Approved, Rejected, Revoked }` and `input_product_approval_histories` rather than altering the shared enum used by Farmer/Shareholder/Withdrawal/Voucher tables.
4. **Unique Index Collision on Multiple Partial Returns:** `uq_party_ledger_entries_ref` `(fpc_id, reference_type, reference_id, entry_type)` and `uq_inventory_stock_ledger_ref` `(fpc_id, reference_type, reference_id, line_id, movement_type)` would treat a **second** partial return on the same purchase/line as an idempotent no-op if keyed by `purchase.Id` / `purchaseLine.Id`. **Resolution:** Every cancellation/partial return creates a unique `FarmerPurchaseReversal` (`Id`) and `FarmerPurchaseReversalLine` (`Id`), posting `PostCreditAsync` (`ReferenceId = reversal.Id`) and `PostReversalAsync` (`ReferenceId = reversal.Id`, `LineId = reversalLine.Id`) so every return posts independently and idempotently.
5. **`FarmerPurchaseConfiguration` Check Constraints & Unimplemented `PostReversalAsync`:** Existing `FarmerPurchaseConfiguration` limits `status IN ('Issued', 'Cancelled')` (missing `PartiallyCancelled`) and hardcodes `payment_status = 'Recorded'`, while `IStockPostingService` has no `PostReversalAsync` despite `InventoryMovementType.Reversal` existing in `ProcurementEnums.cs`. **Resolution:** Update `FarmerPurchaseEnums`, `FarmerPurchaseConfiguration`, and `StockPostingService` before generating `AddFarmerPurchases`.

### 26.3 Outstanding owner approvals (explicitly pending before Phase P2/P4 rollout)

All core architecture & technical design decisions for `BC-01`…`BC-05` are finalized (§26.1–§26.2). The following two operational rollout rules remain **explicitly pending owner approval** (do not invent or assume defaults until approved):

1. **Existing non-batch store stock backfill handling:** How any pre-existing `inventory_stock_balances` (`StockDomain = Input`) rows lacking `store_input_batches` entries in staging/production environments should be handled or seeded before Flow 04 activation (note: local `fpc_management_dev` currently has `0` rows).
2. **Damaged-return refund amount rule:** On partial returns where inspection classifies returned goods as `Damaged` / unsaleable (excluded from sellable stock restoration), whether refund eligibility is full line amount, reduced/adjusted by FPC Admin, or disallowed for customer-damaged items.

### 26.4 Technical risks

- **Duplicate implementation risk:** Reusing `InputCatalogueService` directly would expose supplier identity/prices and pull supplier ordering batches (`input_product_batches`). Keep Flow 03 and Flow 04 catalogue read models strictly separated.
- **DbContext wiring risk:** Ensure all 11 Flow 04 `DbSet`s, configurations, and tenant/soft-delete query filters are registered together in `IFpcDbContext`/`FpcDbContext` with zero pending-model drift.
- **Seed/auth risk:** All 5 `farmer_sale:*` permissions must be wired in `Permissions.cs`, `Permissions.IsFpcAdminOnlyPermission`, `DbInitializer.cs`, `AuthHelpers.cs`, and `AuthService.Workflows.cs` (`TsfAdmin` gets `farmer_sale:view` only; zero write permissions).
- **Concurrency & deadlock risk:** Always acquire sorted advisory locks in a single canonical order (`idem lock` → `purchase lifecycle lock` → `sorted InputProductId stock locks` → `store batch lock` → `wallet ledger lock`) across create, cancel, and goods-receipt inward hooks.
- **Stock/batch drift risk:** Never update `inventory_stock_balances` or `store_input_batches` outside the transactional service helpers (`StockPostingService` + `StoreBatchService`/helper).
- **Audit count risk:** `AuthorizationIntentAuditTests` will fail until updated from `209 / 187` to `225 / 203` once all 16 actions are registered cleanly.

---

## 27. Implementation phases (updated for finalized v9 design)

| Phase | Scope | Exit criteria |
|---|---|---|
| **P0** | Finalize all business & technical design decisions (`BC-01`…`BC-05`, Q1.1–Q4.5) and reconcile against live FE/BE/DB architecture | **Complete in v9 (documentation & plan signed off)** |
| **P1** | Confirm prerequisites exist | Already verified: Flow 01, Flow 02, Flow 03, shared engines, migrations `20261217091345` present |
| **P2** | Domain/Application & Shared Math updates: extend `FarmerPurchaseEntities`, `FarmerPurchaseEnums`, `FarmerPurchaseContracts`; add BC-01/BC-02/BC-04/BC-05 entities; add `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice` + `StockPostingService.PostReversalAsync`; wire all 11 `DbSet`s in `IFpcDbContext`/`FpcDbContext` | Backend solution builds cleanly (`dotnet build`) with zero model warnings |
| **P3** | Shared frontend additions: `WalletDeltaCards`, `BalanceSourceNote`, additive `ProductCard` (`showSupplier=false`), `ReadOnlyLineTable` batch split/status props, `computeInclusiveLineTaxBreakdown` in `tax.ts`; Flow 01–03 regression unchanged | FE unit/component tests & `npm run build` pass |
| **P4** | EF Migration `AddFarmerPurchases` + RLS (`ENABLE+FORCE` + policies on all 11 tables) + 5 permission constants/seeds (`IsFpcAdminOnlyPermission`) + DI registration + `AuthorizationIntentAuditTests` baseline update (`225 / 203`) | Migration SQL inspected & applied in local dev DB; RLS & auth audit tests pass |
| **P5** | Backend store-batch intake hook (`GoodsReceiptService` additive inward projection + `POST/GET /store-batches`), `BC-01` pricing endpoints (`Get/Upsert`), and `BC-04` manual product approval & history endpoints | Store batches sync on PO receipt; manual pricing & approval transitions pass unit/integration tests |
| **P6** | Backend farmer catalogue read model (`BC-01` store fallback pricing, `BC-02` FEFO non-expired store batch stock, `BC-04` eligibility, zero supplier leakage) + `POST /quote` endpoint (GST-inclusive + FEFO split preview) | Catalogue & quote APIs return exact server truth |
| **P7** | Backend atomic Create (`FI`/`FIR` numbers, FEFO multi-batch split, `PostOutwardAsync`, wallet debit) & atomic 24h Full/Partial Cancellation + Refund Confirmation (`RV-*` voucher, saleable inspection, `PostReversalAsync`, `PostCreditAsync`, Cash/UPI `PendingRefund -> RefundCompleted`) | Concurrency, U001/U002 split, 24h window, reversal, and `9,196−156=9,040` regression tests pass |
| **P8** | Backend purchase history/detail/document & reversal voucher endpoints + `FarmerPurchasesController` (`16` authorized actions) | Full controller security/tenant/RLS suite passes |
| **P9** | Frontend feature module & state: `farmerPurchases.endpoints.ts`, `FarmerSale` tag, Zod schemas, `useFarmerCart`, `FarmerCataloguePage` (integer stepper, FEFO batch summary, zero supplier info) | Catalogue & persistent cart work |
| **P10** | Frontend `FarmerPurchaseReviewPage` (`Issue details`, multi-batch FEFO preview, GST-inclusive breakdown, Payment choice Wallet/Cash/UPI, idempotency key) | Review validations & atomic submit pass |
| **P11** | Frontend `FarmerPurchaseConfirmationPage` (`FARMER ISSUE RECEIPT`), `FarmerPurchaseHistoryPage`, `FarmerReversalVoucherPage` (`RV-*`), 24h Cancel/Partial-Return modal, Cash/UPI Refund Confirm modal, `FarmerPricingAndApprovalsPage`, routes/nav/permissions | All screens connected to real APIs; print/Save-as-PDF & management modals work |
| **P12** | Full regression, RLS, security (`TsfAdmin` read-only vs `FpcAdmin`), live UI walkthrough, build/lint/test verification | Checklist complete; all builds & tests green |

## 28. Acceptance criteria

All original 27 criteria are preserved, plus verified implementation criteria.

**Catalogue & cart**
- [ ] Eligible input products for the FPC are displayed (store-wise or FPC-default GST-inclusive selling price configured per `BC-01`, non-expired store batch stock `> 0` per `BC-02`, and either active supplier link not rejected/revoked OR explicit `Approved` manual status per `BC-04`)
- [ ] Unlinked products in `Pending`/`Rejected`/`Revoked` never appear merely because store stock `> 0` (`BC-04`)
- [ ] Search works without clearing cart
- [ ] Category filters work without clearing cart
- [ ] Separate GST-inclusive farmer selling prices (`BC-01`), units, earliest FEFO batch and expiry (`BC-02`) are displayed; supplier identity and supplier-link cost are never exposed
- [ ] Quantity can be increased and decreased using whole-number steps only in the farmer-facing UI (`BC-03`) within eligible store-batch availability, while backend preserves `numeric(18,3)` compatibility
- [ ] Cart maintains products and quantities through navigation
- [ ] Cart calculates subtotal, GST and grand total consistently
- [ ] `Clear all` removes all products and resets quantities/totals

**Identity, store, stock**
- [ ] Transaction is associated with the correct approved active farmer
- [ ] Transaction is associated with the issuing active FPC store
- [ ] Issuing more than available store stock is prevented

**Review, amounts, payment**
- [ ] Review displays product, SKU, category and quantity
- [ ] Each line amount is calculated correctly from server quote
- [ ] Correct amount to debit is displayed
- [ ] `Take from Wallet` is supported
- [ ] `Cash` is supported
- [ ] `UPI` is supported with required reference
- [ ] Invalid or unauthorized wallet debits are prevented

**Submission, ledger, stock, document**
- [ ] Transaction is created only after successful validation
- [ ] Wallet ledger records opening, debit and closing balance with `closing = opening − debit`
- [ ] Actual issued quantity is recorded as outward stock movement and deducted automatically using FEFO across eligible non-expired store batches (splitting one line into multiple batch allocations when required, e.g., 50 bags = U001: 40 + U002: 10, `BC-02`)
- [ ] Farmer purchase/issue document (`FARMER ISSUE RECEIPT`, `FIR-*`) is generated from saved snapshots showing multi-batch allocations and expiry details (`BC-02`)
- [ ] Document displays farmer, FPC, store, batch/lot & expiry splits, and product details
- [ ] Document can be downloaded/printed via browser print/Save-as-PDF
- [ ] Purchase and payment references are preserved
- [ ] Duplicate purchases and duplicate wallet debits are prevented

**Cancellation, partial returns, refunds & reversal voucher (`BC-05`)**
- [ ] Full-order cancellation and partial line-item returns are allowed only by `FpcAdmin` (`farmer_sale:cancel`) within a server-enforced 24-hour window from `IssuedAtUtc`, with required reason
- [ ] Only returned quantities verified `Saleable` on non-expired batches restore `store_input_batches.remaining_quantity` and `inventory_stock_balances` (`StockPostingService.PostReversalAsync`)
- [ ] Wallet orders post an atomic compensating credit (`PartyLedgerService.PostCreditAsync` keyed by `reversal.Id`); Cash/UPI orders track detailed refund lifecycle (`PendingRefund` → `RefundCompleted` only after explicit confirmation)
- [ ] Original receipt (`FIR-*`) is preserved and a separate reversal voucher (`FARMER ISSUE REVERSAL VOUCHER`, `RV-*`) is generated from immutable reversal snapshots
- [ ] Complete issue, approval (`input_product_approval_histories`), reversal, and refund audit trails are preserved and permission-gated

**Added and verified by this analysis**
- [ ] Stock and money move in one transaction — never one without the other
- [ ] Cash/UPI create no wallet debit; wallet creates no cash collection
- [ ] Balance labels distinguish posted balance, available balance and active holds; server values only
- [ ] Document title is the approved farmer-facing title (`FARMER ISSUE RECEIPT`), not a supplier purchase order
- [ ] Unlabelled dates are not rendered
- [ ] Supplier identity and purchase price are not exposed to the farmer
- [ ] Every new table (`11` tenant-scoped tables) has `ENABLE + FORCE ROW LEVEL SECURITY`, unique/idempotency constraints, check constraints, and immutable snapshots
- [ ] Every new endpoint has explicit authorization (`AuthenticatedOnly` + `RequirePermission`) and tenant checks
- [ ] Existing UI/UX/functionality and Flows 01–03 are unchanged
- [ ] `AuthorizationIntentAuditTests` updated to exact final counts (**225 endpoints / 203 permission-gated**)
- [ ] Future dashboard can query transactional, batch, approval, and reversal data by FPC/farmer/store/product/date/status/payment without a reporting copy

---

## Appendix A — Exact files inspected and reusable (quick index)

**Frontend**
- `src/app/api/baseApi.ts`, `baseQueryWithReauth.ts`, `tagTypes.ts`
- `src/shared/api/endpoints/{farmers,stores,procurement,sales,supplierProcurement,businessPartners}.endpoints.ts`
- `src/shared/components/{ProductCard,CartPanel,QuantityStepper,StockAvailabilityLabel,FilterPills,Pagination,ReadOnlyLineTable,TotalsCard,MoneyValue,AmountInWords,SegmentedChoice,EntitySelect,Select,StoreSummaryCard,StatusBadge,PageHeader,TabNav,Alert,Button,Card,Table,FormField,Input,Textarea,DatePicker,Badge}.tsx`
- `src/shared/components/receipt/*`, `src/shared/components/print/PrintPortal.tsx`, `src/shared/hooks/{useReceiptPrint,usePaginationState,useDebouncedValue}.ts`
- `src/shared/utils/{money,tax,units,date,financialYear}.ts`, `src/shared/forms/*`, `src/shared/guards/*`
- `src/shared/layout/navigation.config.ts`, `src/roles/fpc-admin/routing/index.tsx`
- `src/styles/components/supplier-procurement.css`, `src/styles/print-receipt.css`, `src/styles/print-document.css`, `src/styles/globals.css`
- `src/features/supplier-procurement/**` (catalogue/cart/checkout/document patterns), `src/features/sales/**` (confirm/idempotency/document mapper pattern), `src/features/procurement/**` (farmer finance/SegmentedChoice/3-step pattern), `src/features/farmers/**`, `src/features/stores/**`, `src/features/fpc/hooks/useFpcLetterhead.ts`
- `src/roles/fpc-admin/features/supplier-procurement/pages/*`, `src/roles/fpc-admin/features/business-partners/pages/*`

**Backend**
- `src/Fpc.Domain/Entities/{FarmerPurchaseEntities,SupplierProcurementEntities,FarmerFinanceEntities,SalesEntities,SharedFoundationEntities,Farmer,Store}.cs`
- `src/Fpc.Domain/Enums/{FarmerPurchaseEnums,ProcurementEnums,SupplierProcurementEnums,SalesEnums}.cs`
- `src/Fpc.Application/Features/FarmerPurchases/FarmerPurchaseContracts.cs`
- `src/Fpc.Application/Common/{Models/ApiResponse,Models/PagedResult,Pagination/PaginationQuery,Pagination/QueryablePaginationExtensions,Dates/FinancialYearHelper,Money/AmountInWords,Security/Permissions,Security/AllowCrossTenantAttribute}.cs`
- `src/Fpc.Application/Features/SharedEngines/{SharedEngineContracts,CommodityTaxContracts,TaxCalculationHelper}.cs`
- `src/Fpc.Application/Features/SupplierProcurement/SupplierProcurementContractsAndDtos.cs`, `FarmerFinance/FarmerFinanceContractsAndDtos.cs`, `Stores/IStoreService.cs`, `Farmers/IFarmerService.cs`
- `src/Fpc.Infrastructure/Features/SharedEngines/{SharedEngineServices,CommodityTaxService}.cs`
- `src/Fpc.Infrastructure/Features/SupplierProcurement/{InputCatalogueService,PurchaseOrderService,GoodsReceiptService,InputStockAllocationHelper}.cs`
- `src/Fpc.Infrastructure/Features/FarmerFinance/FarmerFinanceService.cs`, `Procurement/ProcurementService.cs`, `Sales/SalesOrderService.cs`
- `src/Fpc.Infrastructure/Persistence/{FpcDbContext,Configurations/FarmerPurchaseConfigurations,Configurations/SupplierProcurementConfigurations,Configurations/FarmerFinanceConfigurations}.cs`, `DbInitializer.cs`
- `src/Fpc.Infrastructure/Features/Auth/{AuthHelpers,AuthService.Workflows}.cs`
- `src/Fpc.Api/Controllers/V1/{Farmers,Stores,FarmerFinance,SupplierProcurement,SalesOrders,Catalog}Controller.cs`, `BaseApiController.cs`
- `src/Fpc.Api/Security/{AuthorizationIntent,AuthorizationIntentAudit,PermissionAuthorizationHandler,RequirePermissionAttribute,PolicyNames}.cs`, `Middleware/TenantResolutionMiddleware.cs`
- `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs`
- `src/Fpc.Infrastructure/Migrations/20261208123301_AddMultiStoreTablesAndRls.cs`, `20261214112153_AddProduceProcurementAndFarmerFinance.cs`, `20261216053020_AddSupplierProcurementAndInputStock.cs`, `20261217091345_AddSupplierProcurementIdempotencyGuarantees.cs`
- `tests/Fpc.Tests/Security/AuthorizationIntentAuditTests.cs` (current asserted counts 209 / 187)

**Database (read-only verification, `fpc_management_dev`)**
- Existing tables verified via `information_schema`, `pg_indexes`, `pg_constraint` and `pg_policies`: `fpcs`, `farmers`, `stores`, `commodities`, `commodity_tax_configs`, `input_products`, `input_product_suppliers`, `input_product_batches`, `inventory_stock_balances`, `inventory_stock_ledger`, `party_ledger_entries`, `farmer_wallet_holds`, `fpc_document_sequences`, `idempotency_records`, `audit_logs`, `purchase_orders`, `purchase_order_lines`, `purchase_order_stock_allocations`, `goods_receipts`, `goods_receipt_lines`, `sales_orders`, `sales_order_lines`, `sales_product_skus`, `stock_reservations`, `buyer_payments`, `buyer_payment_allocations`, `purchase_vouchers`, `purchase_voucher_lines`, `purchase_settlements`, `withdrawal_requests`, `roles`, `users`, `user_fpc_memberships`.
- No farmer-purchase tables; no `farmer_sale` permissions; latest migration applied as listed in §0.1.

---

## Appendix B — Original open questions and confirmed clarifications (historical record)

- `OQ-F20-01`…`OQ-F20-16` are preserved in §0.3 (with `BC-01`–`BC-05` clarifications explicitly reflected on `OQ-F20-04`, `OQ-F20-06`, `OQ-F20-07`, `OQ-F20-08`, `OQ-F20-11`, `OQ-F20-12`, and `OQ-F20-14`).
- All business and technical design decisions (`BC-01` Q1.1–Q1.4, `BC-02` Q2.1–Q2.3, `BC-03` Option A, `BC-04` Q3.1–Q3.4, `BC-05` Q4.1–Q4.5) are **finalized in v9 (§26.1–§26.2)**; only the two outstanding owner approvals (§26.3) remain pending before starting Phases P2–P12.
