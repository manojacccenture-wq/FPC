# 02 — Cross-Feature Architecture Audit (FPC Platform)

**Status:** Audit v5 — documentation and architecture validation only. No source, API, schema or migration was changed.
**Audit scope:** every file under `docs/implementation-plans/` (12 documents), cross-checked against `Feature Documentation.docx` and both repositories.
**Companions:** `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md`, `03-cross-feature-reusable-components-matrix.md`, `04-implementation-plan-audit-report.md`.
**Integration authority:** `05-master-feature-integration-and-implementation-blueprint.md` — its §3 matrix, §4 graph, §6 ownership and §15.1 decisions (D-01…D-16) carry the open integration findings A-01…A-24 into an actionable form. Findings already resolved in the plans (for example A-01 one stock pair, A-06 component mechanism) stay as recorded; findings that require a decision or a code change (A-10 balance vocabulary, A-23 mobile validation) are carried into `05` §15.1/§15.4 as D-08 and X-06. None was closed by editing this document.

---

## 1. Audit method

| Step | What was done |
|---|---|
| 1 | Re-extracted the Word document and re-read all five flows (§1–§17, §1–§14, §1–§15, §1–§12, §1–§7) rather than trusting earlier summaries |
| 2 | Read all 5 feature implementation plans and all 5 checklists end-to-end |
| 3 | Mechanically compared every table name, enum, reference format and permission string across the 12 documents (`grep` on backticked identifiers) |
| 4 | Verified every claim about existing code against the repositories (entities, DTOs, controllers, components, schemas) — nothing in this audit is asserted from memory |
| 5 | Built the dependency matrix, ownership table and registries below |
| 6 | Applied the confirmed corrections (renames + section fixes) and recorded them here and in the affected plans |

**Documents reviewed:** `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md`, `features/produce-purchase/{plan,checklist}.md`, `features/buyer-buy-commodity/{plan,checklist}.md`, `features/order-stock-from-supplier/{plan,checklist}.md`, `features/farmer-order-products/{plan,checklist}.md`, `features/supplier-details/{plan,checklist}.md` — **12 documents**.

---

## 2. Architecture consistency verdict

### 2.1 Frontend — consistent

All five plans follow the verified repository conventions: `src/features/<feature>` for feature logic, `src/roles/fpc-admin/features/<feature>/pages` for role pages, `src/shared/components` for primitives, `src/shared/api/endpoints/*` for URL constants, RTK Query `injectEndpoints` on `baseApi`, `tagTypes` for invalidation, `useFpcForm` + Zod, no Redux slices for ephemeral state, `RoleGuard` for route access. No plan proposes a competing architecture, a second form library, or a global store.

**One real frontend defect found:** `01` §3 assigns shared components to features that do not use them (§9, A-05/A-06).

### 2.2 Backend — consistent

All plans respect `Fpc.Api` → `Fpc.Application` → `Fpc.Domain` → `Fpc.Infrastructure`, partial service classes by concern (`StoreService{,.Queries,.Workflows}`), `ApiResponse<T>`/`PagedResult<T>`, RFC 7807 errors, `IMustHaveTenant` + RLS, `IAuditableEntity` + `ISoftDeletableAudit`, `IdempotencyRecord`, and permission seeding in all four sites. The Business Partner architecture is correctly identified by Flow 05 as the sharing mechanism for buyers and suppliers, and no plan proposes a duplicate organisation entity.

**One real backend defect found:** the supply-side and produce-side stock ledgers were modelled as two separate table pairs (A-01), and the party ledger as two tables (A-02). Both are corrected.

### 2.3 Documentation — consistent after correction

Before correction, `01`'s canonical tables (§2/§3) and its own v2–v4 addenda disagreed (A-07). After correction, `01` §13 is the single consolidated registry and the addenda are historical record.

---

## 3. Feature dependency matrix

Legend: **C** = creates/owns the data, **R** = reads/consumes it, **W** = writes to a table owned elsewhere (posting), **—** = no relationship. `P` = platform layer (masters, auth, RLS, sequences).

