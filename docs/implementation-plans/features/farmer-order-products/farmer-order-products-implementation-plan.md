# Farmer Order Products — Implementation Plan (Flow 04)

**Feature ID:** F20–F22
**Status:** In progress — backend domain, contracts, EF configurations and DbSets created. Service, controller, permissions wiring, migration, tests and the frontend are not done. No build or migration has been run yet. See the v6 addendum below for the recorded decisions.
**Sources:** `Feature Documentation.docx` — Flow 04 "Farmer Order Products – Farmer Purchases Products from FPC" (§1–§12, three screens); the document's transcription of the three reference screens; source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`.
**Companions:** `00-overall-feature-architecture.md` (§12 addendum), `01-reusable-forms-and-components.md` (§11 addendum), `03-cross-feature-reusable-components-matrix.md`, `farmer-order-products-checklist.md`.

> **Audit correction (v5).** Wallet postings go to the shared `party_ledger_entries` (`party_type = Farmer`) and stock movements to the shared `inventory_stock_ledger` / `inventory_stock_balances` (`stock_domain = Input`), replacing the earlier `farmer_ledger_entries` / `inventory_events` / `input_stock_balances` names. `PaymentMethod` is the shared four-member enum. No requirement or rule changed.

---

## v6 addendum — decisions recorded during implementation

This addendum is authoritative where it differs from the earlier sections. Earlier sections are kept as the original analysis.

### Resolved decisions (OQ-F20-01…16)

| OQ | Resolution |
|---|---|
| OQ-F20-01 | Farmer is selected on the review screen inside `Issue details`. |
| OQ-F20-02 | One ledger. `accountBalance` = posted net. `walletAvailable` = posted net − active holds. Values come from the existing `GET /api/v1/farmer-finance/farmers/{farmerId}/balance` endpoint. |
| OQ-F20-03 | Always settled at issue. No farmer receivables. |
| OQ-F20-04 | The farmer catalogue shows no supplier identity. Price = preferred supplier link price, else the lowest positive active `InputProductSupplier.UnitPrice`. Margin / selling-price policy is still open. |
| OQ-F20-05 | `MemberCode` is shown and snapshotted. |
| OQ-F20-06 | Backend accepts decimals rounded to 3 places. UI keeps the existing integer `QuantityStepper`. Fractional entry stays open. |
| OQ-F20-07 | Document title defaults to `FARMER ISSUE RECEIPT`. |
| OQ-F20-08 | Single atomic issue. Submit creates the purchase, payment, wallet debit (when applicable), outward stock, numbers and audit together. |
| OQ-F20-09 | UPI is a manually recorded reference and is required when the method is `Upi`. Cash reference is optional / none. |
| OQ-F20-10 | No farmer credit. |
| OQ-F20-11 | Reuse `ICommodityTaxService` and `TaxCalculationHelper`. Origin = FPC; destination = issuing store with FPC fallback. Unconfigured tax falls back to 0% with a warning. |
| OQ-F20-12 | One transaction number and one receipt number, both unique. No third reference. |
| OQ-F20-13 | Navigation: under the existing **Business Operations** group, route `/fpc/procurement/farmer-orders`. |
| OQ-F20-14 | Cancellation is not built. |
| OQ-F20-15 | Build a history list. |
| OQ-F20-16 | Store attendant = the logged-in operator (audit user). |

### Other decisions

- **Status enum:** `FarmerPurchaseStatus { Issued, Cancelled }`. `Draft` and `Placed` are not used.
- **Payment method:** reuse the shared `PaymentMethod` enum. The farmer flow allows `FarmerWallet`, `Cash` and `Upi` only.
- **Reused services:** `IStockPostingService`, `IPartyLedgerService`, `INumberSequenceService`, `ICommodityTaxService`, `IFarmerEligibilityPolicy`, `AmountInWords`, `TaxCalculationHelper`, `InputStockAllocationHelper.AcquireSortedProductLocksAsync`.
- **Availability:** sum of active FPC store on-hand quantity from `InventoryStockBalances` (`StockDomain.Input`, matching product unit). Quote and submit check store-specific on-hand.
- **Wallet lock:** acquire the ledger advisory lock and the withdrawal lock `hashtextextended('farmer-wallet:{fpcId:N}:{farmerId:N}', 0)` before the balance check and posting.
- **Numbering:** transaction prefix `FI`, doc type `FARMER_PURCHASE`; receipt prefix `FIR`, doc type `FARMER_PURCHASE_RECEIPT`; FY via `FinancialYearHelper`.
- **Ledger references:** `party_ledger_entries.reference_type = 'FARMER_PURCHASE'`, entry type `Debit`. `inventory_stock_ledger.reference_type = 'FARMER_PURCHASE'`, outward movement.
- **Payment row:** one per purchase. Reference = transaction number for wallet, trimmed UPI reference for UPI, null for cash. Wallet snapshot stores opening, debit and closing (closing = opening − debit).
- **Default payment method:** `Cash`.
- **Idempotency:** the client key is regenerated when the cart, farmer, store, payment method or remarks change. An unchanged retry replays the same key.
- **Permissions:** `farmer_sale:view` and `farmer_sale:create`. `FpcAdmin` gets both. `TsfAdmin` gets view only. `farmer_sale:create` is added to `IsFpcAdminOnlyPermission`.
- **Endpoints (6):** `GET /api/v1/farmer-purchases/catalogue`, `POST /quote`, `POST /` (create), `GET /` (list), `GET /{id}`, `GET /{id}/document`. This replaces the 9-endpoint table in §14.
- **Document download:** browser print and Save-as-PDF on the client. No server PDF endpoint.
- **New tables:** only `farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`.

### Current work state

Done — backend only:
- `src/Fpc.Domain/Enums/FarmerPurchaseEnums.cs`
- `src/Fpc.Domain/Entities/FarmerPurchaseEntities.cs`
- `src/Fpc.Application/Features/FarmerPurchases/FarmerPurchaseContracts.cs`
- `src/Fpc.Infrastructure/Persistence/Configurations/FarmerPurchaseConfigurations.cs`
- `DbSet`s added to `IFpcDbContext` and `FpcDbContext`

Not done:
- Backend: `FarmerPurchaseService`, `FarmerPurchasesController`, permissions wiring, DI registration, migration + RLS, tests, `AuthorizationIntentAuditTests` counts (expected 215 endpoints / 193 permissions after the 6 new endpoints).
- Frontend: not started. Planned folders are `src/features/farmer-purchases/**`, pages under `src/roles/fpc-admin/features/farmer-purchases/pages/`, routes at `/fpc/procurement/farmer-orders` with `PermissionGuard`, shared `WalletDeltaCards` and `BalanceSourceNote`, plus the additive edits listed in §23.
- Build, migration generation and tests have not been run.

> **Reference-image limitation.** The three Flow 04 screenshots were **not attached to this task**. Everything in §4 comes from the document's own screen-by-screen transcription (§3.1–§5.7) and its §9 discrepancy list. Nothing here claims a visual check of those images; anything the document marked "not visible" is repeated as unknown rather than guessed.

**Document numbering conflict (restated).** Flow 04 §10 renumbers the flows (Flow 02 = Farmer Order Products…). This plan keeps the **section order** used by every other document in this folder: Flow 01 Produce Purchase, Flow 02 Buyer Buy Commodity, Flow 03 Order Stock from Supplier, **Flow 04 Farmer Order Products**. The tab label in the reference reads `02 Farmer Order Products`, which is that conflicting numbering.

---

## 1. Feature overview and business objective

**What it does.** An FPC operator (or the farmer himself, at the counter) browses the FPC's agricultural **input** catalogue, adds products to a cart, then reviews the purchase against a **specific farmer account** and an **issuing store**, chooses how the farmer pays (`Take from Wallet` / `Cash` / `UPI`), and submits. Submitting creates a farmer purchase transaction, debits the farmer's account/wallet (when wallet is used), issues the products **out of that store's stock**, and produces a printable issue document.

**Direction:** FPC → Farmer. This is an **outward issue + farmer debit**, not procurement. It is the exact mirror of Flow 03 (Supplier → FPC, inward receipt + supplier payable) and a different transaction from Flow 01 (Farmer → FPC, produce in + farmer credit).

**Business objective.** Let the FPC sell inputs to its registered farmers on credit or for cash/UPI at the counter, with one auditable document that proves what was issued, from which store, at what price and how it was paid — while guaranteeing that store stock and the farmer's balance move together, exactly once.

**The one rule that must not be blurred (doc §9.8).** The review screen says *"the farmer account will be charged when the issue is confirmed"*; the confirmation document says *"status Pending Delivery … inventory will be updated upon goods receipt"*. These describe **two different stages**. This plan recommends a single atomic **issue** transaction (§8.1, OQ-F20-08) so a farmer is never debited while the stock issue is pending, and never receives stock without being charged.