| Consumer (row) → provides (column) | P | F01 Produce | F02 Buyer | F03 Supplier PO | F04 Farmer order | F05 Supplier mgmt |
|---|---|---|---|---|---|---|
| **F01 Produce Purchase (F01–F05)** | R + W | C | — | — | — | — |
| **F02 Buyer Buy Commodity (F12–F14)** | R + W | **R** produce stock + W reserve | C | — | — | — |
| **F03 Order Stock from Supplier (F15–F19)** | R + W | — | — | C | — | — |
| **F04 Farmer Order Products (F20–F22)** | R + W | **R** party ledger + W debit | — | **R** catalogue + stock, W outward | C | — |
| **F05 Supplier Management (F23–F27)** | R + W | **R** ledger mechanics + sequences | — | **R** purchases + receipts | — | C |

### 3.1 Explicit dependencies (20)

| # | From | To | Data / capability | Documented in | Verified against docx |
|---|---|---|---|---|---|
| 1 | F01 | P | farmer, commodity, store masters; tenant/RLS | F01 §19, doc 00 §6 | yes |
| 2 | F01 | P | approval vocabulary (`ApprovalStatus`) | F01 §11 | yes (code) |
| 3 | F01 | P | document sequences `fpc_document_sequences` | doc 00 §5.2 | proposed |
| 4 | F01 | P | money/GST/units/words engine (M1) | doc 00 §6 | proposed |
| 5 | F02 | F01 | **produce stock** created by approval posting | F02 §19 | yes |
| 6 | F02 | F01 | `inventory_stock_balances`, `inventory_stock_ledger` names | F02 §16 | corrected |
| 7 | F02 | F01 | document shell + `TotalsCard` + `AddItemComposer` origin | F02 §8 | yes |
| 8 | F02 | P | `sales_product_skus` (produce SKU/price) — **no master exists** | F02 §16, BQ-02 | clarification |
| 9 | F03 | P | partner/store/commodity masters | F03 §11 | yes |
| 10 | F03 | P | supplier PO sequence `PO-<FY>-####` | F03 §8.3 | clarification (A-04) |
| 11 | F03 | P | `inventory_stock_balances` (inward) | F03 §17 | corrected |
| 12 | F04 | F03 | **input catalogue** `input_products` + batches + prices | F04 §16 | yes |
| 13 | F04 | F03 | `inventory_stock_balances` (outward) + `inventory_stock_ledger` | F04 §17 | corrected |
| 14 | F04 | F01 | `party_ledger_entries` (wallet debit) + holds | F04 §16 | corrected |
| 15 | F04 | F01 | document sequences + words engine | F04 §19 | yes |
| 16 | F05 | F03 | purchase orders, lines, goods receipts (purchase history) | F05 §19 | yes |
| 17 | F05 | F01 | `party_ledger_entries` posting + `PAY-`/`STMT-` sequences | F05 §14, §19 | corrected |
| 18 | F05 | P | Business Partner + Supplier + bank accounts + documents (already exist) | F05 §10 | **verified (code)** |
| 19 | F05 | P | bank verification columns (new, additive) | F05 §17 | proposed |
| 20 | F05 | F03 | supplier invoice ↔ purchase reference link | F05 §8.3, D-07 | clarification |

**Circular dependencies:** none. The graph is a DAG: `P → F01 → {F02, F04}`, `P → F03 → {F04, F05}`, `F01 → F04`, `F01 → F05`. Flow 04 and Flow 05 sit at the end; Flow 03 must precede both.

### 3.1b Per-feature dependency matrix (all 27 features)

"Owns" = the single writer of that data. "Consumes" = reads data owned elsewhere. "Consumed by" = later features that read it. "Hard blocker" = what must exist before this feature can be built.

| ID | Feature | Owns (single writer) | Consumes | Consumed by | Hard blocker |
|---|---|---|---|---|---|
| F01 | Purchase entry | `purchase_vouchers` (draft) | farmer, commodity, store masters | F02, F03, F05 | platform layer |
| F02 | Review & submit | voucher submit state, `fpc_document_sequences` use | F01 draft, farmer eligibility | F03, F04, F05 | F01 |
| F03 | Purchase document | document snapshot read | F02 voucher, FPC letterhead | — | F02 |
| F04 | Approval queue | approval decisions | F02 submitted vouchers, roles | F05 | F02 + approver role |
| F05 | Approval posting | **stock inward (produce)**, party credit, settlement state | F04 approval, stock service | F07, F08, F12 | F04, stock + ledger services |
| F06 | Farmer overview | — | farmer master + survey | — | existing masters |
| F07 | Farmer transactions | — | F05 vouchers/settlements, party ledger | — | F05 |
| F08 | Farmer ledger | — | `party_ledger_entries` (F05 credits, F04-sale debits) | — | ledger service |
| F09 | Withdrawal history | — | F10 requests, `farmer_wallet_holds` | — | F10 |
| F10 | New withdrawal | `withdrawal_requests`, holds | ledger available balance | F09 | ledger + holds |
| F11 | Bank accounts | — | existing `farmer_bank_accounts` | F10 | existing module |
| F12 | Buyer sale entry | `sales_orders` (draft) | F05 produce stock, buyer master, produce SKU/price | F13 | F05, `sales_product_skus` |
| F13 | Buyer order review | `sales_orders` (submitted) | F12 draft, buyer terms/credit | F14 | F12 |
| F14 | Sales document | document snapshot | F13 order | — | F13 |
| F15 | Input catalogue & cart | cart (client state) | `input_products` (owned by F03), stock | F16 | F03 catalogue |
| F16 | Supplier PO checkout | `purchase_orders` | F15 cart, supplier/store masters, sequences | F17, F18, F24, F25 | F15, sequences |
| F17 | PO document | document snapshot | F16 PO | — | F16 |
| F18 | PO tracking | — | F16 POs, F19 receipts | — | F16 |
| F19 | Goods receipt | `goods_receipts`, **stock inward (input)** | F18 PO, stock service | F24, F25 | F16, stock service |
| F20 | Farmer catalogue & cart | cart (client state) | F15 catalogue, input stock | F21 | F19 catalogue/stock |
| F21 | Farmer review / issue | `farmer_purchases`, **stock outward (input)**, wallet debit | F20 cart, party ledger, stock service | F22 | F20, ledger + stock services |
| F22 | Farmer issue document | document snapshot | F21 purchase, balances | — | F21 |
| F23 | Supplier overview | — | existing BP/Supplier, F24/F25 aggregates | — | F25 ledger |
| F24 | Purchase history | — | F16 POs, F19 receipts, `input_products` | F23 | F16, F19 |
| F25 | Supplier ledger (incl. `supplier_invoices`) | `supplier_invoices`, supplier ledger rows | `party_ledger_entries`, F24 purchases | F23, F26, F27 | F24, ledger service |
| F26 | Supplier bank & payments | `supplier_payments`, bank verification columns | existing `business_partner_bank_accounts` | F25, F27 | existing BP bank module |
| F27 | Account statement | statement number/period | F25 ledger, F26 payments | — | F25, F26 |

**Observations**
- Every feature has exactly one owner or none (read-only views) — no shared write ownership remains.
- `supplier_invoices` has no standalone F-ID; it belongs to the payables layer implemented with F25. Recorded here to prevent a future "who owns invoices?" ambiguity.
- F15/F20 own only cart state (client), which is why their catalogue reads are pure.
- F05, F19, F21 are the only features that post stock; F05 and F21 also post money. All three must go through the shared services (A-01/A-02).

### 3.2 Sequencing conclusion (after the per-feature matrix above)

`P` → **F01** (produces stock + party ledger + sequences) → **F03** (input catalogue + input stock) → **F02** (needs produce stock) → **F04** (needs F03 catalogue + F01 ledger) → **F05** (needs F03 purchases + F01 ledger). F02 can run in parallel with F03 because they share only the platform layer.

---

## 4. Shared entity ownership