**Primary role:** `FpcAdmin` (the reference's `Store Attendant: FPC Admin / Manager` is a role label, not a user).

---

## 2. Requirements extracted from Feature 04 of the document

### 2.1 Business operation (§1 of the flow)

| Requirement | Source |
|---|---|
| Module context: `Farmer management / Produce purchases`; three workflow tabs — `Purchase from Farmer`, `Farmer Order Products` (active), `Buyer Buy Commodity` | §3.1 |
| Farmers purchase seeds, fertiliser, pesticides, equipment and other input products **directly from their registered FPC** | §1 |
| FPC maintains the input catalogue; the farmer selects products; products are added to a cart; the FPC prepares the issue against the farmer's account | §1 |
| Products are issued **from an FPC store**; the farmer is charged; payment is recorded; a purchase/issue document is generated; the transaction and financial balance are recorded | §1 |
| This is an **outward stock issue and farmer debit**, explicitly *not* supplier procurement | §1 |

### 2.2 Screen 01 — Product Catalogue & Cart (§3)

| Requirement | Source |
|---|---|
| `Product Catalogue & Cart` tab; `12 Products Available in Master Catalogue` | §3.2 |
| Search placeholder `Search seed, fertiliser, pesticide, equipment...`; search by product name; list updates; **cart selections preserved while searching** | §3.3 |
| Category filters: All, Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming inputs; switching preserves cart items and shows the active category | §3.4 |
| Product card: category badge, available quantity, name, description/packaging, supplier name where shown, batch, expiry where applicable, unit price, GST %, quantity selector, `Add` | §3.5 |
| Quantity `− n +`: increase, decrease, never negative, add to cart, update the cart amount, **validate against available stock** | §3.6 |
| Cart panel `Your Order Cart`: product, price, GST, quantity, amount; totals (total items `1 line (3 units)`, subtotal, applicable GST, grand total) | §3.7 |
| `Clear all`: remove all products, reset cart quantities, reset totals | §3.7 |
| `Proceed to Checkout`: validate the cart, transfer products with quantities, product details and prices preserved | §3.7 |
| Fractional quantities: **the screenshot does not establish whether they are permitted** | §3.6 |

### 2.3 Screen 02 — Review Purchase (§4)

| Requirement | Source |
|---|---|
| Header `Store management / Rejected Stock`; page heading `STORE MANAGEMENT — Review Purchase`; description "Confirm issued quantities, issuing store and the amount to debit"; `Submit order` at top-right | §4 |
| **Issue details** card: `Farmer account` (`Ravi Kumar · F-001`), `Issue location` (`Jajpur Central · STR-001`), `Available before issue` (`₹18,000`) | §4.1 |
| Farmer must be loaded from existing farmer records, associated by ID, and its **available account balance** displayed from an authoritative source (not frontend state) | §4.1 |
| Issue location must be an eligible FPC store; **stock must be deducted from that store** | §4.1 |
| **Items to issue** table, 7 columns: Product, SKU, Grade/category, Quantity, Unit rate, Amount, **Line status** | §4.2 |
| Example rows: DAP fertilizer `INP-001` Fertilizer 3 bags @ ₹500 = ₹1,500; Paddy seed `INP-002` Seed 2 packs @ ₹250 = ₹500; Neem pesticide `INP-003` Pesticide 1 bottle @ ₹100 = ₹100; all `Ready to issue` | §4.2 |
| **No product-level quantity editing** on the review screen | §4.2 |
| **Debit on issue** card: ₹2,100 — "The farmer account will be charged when the issue is confirmed" | §4.3 |
| **Payment method** card: "The payment is recorded or credited when the purchase is approved"; `Available on Wallet ₹8,000`; options `Take from Wallet`, `Cash`, `UPI` | §4.4 |
| Wallet option must use the available wallet balance, deduct the amount, record a wallet debit, update the closing balance, link the debit to the purchase; **partial wallet payment is not established** | §4.4 |
| Cash option must record the collection, associate it with the purchase, preserve the reference; cash-register handling not shown | §4.4 |
| UPI option must record the payment, associate it, capture a reference where available; live gateway vs manual recording not established | §4.4 |
| `Submit order` must validate farmer, store, lines, stock, total, payment method and wallet balance; then submit, record the debit, update store inventory, generate the document, show confirmation | §4.5 |

### 2.4 Screen 03 — Purchase Confirmation (§5)

| Requirement | Source |
|---|---|
| Success modal `Purchase Order Created Successfully` with "…created with status Pending Delivery. Inventory will be updated upon goods receipt." | §5 |
| Document header: FPC logo, legal name, registered office, CIN, GSTIN, PAN, email, phone; title `PURCHASE ORDER`; number `PO-2026-0005`; date `11 Dec 2026`; status `Pending Delivery` | §5.1 |
| **FPC Store & Sale Details**: Store Location `Main FPC Store & Agro Centre (Keonjhar)`, Receipt Number `SAL-IN-RCP-2026-0003`, Order/Voucher `SAL-IN-2026-0003`, Date & Time `14 Dec 2026, 09:55`, Store Attendant `FPC Admin / Manager` | §5.2 |
| **Farmer / Member Details**: Ravi Kumar, `F-001`, mobile `9700000000`, `Green Valley, Keonjhar Sadar`, `Keonjhar, Odisha`; plus an unlabelled `18 Dec 2026` whose meaning is unknown | §5.3 |
| Product table columns: SL, Product Description, Category, Quantity, Unit Rate, GST %, GST Amt, Total (₹); row: Paddy seed MTU-1010 / Per kg / Seeds / 3 kg / ₹52 / 0% / ₹0 / ₹156 | §5.4 |
| Financial summary + amount in words + `Remarks / Instructions` ("Delivery at specified warehouse unloading dock with test certification."); remarks' origin not established | §5.5 |
| **Farmer wallet transaction summary**: Opening Balance ₹9,196, Purchase Amount ₹52, Wallet Debit −₹156, Closing Balance ₹9,046 | §5.6 |
| Actions: `Download File`, `Print Purchase Order`, `Close`; downloaded/printed document must match the saved transaction | §5.7 |

### 2.5 Business logic (§6)

Farmer association (ID, name, mobile, account/wallet, FPC, transaction reference) · store association (ID, name, location, available stock, attendant) · product/stock/rate/GST validation before confirming, and **never issue more than the store has** · line amount = qty × rate; subtotal = Σ line amounts; grand total consistent across cart, review and document · wallet: validate available balance, **prevent unauthorized overdrawing**, record the debit, link it, preserve opening and closing, **prevent duplicate debit on repeated submission** · cash and UPI recording · **outward stock movement** on issue, timing to be confirmed.

### 2.6 Conceptual entities (§7) and acceptance criteria (§8)

The document proposes Farmer, Farmer Account, Farmer Wallet, Product, Product Category, Product Batch, Store, Store Inventory, Farmer Cart, **Farmer Purchase**, Farmer Purchase Item, Farmer Payment, Wallet Transaction, Stock Movement, Sales/Issue Receipt, with field lists for the header (`FarmerPurchaseId, FpcId, FarmerId, StoreId, TransactionNumber, ReceiptNumber, TransactionDate, Subtotal, GstAmount, GrandTotal, PaymentMethod, PaymentStatus, TransactionStatus, CreatedBy, CreatedAt`), items (`ProductId, ProductNameSnapshot, SKU, CategoryId, BatchId, Quantity, Unit, UnitRate, GstPercentage, GstAmount, LineTotal`), wallet transaction (`TransactionType, OpeningBalance, DebitAmount, ClosingBalance, TransactionReference, TransactionDate`) and stock movement (`StoreId, ProductId, BatchId, ReferenceTransactionId, MovementType, Quantity, Unit, TransactionDate`). These are explicitly **conceptual, not verified tables** (§7).

Its §8 lists **27 acceptance criteria** (catalogue → search → filters → product info → quantity → cart → cart calculation → clear cart → farmer identification → store selection → stock validation → product review → line calculation → debit calculation → wallet/cash/UPI → wallet validation → submission → wallet ledger → inventory deduction → receipt generation → document details → download → print → history → duplicate prevention). All 27 are carried into §25 here.

### 2.7 Final scope (§12)

Catalogue & discovery · category filter & search · quantity selection · cart · farmer identification · issuing-store selection · availability validation · review · amount + GST · wallet validation · Wallet/Cash/UPI · transaction creation · wallet debit recording · store outward movement · receipt generation · download/print · reference management · purchase & issue history.

**Business rule stated by the document (§12, verbatim intent):** a farmer purchase must be associated with the farmer, issuing store, products and payment method, and the farmer's financial account and store inventory must be updated consistently with the actual payment and physical issue.

---

## 3. Detailed user workflow

```
[Farmer Order Products — catalogue]
  operator identifies the buyer farmer        ← NOT shown in the three screens (gap G-01)
  browse / search / filter category           (cart preserved)
  per product: availability, batch, expiry, price, GST, − n + , Add
  cart: lines, totals, Clear all
  → Proceed to Checkout  (≥1 item, quantity ≤ available)

[Review Purchase]
  Issue details:    Farmer account (Ravi Kumar · F-001) · Issue location (STR-001) · Available before issue
  Items to issue:   Product · SKU · Grade/category · Quantity · Unit rate · Amount · Line status
  Debit on issue:   ₹2,100  ("charged when the issue is confirmed")
  Payment method:   ( ) Take from Wallet (₹8,000 available)  ( ) Cash  ( ) UPI
  → Submit order  → validate farmer, store, lines, stock, total, payment method, wallet balance
                  → create transaction + lines  (atomic, idempotent)
                  → wallet debit / cash / UPI payment record
                  → outward stock movement from the issuing store
                  → issue document generated

[Confirmation]
  success banner + document (title contested: "PURCHASE ORDER" vs issue receipt)
  wallet cards: opening · purchase amount · debit · closing
  Download / Print / Close

[History]  (not shown in the three screens — §12 requires it)
```

**Stage ambiguity to resolve before build (doc §9.8).** Either
**(A) single-stage issue** — submit = issue + debit + stock decrease, status `Issued`; or
**(B) two-stage** — submit = `Placed` (stock reserved, no debit) → later *issue* action debits and reduces stock.
This plan's default is **(A)** with an optional reservation field, because the review screen's own copy ("charged when the issue is confirmed") describes one action, and (B) requires an issue screen that the document never shows.

---

## 4. Screen and section breakdown

> Source: the document's §3–§5 transcription. Images were not supplied for this task.

### 4.1 Screen 01 — Product Catalogue & Cart

| Region | Content |
|---|---|
| Tab strip | `Purchase from Farmer` · **`Farmer Order Products` (active, labelled `02`)** · `Buyer Buy Commodity` |
| Catalogue tab | `Product Catalogue & Cart`; caption `12 Products Available in Master Catalogue` |
| Search | placeholder `Search seed, fertiliser, pesticide, equipment...` |
| Filters | `All`, `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `Farming inputs` |
| Product card | category badge; `available` quantity; product name; description/packaging; supplier name where shown; batch; expiry where applicable; unit price; GST %; `− n +`; `Add` |
| Catalogue rows | Paddy seed MTU-1010 (Seeds, 776 kg, ₹52/kg, 0%); DAP fertiliser (Fertiliser, 219 bags, ₹1,350/bag, 5%); Urea (Fertiliser, 401 bags, ₹267/bag, 5%); Vermicompost (Fertiliser, 258 bags, ₹350/bag, 5%); Neem pesticide (Pesticide, 140 litres, ₹420/litre, 18%); Maize hybrid seed (Seeds, 59 kg, ₹310/kg, 0%); Knapsack Sprayer 16L (Equipment, 45 units, ₹1,850/unit, 12%); Hand Weeder / Cono Weeder (Tools, 60 units, ₹750/unit, 0%); Tarpaulin Sheet 24 × 18 ft (Farming inputs, 80 nos, ₹1,200/nos, 18%). Three further cards are partially visible and **must not be invented**. |
| Cart panel | `Your Order Cart`: Paddy seed MTU-1010 · ₹52/kg · GST 0% · qty 3 · ₹156; totals `1 line (3 units)`, subtotal ₹156, applicable GST ₹0, grand total ₹156; `Clear all`; `Proceed to Checkout` |

**Observation for the implementation (not a document requirement):** this catalogue is **byte-for-byte the Flow 03 supplier catalogue** — same 9 products, same prices, same GST %, same availability numbers. §2.1 of the document says the FPC *maintains* this catalogue, so the two flows must share one product table (see §16); but a farmer-facing catalogue showing the FPC's **supplier name** and its **purchase price** is a commercial exposure (D-10 below).

### 4.2 Screen 02 — Review Purchase

| Region | Content |
|---|---|
| Header | breadcrumb `Store management / Rejected Stock`; heading `STORE MANAGEMENT — Review Purchase`; description "Confirm issued quantities, issuing store and the amount to debit"; `Submit order` |
| `Issue details` | `Farmer account` Ravi Kumar · F-001; `Issue location` Jajpur Central · STR-001; `Available before issue` ₹18,000 |
| `Items to issue` | 7 columns; DAP fertilizer INP-001 / Fertilizer / 3 bags / ₹500/bag / ₹1,500 / Ready to issue; Paddy seed INP-002 / Seed / 2 packs / ₹250/pack / ₹500 / Ready to issue; Neem pesticide INP-003 / Pesticide / 1 bottle / ₹100/bottle / ₹100 / Ready to issue |
| `Debit on issue` | ₹2,100 with the "charged when the issue is confirmed" caption |
| `Payment method` | `Available on Wallet ₹8,000`; `Take from Wallet`, `Cash`, `UPI` |

Not shown, therefore unknown: how the farmer is selected on this screen, quantity editing (explicitly absent per §4.2), batch selection, remarks, delivery/schedule fields, partial wallet payment, UPI reference input.

### 4.3 Screen 03 — Confirmation document

Header block · `FPC Store & Sale Details` · `Farmer / Member Details` · product table · financial summary + words + remarks · **four wallet cards** · `Download File` / `Print Purchase Order` / `Close`.

### 4.4 Discrepancies (document-report §9 plus additions from this analysis)

| # | Discrepancy | Evidence | Consequence |
|---|---|---|---|
| D-01 | **Different transactions across screens** — Screen 01: Paddy seed ₹156; Screen 02: DAP + Paddy + Neem = ₹2,100; Screen 03: Paddy seed ₹156 | §9.1 | The three screens are **not** one continuous transaction; they cannot be used as a single worked example |
| D-02 | **Three different balance figures** — ₹18,000 (`Available before issue`), ₹8,000 (`Available on Wallet`), ₹9,196 (opening balance) | §9.2 | Account balance, wallet balance and available credit are used interchangeably; must be defined and labelled |
| D-03 | **Wallet arithmetic is wrong** — 9,196 − 156 = 9,040, displayed closing 9,046 (off by ₹6) | §9.3 | A financial-calculation defect; balances must be server-computed |
| D-04 | `Purchase Amount ₹52` is the **unit rate**, not the purchase amount (₹156) | §9.4 | Card must show the transaction amount or be renamed `Unit rate` |
| D-05 | Farmer mobile differs — `7000000000` vs `9700000000` for the same Ravi Kumar / F-001 | §9.5 | Must read from the authoritative farmer record |
| D-06 | Issuing store differs — `Jajpur Central · STR-001` vs `Main FPC Store & Agro Centre (Keonjhar)` | §9.6 | Store must be consistent between review and document |
| D-07 | **Wrong document type/terminology** — "Purchase Order Created Successfully", "PURCHASE ORDER", `PO-2026-0005` for a farmer buying from the FPC | §9.7 | Recommendation: farmer issue receipt / sales invoice; never reuse the supplier PO document |
| D-08 | **Status contradicts the action** — `Pending Delivery` + "inventory will be updated upon goods receipt" vs "charged when the issue is confirmed" | §9.8 | Stage model must be decided (OQ-F20-08) |
| D-09 | **Unexplained references** — `PO-2026-0005`, `SAL-IN-RCP-2026-0003`, `SAL-IN-2026-0003` | §9.9 | Each needs one meaning; `SAL-IN` ("sales-inward"?) is self-contradictory for an outward issue |
| D-10 | **Supplier identity and purchase price exposed to the buyer farmer** — the farmer-facing cards show the FPC's supplier (`Utkal Agro Inputs Pvt Ltd`) and the same prices the FPC pays that supplier | §3.5 vs Flow 03 §3.3 | Zero-margin pricing implies a copy-paste catalogue; decide what a farmer may see (OQ-F20-04) |
| D-11 | **Three dates, only two labelled** — PO date `11 Dec 2026`, document date & time `14 Dec 2026, 09:55`, unlabelled `18 Dec 2026` | §5.1–§5.3 | The unlabelled date must not be rendered until identified |
| D-12 | `Store Attendant: FPC Admin / Manager` is a **role name**, not a person | §5.2 | Capture the acting user, not a label |
| D-13 | Screen 02's products (`INP-001…003`, bags/packs/bottle) do not exist in Screen 01's catalogue (kg/litre/unit/nos) | §4.2 vs §3.5 | SKU scheme and unit model must be defined once (OQ-F20-05) |
| D-14 | Breadcrumb `Farmer management / Produce purchases` / `Store management / Rejected Stock` for a farmer input purchase | §3.1, §4 | Demo chrome; navigation placement is ours to choose inside the existing shell (OQ-F20-13) |
| D-15 | Tab numbered `02 Farmer Order Products` while the document's §10 calls it Flow 02 and Flow 03 is "Order Stock from Supplier" | §3.1, §10 | Numbering conflict; this plan keeps section order |

---

## 5. Field-by-field specifications

`Req` = required. Client rules shown; the server enforces them authoritatively. "—" = not in the document, not assumed.

### 5.1 Catalogue & cart (F20)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Search text | text input with icon | No | trimmed, debounced, matches product name; cart untouched | catalogue query | `Input` + `useDebouncedValue` |
| Category filter | filter pills (single) | No | one of All/Seeds/Fertiliser/Pesticide/Equipment/Tools/Farming inputs | static enum | `FilterPills` |
| Category badge | read-only badge | — | from product | `input_products.category` | `Badge` |
| Available quantity | read-only label | — | must name its source; shown with unit | stock read model | `StockAvailabilityLabel` |
| Product name | read-only | — | from catalogue | `input_products` | `ProductCard` |
| Description / packaging | read-only | — | e.g. `Per kg`, `50 kg bag` | `input_products.pack_description` | `ProductCard` |
| Supplier name | read-only | — | **visibility policy required (OQ-F20-04)** | product-supplier link | `ProductCard` |
| Batch / expiry | read-only | — | `N/A` allowed | `input_product_batches` | `ProductCard` |
| Unit price | read-only | — | > 0; **retail vs purchase price policy required** | price model | `MoneyValue` |
| GST % | read-only chip | — | 0/5/12/18 per tax config | tax config | `Badge` |
| Quantity stepper | numeric stepper | Yes to add | integer ≥ 0; > 0 to add; ≤ available; fractional policy per OQ-F20-06 | user input | `QuantityStepper` |
| `Add` / in-cart indicator | action / status | — | disabled at 0 or out of stock | derived | `Button` / `Badge` |
| Cart line | read-only + stepper | — | qty editable; amount = qty × price | cart state | `CartPanel` |
| Cart totals (items, subtotal, GST, grand total) | read-only | — | recomputed on every change; grand = subtotal + GST | computed | `TotalsCard` |
| `Clear all` | action | — | empties cart, resets catalogue quantities and totals | — | `Button` |
| `Proceed to Checkout` | action | Yes (≥1 line) | disabled when empty | — | `Button` |
| Farmer (buyer) | searchable select | **Yes** | active + `Approved` farmer of the FPC. **Placement unspecified — the three screens never show it** | `GET /farmers` | `EntitySelect` + `FarmerSummaryCard` |

### 5.2 Review Purchase (F21)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Farmer account | entity select (or read-only carry-over) | **Yes** | `Approved` + active; belongs to the tenant | farmer record | `EntitySelect` / `FarmerSummaryCard` |
| Issue location | entity select | **Yes** | active FPC `Store`; stock exists for the lines | `GET /stores` | `EntitySelect` + `StoreSelectCard` |
| Available before issue | read-only money | — | authoritative balance; label must state which balance | `GET /farmers/{id}/wallet` | `MoneyValue` + `BalanceSourceNote` |
| Items: product | read-only | — | mirrors the cart | cart/quote | `ReadOnlyLineTable` |
| Items: SKU | read-only | — | `input_products.sku` (format TBD, D-13) | product | `ReadOnlyLineTable` |
| Items: grade / category | read-only | — | product category | product | `ReadOnlyLineTable` |
| Items: quantity + unit | read-only | — | > 0; ≤ store availability | cart + stock | `ReadOnlyLineTable` |
| Items: unit rate | read-only | — | > 0 | price model | `MoneyValue` |
| Items: amount | read-only | — | qty × rate | computed | `MoneyValue` |
| Items: line status | read-only badge | — | `Ready to issue` / blocked reason | server quote | `StatusBadge` |
| Debit on issue | read-only money | — | = grand total; server-computed | server | `MoneyValue` |
| Payment method | segmented choice | **Yes** | one of `FarmerWallet` / `Cash` / `Upi` | shared enum | `PaymentMethodSelector` |
| Wallet available hint | read-only money | — | shown when wallet selected; server value | wallet endpoint | `MoneyValue` + `BalanceSourceNote` |
| UPI reference | text (conditional) | Per OQ-F20-09 | ≤ 64 chars | user input | `Input` |
| Remarks | textarea | No | ≤ 500 chars; **not shown in the reference** | user input | `Textarea` |
| `Submit order` | submit | Yes | disabled while pending; idempotent | — | `Button isLoading` |

### 5.3 Confirmation document (F22) — read-only from the stored transaction

FPC letterhead (name, registered office, CIN, GSTIN, PAN, email, phone, logo) · **document title (contested, OQ-F20-07)** · transaction/receipt numbers · date & time · status · `FPC Store & Sale Details` (store location, receipt number, order/voucher, date & time, store attendant/actor) · `Farmer / Member Details` (name, member ID, mobile, village/block, district/state) · product table (SL, description + packing, category, quantity, unit rate, GST %, GST amount, total) · amount in words · subtotal / applicable GST / grand total · remarks/instructions · wallet cards (**opening / movement / closing**, with the `Purchase Amount` card corrected per D-04) · terms (if any) · signature · `Download File` / `Print` / `Close`.

---

## 6. Required and optional fields (summary)

**Required to submit**
- At least one cart line with quantity > 0 (and ≤ store availability).
- A farmer (identity of the buying account).
- An issuing store.
- A payment method.

**Conditionally required**
- UPI reference — only if UPI is a recorded (non-gateway) payment (OQ-F20-09).
- Wallet balance sufficiency — only when `Take from Wallet`.
- Delivered/dispatch date — only if the unresolved `18 Dec 2026` date turns out to be a required field (D-11).

**Optional**
- Search text, category filter, remarks, inspection-style notes.

**System-generated**
- Transaction number, receipt number, line SKUs snapshot, amounts, GST, totals, amount in words, opening/closing balances, stock movement, status, timestamps, actor.

**Explicitly not documented → not built**
- Approval step, discount, freight, round-off, credit limit for farmers, partial wallet payment, delivery address, due date, PO-style expected delivery.

---

## 7. Validation rules

| # | Rule | Side |
|---|---|---|
| V-01 | Cart must contain ≥ 1 line before checkout | client + server |
| V-02 | Line quantity > 0 and ≤ the issuing store's available quantity for that product | client + server |
| V-03 | Steppers never go below 0; no negative quantity | client |
| V-04 | Farmer required, `Approved`, `IsActive`, same FPC | server |
| V-05 | Issuing store required, active, same FPC | server |
| V-06 | Payment method required and one of the shared enum | server |
| V-07 | Prices/GST/totals recomputed server-side; client mismatch ⇒ 422 | server |
| V-08 | When `FarmerWallet`: grand total ≤ available wallet balance (no overdraw) | client + server |
| V-09 | Withdrawal holds must be excluded from the wallet's available balance | server |
| V-10 | Unit of every line must match the product's unit; no mixing | server |
| V-11 | Store stock re-checked inside the transaction under a lock (no oversell under concurrency) | server |
| V-12 | Submit is idempotent — one transaction, one wallet debit, one stock movement per submit | server |
| V-13 | `Cash`/`Upi` must not create a wallet debit; `FarmerWallet` must not create a cash collection | server |
| V-14 | Money `numeric(18,2)`, quantities `numeric(18,3)`; no float arithmetic | schema |
| V-15 | Document numbers unique per FPC (and FY if encoded) | server |
| V-16 | Cancelled transaction cannot be re-issued; cancellation (if built) must reverse stock and money atomically | server |
| V-17 | A farmer cannot be selected whose approval status is not `Approved` (surfaces as a blocked line/field, not a silent failure) | client + server |
| V-18 | Wallet debit amount must equal the transaction grand total exactly (never the unit rate — see D-04) | server |

---

## 8. Business rules and calculations

### 8.1 Documented rules

| # | Rule | Source |
|---|---|---|
| BR-01 | Every purchase must be associated with a registered farmer (ID, name, mobile, account, FPC, transaction reference) | §6.1 |
| BR-02 | The transaction must be associated with the issuing store (ID, name, location, available stock, attendant) | §6.2 |
| BR-03 | Before confirming, verify product exists, sufficient stock, quantity, unit rate, GST configuration, and catalogue membership | §6.3 |
| BR-04 | The system must prevent issuing more stock than the store has available | §6.3 |
| BR-05 | Line amount = quantity × unit rate | §6.4 |
| BR-06 | Subtotal = Σ line amounts | §6.4 |
| BR-07 | Grand total must be identical across cart, review and document | §6.4 |
| BR-08 | Wallet: validate available balance, prevent unauthorized overdrawing, record the debit, link it to the purchase, preserve opening and closing balances, prevent duplicate debit on repeated submission | §6.5 |
| BR-09 | Cash: record the amount collected, associate it with the purchase, maintain the reference | §6.6 |
| BR-10 | UPI: record the payment, associate it, capture the reference where available, update payment status | §6.7 |
| BR-11 | Issue produces an **outward** stock movement from the issuing store (opening 100 kg − issue 3 kg = closing 97 kg) | §6.8 |
| BR-12 | The farmer account is charged **when the issue is confirmed**, not when items are carted | §4.3 |
| BR-13 | Cart is not a transaction; `Proceed to Checkout` preserves quantities, products and prices | §3.7 |
| BR-14 | Search and filtering must never clear the cart | §3.3, §3.4 |
| BR-15 | The document must be generated from the saved transaction, not from sample/cart data | §5.7, §12 |
| BR-16 | Payment is "recorded or credited when the purchase is approved" — the only approval reference in the flow, with no approval screen | §4.4 |
| BR-17 | Each reference (transaction, receipt, voucher) must be unique and linked to the same transaction | §9.9 |

### 8.2 Derivations and the rules this plan adds (marked as proposals)

| # | Rule | Basis |
|---|---|---|
| BR-18 | Stock decreases and money moves **in the same transaction**; partial success is forbidden | doc §12 final rule; §9.8 |
| BR-19 | Balances are always server-computed and returned with the transaction; the client never computes a closing balance | doc §9.3 (reference is wrong by ₹6) |
| BR-20 | One shared wallet ledger serves credits (Flow 01) and debits (Flow 04) — no second wallet table | `party_ledger_entries` already planned |
| BR-21 | The farmer-facing catalogue and the supplier catalogue are **the same product master** | doc §2.1; identical catalogue in both flows |
| BR-22 | Wallet debit is recorded against the transaction to make replay idempotent | doc §6.5 |
| BR-23 | Cancellation is out of scope unless approved; if added it must reverse stock and money atomically | none in the document (OQ-F20-14) |
| BR-24 | Farmer credit/outstanding is **not** modelled unless OQ-F20-10 approves it; `Cash`/`UPI`/`Wallet` are the only settlement modes | doc §4.4 |

### 8.3 Calculations

| Quantity | Formula | Note |
|---|---|---|
| Line amount | `round(quantity × unitRate, 2)` | doc §6.4; screens agree (3 × 52 = 156; 3 × 500 = 1,500; 2 × 250 = 500; 1 × 100 = 100) |
| Line GST | `round(amount × gstPercentage / 100, 2)` | doc §5.4 columns; every visible example is 0%, so the arithmetic is **unverified** (OQ-F20-11) |
| Line total | `amount + gstAmount` | doc §5.4 |
| Subtotal | `Σ amount` | doc §5.5 |
| Applicable GST | `Σ gstAmount` | doc §5.5 |
| Grand total / debit | `subtotal + applicableGst` | doc §5.5; review shows 1,500 + 500 + 100 = 2,100 |
| Amount in words | from grand total, Indian numbering | doc §5.5 |
| Opening balance | authoritative balance before posting | doc §5.6 |
| Closing balance | `opening − debit` for wallet; unchanged for Cash/UPI | doc §6.5; **the reference's 9,046 is wrong — correct is 9,040** |
| Store stock after issue | `openingStock − issuedQuantity` | doc §6.8 |

Review-screen arithmetic checks out (₹2,100); the document-screen wallet arithmetic does not (D-03).

---

## 9. Reusable forms and shared components

### 9.1 Requested reusability matrix

| Reusable Component | Farmer Order Products (F20–F22) | Produce Purchase (F01–F11) | Buyer Buy Commodity (F12–F14) | Order Stock from Supplier (F15–F19) | Other Features |
|---|---|---|---|---|---|
| Product selector | **Required** — catalogue grid over input products | Not used — produce lines are typed, not picked from a master | Required — produce product picker | Required — supplier catalogue (same UI) | F23–F24 supplier product list (read-only) |
| Commodity selector | Indirect — product → `Commodity` | **Required** — commodity per line | Required | Indirect (product → commodity) | F24 category analytics |
| Quantity fields | **Required** — stepper + unit | Required — typed qty + unit select | Required — composer qty | Required — stepper + `receiving now` | F19 receipt quantities |
| Dynamic item rows | **Not used** — cards + cart | **Required** — editable row grid | Not used — composer | Not used — cart | F19 receipt line inputs |
| Pricing fields | Read-only from catalogue | **Required** — user-entered rate | Read-only from product | Read-only from catalogue | F25–F26 supplier payments |
| Order details | **Required** — issue details, payment, debit | Required — date, godown, payment | Required — buyer, terms, delivery | Required — supplier, store, dates | F23 purchase history |
| Party summary card | `FarmerSummaryCard` | `FarmerSummaryCard` | Buyer + credit limit | `SupplierSummaryCard` | F23 supplier header |
| Payment / settlement | Wallet / Cash / UPI + availability | Wallet / Cash / Bank | none (credit terms) | none (payable later) | F26 NEFT/RTGS |
| Totals + words | Debit card + document | Document | Document | Document | F27 statements |
| Document shell | Issue receipt (**title contested**) | Purchase receipt | Buyer order | Supplier PO | F25/F27 statements |
| Status badge | Line status + document status | Approval status | Delivery status | PO receipt status | F23–F27 |

### 9.2 Reuse from the existing codebase (verified present)

`Card`, `Button`, `Badge`, `Alert`, `Table`, `Modal`, `ConfirmationModal`, `Input`, `Textarea`, `Select` (searchable), `MultiSelect`, `Checkbox`, `Radio`, `Switch`, `DatePicker`, `FileUpload`, `InfoTooltip`, `FormField`, `ProgressBar`, `Pagination`, `RowActionsMenu`, `ImagePreview`, `useFpcForm`, `useApiErrorHandler`, `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions`, `date.ts`, `financialYear.ts`, `useFpcLetterhead`, `PrintPortal` + `print-document.css`, `NotificationProvider`, `GlobalLoadingOverlay`.

### 9.3 Reuse from the shared layer planned by Flows 01–03

| Component | Producer | Use here |
|---|---|---|
| `PageHeader`, `TabNav`, `StatCard`, `FilterPills`, `StatusBadge` | F01/F02 | all screens |
| `MoneyValue`, `AmountInWords`, `CurrencyInput` | F01 | prices, debit, document |
| `EntitySelect`, `StoreSelectCard`, `FarmerSummaryCard` | F01 | farmer, issuing store |
| `QuantityUnitField` | F01 | line quantity rendering |
| `ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel` | **F03** | the entire catalogue & cart screen — same products, same layout |
| `ReadOnlyLineTable` (+ optional status column) | F02/F03 | `Items to issue` table |
| `TotalsCard` | F01/F02 | debit on issue; document summary |
| `PaymentMethodSelector` | F01 | Wallet / Cash / UPI (option set differs → shared control, feature-owned options) |
| `DocumentPreviewModal` + `DocumentLetterhead` | F01 | confirmation document |
| `WalletDeltaCards` | **F04 (this flow)** | opening / movement / closing, reused later by F07, F25, F27 |
| `BalanceSourceNote` | **F04 (this flow)** | distinguishes account balance vs wallet available |
| Wallet ledger writer (`PartyLedgerService`, F01) | F01 | wallet **debit** posting on issue |

### 9.4 Deliberately not shared

- `DynamicRowTable` / `AddItemComposer` — the reference review screen is read-only; adding an edit grid would contradict §4.2.
- `ApprovalActionBar` — no approval in Flow 04.
- `CreditTermsSummary` — no farmer credit terms documented.
- `ReceiveQuantityTable` — inward-only.
- The supplier PO document body — **wrong business document** for a farmer sale (D-07).

---

## 10. Existing frontend implementation analysis

Verified in `D:\Manoj_Space\projects\FPC`.

| Need | Existing today | Classification |
|---|---|---|
| Farmer lookup | `features/farmers/api` + `FarmerListItemDto`, `getFarmerDetailById`; `MemberCode`, `FullName`, `MobileNumber`, `Village`, `District`, `State`, `Status` | **existing, reusable** |
| Store lookup | `storesApi`, `StoreListItemDto` (`storeCode`, `storeName`, `addressLine`, `managerName`, `contactNumber`) | **existing, reusable** |
| Farmer product catalogue | none (no `ProductCard`, no cart, no catalogue page) | **missing** |
| Cart / stepper / payment selector | none; `Radio` and `Switch` exist but the reference uses segmented pills | **missing** (shared build, §9.3) |
| Wallet / balance display | none — `grep -ri wallet src` returns **no matches** | **missing** |
| Money formatting | ad-hoc `toLocaleString('en-IN')` in ~8 files | **partial** — `MoneyValue` needed |
| Payment method vocabulary | none (`PaymentMethod` appears nowhere in `src`) | **missing** |
| Document shell | `features/farmers/components/print/FarmerRegistrationDocument`, `PrintPortal`, `print-document.css`, shareholder receipt document | **existing, extend** with a new body |
| Tables | `Table` + `Pagination` + `usePaginationState` | **existing, reusable** |
| Forms | `useFpcForm`, `useApiErrorHandler`, `apiErrors`, `FormServerError` | **existing, reusable** |
| State | RTK Query `baseApi`, `tagTypes` (`Voucher`, `Stock`) | **existing, extend** with `FarmerSale` tag |
| Routing | `roles/fpc-admin/routing/index.tsx`, `RoleGuard(['FpcAdmin'])` | **existing, extend** |
| Navigation | `navigation.config.ts` — Organization / Members & Community / Business Operations | **existing, extend** |
| Farmer history screens | `PartnerProfileLayout` Transactions tab is a placeholder | **partial** — Flow 04's history needs a real list |

**Notable frontend constraint:** the three reference screens show no farmer-selection control anywhere, yet every rule requires one (§6.1). The implementation must introduce it — most naturally in `Issue details` on the review screen (§5.2), which already renders `Farmer account`.

---

## 11. Existing backend implementation analysis

Verified in `D:\Manoj_Space\projects\FPC Backend`.

| Need | Existing | Classification | Decision |
|---|---|---|---|
| Farmer entity + endpoints | `Farmer` (`MemberCode`, `FullName`, `MobileNumber`, `Village`, `District`, `State`, `ApprovalStatus`, `IsActive`), `FarmersController` | **existing, reusable** | reuse; no schema change |
| Farmer identity format | `MemberCode` (e.g. `FPC-102`) | **needs clarification** | the document's `F-001` has no source (OQ-F20-05) |
| Store master + endpoints | `Store`, `StoresController`, `IStoreService` | **existing, reusable** | issuing store |
| Input products / price / GST / batch | none (planned in Flow 03: `input_products`, `input_product_suppliers`, `input_product_batches`) | **missing — shared with F15** | build once; Flow 04 consumes |
| Per-store input stock | none (planned in Flow 03: `inventory_stock_balances`, `inventory_stock_ledger`) | **missing — shared with F15** | build once; add the **outward** direction here |
| Farmer wallet / ledger | none — no wallet/ledger entity exists | **missing — shared with F01** | `party_ledger_entries` + `farmer_wallet_holds` from the Flow 01 plan |
| Payment method enum | none | **missing** | one shared `PaymentMethod` enum |
| Farmer purchase transaction | none | **missing** | `farmer_purchases` + lines + payments |
| Approval engine | `ApprovalStatus`, `History` | **exists but not applicable** | Flow 04 has no approval step |
| Document numbering | `FpcFarmerSequence`/`FpcPartnerSequence` pattern; generic sequence planned in F01 | **partial** | use the generic sequence |
| Document model | no server-side document entity (print is client-side) | **partial** | document DTO built from the saved transaction |
| Amount in words | none (only Hindi share-certificate words) | **missing** | English INR converter from F01 |
| Idempotency | `IdempotencyRecord` | **existing, reusable** | submit + wallet posting |
| RLS | `fpc_tenant_isolation_policy` (see `20261208123301_AddMultiStoreTablesAndRls.cs`) | **existing, reusable** | copy for new tables |
| Permissions | `Permissions`, `[RequirePermission]`, `PermissionAuthorizationHandler`; only `FpcAdmin`/`TsfAdmin` pass | **existing, needs extension** | add `farmerSale.*` group |
| Error contract / envelopes | RFC 7807; `ApiResponse<T>`, `PagedResult<T>` | **existing, reusable** | reuse |
| Audit | `AuditLog`, `IAuditableEntity` | **existing, reusable** | reuse |

**Hard finding:** there is **no financial ledger, wallet, stock or sales code anywhere** in the backend (`grep` for wallet / `PaymentMethod` / `StockMovement` / `InventoryEvent` returns nothing). Flow 04 therefore cannot be built before the shared money-ledger and input-stock backbones exist — it is the fourth consumer, not the first.

---

## 12. Modular frontend implementation plan

### 12.1 Folder structure (matches existing conventions)

```
src/features/farmer-purchases/
  api/farmerPurchasesApi.ts
  components/catalogue/FarmerCatalogueGrid.tsx        (composes shared ProductCard)
  components/catalogue/CatalogueFilters.tsx           (shared FilterPills)
  components/cart/FarmerCartPanel.tsx                 (thin wrapper on shared CartPanel)
  components/review/IssueDetailsCard.tsx
  components/review/IssueLineTable.tsx                (shared ReadOnlyLineTable + status col)
  components/review/DebitOnIssueCard.tsx              (shared TotalsCard)
  components/review/PaymentMethodCard.tsx             (shared PaymentMethodSelector)
  components/confirmation/WalletSummaryCards.tsx      (shared WalletDeltaCards)
  components/confirmation/FarmerIssueDocument.tsx
  components/history/FarmerPurchaseTable.tsx
  hooks/useFarmerCatalogue.ts
  hooks/useFarmerCart.ts
  hooks/useFarmerPurchaseReview.ts
  schemas/farmerPurchase.schema.ts
  types/farmerPurchase.types.ts
  constants/paymentMethods.ts

src/shared/components/WalletDeltaCards.tsx
src/shared/components/BalanceSourceNote.tsx

src/shared/api/endpoints/farmerPurchases.endpoints.ts

src/roles/fpc-admin/features/farmer-purchases/pages/
  FarmerCataloguePage.tsx
  FarmerPurchaseReviewPage.tsx
  FarmerPurchaseConfirmationPage.tsx
  FarmerPurchaseHistoryPage.tsx
```

### 12.2 Separation of responsibilities

- **Shared layer** (`src/shared/components`): `ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel`, `FilterPills`, `ReadOnlyLineTable`, `TotalsCard`, `PaymentMethodSelector`, `WalletDeltaCards`, `BalanceSourceNote`, `DocumentPreviewModal`, `StatusBadge`, `MoneyValue`. No business rules, no API calls.
- **Feature layer** (`features/farmer-purchases`): the review logic (which store, which farmer, wallet sufficiency messaging), the Zod schemas, the API slice, and the document body.
- **State**: RTK Query only; cart is component state (not Redux) because it is ephemeral and per-tab. No `useEffect` except hydrating the review screen from the cart and resolving the farmer's wallet context on selection.

### 12.3 RTK Query

`farmerPurchasesApi.injectEndpoints` — queries `getCatalogue`, `getFarmerWalletContext`, `quotePurchase`, `getFarmerPurchases`, `getFarmerPurchase`, `getFarmerPurchaseDocument`; mutation `createFarmerPurchase`.
Tags: `FarmerSale` (new), `Stock`, `Voucher`. Invalidate catalogue availability and `Stock` after issue.

### 12.4 Routing

```
fpc/agri-business/farmer-orders                  catalogue + cart
fpc/agri-business/farmer-orders/review           review purchase
fpc/agri-business/farmer-orders/:id/confirmation confirmation + document
fpc/agri-business/farmer-orders/history          purchase & issue history
```
`RoleGuard(['FpcAdmin'])`; sidebar entry under the module chosen in OQ-F20-13.

---

## 13. Modular backend implementation plan

### 13.1 Domain (new, minimal)

`Fpc.Domain/Entities/FarmerPurchaseEntities.cs`
- `FarmerPurchase` — `FpcId`, `TransactionNumber`, `ReceiptNumber`, `FarmerId`, `MemberCodeSnapshot`, `FarmerNameSnapshot`, `FarmerMobileSnapshot`, `FarmerAddressSnapshot`, `StoreId`, `StoreNameSnapshot`, `StoreAddressSnapshot`, `ActorUserId`, `TransactionDateUtc`, `Subtotal`, `GstAmount`, `GrandTotal`, `GrandTotalInWords`, `PaymentMethod`, `PaymentStatus`, `Status`, `Remarks`, `IdempotencyKey?`
- `FarmerPurchaseLine` — `FarmerPurchaseId`, `InputProductId`, `ProductNameSnapshot`, `SkuSnapshot`, `CategorySnapshot`, `PackSnapshot`, `Quantity`, `Unit`, `UnitRate`, `GstPercentage`, `GstAmount`, `LineTotal`, `DisplayOrder`
- `FarmerPayment` — `FarmerPurchaseId`, `Method`, `Amount`, `Reference`, `CollectedAtUtc`, `CollectedByUserId`

`Enums`: `FarmerPurchaseStatus { Draft, Issued, Cancelled }` (add `Placed` only if two-stage is approved), `PaymentMethod { FarmerWallet, Cash, Upi, BankTransfer }` (shared), `PaymentStatus { Pending, Recorded }`.

**Not created here:** any product, store, farmer, wallet or stock entity — those are shared (Flows 01/03).

### 13.2 Application

`Features/FarmerPurchases/IFarmerPurchaseService` (+ Queries/Workflows/Document partials), `IFarmerCatalogueQuery`, DTOs.
Reuses `IInputStockService` (outward posting) and `IPartyLedgerService` (wallet debit) rather than re-implementing either.

### 13.3 Infrastructure — the submit transaction

```
BEGIN
  idempotency check (key)                     → replay returns the same result
  load farmer (Approved, active, same FPC)
  load store (active, same FPC)
  lock stock rows for the requested products  → re-check availability
  re-price from the catalogue (never trust the client)
  recompute GST + totals; compare to client   → 422 on mismatch
  if PaymentMethod = FarmerWallet:
      available = ledger balance − active holds
      require grandTotal ≤ available          → 422 otherwise
  insert farmer_purchases (status Issued) + lines (snapshots)
  insert party_ledger_entries (DEBIT grandTotal, reference = purchase)
  insert farmer_payments (method, amount, reference)     [cash/UPI and wallet alike]
  insert inventory_stock_ledger (Outward) per line
  update inventory_stock_balances (decrement, never below 0)
  allocate document numbers (transaction + receipt)
  audit
COMMIT
```

Any failure rolls back everything: no half-issued stock, no orphan debit (BR-18).

### 13.4 Cross-cutting
- Row locks on the stock rows; `IdempotencyRecord` on submit.
- Tenant resolution identical to `StoreService`.
- `TsfAdmin` read-only; no write path.
- RFC 7807 with field keys (`paymentMethod`, `lines[0].quantity`).

---

## 14. API endpoint specifications

> **Superseded by the v6 addendum.** The final API has 6 endpoints: `GET /catalogue`, `POST /quote`, `POST /`, `GET /`, `GET /{id}`, `GET /{id}/document` under `/api/v1/farmer-purchases`. Wallet balance reuses `/api/v1/farmer-finance/farmers/{farmerId}/balance`. There is no server PDF endpoint and no cancel endpoint. The table below is kept as the original analysis.

| # | Method & path | Purpose | Notes |
|---|---|---|---|
| 1 | `GET /api/v1/input-catalogue` | Farmer-facing catalogue | shared read model with Flow 03 (`search`, `category`, `storeId`, paging); **do not duplicate** Flow 03's catalogue handler |
| 2 | `GET /api/v1/farmers/{farmerId}/wallet` | Balance context | returns `accountBalance`, `walletAvailable`, `activeHolds`, `outstanding`; reused by F08/F10 |
| 3 | `POST /api/v1/farmer-purchases/quote` | Server-side validation & totals | input = farmer, store, lines → priced lines, statuses, totals, debit, wallet sufficiency |
| 4 | `POST /api/v1/farmer-purchases` | Create + issue (atomic) | `CreateFarmerPurchaseRequest` + idempotency key |
| 5 | `GET /api/v1/farmer-purchases` | History | `farmerId`, `storeId`, `status`, `fromDate`, `toDate`, `paymentMethod`, paging |
| 6 | `GET /api/v1/farmer-purchases/{id}` | Detail | header, lines, payment, balances |
| 7 | `GET /api/v1/farmer-purchases/{id}/document` | Document payload | snapshot + letterhead + words + balances |
| 8 | `GET /api/v1/farmer-purchases/{id}/document/download?format=pdf` | File | print/PDF |
| 9 | `POST /api/v1/farmer-purchases/{id}/cancel` | Cancellation | **only if OQ-F20-14 approves**; must reverse stock and money |

Reused unchanged: `/farmers`, `/farmers/{id}/details`, `/stores`, `/catalog/commodities/paged`.

---

## 15. Request and response DTO requirements

**CreateFarmerPurchaseRequest**
`farmerId`, `storeId`, `paymentMethod` (`FarmerWallet|Cash|Upi`), `upiReference?`, `remarks?`, `lines[{ inputProductId, quantity, unit }]`, `idempotencyKey`.
Client never sends prices, tax or totals; if it does, they are ignored and a mismatch produces a 422.

**QuoteRequest / QuoteResponse**
`farmerId`, `storeId`, `lines[]` → `lines[{ productId, name, sku, category, pack, quantity, unit, unitRate, gstPercentage, gstAmount, lineTotal, availabilityStatus }]`, `subtotal`, `gstAmount`, `grandTotal`, `debitAmount`, `walletAvailable`, `walletSufficient`, `blockingIssues[]`.

**FarmerPurchaseDetailDto**
`id, transactionNumber, receiptNumber, status, paymentMethod, paymentStatus, transactionDateUtc, subtotal, gstAmount, grandTotal, grandTotalInWords, remarks, farmer{ id, memberCode, name, mobile, village, district, state }, store{ id, code, name, addressLines[] }, actor{ userId, displayName }, lines[]{...}, payment{ method, amount, reference, collectedAtUtc }, balances{ opening, movement, closing }`.

**WalletContextDto**
`farmerId, accountBalance, walletAvailable, activeHolds, outstanding, asOfUtc` — every field separately named so no screen can conflate them (D-02).

**FarmerPurchaseListItemDto**
`id, transactionNumber, receiptNumber, transactionDateUtc, farmerCode, farmerName, storeCode, storeName, grandTotal, paymentMethod, status`.

**DocumentDto**
Letterhead + title + `transactionNumber`, `receiptNumber`, `dateTime`, `status`, store block, farmer block, lines, totals, words, remarks, balances.

---

## 16. Database tables and relationships

### 16.1 Reused (built by earlier flows — do not duplicate)

| Table | Owner | Use here |
|---|---|---|
| `farmers`, `fpcs`, `stores`, `commodities` | existing | identity, letterhead, store, category |
| `input_products`, `input_product_batches`, `input_product_suppliers`, `inventory_stock_balances`, `inventory_stock_ledger` | **Flow 03** | catalogue, batch, store stock, outward movement |
| `party_ledger_entries`, `farmer_wallet_holds` | **Flow 01** | wallet debit, available balance |
| `fpc_document_sequences` | Flow 01 | transaction + receipt numbering |
| `idempotency_records`, `audit_logs` | existing | replay protection, audit |

### 16.2 New tables

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `farmer_purchases` | `id, fpc_id, transaction_number, receipt_number, farmer_id, member_code_snapshot, farmer_name_snapshot, farmer_mobile_snapshot, farmer_address_snapshot, store_id, store_name_snapshot, store_address_snapshot, actor_user_id, transaction_date_utc, subtotal, gst_amount, grand_total, grand_total_in_words, payment_method, payment_status, status, remarks, idempotency_key` + audit | UQ `(fpc_id, transaction_number)`, UQ `(fpc_id, receipt_number)`; IX `(fpc_id, farmer_id, transaction_date_utc)`, `(fpc_id, store_id, status)`; FK farmer/store (Restrict); CHECK `grand_total >= 0` |
| `farmer_purchase_lines` | `id, fpc_id, farmer_purchase_id, input_product_id, product_name_snapshot, sku_snapshot, category_snapshot, pack_snapshot, quantity, unit, unit_rate, gst_percentage, gst_amount, line_total, display_order` | FK purchase (Cascade); CHECK `quantity > 0`, `unit_rate > 0` |
| `farmer_payments` | `id, fpc_id, farmer_purchase_id, method, amount, reference, collected_at_utc, collected_by_user_id` | UQ `(farmer_purchase_id)` for single-mode settlement; CHECK `amount >= 0` |

`inventory_stock_ledger.reference_type = 'FarmerPurchase'`, `event_type = Outward`; `party_ledger_entries.reference_type = 'FarmerPurchase'`, `entry_type = Debit`.

### 16.3 Relationships

```
farmers 1─n farmer_purchases n─1 stores
farmer_purchases 1─n farmer_purchase_lines n─1 input_products
farmer_purchases 1─1 farmer_payments
farmer_purchases 1─n party_ledger_entries      (Debit)
farmer_purchases 1─n inventory_stock_ledger           (Outward) → inventory_stock_balances
input_product_batches 1─n inventory_stock_ledger      (batch, when tracked)
```

### 16.4 Integrity invariants to test

1. `Σ farmer_purchase_lines.line_total = farmer_purchases.grand_total`.
2. One `farmer_payments` row per purchase; its amount equals the grand total.
3. Exactly one wallet debit per wallet-paid purchase (unique reference).
4. Exactly one outward `inventory_stock_ledger` row per line per purchase.
5. `inventory_stock_balances.on_hand_quantity` never negative after issue.
6. `opening_balance − debit = closing_balance` exactly (the reference fails this by ₹6).

---

## 17. Database migration requirements

One migration `AddFarmerPurchases`:
1. Create `farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`.
2. Apply the standard RLS block (`ENABLE` + `FORCE` + `fpc_tenant_isolation_policy`) to all three, copying `20261208123301_AddMultiStoreTablesAndRls.cs`.
3. Seed permissions `farmerSale:view|create` via `DbInitializer`'s role synchroniser.
4. **No** product, price, stock or wallet tables here — they belong to Flows 01 and 03. If those migrations do not exist yet, Flow 04's migration **must not** create them; sequencing (§19.3) requires them first.
5. `Down()` drops the three tables in reverse order.
6. No existing table altered, no data backfill.

---

## 18. Authentication, authorization and tenant isolation

| Action | Permission | Roles | Tenant rule |
|---|---|---|---|
| Browse catalogue | `farmerSale:view` | FpcAdmin; TsfAdmin read-only | products/prices filtered by FPC |
| View farmer wallet context | `farmerSale:view` | FpcAdmin | 404 for a foreign farmer |
| Quote | `farmerSale:create` | FpcAdmin | farmer + store + products must all be in the active FPC |
| Submit / issue | `farmerSale:create` | FpcAdmin | cross-tenant IDs ⇒ 404; RLS enforced |
| History / document | `farmerSale:view` | FpcAdmin; TsfAdmin read-only | 404 for foreign ids |
| Cancel (if built) | `farmerSale:cancel` | FpcAdmin | atomic reversal |

Invariants: `TsfAdmin` never issues stock or moves money; every issue audited; wallet debit cannot cross tenants; permissions seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`.

---

## 19. Dependencies on other FPC features

### 19.1 Dependency table

| Dependency | Direction | Type | State | Blocks |
|---|---|---|---|---|
| Farmer master + status | prerequisite | existing | **ready** | F20–F22 |
| Store master | prerequisite | existing | **ready** | F21 |
| Input product catalogue (`input_products`, batches, supplier price) | prerequisite | missing — **Flow 03** | planned | F20, F21 |
| Input stock by store (`inventory_stock_balances`, `inventory_stock_ledger`) | prerequisite | missing — **Flow 03** | planned | F21, F22 |
| Wallet ledger + holds (`party_ledger_entries`, `farmer_wallet_holds`) | prerequisite | missing — **Flow 01** | planned | F21, F22 |
| Money/GST/words engine | prerequisite | missing — Flow 01 | planned | F20–F22 |
| Document numbering + shell | prerequisite | partial — Flow 01 | planned | F22 |
| `PaymentMethod` enum | shared | missing | — | F01, F02, F04 |
| Flow 01 Produce Purchase | independent | reverse-less | planned | — (shares wallet only) |
| Flow 02 Buyer Buy Commodity | independent | — | planned | — |
| Flow 03 Order Stock from Supplier | **supplies** catalogue + stock | forward | planned | **blocking** |
| Flow 05 Supplier Management | consumer of supplier data only | — | planned | — |
| Farmer ledger screens (F07/F08) | **consumer** of this flow's debits | reverse | planned | — |

### 19.2 Diagram

```
 existing: farmers · stores · FPC letterhead · permissions · idempotency · RLS
                     │
      ┌──────────────┴───────────────┐
      ▼                              ▼
 M1 money/GST/words            M8 document sequences
      │                              │
      ▼                              ▼
 M7 wallet ledger  ◀──credit── F01 posting        M5 input stock ◀──inward── F19 receipt
      │                                                │
      └──────────────┬─────────────────────────────────┘
                     ▼
              F20 catalogue + cart  (uses Flow 03 catalogue + stock read)
                     ▼
              F21 review + submit ──atomic──▶ debit wallet · outward stock · payments
                     ▼
              F22 issue document + balances
                     ▼
              history ──▶ F07/F08 farmer ledger views show this debit
```

### 19.3 Recommended development sequence

1. M1 money/GST/words · M8 sequences (Flow 01 phase).
2. M7 wallet ledger + holds (Flow 01) — the **credit** path.
3. Flow 03's catalogue + M5 input stock — the **inward** path.
4. **Flow 04**: reuse 1–3, add the debit and outward paths, then F20 → F21 → F22 → history.
5. Flow 05 (supplier) afterwards; it shares the ledger shape but not this flow's tables.

**Why not first:** Flow 04 owns no master data; built early it would have to invent a catalogue, a wallet and a stock model that Flows 01/03 would then duplicate.

---

## 20. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Empty cart → checkout | CTA disabled with helper text |
| E-02 | Quantity > store availability | inline error on the card; server 422 on submit |
| E-03 | Stock disappears between review and submit | 409 with refreshed quantities, remains on review |
| E-04 | Two operators issue the last unit concurrently | row lock; one succeeds; other gets 409 |
| E-05 | Farmer not `Approved`/inactive | farmer field blocked with reason; server rejects |
| E-06 | Wallet balance < debit | inline error, submit blocked, "insufficient wallet balance" with the exact numbers |
| E-07 | Wallet balance changed between review and submit | server re-validates; 422 with new available balance |
| E-08 | Double-click `Submit order` | one transaction (idempotent) |
| E-09 | Network drop after commit | retry with the same key returns the same transaction + document |
| E-10 | Store has no stock for a line | line status `Not available`; submit blocked |
| E-11 | Product deactivated after being added | 422; line flagged |
| E-12 | Cash/UPI selected with no reference | allowed (reference optional per §6.6/§6.7) unless OQ-F20-09 says otherwise |
| E-13 | UPI selected but no reference captured where required | inline error |
| E-14 | Unit mismatch | unit locked to product; server rejects |
| E-15 | Amount mismatch client vs server | 422; review refreshed |
| E-16 | Document download/print fails | error toast; modal stays open; no partial file |
| E-17 | Document requested for a foreign id | 404 |
| E-18 | Cancelled transaction reopened | read-only, no re-issue |
| E-19 | Closing balance would be negative | impossible: debit ≤ available is enforced pre-posting |
| E-20 | Farmer has active withdrawal holds | available excludes holds; message names holds explicitly (D-02) |

---

## 21. Loading, empty, success and failure states

| Surface | Loading | Empty | Success | Failure |
|---|---|---|---|---|
| Catalogue | skeleton cards | "No products match this search" + reset | — | retry banner; cart preserved |
| Cart | — | "Your cart is empty" | — | — |
| Review | wallet-context + quote skeleton | — | — | blocking issues listed per line |
| Submit | button `isLoading`, inputs disabled | — | navigate to confirmation + toast | field errors + banner; stays on review |
| Confirmation | document skeleton | — | balances shown from server | "document unavailable" + retry |
| History | table skeleton | "No farmer purchases yet" + `New order` | — | `Alert tone="danger"` + retry |

---

## 22. Testing strategy

| Layer | Cases |
|---|---|
| Unit (FE) | line amount, subtotal, GST, grand total, stepper bounds, availability guard, payment-method switching (wallet↔cash/UPI), schema validation |
| Component (FE) | `ProductCard`, `CartPanel`, `QuantityStepper`, `IssueLineTable`, `PaymentMethodSelector`, `WalletDeltaCards` |
| Component (shared) | regression on F15's catalogue after adding the farmer audience parameter |
| Integration (FE, MSW) | catalogue → cart → review → submit → confirmation; wallet-insufficient path; cash path; UPI path; history |
| Unit (BE) | totals, GST, words, wallet available = balance − holds, status computation |
| Integration (BE) | atomic issue: debit + outward events + stock decrement all present or all absent; cash ⇒ no ledger entry; wallet ⇒ exactly one; refund/reversal not in scope |
| Persistence | snapshots immutable after a farmer/product rename; line totals = grand total; stock never negative |
| Concurrency | two submits of the last unit; duplicate idempotency key |
| Arithmetic regression | explicitly assert `opening − debit = closing` for the reference example (9,196 − 156 = 9,040) so the ₹6 defect cannot recur |
| Security | cross-tenant farmer/store/product ⇒ 404; missing permission ⇒ 403; `TsfAdmin` cannot issue |
| Regression | F15 catalogue/cart, F19 receipt, farmer directory, store screens |

Commands: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`.

---

## 23. File-by-file proposed changes

### 23.1 New — frontend
`src/shared/components/{WalletDeltaCards,BalanceSourceNote}.tsx` · `src/shared/api/endpoints/farmerPurchases.endpoints.ts` · `src/features/farmer-purchases/**` (see §12.1) · `src/roles/fpc-admin/features/farmer-purchases/pages/{FarmerCataloguePage,FarmerPurchaseReviewPage,FarmerPurchaseConfirmationPage,FarmerPurchaseHistoryPage}.tsx`.

### 23.2 Edited — frontend (additive only)
`src/shared/components/index.ts` · `src/shared/api/endpoints/index.ts` · `src/app/api/tagTypes.ts` (+`FarmerSale`) · `src/shared/layout/navigation.config.ts` · `src/roles/fpc-admin/routing/index.tsx`.
Shared components get **optional** props only (e.g. `ProductCard.showSupplier`, `ReadOnlyLineTable.statusColumn`) — no behavioural change for Flow 03.

### 23.3 New — backend
`src/Fpc.Domain/Entities/FarmerPurchaseEntities.cs` · `src/Fpc.Domain/Enums/FarmerPurchaseEnums.cs` (+ shared `PaymentMethod`) · `src/Fpc.Application/Features/FarmerPurchases/{IFarmerPurchaseService, IFarmerCatalogueQuery}.cs` + DTOs · `src/Fpc.Infrastructure/Features/FarmerPurchases/FarmerPurchaseService{,.Queries,.Workflows,.Document}.cs` · `src/Fpc.Infrastructure/Persistence/Configurations/FarmerPurchaseConfigurations.cs` · migration `AddFarmerPurchases` · `src/Fpc.Api/Controllers/V1/FarmerPurchasesController.cs` · tests.

### 23.4 Edited — backend (additive only)
`IFpcDbContext` + `FpcDbContext` (3 `DbSet`s) · `Permissions.cs` · `DbInitializer` / `AuthHelpers` / `AuthService.Workflows` (seeding) · `ServiceCollectionExtensions` (DI). No change to existing entities, controllers, DTOs or tables.

---

## 24. Phased implementation sequence

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Decisions: OQ-F20-01…OQ-F20-16 | recorded in §26 |
| P1 | Confirm shared prerequisites exist (catalogue, stock, wallet ledger, money engine) | prerequisite migrations present |
| P2 | Shared components: `WalletDeltaCards`, `BalanceSourceNote`; optional props on `ProductCard`/`ReadOnlyLineTable` | component tests; Flow 03 unaffected |
| P3 | Backend: entities + configs + migration + RLS + permissions | migration applies; RLS verified |
| P4 | Catalogue read for farmers (+ supplier-visibility policy) | F20 data loads |
| P5 | Farmer purchase create/issue transaction + wallet debit + outward stock | atomicity and idempotency tests pass |
| P6 | Quote endpoint (line statuses, totals, wallet sufficiency) | F21 can render truthfully |
| P7 | Catalogue & cart screen | matches reference; cart preserved across filters |
| P8 | Review Purchase screen (issue details, lines, debit, payment) | all validations and wallet guard work |
| P9 | Confirmation document + balances + download/print | totals, words and balances consistent; ₹6 defect impossible |
| P10 | History + navigation + permissions wiring | list/detail by farmer, store and period |
| P11 | Regression + security + print verification | checklist complete |

---

## 25. Acceptance criteria

All 27 criteria from the document's §8, plus the cross-cutting ones this analysis adds.

**Catalogue & cart**
- [ ] All available input products are displayed
- [ ] Search works
- [ ] Category filters work
- [ ] Prices, units, batch and expiry are displayed
- [ ] Quantity can be increased and decreased
- [ ] Cart maintains products and quantities
- [ ] Cart calculates subtotal, GST and grand total
- [ ] `Clear all` removes all products

**Identity, store, stock**
- [ ] Transaction is associated with the correct farmer
- [ ] Transaction is associated with the issuing FPC store
- [ ] Issuing more than available store stock is prevented

**Review, amounts, payment**
- [ ] Review displays product, SKU, category and quantity
- [ ] Each line amount is calculated correctly
- [ ] The correct amount to debit is displayed
- [ ] `Take from Wallet` is supported
- [ ] `Cash` is supported
- [ ] `UPI` is supported
- [ ] Invalid or unauthorized wallet debits are prevented

**Submission, ledger, stock, document**
- [ ] The transaction is created only after successful validation
- [ ] Wallet ledger records opening balance, debit and closing balance (and **closing = opening − debit**)
- [ ] The actual quantity issued from the store is recorded as outward movement
- [ ] The farmer purchase/issue document is generated
- [ ] The document displays farmer, FPC, store and product details
- [ ] The document can be downloaded
- [ ] The document can be printed
- [ ] Purchase and payment references are preserved
- [ ] Duplicate purchases and duplicate wallet debits are prevented

**Added by this analysis**
- [ ] Stock and money move in one transaction — never one without the other
- [ ] `Cash`/`UPI` create no wallet debit; `FarmerWallet` creates no cash collection
- [ ] Balance labels distinguish account balance, wallet available, holds and outstanding (no interchangeable figures)
- [ ] The document type/title is the approved farmer-facing one, not a supplier purchase order
- [ ] The unlabelled `18 Dec 2026` date is either identified or not rendered
- [ ] The FPC's supplier identity and purchase price are not exposed to the farmer unless approved
- [ ] No second product, store, farmer or wallet table was created

---

## 26. Open questions requiring clarification

> **Status: closed.** All questions were resolved during implementation. See the **Resolved decisions** table in the v6 addendum at the top. The table below is kept as the original record.

| ID | Question | Default if unanswered | Affects |
|---|---|---|---|
| OQ-F20-01 | **Where is the farmer selected?** No screen in the flow shows farmer selection, yet every rule requires it. | Added to the review screen's `Issue details` | F20/F21 UX |
| OQ-F20-02 | What is the **account balance** vs **wallet balance** vs **available credit**? The reference shows ₹18,000 / ₹8,000 / ₹9,196 interchangeably. | One ledger; `accountBalance` = posted net, `walletAvailable` = net − holds | F21, F22, F08 |
| OQ-F20-03 | Is a farmer purchase on **credit** (unpaid balance) allowed, or must it always be settled by wallet/cash/UPI at issue? | Always settled at issue; no farmer receivables | F21, F22 |
| OQ-F20-04 | May the farmer-facing catalogue show the **supplier name** and the FPC's **purchase price**? They are identical to Flow 03's. | Hide supplier; show a single selling price | F20 |
| OQ-F20-05 | Farmer identifier: the document uses `F-001`, the system uses `MemberCode`. Which is displayed and stored as the snapshot? | `MemberCode` | F21, F22 |
| OQ-F20-06 | Are **fractional quantities** permitted (the flow explicitly leaves this open)? | Whole units only for packaged goods; 3 decimals for kg/litre | F20, schema |
| OQ-F20-07 | Which document is correct: `Purchase Order`, `Farmer Purchase`, `Sales Invoice` or `Stock Issue Receipt`? The reference title is a supplier PO. | `Farmer Issue Receipt` (farmer-facing), numbered separately from supplier POs | F22 |
| OQ-F20-08 | **Stage model**: single atomic issue, or order (`Placed`, reserved) → issue (stock + debit)? | Single atomic issue with status `Issued` | F21, F22, schema |
| OQ-F20-09 | Is UPI a **live gateway** or a manually recorded reference? Is the reference mandatory? | Manual recording; reference mandatory | F21 |
| OQ-F20-10 | Does the FPC extend **credit** to farmers (outstanding dues) beyond wallet/cash/UPI? | No | F21, F22 |
| OQ-F20-11 | GST on input sales: is the line total `amount + GST`, and is the sale taxed at the same rate the FPC paid? Every reference example is 0%. | Same tax configuration; total = amount + GST | F20, F22 |
| OQ-F20-12 | What are `SAL-IN-2026-0003` and `SAL-IN-RCP-2026-0003`, and how do they relate to the transaction number? | One transaction number + one receipt number, both unique, no third reference | F22 |
| OQ-F20-13 | Navigation placement: `Agri Business` module group (as the reference's `02` tab implies) or under `Business Operations`? | `Agri Business → Farmer order products` | routing, nav |
| OQ-F20-14 | Is **cancellation** in scope? No action is shown. | Out of scope; no cancel button | F22, status model |
| OQ-F20-15 | Must the documented 27 acceptance criteria include a **history screen** (listed in §12 but no screen supplied)? | Build a minimal history list | F20–F22 |
| OQ-F20-16 | Who is the `Store Attendant` — the logged-in operator, or a per-store attendant master? | Logged-in operator (audit user) | F22 |