| Entity / table | Owner (single writer) | Readers | Notes |
|---|---|---|---|
| `business_partners`, `business_partner_roles`, `suppliers`, `buyers` | existing (Business Partners feature) | F02, F03, F05 | **no plan may create a second organisation table** |
| `business_partner_bank_accounts`, `business_partner_documents` | existing | F02, F05 | verification columns added by F05 (additive) |
| `farmers`, `farmer_surveys`, `farmer_bank_accounts` | existing (Farmers feature) | F01, F04 | read-only elsewhere |
| `stores`, `commodities`, `fpc_commodities` | existing | all | read-only elsewhere |
| `input_products`, `input_product_batches`, `input_product_suppliers` | **F03** | F04, F05 | one input catalogue for both flows (A-08) |
| `inventory_stock_ledger`, `inventory_stock_balances` | **posting services only** (F01 inward produce, F02 reserve/consume, F03 inward inputs, F04 outward inputs) | all | **one pair of tables, one posting service** (A-01, corrected) |
| `stock_reservations` | F02 | F04 (if the `Placed` stage is approved) | shared concept (A-21) |
| `party_ledger_entries`, `farmer_wallet_holds` | **`IPartyLedgerService` only** | F01, F04, F05 | **one ledger, `party_type` discriminator** (A-02, corrected) |
| `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines` | **F03** | F05 | F05 must not copy purchase rows |
| `supplier_invoices`, `supplier_payments` | **F05** | — | F03 has no invoice concept |
| `farmer_purchases`, `farmer_purchase_lines`, `farmer_payments` | **F04** | — | distinct from `supplier_payments` (opposite direction) |
| `sales_orders`, `sales_order_lines` | **F02** | — | — |
| `fpc_document_sequences` | shared service | all | one numbering service |
| `approval_history`, `audit_logs`, `idempotency_records` | existing | all | — |

**Rule established:** exactly one writer per table. Cross-flow reads are allowed; cross-flow writes happen only through the owner's service (e.g. F04 calls the stock service, never `UPDATE inventory_stock_balances` directly).

---

## 5. End-to-end business process

```
                 ┌──────────── produce ────────────┐
 Farmer ──produce──▶ F01 Produce Purchase ──approval──▶ + produce stock, + farmer credit
                                                             │
                                     F02 Buyer Buy ──reserve/consume──▶ – produce stock, buyer receivable
                 └─────────────────────────────────────────────┘

                 ┌──────────── inputs ─────────────┐
 Supplier ──PO──▶ F03 Order Stock ──goods receipt──▶ + input stock, supplier payable
                     │                                   │
                     │ catalogue+stock                   │ purchases/receipts
                     ▼                                   ▼
 Farmer ◀──issue── F04 Farmer Order Products      F05 Supplier Management
                     │  – input stock, – farmer wallet   │  invoices, payments, ledger, statement
                     └────────── party_ledger_entries ────┘  (one ledger, two parties)
                 └─────────────────────────────────────────────┘
```

**Coherence check.** Each flow has one direction, one stock effect and one money effect; nothing double-counts. The two loops are independent except through the shared ledger writer, stock pair and platform layer.

**Gaps (documented, not defects):** no dispatch/delivery confirmation (F02), no buyer payment receipt/receivables (excluded by Flow 02 §13), no supplier payment *UI* before F05 (F05 records it), no returns/credit notes in any flow, no farmer credit sales (F04 settled at issue). These are absences in the source document, not omissions in the plans — each plan states them explicitly.

---

## 6. Reference and numbering registry

| Reference | Meaning | Owner | Format | Status |
|---|---|---|---|---|
| `SUP-###`, `BUY-###` | partner role code | existing `FpcPartnerSequence` | `SUP-001` | verified (code) |
| `PUR-RCP-<FY>-<seq>` | produce purchase receipt (F01) | F01 | `PUR-RCP-2026-0025` | planned |
| `PO-<FY>-####` | **supplier purchase order** (F03) | F03 | `PO-2026-0005` | planned |
| `PUR-IN-<FY>-####` | **inward purchase / goods-receipt voucher** (F03 receipts, shown in F05) | F03 | `PUR-IN-2026-0009` | clarification (A-04) |
| `UAI/26-27/081` | **supplier's own invoice number** (external, stored) | F05 `supplier_invoices` | supplier-defined | confirmed from screens |
| `PAY-<FY>-####` | supplier payment | F05 | `PAY-2026-0071` | planned |
| `STMT-<CODE>-<FY>-<MMDD>` | supplier account statement | F05 | `STMT-SUP001-2026-1211` | planned |
| `SO-<FY>-####` | buyer sales order | F02 | `SO-2026-0001` | planned |
| farmer purchase / issue receipt | F04 (title contested) | F04 | TBC | open (OQ-F20-07) |

**Resolution of A-04:** `PO-` and `PUR-IN-` are **different documents**, not competing numbers for one document — the purchase order is the commitment, the inward voucher is the receipt. The supplier invoice number is external. `01`/F05 previously proposed `PUR-IN` as the *purchase* reference; the registry above now assigns it to the receipt and names the purchase `PO-`. **Requires business confirmation** (OQ-SD-04 remains open).

---

## 7. Status vocabulary registry

| Vocabulary | Values | Owner | Misuse risk |
|---|---|---|---|
| `ApprovalStatus` (existing) | `Draft`, `Submitted`, `Approved`, `Rejected`, `OnHold` | F01 (farmers reuse it) | F02/F03/F04/F05 must **not** reuse it for delivery/issue states |
| `PurchaseOrderStatus` | `PendingDelivery`, `PartiallyReceived`, `Received`, `Cancelled` | F03 | computed from receipts, never set manually |
| `SalesOrderStatus` | `Draft`, `Submitted`, `PendingDelivery`, `PartiallyDispatched`, `Dispatched`, `Cancelled` | F02 | no approval values |
| `FarmerPurchaseStatus` | `Draft`, `Issued`, `Cancelled` (+ `Placed` if two-stage approved) | F04 | must not say "Pending Delivery" (D-08) |
| `SupplierInvoiceStatus` | `Unpaid`, `PartiallyPaid`, `Paid` | F05 | derived from payments |
| `PaymentStatus` | `Pending`, `Recorded` / `Cleared` | F04, F05 | keep separate per domain |
| `InventoryMovementType` | `Inward`, `Outward`, `Reversal` | shared stock service | one enum for all four posting sources |

**Finding:** before this audit the four flow plans each implied their own stock enum (`InventoryEventType` in F03, `InventoryMovementType` in F01). Corrected to the single shared enum above (A-01).

---

## 8. Inconsistencies found

Status: **C** = confirmed and corrected · **R** = recommendation awaiting approval · **Q** = requires clarification.

| ID | Finding | Affected plans / exact location | Why it matters | Recommended correction | Status |
|---|---|---|---|---|---|
| A-01 | **Two stock ledgers and two balance tables for the same physical stock.** Produce side used `inventory_stock_ledger(commodity_id)` + `inventory_stock_balances`; input side used `inventory_events(input_product_id)` + `input_stock_balances` | `00` §5.2; F01 §13; F02 §16; F03 §16.2; F04 §17; F05 §17 | Four posting sources would each implement balance maths; stock could double-count or diverge per flow | **One pair**: `inventory_stock_ledger` + `inventory_stock_balances`, keyed by `stock_domain` (`Produce`/`Input`), `item_ref_id` (commodity or input product), optional `batch_id`; one posting service; `InventoryMovementType` shared | **C — renamed in F03/F04/F05 and `00`** |
| A-02 | **Two party ledgers**: `farmer_ledger_entries` and `supplier_ledger_entries`, with duplicate running-balance logic | F01 §13; F04 §16; F05 §17 | The same money concept implemented twice; F05's own text said "reuse `IPartyLedgerService`" while defining a second table | **One `party_ledger_entries`** with `party_type` (`Farmer`/`Supplier`) + `party_id`; one writer computes running balance | **C — renamed in F01/F04/F05** |
| A-03 | **Payment-method enum conflict**: F01 defined `PurchasePaymentMethod { FarmerWallet, Cash, BankTransfer }`; F04 defined `PaymentMethod { FarmerWallet, Cash, Upi, BankTransfer }` | F01 §11; F04 §13.2 | Two enums for one field; UPI unrepresentable in F01, bank transfer unrepresentable in F04 | **One `PaymentMethod`** with four members; each flow uses a subset | **C — renamed in F01** |
| A-04 | **Supplier purchase reference conflict**: F03 plans `PO-<FY>-####`; F05's screens show `PUR-IN-2026-0009` for the purchase | F03 §8.3; F05 §4.1, §8.3, OQ-SD-04 | Two numbers for one purchase, or one number for two documents | Registry §6: `PO-` = order, `PUR-IN-` = inward voucher, `UAI/…` = supplier invoice | **Q — business must confirm** |
| A-05 | `01` §3 claims `PaymentMethodSelector` is used by **F02**, which has no payment method at all | `01` §3 row `PaymentMethodSelector`; F02 §4 confirms "no payment method" | Component scope overstated; F04 (which does need it) was missing | Consumers corrected to **F01, F04** | **C** |
| A-06 | `01` §3 claims `ProductLineEditor` is used by **F12/F15/F20/F21**, but those flows use a composer/catalogue-cart, not an editable row grid | `01` §3 row `ProductLineEditor` | Points implementers at the wrong mechanism | Corrected to **F01** (editable grid) with `AddItemComposer` (F02/F15/F20) and `ProductCard`/`CartPanel` (F15/F20) listed separately | **C** |
| A-07 | **`01`'s canonical tables contradict its own addenda** — `ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel`, `ReadOnlyLineTable`, `LedgerTable`, `StatementDocument` exist only in §10–§12 | `01` §2/§3 vs §10–§12 | The "single source" for components was not single | Consolidated registry added as `01` §13; `03` is the authoritative matrix | **C** |
| A-08 | **Two "SKU" concepts with similar names**: `sales_product_skus` (produce, F02) and `input_products` (inputs, F03/F04) | F02 §16; F03 §16.2 | Future risk of merging or duplicating the product master | Keep both, document the boundary (produce commodity/grade vs input product/pack), and add a cross-reference note | **R** |
| A-09 | **`inventory_stock_ledger` in `00` §5.2 was commodity-only** (`commodity_id`) yet F03/F05 also use it for inputs | `00` §5.2 | The "shared" table could not hold input stock | Columns generalised to `stock_domain` + `item_ref_id`; `commodity_id`/`input_product_id` become nullable convenience FKs | **C** |
| A-10 | **Wallet vs account balance vs available credit undefined**, and F04's screens show three different figures | F01 §5, §13; F04 OQ-F20-02 | Financial screens can display contradictory balances | Define `accountBalance` (posted net), `walletAvailable` (net − holds), `outstanding`; return all three explicitly with `BalanceSourceNote` | **Q** |
| A-11 | **Document-type registry missing**: every flow emits a document titled "PURCHASE ORDER" | F01 §4.3, F03 §5, F04 D-07 | A farmer sale shown as a purchase order; buyers see procurement wording | Document-type registry: `PurchaseReceipt`, `SupplierPurchaseOrder`, `SalesOrder`, `FarmerIssueReceipt`, `AccountStatement` | **Q — F04 OQ-F20-07, F03 OQ-S06** |
| A-12 | **F04's stage model is unresolved** ("Pending Delivery" vs "charged on issue") | F04 §4.4 D-08, OQ-F20-08 | Stock and money could move at different times, or money without stock | Single atomic issue (default) or explicit `Placed`→`Issued`; must be decided before implementation | **Q** |
| A-13 | **F02's stock timing is unresolved** (§8.1 of Flow 02 does not establish reservation) | F02 OQ/BQ-05; F02 §16 `stock_reservations` | Produce could be sold twice | Reservation on submit, consumption on dispatch; `stock_reservations` shared with F04 if needed | **Q** |
| A-14 | **Flow numbering in the source document contradicts itself** (Flow 04 §10 renumbers all flows) | doc 00 preamble; all plans | Mis-numbered references across documents | Plans consistently use document **section order**; recorded in `00` preamble and each plan header | **C (documented)** |
| A-15 | **Folder name vs flow name**: Flow 05 plan lives in `features/supplier-details/` but scopes all five Supplier Management screens | F05 header, §1 | Future readers may think only screen 1 is covered | Header note added in F05 (already present); registry entry in `04` | **C (documented)** |
| A-16 | **Permission naming is inconsistent** across plans (`procurement.purchase:*`, `farmerSale:*`, `supplierFinance:*`, `Permissions.Supplier.View`) | F01 §15, F03 §18, F04 §18, F05 §18 | Inconsistent seeds, docs and audit trails | Convention `<module>.<resource>:<action>`, mapping to existing `Permissions.*` constants where they exist | **R** |
| A-17 | **F05 aggregates purchases that F03 owns**, but F03's plan had no invoice concept for F05 to post | F03 §11–§13; F05 §14, OQ-SD-03 | F05 cannot produce a ledger without a credit source | F03 stays order/receipt only; F05 owns invoices, linked to the purchase reference | **C (documented)** |
| A-18 | **F04 is blocked on F03**, yet F04's plan reads as independently buildable | F04 §19; F03 §24 | Building F04 first would force a second catalogue and stock model | Sequencing in `00` §7 and §3.2 here; F04 G0 gate already asserts prerequisites | **C (documented)** |
| A-19 | **F05 invoices reference `UAI/26-27/*` while procurement uses `PUR-IN-*`** with no link | F05 §8.3 D-07 | Statement cannot be traced to a purchase | Invoice stores both `invoice_number` and `purchase_order_id`/`purchase_reference` | **C** |
| A-20 | **`Supplier` has no opening-balance field**, yet the ledger requires an opening balance | F05 §17, OQ-SD-15 | Opening balance would be invented per screen | Ledger `Opening` entry per FY (recommended) | **Q** |
| A-21 | **`stock_reservations` is F02-only** although F04's `Placed` option needs the same concept | F02 §16; F04 OQ-F20-08 | Two reservation mechanisms if F04 chooses two-stage | Share the table; `reference_type` distinguishes SO vs farmer order | **R** |
| A-22 | **No plan owns buyer receivables or farmer credit sales** (correctly, per the document) | F02 §2 out-of-scope; F04 OQ-F20-03 | Readers may assume the platform tracks all money | Explicitly recorded as out-of-scope in `00` §2 and per-plan scope sections | **C (documented)** |
| A-23 | **Backend mobile validation accepts 10–16 chars**, contradicting the 10-digit rule every partner-facing screen assumes | `CommonPartnerInputDto`; F05 §7 V-04; F23 screen warning | An 11-digit landline passes as a mobile | Tighten to exactly 10 digits starting 6–9; frontend already correct | **R — code change, not applied** |
| A-24 | **Checklist depth varies widely** (178 vs 76 items) with no stated minimum | all 5 checklists | Some flows may pass review with less verification | Minimum gate set per checklist (decisions, shared components, DB+RLS, service, API, FE, validation, security, tests, deployment) — all five already contain these groups | **C (verified)** |

**Totals:** 24 findings — **14 confirmed & corrected** (A-01, 02, 03, 05, 06, 07, 09, 14, 15, 17, 18, 19, 22, 24), **4 recommendations requiring approval** (A-08, 16, 21, 23), **6 requiring clarification** (A-04, 10, 11, 12, 13, 20).

---

## 9. Corrections applied to the documentation

| # | Correction | Files touched |
|---|---|---|
| 1 | `inventory_events` → `inventory_stock_ledger` | F03 plan + checklist, F04 plan + checklist, F05 plan, `00` §5.2 |
| 2 | `input_stock_balances` → `inventory_stock_balances` | F03, F04, F05, `00` |
| 3 | `farmer_ledger_entries` → `party_ledger_entries` | F01 plan + checklist, F04 plan + checklist, `00` |
| 4 | `supplier_ledger_entries` → `party_ledger_entries` | F05 plan + checklist, `00` |
| 5 | `PurchasePaymentMethod` → `PaymentMethod` (4 members) | F01 plan |
| 6 | `PaymentMethodSelector` consumers corrected | `01` §3 |
| 7 | `ProductLineEditor` consumers corrected; composer/cart separated | `01` §3 |
| 8 | Consolidated component registry added | `01` §13, `03` |
| 9 | Shared-DB table generalised for both stock domains | `00` §5.2 |
| 10 | Reference/status/permission registries added | `02` §6–§7, `00` §14 |
| 11 | Audit summary + readiness added | `00` §14, `04` |
| 12 | Per-plan correction notes added | F01, F03, F04, F05 plans (and 3 checklists) |

**Not changed:** any feature requirement, business rule, acceptance criterion or open question. No requirement was removed to force reuse.

---

## 10. Architectural risks requiring approval

| # | Risk | Impact | What is needed |
|---|---|---|---|
| R-A | One stock table serving two domains (`Produce`, `Input`) with different units and batching | If units/valuation diverge later, a shared row could be wrong | Approve the merged model, or approve two tables *with a shared posting service* as the alternative |
| R-B | One `party_ledger_entries` for farmers and suppliers | Party-specific reporting quirks (holds, credit terms) | Approve the discriminator design; `farmer_wallet_holds` stays farmer-only |
| R-C | 89 feature-level open questions remain unanswered | Implementation would encode guesses | Decide the ~12 blocking ones listed in `04` §8 before coding |
| R-D | Three document types share one print shell but need distinct titles/numbering | Branding/legal correctness of documents | Approve the document-type registry (A-11) |
| R-E | Two "SKU" models (produce vs input) | Future merge pressure | Approve keeping them separate (A-08) |
