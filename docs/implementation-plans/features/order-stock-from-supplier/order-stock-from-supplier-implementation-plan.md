# Order Stock from Supplier — Implementation Plan (Flow 03)

**Feature ID:** F15–F19
**Status:** Plan only — not implemented. No source, API, schema or migration was changed.
**Sources:** `Feature Documentation.docx` — Flow 03 "Order Stock from Supplier" (§1–§15, five screens); the five supplied reference screens; source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`.
**Companions:** `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md`, `03-cross-feature-reusable-components-matrix.md`, `order-stock-from-supplier-checklist.md`.

> **Audit correction (v5).** The stock tables are the shared `inventory_stock_ledger` and `inventory_stock_balances` (with `stock_domain = Input` and `item_ref_id`), not a separate `inventory_events`/`input_stock_balances` pair; the movement enum is the shared `InventoryMovementType { Inward, Outward, Reversal }`. The renaming is in §16 and §17 below. Purchase orders remain owned by this flow; supplier invoices are owned by Supplier Management (Flow 05). No requirement or rule changed.

**Module naming in the document:** section `Services · Purchase Orders & Store Supply` under "Services & Input Procurement". The breadcrumb in the reference screens still reads `Farmer management / Produce purchases` — that is demo chrome and conflicts with the screen's own H1 (reported in §4.2, item R-14).

---

## 1. Feature overview and business objective

**What it does.** Lets an FPC administrator browse a catalogue of agricultural **input** products (seeds, fertilisers, pesticides, equipment, tools, farming inputs), assemble a cart, check out against a **registered supplier** and a **receiving store/warehouse**, then place a purchase order that is generated as a printable document. Later, when goods actually arrive, the operator records a **goods receipt** against that PO with a delivery-challan reference and per-item receiving quantities, which posts the received quantity into warehouse input stock and logs an inward inventory event.

**Direction:** Supplier → FPC (inward procurement of **inputs**, not produce). This is a different business object from Flow 01, which procures **produce** from **farmers**.

**Business objective.** Give the FPC a single, auditable path for buying farm inputs: commit to a supplier at an agreed price/tax, track delivery status (pending → partial → received), and ensure that warehouse stock increases **only** by what is physically received and confirmed — never by the mere creation of a purchase order (Flow 03 §15 key business distinction, §11.1).

**Primary role:** `FpcAdmin`. `TsfAdmin` is read-only across the platform today.

**Consequences of the core rule:** ordered quantity ≠ received quantity, always. A PO for 100 kg that receives 60 kg leaves 40 kg outstanding, moves the PO to `Partially Received`, and increases stock by 60 kg only.

---

## 2. Requirements extracted from Feature 03 of the document

### 2.1 Catalogue & cart (F15, §3)

| Requirement | Source |
|---|---|
| Page: section `Services · Purchase Orders & Store Supply`; description "Procure high-quality seeds, fertilizers, and equipment from verified suppliers directly into FPC stores and warehouses." | §3.1 |
| Two tabs: `Product Catalogue & Cart`, `Purchase Orders`; `12 Products Available in Master Catalogue`; `View Purchase Orders` action with a count | §3.1 |
| Search placeholder "Search seed, fertiliser, pesticide, equipment..." | §3.2 |
| Category filters: All, Seeds, Fertiliser, Pesticide, Equipment, Tools, Farming inputs | §3.2 |
| Search by product name / supported product information; filter by category; results update; **cart selections preserved while searching or filtering** | §3.2 |
| Product card shows: category, available quantity, name, packaging/unit, supplier, batch number, expiry, unit price, GST %, quantity selector, Add button / cart-quantity status | §3.3 |
| Units differ per product (kg, bags, litres, units, nos); system must not assume kg | §3.3.2 |
| Quantity selector `− n +`; prevent negative; add selected quantity to cart; show updated cart quantity; validate against the product's unit | §3.3.3 |
| Cart panel `Your Order Cart`: product, unit price, GST %, quantity, subtotal, total items, subtotal, applicable GST, grand total, `Clear all`, `Proceed to Checkout` | §3.4 |
| `Clear all` removes items, resets catalogue quantities and recalculates totals | §3.4 |
| `Proceed to Checkout` requires ≥ 1 product, transfers the cart, preserves product IDs, quantities, units, rates and tax, and opens checkout | §3.4 |
| Cart is not a purchase order | §3.4 |

### 2.2 Checkout (F16, §4)

| Requirement | Source |
|---|---|
| Four numbered sections; heading unchanged; `Back to Cart & Products`; right rail "Purchase Order Checkout · N Items Selected" | §4 |
| **1. Supplier Selection (Mandatory)** — "Select the registered input supplier from your Supplier Master. All tax, contact and credit terms will be linked to the order." Supplier card shows supplier, supplier ID, category, contact person, mobile/phone, GSTIN, registered address, payment terms + `Change` | §4.1 |
| Supplier must come from the Supplier Master, not free text; associated by supplier ID; `Change` preserves cart items and re-evaluates supplier-specific pricing/tax/terms where supported | §4.1 |
| **2. Delivery Store & Warehouse Destination (Mandatory)** — receiving godown/store; store ID, name, location, receiving address, manager, contact phone + `Change` | §4.2 |
| **3. Schedule & Order Details** — Auto PO Number (system-generated, unique within FPC/business scope), Order Date, **Expected Delivery Date (required)** | §4.3 |
| **4. Ordered Products & Tax Summary** — columns SL, product name, category, ordered quantity, unit price, GST %, GST amount, total; amount in words; subtotal, applicable GST, grand total; `Back to Cart`; `Confirm & Place Purchase Order` | §4.4 |
| Confirm validates supplier, warehouse, order date, expected delivery, product details, quantities, prices and tax; recalculates financials; finalises the PO number; saves PO + lines; sets the initial delivery status; generates the document; shows confirmation | §4.4 |
| `Back to Cart` preserves selections and does not create an order | §4.4 |

### 2.3 PO document (F17, §5)

| Requirement | Source |
|---|---|
| Success modal "Purchase Order Created Successfully" with the reference, status `Pending Delivery`, and the inventory-on-receipt message | §5.1 |
| **Creating a PO must not increase stock** | §5.1 |
| Header: logo, FPC legal name, registered office, CIN, GSTIN, PAN, email, phone, title `PURCHASE ORDER`, PO number, date, status | §5.2 |
| Vendor/supplier block: supplier ID, GSTIN, contact, phone, address, payment terms — must match the selection | §5.3 |
| Delivery destination block: store ID, address, manager, contact, expected delivery — must match the selection | §5.4 |
| Product table: ordered quantity, **received 0**, unit rate, GST %, GST amount, total | §5.5 |
| Financial summary: subtotal, applicable GST, grand total, amount in words | §5.6 |
| Remarks / Instructions displayed | §5.6 |
| Terms: statutory conformity (FSSAI/Seed Act), challan + tax invoice required, final inward subject to quality and weighment verification | §5.7 |
| Authorised signature | §5.8 |
| Actions: Download File, Print Purchase Order, Close (does not cancel) | §5.9 |

### 2.4 PO listing (F18, §6)

| Requirement | Source |
|---|---|
| Tabs; `New Purchase Order`; five KPI cards (Total Orders, Pending Delivery, Partially Received, Completed/Received, Total Value) | §6.1–§6.2 |
| Search by PO number, supplier, store or product | §6.3 |
| Status filters All / Pending Delivery / Partially Received / Received / Cancelled; independent of search, combinable | §6.3 |
| Table: PO Number, Order Date, Supplier, Delivery Store, Total, Expected Delivery, Status, Actions | §6.4 |
| `View` opens the PO with supplier, warehouse, products, quantities, rates, tax, totals, received/remaining, status | §6.5 |
| `Receive` appears only for orders with outstanding quantity; opens the receipt screen with PO data preloaded | §6.6 |

### 2.5 Goods receipt & inward (F19, §7)

| Requirement | Source |
|---|---|
| Modal `Receive Goods & Inward Stock · PO-…`; confirms receipt updates warehouse input stock and logs an Inward Inventory Event | §7 |
| Supplier + delivery warehouse shown and automatically associated | §7.1 |
| **Delivery Challan / Invoice No.\*** mandatory non-empty | §7.2 |
| Receiving Officer captured and preserved (mandatory status not established) | §7.3 |
| Warehouse Bay / Inspection Notes optional | §7.4 |
| Table: Product Name, Ordered, Received, Remaining, Receiving Now | §7.5 |
| `Receive All Remaining Outstanding` fills each eligible product's receiving-now with its outstanding quantity, never exceeding remaining, respecting units | §7.5 |
| Partial receipts supported; multiple receipts per PO; after confirmation the order stays `Partially Received` if quantity remains | §7.6, §8.3 |
| On confirmation: save receipt, record quantities, update warehouse stock, log inward event, update cumulative received, recalculate remaining, update PO status | §7.7 |
| `Cancel` closes with no side effects | §7.8 |
| `Confirm Goods Receipt & Update Inventory` validates challan + quantities (> 0, ≤ remaining), associates PO/supplier/warehouse, saves officer and notes, records the receipt, updates stock, creates the inward event, recalculates, updates status, reports the result | §7.9 |

### 2.6 Status model (§8)

| Status | Meaning | Inventory effect |
|---|---|---|
| `Pending Delivery` | PO created, nothing received | none |
| `Partially Received` | some quantity received, outstanding remains | received quantity added |
| `Received` | all ordered quantities received | full ordered quantity cumulatively received |
| `Cancelled` | PO cancelled | no further receipt permitted |

Status must be **computed from receipt records**, not set manually (§8.2).

### 2.7 Consolidated business rules (§11)

At least one product; quantity > 0; registered supplier mandatory and eligible; receiving destination mandatory; valid order date; **expected delivery date mandatory**; valid price; GST per tax configuration; totals recalculated on every change; unique PO number; challan reference mandatory for receipt; receipt quantity ≤ outstanding; partial receipts supported; inventory updated only after confirmed receipt; inward event logged; `Received` only when all quantities are received; cancelled orders cannot be received; document generated from saved PO data (§11 table).

---

## 3. Detailed user workflow

```
[Product Catalogue & Cart]
  search / filter by category (cart preserved)
  per product card: see availability, supplier, batch, expiry, price, GST
  set quantity with −/+ → Add   (or adjust an item already in the cart)
  cart panel: totals update; Clear all resets
  → Proceed to Checkout (requires ≥1 item)

[Purchase Order Checkout]
  1. Supplier (mandatory)  → choose from Supplier Master → supplier card loads (ID, category, contact, GSTIN, address, payment terms)
     Change supplier → cart preserved, pricing/tax re-evaluated
  2. Delivery store/warehouse (mandatory) → choose → store card loads (ID, location, address, manager, phone)
     Change store → supplier and products preserved
  3. Schedule: Auto PO Number (system) + Order Date + Expected Delivery Date (mandatory)
  4. Ordered products & tax summary + amount in words + subtotal/GST/grand total
     ← Back to Cart      → Confirm & Place Purchase Order (validates, recalculates, saves PO + lines,
                                                            sets Pending Delivery, generates document)
[PO document modal]
  Download / Print / Close (order unchanged; stock unchanged)

[Purchase Orders listing]
  KPI cards + search + status filter
  View → PO detail (ordered vs received vs remaining)
  Receive (only with outstanding quantity)
        → [Receive Goods & Inward Stock]
             challan no.* + receiving officer + inspection notes (optional)
             ordered / received / remaining / receiving now (or Receive All Remaining Outstanding)
             Cancel  → nothing saved
             Confirm → receipt saved, stock + received qty, inward event, PO status recomputed
```

No approval, payment-to-supplier, or invoice-matching step is included in Flow 03's screens.

---

## 4. Screen and section breakdown

### 4.1 Reference image analysis (visual inventory)

**Image 1 — Product Catalogue & Cart**
- Two-line header: H1 `Services · Purchase Orders & Store Supply`; subtitle; right outline button `View Purchase Orders (4)`.
- Tab strip: `Product Catalogue & Cart` (active, dark underline) with a **cart badge "3"**; `Purchase Orders` with badge **"0"**. Right-aligned `12 Products Available in Master Catalogue`.
- Search field with magnifier icon; filter pills `All` (active, filled dark green), `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `Farming inputs`.
- 3×3 product grid. Card anatomy: category chip (e.g. `SEEDS`) + right-aligned availability `776 kg available`; bold product name; descriptor line `Per kg · Utkal Agro Inputs Pvt Ltd` (one card reads `Per kg · Verified Supplier`); batch/expiry line `Batch: MTU-1010-2610 · Exp: 30 Jun 2027`; divider; price `Rs 52 /kg` with a GST chip `GST 0%`; bottom row = quantity stepper `− 3 +` plus either the green text `3 in cart` (for the carted product) or an outline `+ Add` button.
- Visible values: Paddy seed MTU-1010 776 kg @ Rs 52/kg GST 0%; DAP fertiliser 219 bag @ Rs 1,350/bag GST 5%; Urea 401 bag @ Rs 267/bag GST 5%; Vermicompost 258 bag @ Rs 350/bag GST 5%; Neem pesticide 140 litre @ Rs 420/litre GST 18%; Maize hybrid seed 59 kg @ Rs 310/kg GST 0%; Knapsack Sprayer 16L 45 unit @ Rs 1,850/unit GST 12%; Hand Weeder / Cono Weeder 60 unit @ Rs 750/unit GST 0%; Tarpaulin Sheet 24×18 ft 80 nos @ Rs 1,200/nos GST 18%.
- Three further cards are partially visible with only chips and availability: `SEEDS · 120 kit available`, `FERTILISER · 85 litre available`, `FERTILISER · 70 pack available` (details unreadable — do not invent).
- Right panel `Your Order Cart` with `Clear all`: one line `Paddy seed MTU-1010`, `Rs 52 /kg · GST 0%`, stepper `− 3 +`, amount `Rs 156`; summary `Total items: 1 lines (3 units)`, `Subtotal Rs 156`, `Applicable GST Rs 0`, `Grand Total: Rs 156`; full-width `Proceed to Checkout →`.

**Image 2 — Purchase Order Checkout**
- Same H1/tabs/right caption. Row: `← Back to Cart & Products` (outline) and right text `Purchase Order Checkout · 1 Items Selected`.
- Card 1 `1. Supplier Selection (Mandatory)` with right badge `✓ Verified Supplier Selected`; helper text; select showing `Utkal Agro Inputs Pvt Ltd`; supplier sub-card (tinted) with icon, name, chips `SUP-001` and `FERTILISER`, and labelled fields CONTACT PERSON / MOBILE / PHONE / GSTIN / REGISTERED ADDRESS / PAYMENT TERMS (`30 Days Net`), plus `Change`.
- Card 2 `2. Delivery Store & Warehouse Destination (Mandatory)` with badge `✓ Warehouse Confirmed`; select showing `Main FPC Store & Agro Centre (Keonjhar)`; store sub-card with chip `STR-01` and fields STORE LOCATION / RECEIVING ADDRESS / STORE MANAGER (`Mamata Jena`) / CONTACT PHONE, plus `Change`.
- Card 3 `3. Schedule & Order Details` with right text `Auto PO Number: PO-2026-0005`; inputs `Order Date` (`11 Dec 2026`) and `Expected Delivery Date *` (`18-12-2026`, calendar icon).
- Card 4 `4. Ordered Products & Tax Summary` with right text `1 Products`; table `SL. | PRODUCT NAME | CATEGORY | ORDERED QTY | UNIT PRICE | GST % | GST AMT | TOTAL (₹)`; row `1 | Paddy seed MTU-1010 / Per kg | SEEDS | 3 kg | Rs 52 | 0% | Rs 0 | Rs 156`; `AMOUNT IN WORDS` → "Rupees One Hundred Fifty Six Only"; summary box Subtotal `Rs 156`, Applicable GST `Rs 0`, Grand Total `Rs 156`; footer `← Back to Cart` and `Confirm & Place Purchase Order ⓘ`.
- Note: `Order Date` renders `11 Dec 2026` while `Expected Delivery Date` renders `18-12-2026` — two date formats in one card.

**Image 3 — Purchase Order document (modal)**
- Title `Purchase Order Created Successfully` + `×`; green bordered banner "Purchase Order PO-2026-0005 has been created with status Pending Delivery. Inventory will be updated upon goods receipt."
- Letterhead (logo, `Green Valley Farmer Producer Company Ltd.`, registered office, `CIN: U01100OD2021PTC035612 | GSTIN: 21AAACG1234F1Z5 | PAN: AAACG1234F`, email, `Tel: +91 9437004412`); right `PURCHASE ORDER`, `PO No: PO-2026-0005`, `Date: 11 Dec 2026`, badge `Pending Delivery`.
- Left block `VENDOR / SUPPLIER`: `Utkal Agro Inputs Pvt Ltd`, `Supplier ID: SUP-001`, `GSTIN: 21AABCU1234A1Z5`, `Contact: Anil Mishra (06742550001)`, `Address: Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha 758001`, `Payment Terms: 30 Days Net`.
- Right block `DELIVERY DESTINATION / WAREHOUSE`: `Main FPC Store & Agro Centre (Keonjhar)`, `Store ID: STR-01`, address, `Store Manager: Mamata Jena (+91 9437004412)`, `Expected Delivery Date:` **`18 Dec 2026`** (emphasised).
- Product table `SL. | PRODUCT DESCRIPTION | CATEGORY | QUANTITY | UNIT RATE | GST % | GST AMT | TOTAL (₹)`; row `1 | Paddy seed MTU-1010 / Per kg | SEEDS | 3 kg` **with a second line `Received: 0 kg`** | `Rs 52 | 0% | Rs 0 | Rs 156`.
- `AMOUNT IN WORDS` "Rupees One Hundred Fifty Six Only"; summary Subtotal `Rs 156`, Applicable GST `Rs 0`, Grand Total `Rs 156` (double underline).
- Remarks box: "Remarks / Instructions: Delivery at specified warehouse unloading dock with test certification."
- `Terms & Conditions:` 1. statutory FSSAI/Seed Act conformity, 2. Delivery Challan and Tax Invoice must accompany the consignment, 3. final inventory inward subject to quality and weighment verification at destination.
- `Authorized Signatory / Green Valley FPC Ltd.`; footer `Download File`, `Print Purchase Order`, `Close`.

**Image 4 — Purchase Orders listing**
- H1 + subtitle; right `New Purchase Order` (dark green).
- Tabs `Product Catalogue & Cart` (no badge) and `Purchase Orders` (badge `0`).
- Five KPI cards: `TOTAL ORDERS 5` / "All recorded POs"; `PENDING DELIVERY 2` (amber value) / "Awaiting supplier dispatch"; `PARTIALLY RECEIVED 1` (blue value) / "Partial goods inwarded"; `COMPLETED / RECEIVED 2` (green value) / "Fully received & stocked"; `TOTAL VALUE Rs 1,38,606` / "Cumulative procurement".
- Search `Search by PO Number, Supplier, Store or Product...`; pills `All` (active) `Pending Delivery` `Partially Received` `Received` `Cancelled`.
- Table columns: `PO NUMBER | ORDER DATE | SUPPLIER | DELIVERY STORE | TOTAL (₹) / EXPECTED DELIVERY | STATUS | ACTIONS`.
- Rows: `PO-2026-0005 | 11 Dec 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | Main FPC Store & Agro Centre (Keonjhar) · Village Green Valley, Keonjhar Sadar | Rs 156 | 18 Dec 2026 | Pending Delivery | View · Receive`; `PO-2026-0004 | 11 Dec 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | same store | Rs 746 | 18 Dec 2026 | Received (green) | View`; `PO-2026-0003 | 28 Oct 2026 | GreenShield Crop Care · SUP-003 | same store | Rs 29,736 | 05 Nov 2026 | Pending Delivery | View · Receive`; `PO-2026-0002 | 20 Oct 2026 | Kalinga Seed Corporation · SUP-002 | Satellite Store & Depot (Pitamahal) · Pitamahal, Keonjhar | Rs 25,900 | 28 Oct 2026 | Partially Received (blue) | View · Receive`; `PO-2026-0001 | 15 Oct 2026 | Utkal Agro Inputs Pvt Ltd · SUP-001 | Main FPC Store & Agro Centre (Keonjhar) | Rs 82,068 | 22 Oct 2026 | Received | View`.
- Arithmetic check: the five totals sum to **₹1,38,606**, matching the KPI; status counts 2 / 1 / 2 also match the rows.

**Image 5 — Receive Goods & Inward Stock**
- Header icon + `Receive Goods & Inward Stock · PO-2026-0005` + `×`.
- Tinted info strip: `SUPPLIER / Utkal Agro Inputs Pvt Ltd` and `DELIVERY WAREHOUSE / Main FPC Store & Agro Centre (Keonjhar)`.
- `Delivery Challan / Invoice No. *` = `DC-53767`; `Receiving Officer` showing `Bijay Kumar Mohanty` in muted type (filled value or placeholder is ambiguous); `Warehouse Bay / Inspection Notes (Optional)` with placeholder "e.g. Inspected and stacked in Bay A2. Bags intact."
- `Item Quantities to Inward into Inventory` with right link `Receive All Remaining Outstanding`.
- Table `PRODUCT NAME | ORDERED | RECEIVED | REMAINING | RECEIVING NOW *`: `Paddy seed MTU-1010 / Per kg | 3 kg | 0 kg (green) | 3 kg (orange) | [3] kg` (numeric input with unit suffix outside the box).
- Shield banner: "Confirming receipt will immediately update warehouse input stock and log an Inward Inventory Event."
- Footer `Cancel` (outline) and `Confirm Goods Receipt & Update Inventory` (dark green).

### 4.2 Image ↔ document discrepancies (reported, not resolved)

| # | Image | Document | Consequence |
|---|---|---|---|
| R-01 | `View Purchase Orders (4)` and tab badge `0` in images 1–2, but the listing shows **5** orders and the tab badge reads `0` on the listing too | §12.1/§12.2 already flag the count mismatch; the badge's meaning is undefined | One source per count; define what the badge counts (OQ-S11) |
| R-02 | Cart badge shows `3` for one line of 3 units | no definition of "items" | Badge must equal an explicitly named metric (units vs lines) — OQ-S11 |
| R-03 | `Auto PO Number: PO-2026-0005` is displayed on checkout **before** creation, yet `PO-2026-0005` already exists as Pending Delivery in the listing | §4.3 says the number is displayed automatically and unique within scope | Preview vs allocation must be designed so no duplicate can be issued (OQ-S06) |
| R-04 | A product card reads `Per kg · Verified Supplier` (no supplier name) while others name the supplier | §12.4 asks whether products are supplier-bound | Supplier display must come from the product-supplier link, not free text (OQ-S03) |
| R-05 | Catalogue availability (e.g. `776 kg available`) with no label of whose stock | §12.3 explicitly asks what this figure represents | Must be labelled and computed from a defined source (OQ-S02) |
| R-06 | `Order Date` shows `11 Dec 2026`; `Expected Delivery Date` shows `18-12-2026`; the document shows `18 Dec 2026` | — | One display format decision (OQ-S13) |
| R-07 | `Receiving Officer` value is muted like a placeholder | §7.3 says mandatory status is not established | Decide mandatory/optional and prefill behaviour (OQ-S09) |
| R-08 | The receipt modal shows no batch, quality, rejected-quantity or accepted-quantity fields, though the PO terms promise quality and weighment verification | §11.3/§12.8 flag this | Receipt accepted/rejected/batch handling needs a decision (OQ-S10) |
| R-09 | The PO document says "Inventory will be updated upon goods receipt" and shows `Received: 0 kg` | consistent with §5.1/§5.5 | keep this wording for Flow 03 (unlike Flow 02) |
| R-10 | Breadcrumb `Farmer management / Produce purchases` on all screens carrying an input-purchase flow | §3.1 places it under Services & Input Procurement | Navigation placement is ours to choose inside the existing shell (OQ-S14) |
| R-11 | `Purchase Orders` tab badge is `0` while five orders exist | §12.2 | same as R-01 |
| R-12 | Card 3 shows `Auto PO Number` with no `*`, whereas supplier/warehouse/delivery date are mandatory and marked | §4.3 | PO number is system-generated, not user input — confirm read-only |
| R-13 | Cart quantity stepper inside the cart has no visible remove/delete affordance other than `Clear all` | §3.4 | Item-level removal behaviour to confirm (OQ-S08) |
| R-14 | H1 says `Services · Purchase Orders & Store Supply` under breadcrumb `Farmer management` | §3.1 | keep H1; use the project's real module grouping |

---

## 5. Field-by-field specifications

`Req` = required. Client rules are shown; the server enforces them authoritatively.

### 5.1 Catalogue & cart (F15)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Search text | text input with icon | No | trimmed; debounced; matches product name (and code where supported) | catalogue query | `Input` + `useDebouncedValue` |
| Category filter | filter pills (single select) | No | one of All/Seeds/Fertiliser/Pesticide/Equipment/Tools/Farming inputs | static enum | `FilterPills` |
| Product category chip | read-only badge | — | from product | catalogue item | `Badge` |
| Available quantity | read-only text | — | must be labelled with its meaning and unit | stock source (OQ-S02) | text / `MoneyValue`-style unit formatter |
| Product name | read-only heading | — | from catalogue | catalogue item | `ProductCard` |
| Packaging / descriptor | read-only | — | e.g. `Per kg`, `50 kg bag` | catalogue item | `ProductCard` |
| Supplier name | read-only | — | from product-supplier link | supplier-product link | `ProductCard` |
| Batch number | read-only | — | shown when tracked | product batch | `ProductCard` |
| Expiry date | read-only date | — | shown when applicable (`N/A` allowed) | product batch | `formatDateToDMY` |
| Unit price | read-only | — | > 0 | product/supplier price | `MoneyValue` |
| GST % | read-only chip | — | 0/5/12/18 per tax config | tax config | `Badge` |
| Quantity stepper | numeric stepper | Yes (to add) | integer ≥ 0; > 0 to add; never negative | user input | `QuantityStepper` |
| `Add` / `in cart` indicator | action / status | — | disabled at 0; respects availability | derived | `Button` / `Badge` |
| Cart line: product, unit price, GST %, quantity, amount | read-only + stepper | — | amount = qty × price; qty editable in cart | cart state | `CartPanel` |
| Cart totals: total items, subtotal, applicable GST, grand total | read-only | — | recomputed on every change; grand = subtotal + GST | computed | `TotalsCard` |
| `Clear all` | action | — | clears cart and resets catalogue quantities | — | `Button` |
| `Proceed to Checkout` | action | Yes (≥1 item) | disabled on empty cart | — | `Button` |
| Cart badge / tab badge | badge | — | metric must be defined (OQ-S11) | derived | `Badge` (`count`) |

### 5.2 Checkout (F16)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier | searchable select | **Yes** | exists in Supplier Master; `Active`; belongs to the FPC; eligible for procurement | `GET /suppliers` (existing DTO has `supplierCode`, `businessName`, `supplierCategory`, `paymentTermsDays`, `status`) | `EntitySelect` |
| Supplier card (ID, category, contact person, phone, GSTIN, address, payment terms) | read-only block | — | must equal the selected supplier record | supplier/business-partner DTOs | `SupplierSummaryCard` |
| `Change` (supplier) | action | — | cart preserved; pricing/tax re-evaluated | — | `Button` |
| Delivery store | searchable select | **Yes** | active `Store` of the FPC (`Warehouse` preferred); eligible as receiving location | `GET /stores` | `EntitySelect` |
| Store card (ID, location, receiving address, manager, contact) | read-only block | — | must equal the selected store | store DTO | `StoreSummaryCard` |
| `Change` (store) | action | — | supplier/products preserved | — | `Button` |
| Auto PO number | read-only text | — | system-generated; unique; preview vs allocation (OQ-S06) | sequence endpoint | text |
| Order date | date picker | Yes | valid date; default today; not future beyond policy | user input | `DatePicker` |
| Expected delivery date | date picker | **Yes** | valid; ≥ order date (recommended) | user input | `DatePicker` |
| Ordered products table (SL, name, category, qty, unit price, GST %, GST amount, total) | read-only table | — | mirrors the cart exactly | cart state | `ReadOnlyLineTable` |
| Amount in words | read-only | — | from grand total | server | `AmountInWords` |
| Subtotal / applicable GST / grand total | read-only | — | grand = subtotal + GST | server/client computation | `TotalsCard` |
| `Back to Cart` | action | — | preserves cart; creates nothing | — | `Button` |
| `Confirm & Place Purchase Order` | submit | Yes | disabled while pending; idempotent | — | `Button isLoading` |

### 5.3 PO document (F17) — all read-only from the stored PO

Letterhead (FPC logo, legal name, registered office, CIN, GSTIN, PAN, email, phone) · title `PURCHASE ORDER` · PO number · date · status badge · vendor block (supplier ID, name, GSTIN, contact, phone, address, payment terms) · delivery destination block (store ID, name, address, manager, contact, **expected delivery**) · product rows (SL, description incl. packing, category, ordered qty, **received qty**, unit rate, GST %, GST amount, total) · amount in words · subtotal · GST total · grand total · remarks/instructions · terms & conditions · signature.

### 5.4 PO listing (F18)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| KPI: total orders, pending, partially received, received, total value | stat cards | — | computed from the same dataset as the table | list/summary endpoint | `StatCard` |
| Search | text | No | PO number, supplier, store, product | query | `Input` + `useDebouncedValue` |
| Status filter | filter pills | No | All / Pending Delivery / Partially Received / Received / Cancelled; combinable with search | static enum | `FilterPills` |
| Table rows | table | — | PO number, order date, supplier (+code), store (+location), total, expected delivery, status, actions | paged query | `Table` |
| `View` | action | — | opens PO detail (ordered/received/remaining) | detail endpoint | `Button` |
| `Receive` | action | — | shown only when outstanding > 0 and status ≠ Cancelled | derived | `Button` |
| `New Purchase Order` | action | — | returns to the catalogue with a fresh cart | — | `Button` |
| Pagination | pagination | — | server-side | paged result | `Pagination` + `usePaginationState` |

### 5.5 Goods receipt (F19)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier / warehouse strip | read-only | — | derived from the PO; not editable | PO record | info strip |
| Delivery Challan / Invoice No. | text | **Yes** | trimmed, non-empty, ≤ 64 chars; uniqueness policy TBD (OQ-S12) | user input | `Input` |
| Receiving Officer | text (prefillable) | Per OQ-S09 | trimmed, ≤ 150 chars | user input / current user | `Input` |
| Warehouse Bay / Inspection Notes | textarea | No | ≤ 500 chars | user input | `Textarea` |
| Ordered quantity | read-only | — | from PO line | PO line | `ReceiveQuantityTable` |
| Received (to date) | read-only | — | cumulative from prior receipts | PO line aggregate | `ReceiveQuantityTable` |
| Remaining | read-only | — | ordered − received (never negative) | computed | `ReceiveQuantityTable` |
| Receiving Now | numeric input + unit suffix | Yes (per submitted line) | > 0 for submitted lines; ≤ remaining; unit locked to the line unit; ≤ 3 decimals | user input | `ReceiveQuantityTable` |
| `Receive All Remaining Outstanding` | action | — | fills each line's receiving-now = remaining; respects units | — | `Button` |
| `Cancel` | action | — | closes; no writes | — | `Button` |
| `Confirm Goods Receipt & Update Inventory` | submit | Yes | validates challan + quantities; idempotent | — | `Button isLoading` |

---

## 6. Required and optional fields (summary)

**Required**
- Cart: at least one product; each added line quantity > 0.
- Checkout: supplier, delivery store, order date, expected delivery date; (PO number is system-generated).
- Receipt: delivery challan / invoice number; at least one line with receiving-now > 0.
- Listing filters: none required (All default).

**Optional**
- Search text, category filter, status filter, pagination.
- Receiving officer (pending OQ-S09), inspection notes.
- Remarks/instructions on the PO (source not shown — OQ-S07).

**System-generated / not user-editable**
- PO number, PO status, received quantity, remaining quantity, GST amount, totals, amount in words, supplier card fields, store card fields, document contents.

---

## 7. Validation rules

| # | Rule | Where |
|---|---|---|
| V-01 | Cart must contain ≥ 1 item before checkout | client + server |
| V-02 | Added quantity > 0 and ≤ available quantity for that product | client + server |
| V-03 | Steppers cannot go below 0; no negative quantities | client |
| V-04 | Supplier required, must exist in Supplier Master, be `Active` and belong to the tenant | server |
| V-05 | Delivery store required, active, tenant-owned | server |
| V-06 | Order date required and valid; expected delivery date required and not before the order date | client + server |
| V-07 | Every cart line must still be valid and available at confirm time (re-validate, do not trust the cart) | server |
| V-08 | Unit price > 0; GST % resolved server-side from tax configuration | server |
| V-09 | Totals recomputed server-side; client mismatch ⇒ 422 | server |
| V-10 | PO number unique per FPC (and FY if the format embeds the year) | server |
| V-11 | Confirm/receipt submit is idempotent (no duplicate PO, no duplicate receipt, no duplicate inward event) | server |
| V-12 | Challan/invoice number mandatory, non-empty | client + server |
| V-13 | Receiving-now > 0 for submitted lines and ≤ remaining quantity | client + server |
| V-14 | Receipt quantity must respect the line unit; no unit mixing | server |
| V-15 | PO status transitions only via receipt records: `Pending Delivery → Partially Received → Received`; `Cancelled` blocks receipts | server |
| V-16 | Cancelled POs cannot be received and must not show a `Receive` action | client + server |
| V-17 | Supplier and store on the receipt must equal the PO's values (not user-selectable) | server |
| V-18 | All money in `numeric(18,2)`; quantities `numeric(18,3)`; no floating-point rounding drift | server |

---

## 8. Business rules and calculations

### 8.1 From the document

| # | Rule | Source |
|---|---|---|
| BR-01 | At least one product must be selected | §11 |
| BR-02 | Quantity must be greater than zero | §11 |
| BR-03 | Registered supplier selection is mandatory; supplier must be eligible | §11 |
| BR-04 | Receiving destination is mandatory | §11 |
| BR-05 | Valid order date required; **expected delivery date is mandatory** | §11 |
| BR-06 | Valid applicable purchase price | §11 |
| BR-07 | GST calculated from applicable tax configuration | §11 |
| BR-08 | Cart totals recalculated after every quantity change | §11 |
| BR-09 | Purchase order must have a unique PO number | §11 |
| BR-10 | Delivery challan/invoice reference is mandatory for goods receipt | §11 |
| BR-11 | Receipt quantity cannot exceed outstanding quantity | §11 |
| BR-12 | Partial receipts must be supported; multiple receipts per PO | §11, §8.3 |
| BR-13 | Inventory updated only after confirmed receipt | §11, §7.7 |
| BR-14 | An inward inventory event is logged for confirmed receipts | §11 |
| BR-15 | `Received` set only after all ordered quantities are received | §11, §8.2 |
| BR-16 | Cancelled orders must prevent further receipt processing | §11 |
| BR-17 | Document generated from the saved PO, not from sample data | §11, §15 |
| BR-18 | Ordered quantity and received quantity are never the same value | §11.1 |
| BR-19 | Duplicate receipt prevention: repeated clicks, network retries, concurrent receipts must not double-post | §11.2 |
| BR-20 | Batch tracking: the catalogue shows batches, but the receipt screen shows none — do not assume the catalogue batch is the delivered batch | §11.3 |
| BR-21 | PO creation alone must not increase stock | §5.1, §15 |

### 8.2 Calculations (and where the evidence stops)

| Calculation | Formula | Evidence / note |
|---|---|---|
| Line net amount | `round(quantity × unitPrice, 2)` | image 1 (`3 × 52 = 156`) and §3.4 |
| Line GST amount | `round(netAmount × gstPercentage / 100, 2)` | §4.4 columns; the only example is 0% so the arithmetic cannot be confirmed from the images (OQ-S05) |
| Line total | `netAmount + gstAmount` | §4.4 "TOTAL (₹)" column; the reference's 0% row equals the net amount |
| Subtotal | `Σ netAmount` | §4.4 summary |
| Applicable GST | `Σ gstAmount` | §4.4 summary |
| Grand total | `subtotal + applicableGst` | §4.4 summary; document repeats it |
| Amount in words | from grand total, Indian numbering | §4.4, document |
| Remaining quantity | `max(0, ordered − cumulativeReceived)` | §7.5, §8.2 |
| PO status | none received ⇒ `Pending Delivery`; some but not all ⇒ `Partially Received`; all ⇒ `Received` | §8.2 |
| KPI total value | `Σ grandTotal` over the filtered set | image 4 (5 orders = Rs 1,38,606) |
| Stock on receipt | `+= receivingNow` per product+store | §7.7 |

**Not documented — must not be invented:** freight/other charges, discounts, round-off adjustments, tax-inclusive pricing, valuation/costing method, batch-level stock allocation, quality rejection quantities.

---

## 9. Reusable forms and shared components

### 9.1 Reuse from the existing codebase (no change)

`Card` (+ Header/Title/Content/Footer), `Button`, `Badge` (`count` variant already exists for tab badges), `Alert`, `Table`, `Modal`, `ConfirmationModal`, `Input`, `Textarea`, `Select` (searchable), `DatePicker`, `FormField`, `InfoTooltip`, `Pagination`, `ProgressBar`, `RowActionsMenu`, `useFpcForm`, `useApiErrorHandler`, `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions`, `date.ts` (`formatDateToDMY`, `formatDateToISO`), `financialYear.ts`, `useFpcLetterhead`, `PrintPortal` + `print-document.css`, `NotificationProvider`, `GlobalLoadingOverlay`.

### 9.2 Reuse from the shared layer planned for Features 01–02

| Component | Producer | Use here |
|---|---|---|
| `PageHeader`, `TabNav`, `StatCard`/`StatCardGrid`, `FilterPills`, `StatusBadge` | Flow 01/02 plans | all screens here |
| `MoneyValue`, `AmountInWords` | Flow 01 | prices, totals, document |
| `EntitySelect` | Flow 01 | supplier, store |
| `QuantityUnitField` | Flow 01 | receiving-now with unit suffix |
| `ReadOnlyLineTable` | Flow 02 | checkout product table, PO product table |
| `TotalsCard` | Flow 01/02 | cart totals, checkout summary, document summary |
| `DocumentPreviewModal` + `DocumentLetterhead` | Flow 01 | PO document |
| `AddItemComposer` | Flow 02 | **not used** — this flow uses catalogue cards + cart, not an add-row composer |
| `DynamicRowTable` | Flow 01 | **not used** — no editable line rows in Flow 03 |

### 9.3 New shared components justified by this flow

| Component | Purpose | Also used by |
|---|---|---|
| `QuantityStepper` | `− n +` with min/max, keyboard support | F15, F20, F21 |
| `ProductCard` | catalogue card: chips, availability, name, descriptor, batch/expiry, price, GST chip, stepper/Add | F15, F20 |
| `CartPanel` | cart lines, `Clear all`, totals, primary CTA | F15, F20 |
| `SupplierSummaryCard` / `StoreSummaryCard` | tinted entity cards with labelled fields + `Change` | F16, F23, F19 |
| `NumberedSectionCard` | `1. / 2. / 3. / 4.` section header with icon and right-hand badge | F16 (and Flow 05 screens) |
| `ReceiveQuantityTable` | ordered / received / remaining / receiving-now with unit suffix and fill-all action | F19 |
| `InfoStrip` | two-column supplier/warehouse strip used in the receipt modal and PO detail | F19, F23 |
| `StockAvailabilityLabel` | one formatted "N unit available" label with a defined source | F15, F20, F12 |

Feature-specific (not shared): `PurchaseOrderCataloguePage` composition, `PurchaseOrderCheckoutForm`, `PurchaseOrderDocument`, `PurchaseOrderTable`, `ReceiveGoodsModal` wiring, and the Zod schemas for this flow.

### 9.4 Comparison with Produce Purchase and Buyer Buy Commodity

| Dimension | Produce Purchase (F01) | Buyer Buy Commodity (F12) | **Order Stock from Supplier (F15–F19)** |
|---|---|---|---|
| Direction | Farmer → FPC (produce in) | FPC → Buyer (produce out) | **Supplier → FPC (inputs in)** |
| Selection model | editable line rows on one page | composer + read-only lines | **catalogue cards + cart + 4-section checkout** |
| Counterparty | farmer (wallet/ledger) | buyer (credit limit, terms) | **supplier (payment terms, payable later)** |
| Rate entry | user enters rate per line | rate from product master | **rate from product catalogue** |
| Tax | GST snapshot per line | GST on document | **GST + activity in checkout totals and document** |
| Approval | yes (queue + atomic posting) | no | **no** |
| Stock | + on approval | reserve/consume (policy) | **+ on confirmed goods receipt only** |
| Partial quantities | not applicable | not applicable | **core requirement (partial + multiple receipts)** |
| Document | purchase receipt (farmer) | buyer order | **supplier purchase order incl. `Received: 0`** |
| Status | `Draft/Submitted/Approved/Rejected` | `Draft/Submitted/Pending Delivery` | **`Pending Delivery/Partially Received/Received/Cancelled` computed from receipts** |
| Shared with others | money, units, docs, selectors | money, docs, composer | **money, units, docs, selectors, stepper, cart, entity cards, status badge, KPI row** |

**Conclusion:** share the mechanics (stepper, cards, cart, totals, document shell, money/units, selectors, KPI/status display); never share the lifecycle — Flow 03 is the only flow where stock moves on a *separate* receipt transaction.

---

## 10. Existing frontend implementation analysis

Verified in `D:\Manoj_Space\projects\FPC`.

| Need | Existing today | Reuse / gap |
|---|---|---|
| Supplier selection | `features/business-partners/api/businessPartnersApi.ts` + `SUPPLIER_ENDPOINTS.LIST`; `SupplierListItemDto` provides `supplierCode`, `businessName`, `supplierCategory`, `gstin`, `contactPerson`, `maskedMobileNumber`, `state`, `district`, `paymentTermsDays`, `status` | reuse for the picker and the supplier card; **registered address is not in `SupplierListItemDto`** (it is in `PartnerLookupDto.businessAddress`/`address`) → needs profile/lookup fetch |
| Commodity/product master | `features/*/components` consuming `catalog.endpoints.ts` (`/catalog/commodities/paged`) | reuse names/categories; **no SKU, price, batch, supplier link, availability** |
| Store selection | `storesApi` + `StoreListItemDto` (`storeCode`, `storeName`, `addressLine`, `managerName`, `contactNumber`, `district`) | reuse; receiving address may need the details DTO |
| Purchase orders / receipts | none | build |
| Catalogue / cart UI | none | build (`ProductCard`, `CartPanel`, `QuantityStepper`) |
| Tables & pagination | `Table`, `Pagination`, `usePaginationState`, `FarmersTableCard` pattern | reuse |
| Forms | `useFpcForm`, `useApiErrorHandler`, `FormServerError` | reuse |
| State | RTK Query `baseApi` + `tagTypes` (`Stock`, `Voucher` already declared) | add `PurchaseOrder` tag |
| Routing | `roles/fpc-admin/routing/index.tsx` with `RoleGuard(['FpcAdmin'])` | add routes |
| Navigation | `navigation.config.ts` — `Business Operations` (Stores, Buyers, Suppliers) | add `Purchase orders` entry |
| Design tokens | `styles/tokens`, `styles/semantic`, `card-padding`, `page-title`, `section-flow` | reuse |
| Money formatting | ad-hoc `toLocaleString('en-IN')` in ~8 files | use `MoneyValue` |
| Charts | none installed | **not needed** by Flow 03 (no chart in the five screens) |

**Confirmed frontend gaps:** no catalogue, no cart, no stepper, no supplier/store summary cards, no purchase-order screens, no receipt modal, no `PurchaseOrder` tag, no purchase-order navigation.

---

## 11. Existing backend implementation analysis

Verified in `D:\Manoj_Space\projects\FPC Backend`.

| Need | Exists | Evidence | Decision |
|---|---|---|---|
| Supplier master | **Yes** | `Fpc.Domain/Entities/BusinessPartnerEntities.cs` — `Supplier` (`SupplierCode`, `SupplierCategory`, `PaymentTermsDays`, `Status`) on shared `BusinessPartner` (name, GSTIN, PAN, contact, mobile, landline, email, address, LGD codes) + encrypted `BusinessPartnerBankAccount` | reuse; add nothing to these tables |
| Supplier endpoints | Yes | `Controllers/V1/SuppliersController.cs`, `BusinessPartnersController.cs`, `ISupplierService`/`BusinessPartnerService` | reuse in the picker |
| Store master | Yes | `StoreEntities.cs` (`StoreName`, `StoreCode`, `StoreType`, `ManagerName`, `ContactNumber`, address) | reuse as receiving location |
| Commodity master | Yes | `BusinessCatalogEntities.cs` — `Commodity` with `ItemKind` (`INPUT_SUPPLY`, `SERVICE_EQUIPMENT`), `Code`, `ExactName`, `DisplayName`, `NormalizedName` | reuse names only |
| Product SKU / price / batch | **No** | no such columns anywhere | build |
| Per-location input stock | **No** | `StoreInventorySummary` holds only `TotalSkus`, `LowStockCount`, `AvailabilityPercent` (aggregate placeholder) | build SKU-level stock |
| Purchase order / PO line | **No** | no entity, service, controller or migration | build |
| Goods receipt / receipt line | **No** | none | build |
| Inward inventory event | **No** | none | build |
| Document numbering | Pattern exists | `FpcFarmerSequence`, `FpcPartnerSequence` | add a generic document sequence |
| Approval engine | Exists but **not needed** | `ApprovalStatus`, `ApprovalHistory` | do not use for PO status — use a dedicated delivery status |
| Idempotency | Yes | `IdempotencyRecord` | use on PO confirm and receipt confirm |
| Permissions | Yes | `Permissions` + `[RequirePermission]` + `PermissionAuthorizationHandler`; only `FpcAdmin`/`TsfAdmin` allowed | add a `procurement.purchase` group |
| Audit | Yes | `AuditLog`, `IAuditableEntity` | reuse |
| RLS | Yes | policy `fpc_tenant_isolation_policy` (see `20261208123301_AddMultiStoreTablesAndRls.cs`) | copy for new tables |
| Error contract | Yes | RFC 7807 via `GlobalExceptionMiddleware` | reuse |
| Envelopes | Yes | `ApiResponse<T>`, `PagedResult<T>` | reuse |

**Existing vs partial vs missing:** supplier/store/commodity masters and cross-cutting primitives **exist**; `StoreInventorySummary` is **partial** (aggregate only); the product catalogue, PO, goods receipt and inward events are **missing** and must be built without duplicating the masters.

---

## 12. Frontend implementation plan

### 12.1 Structure

```
src/features/supplier-procurement/
  api/purchaseOrdersApi.ts
  components/catalogue/ProductCard.tsx            (shared ProductCard wrapper)
  components/catalogue/CatalogueFilters.tsx
  components/catalogue/CatalogueGrid.tsx
  components/cart/CartPanel.tsx
  components/checkout/SupplierSummaryCard.tsx     (shared)
  components/checkout/StoreSummaryCard.tsx        (shared)
  components/checkout/NumberedSectionCard.tsx     (shared)
  components/checkout/CheckoutProductsTable.tsx   (ReadOnlyLineTable)
  components/orders/PurchaseOrderTable.tsx
  components/orders/PurchaseOrderSummaryCards.tsx (StatCard grid)
  components/orders/PurchaseOrderDetailPanel.tsx
  components/receipt/ReceiveGoodsModal.tsx
  components/receipt/ReceiveQuantityTable.tsx     (shared)
  components/document/PurchaseOrderDocument.tsx
  hooks/useCatalogueFilters.ts
  hooks/useCart.ts
  hooks/usePurchaseOrderForm.ts
  hooks/useReceiveGoodsForm.ts
  schemas/purchaseOrder.schema.ts
  schemas/goodsReceipt.schema.ts
  types/supplierProcurement.types.ts
  constants/catalogueCategories.ts

src/shared/components/QuantityStepper.tsx
src/shared/components/ProductCard.tsx
src/shared/components/CartPanel.tsx
src/shared/components/SupplierSummaryCard.tsx
src/shared/components/StoreSummaryCard.tsx
src/shared/components/NumberedSectionCard.tsx
src/shared/components/ReceiveQuantityTable.tsx

src/shared/api/endpoints/supplierProcurement.endpoints.ts

src/roles/fpc-admin/features/supplier-procurement/pages/
  PurchaseCataloguePage.tsx
  PurchaseOrderCheckoutPage.tsx
  PurchaseOrderDocumentPage.tsx
  PurchaseOrdersPage.tsx
```

### 12.2 Form state

- Cart: `useCart` (component state + optional `sessionStorage` persistence so `Back to Cart` and tab switches keep items; cart is explicitly *not* an order per §3.4).
- Checkout: `useFpcForm` with `purchaseOrderCheckoutSchema` — supplier, store, orderDate, expectedDeliveryDate; the product table is read-only and validated against cart lines.
- Receipt: `useFpcForm` with `goodsReceiptSchema` — challanNumber, receivingOfficer, inspectionNotes, and a `lines[{purchaseOrderLineId, receivingNow}]` array.
- `useEffect` restricted to: hydrating the receipt modal from the PO, `Receive All Remaining Outstanding` focus handling, and cart↔checkout consistency checks. No polling.

### 12.3 RTK Query

`purchaseOrdersApi.injectEndpoints` with tags `PurchaseOrder` (new), `Stock`:
queries `getCatalogue`, `getCartPricing`, `getNextPoNumberPreview`, `getPurchaseOrders`, `getPurchaseOrder`, `getPurchaseOrderDocument`, `getReceivableLines`;
mutations `createPurchaseOrder`, `confirmGoodsReceipt`.
Invalidations: create → `PurchaseOrder` LIST; receipt → `PurchaseOrder` (LIST+item), `Stock`, catalogue availability.
Add `PurchaseOrder` to `src/app/api/tagTypes.ts`.

### 12.4 States

Loading: skeleton product cards, table skeletons, `PageLoadingFallback` for lazy routes, `GlobalLoadingOverlay` only for confirm actions.
Empty: catalogue — "No products match this filter"; cart — "Your cart is empty"; orders — "No purchase orders yet" with `New Purchase Order`; receipt with no outstanding — modal not reachable.
Success: toast + navigate (PO created → document modal; receipt → modal closes, listing and status refresh).
Failure: `useApiErrorHandler` → field errors + banner; availability conflicts shown on the offending cart line.

### 12.5 Routing and permissions

```
fpc/procurement/input-catalogue            (catalogue + cart)
fpc/procurement/input-catalogue/checkout   (checkout)
fpc/procurement/purchase-orders            (listing)
fpc/procurement/purchase-orders/:poId      (detail / document)
```
`RoleGuard(['FpcAdmin'])`; permissions `procurement.purchase:view|create|receive`. Sidebar: `Business Operations → Purchase orders (input)`.

---

## 13. Backend implementation plan

### 13.1 Domain (new)

`src/Fpc.Domain/Entities/SupplierProcurementEntities.cs`
- `InputProduct` — `FpcId?` (tenant-scoped) or global master reference; `CommodityId`, `Name`, `Category`, `PackSize`, `Unit`, `Sku`, `GstPercentage`, `IsActive`
- `InputProductSupplier` — `InputProductId`, `SupplierId`, `SupplierSku`, `UnitPrice`, `IsPreferred`
- `InputProductBatch` — `InputProductId`, `BatchNumber`, `ExpiryDate?`, `AvailableQuantity`
- `PurchaseOrder` — `FpcId`, `PoNumber`, `SupplierId`, supplier snapshots (name, code, GSTIN, contact, phone, address, payment terms), `StoreId`, store snapshots (name, code, address, manager, phone), `OrderDate`, `ExpectedDeliveryDate`, `Status`, `Subtotal`, `GstAmount`, `GrandTotal`, `GrandTotalInWords`, `Remarks`, `IdempotencyKey?`, audit columns
- `PurchaseOrderLine` — `PurchaseOrderId`, `InputProductId`, `ProductNameSnapshot`, `CategorySnapshot`, `PackSnapshot`, `Quantity`, `Unit`, `UnitPrice`, `GstPercentage`, `GstAmount`, `LineTotal`, `ReceivedQuantity` (running, maintained by receipts), `DisplayOrder`
- `GoodsReceipt` — `FpcId`, `PurchaseOrderId`, `SupplierId`, `StoreId`, `DeliveryChallanNumber`, `ReceivingOfficer`, `InspectionNotes`, `ReceivedAtUtc`, `ReceivedByUserId`, `IdempotencyKey?`
- `GoodsReceiptLine` — `GoodsReceiptId`, `PurchaseOrderLineId`, `ReceivedQuantity`, `Unit`, `BatchNumber?`
- `InventoryEvent` — `FpcId`, `StoreId`, `InputProductId`, `EventType` (`Inward`), `Quantity`, `Unit`, `ReferenceType`, `ReferenceId`, `OccurredAtUtc`
- `InputStockBalance` — `FpcId`, `StoreId`, `InputProductId`, `Unit`, `OnHandQuantity` (unique per store+product+unit)

`src/Fpc.Domain/Enums/SupplierProcurementEnums.cs`: `PurchaseOrderStatus { PendingDelivery, PartiallyReceived, Received, Cancelled }`, `InputProductCategory` (Seeds/Fertiliser/Pesticide/Equipment/Tools/FarmingInputs), `InventoryEventType { Inward, Outward, Adjustment }`.

### 13.2 Application

`Features/SupplierProcurement/IPurchaseOrderService.cs` + DTOs; `Features/SupplierProcurement/IGoodsReceiptService.cs` + DTOs; `Features/Inventory/IInputStockService.cs` (`PostInwardAsync`, `GetAvailableAsync`).

### 13.3 Infrastructure

`Infrastructure/Features/SupplierProcurement/PurchaseOrderService{,.Queries,.Workflows,.Document}.cs` and `GoodsReceiptService{.Queries,.Workflows}.cs` (partial classes, matching `StoreService`).
`Infrastructure/Features/Inventory/InputStockService.cs`.

Key flows:
- **Create PO** (single transaction): idempotency → validate supplier/store/date/lines → re-price and re-tax server-side → allocate PO number → insert PO + lines (`ReceivedQuantity = 0`) → status `PendingDelivery` → commit. **No stock write, no inventory event.**
- **Receipt confirm** (single transaction): idempotency → load PO with lines **for update** → validate status ≠ Cancelled → validate each receiving-now ≤ remaining → insert receipt + lines → increment line `ReceivedQuantity` → upsert stock balances → insert inventory events → recompute PO status → commit.
- **Document**: build from the saved PO snapshot + FPC letterhead + words.
- **Listing KPIs**: computed from the same filtered dataset as the table (single query, no separate aggregates that can drift).

### 13.4 Cross-cutting

RFC 7807 errors keyed `Lines[0].ReceivingNow`; row locks on PO lines during receipt; tenant resolution copied from `StoreService`; `TsfAdmin` read-only; audit on create/receive; idempotency on both mutations.

---

## 14. API endpoint specifications

| # | Method & path | Purpose | Notes |
|---|---|---|---|
| 1 | `GET /api/v1/supplier-procurement/catalogue` | Catalogue page | `search?, category?, pageNumber, pageSize` → products with availability, supplier, batch, expiry, price, GST |
| 2 | `GET /api/v1/supplier-procurement/catalogue/{productId}` | Product detail | availability per store |
| 3 | `GET /api/v1/supplier-procurement/next-po-number` | Preview of the next PO number | **preview only**; allocation happens on create (OQ-S06) |
| 4 | `POST /api/v1/supplier-procurement/purchase-orders` | Create PO | `CreatePurchaseOrderRequest` + idempotency key → `PurchaseOrderDetailDto` |
| 5 | `GET /api/v1/supplier-procurement/purchase-orders` | Listing | `status?, search?, fromDate?, toDate?, supplierId?, storeId?, pageNumber, pageSize` → `PagedResult<PurchaseOrderListItemDto>` |
| 6 | `GET /api/v1/supplier-procurement/purchase-orders/summary` | KPI cards | counts by status + total value for the same filter |
| 7 | `GET /api/v1/supplier-procurement/purchase-orders/{id}` | Detail | header + lines with ordered/received/remaining |
| 8 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/document` | Document payload | snapshot + letterhead + words |
| 9 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/document/download?format=pdf` | File | print variant may reuse the generator |
| 10 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/receivable-lines` | Receipt modal data | lines with outstanding > 0 |
| 11 | `POST /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | Confirm goods receipt | `CreateGoodsReceiptRequest` + idempotency key → `GoodsReceiptResultDto` |
| 12 | `GET /api/v1/supplier-procurement/purchase-orders/{id}/receipts` | Receipt history | supports §8.3 multiple receipts |

Reuse existing endpoints for supplier lookup (`/suppliers`), store lookup (`/stores`) and supplier profile data. No change to any existing endpoint.

---

## 15. Request and response DTO requirements

**CreatePurchaseOrderRequest**
`supplierId (Guid, required)`, `storeId (Guid, required)`, `orderDate (DateOnly, required)`, `expectedDeliveryDate (DateOnly, required)`, `remarks (string?, ≤500)`, `lines[] { inputProductId (Guid), quantity (decimal 18,3), unit (string) }`, `idempotencyKey (string)`.
Server resolves and ignores client-supplied prices/tax/totals (rejects on mismatch).

**PurchaseOrderDetailDto**
`id, poNumber, status, orderDate, expectedDeliveryDate, subtotal, gstAmount, grandTotal, grandTotalInWords, remarks, supplier{ id, code, name, gstin, contactPerson, phone, addressLines[], paymentTermsDays }, store{ id, code, name, addressLines[], managerName, contactPhone }, lines[]{ id, productId, productName, category, pack, quantity, unit, unitPrice, gstPercentage, gstAmount, lineTotal, receivedQuantity, remainingQuantity }, receipts[]{ id, challanNumber, receivedAtUtc, receivedBy, lines[]{...} }, createdAtUtc, createdBy`.

**PurchaseOrderListItemDto**
`id, poNumber, orderDate, supplierCode, supplierName, storeCode, storeName, storeLocation, grandTotal, expectedDeliveryDate, status, hasOutstanding`.

**PurchaseOrderSummaryDto**
`totalOrders, pendingDeliveryCount, partiallyReceivedCount, receivedCount, totalValue` (same filter basis as the list).

**CatalogueItemDto**
`productId, name, category, packDescription, sku, unit, unitPrice, gstPercentage, availableQuantity, supplierId, supplierName, batchNumber, expiryDate?`.

**CreateGoodsReceiptRequest**
`deliveryChallanNumber (required)`, `receivingOfficer (string?)`, `inspectionNotes (string?)`, `lines[]{ purchaseOrderLineId, receivingNow (decimal 18,3) }`, `idempotencyKey`.

**GoodsReceiptResultDto**
`receiptId, purchaseOrderId, poNumber, newStatus, lines[]{ productName, ordered, previouslyReceived, receivedNow, newReceived, remaining }, stockUpdated (bool), inventoryEventCount (int)`.

All responses wrapped in the existing `ApiResponse<T>`; paged lists use `PagedResult<T>`.

---

## 16. Database tables and relationships

### 16.1 Reuse (no change)
`business_partners`, `suppliers`, `supplier`-related bank accounts/documents, `stores`, `commodities`, `fpcs`, `roles`, `user_fpc_memberships`, `audit_logs`, `idempotency_records`, plus (from the Flow 01 plan) `fpc_document_sequences`.

### 16.2 New tables

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `input_products` | `id, fpc_id?, commodity_id, name, category, pack_description, unit, sku, gst_percentage, is_active` | FK commodity; UQ `(fpc_id, sku)` where tenant-scoped |
| `input_product_suppliers` | `id, fpc_id, input_product_id, supplier_id, supplier_sku, unit_price, is_preferred` | UQ `(input_product_id, supplier_id)`; FK supplier |
| `input_product_batches` | `id, fpc_id, input_product_id, batch_number, expiry_date?, available_quantity` | UQ `(input_product_id, batch_number)` |
| `purchase_orders` | `id, fpc_id, po_number, supplier_id, supplier_* snapshots, store_id, store_* snapshots, order_date, expected_delivery_date, status, subtotal, gst_amount, grand_total, grand_total_in_words, remarks, idempotency_key` + audit | UQ `(fpc_id, po_number)`; IX `(fpc_id, status, order_date)`; FK supplier/store (Restrict); CHECK `grand_total >= 0` |
| `purchase_order_lines` | `id, fpc_id, purchase_order_id, input_product_id, name/category/pack snapshots, quantity, unit, unit_price, gst_percentage, gst_amount, line_total, received_quantity, display_order` | FK PO (Cascade while not received); CHECK `quantity > 0`, `unit_price > 0`, `received_quantity >= 0`, `received_quantity <= quantity` |
| `goods_receipts` | `id, fpc_id, purchase_order_id, supplier_id, store_id, delivery_challan_number, receiving_officer, inspection_notes, received_at_utc, received_by_user_id, idempotency_key` | IX `(purchase_order_id, received_at_utc)`; UQ `(fpc_id, purchase_order_id, delivery_challan_number)` (pending OQ-S12) |
| `goods_receipt_lines` | `id, fpc_id, goods_receipt_id, purchase_order_line_id, received_quantity, unit, batch_number?` | FK receipt (Cascade), FK PO line (Restrict); CHECK `received_quantity > 0` |
| `inventory_stock_ledger` | `id, fpc_id, store_id, input_product_id, event_type, quantity, unit, reference_type, reference_id, occurred_at_utc, created_by_user_id` | UQ `(reference_type, reference_id, input_product_id)` to prevent double-posting; IX `(fpc_id, store_id, input_product_id, occurred_at_utc)` |
| `inventory_stock_balances` | `id, fpc_id, store_id, input_product_id, unit, on_hand_quantity` | UQ `(fpc_id, store_id, input_product_id, unit)`; CHECK `on_hand_quantity >= 0` |

### 16.3 Relationships

```
suppliers 1─n purchase_orders n─1 stores
purchase_orders 1─n purchase_order_lines n─1 input_products
purchase_orders 1─n goods_receipts 1─n goods_receipt_lines n─1 purchase_order_lines
goods_receipt_lines ──▶ inventory_stock_ledger (reference) ──▶ inventory_stock_balances
input_products 1─n input_product_batches / input_product_suppliers n─1 suppliers
commodities 1─n input_products        (name/tax source; no possession of stock)
```

### 16.4 Data integrity rules

- `purchase_order_lines.received_quantity` must always equal `Σ goods_receipt_lines.received_quantity` for that line (enforced in the receipt transaction; verify with a reconciliation query in tests).
- `purchase_orders.status` must always agree with its lines (no manual writes).
- One inventory event per receipt line; the unique key makes replay harmless.
- Snapshots are immutable after creation; master edits never rewrite a document.

---

## 17. Database migration requirements

One migration `AddSupplierProcurementAndInputStock`:
1. Create `input_products`, `input_product_suppliers`, `input_product_batches`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `inventory_stock_ledger`, `inventory_stock_balances` in dependency order.
2. Apply the standard RLS block per table (copy `20261208123301_AddMultiStoreTablesAndRls.cs`): `ENABLE` + `FORCE` + `fpc_tenant_isolation_policy` with `fpc_id = current_setting('app.current_fpc_id')::uuid OR app.is_tsf_admin = 'true'` and `WITH CHECK` on `fpc_id`.
3. Seed `FpcAdmin` permissions through the existing `SeedSystemRolesAsync` synchroniser (`procurement.purchase:view|create|receive`).
4. Seed **no** product data — the catalogue is tenant/business data, not a system seed (an optional dev-only sample can be approved separately).
5. `Down()` drops in reverse and disables RLS.
6. No change to any existing table; no data backfill.

Open dependency: whether `input_products` is tenant-scoped or a global master administered by TSF (`Commodity` is global today) — OQ-S01.

---

## 18. Authentication, authorization and tenant isolation

| Action | Permission | Roles | Tenant rule |
|---|---|---|---|
| Browse catalogue | `procurement.purchase:view` | FpcAdmin; TsfAdmin read-only | catalogue filtered by FPC; RLS on all new tables |
| Create PO | `procurement.purchase:create` | FpcAdmin | supplier and store must belong to the active FPC; mismatch ⇒ 403/404 |
| View PO / document / download | `procurement.purchase:view` | FpcAdmin; TsfAdmin read-only | 404 for a foreign PO id |
| Goods receipt | `procurement.purchase:receive` | FpcAdmin | PO, supplier and store must all belong to the tenant |
| Cancel PO (if implemented) | `procurement.purchase:cancel` | FpcAdmin | pending OQ-S15 |

Invariants: no cross-tenant reads/writes; `TsfAdmin` cannot create POs or receive goods; receipts cannot reference another tenant's PO line; every mutation audited; both mutations idempotent; permissions seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers` and `AuthService.Workflows`.

---

## 19. Dependencies on other FPC features

| Dependency | Type | State | Blocks |
|---|---|---|---|
| Supplier master + supplier endpoints | prerequisite | **exists** | F15–F19 |
| Store master + store endpoints | prerequisite | **exists** | F16, F19 |
| Commodity master (input categories) | prerequisite | **exists** (names only) | F15 |
| Money / GST / amount-in-words engine | prerequisite | missing (planned in Flow 01) | F16, F17 |
| Document numbering service | prerequisite | missing (planned in Flow 01) | F16 |
| Document shell + letterhead + print | prerequisite | partial (exists) | F17 |
| Input product catalogue (SKU/price/batch/supplier link) | prerequisite | **missing** | F15, F16 |
| Inventory event/stock ledger for inputs | internal | missing | F19 |
| Producer Purchase (F01–F05) | **independent** | planned | — (produce stock, not inputs) |
| Buyer Buy Commodity (F12–F14) | **independent** | planned | — (outward produce) |
| Farmer Order Products (F20–F22) | **consumer** | planned | will issue input stock outward using this feature's stock tables |
| Supplier Management (F23–F27) | **consumer** | planned | purchase history/ledger/statement read this feature's POs and receipts |
| Supplier payment / invoice matching | out of scope | — | not shown in Flow 03 |

**No circular dependency:** Flow 03 reads masters and writes its own POs/receipts/stock; nothing in Flow 01–02 depends on Flow 03 in reverse except later features that will *read* its data.

---

## 20. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Cart empty → checkout | button disabled with helper text |
| E-02 | Product becomes inactive/out of stock between add and confirm | 422 at confirm; offending line highlighted; user returns to cart |
| E-03 | Supplier deactivated between selection and confirm | 422; supplier field re-opened |
| E-04 | Store deactivated or wrong type | 422; store field re-opened |
| E-05 | Expected delivery date before order date | inline validation error |
| E-06 | Two users see the same "next PO number" | preview only; allocation at confirm guarantees uniqueness; second submit gets a different number |
| E-07 | Double-click `Confirm & Place Purchase Order` | one PO; idempotent replay returns the existing PO |
| E-08 | Network drop after PO creation | retry with the same key returns the existing PO and document |
| E-09 | Challan number empty | inline error, submit blocked |
| E-10 | Receiving now = 0 for all lines | blocked: at least one line must receive |
| E-11 | Receiving now > remaining | inline error; server 422 |
| E-12 | Receiving now negative or non-numeric | blocked client + server |
| E-13 | Unit mismatch on receipt (kg vs bag) | unit locked to the PO line; server rejects mismatch |
| E-14 | Two operators receive simultaneously against the same remaining quantity | row lock; one succeeds; the other 409 with refreshed quantities |
| E-15 | Duplicate challan number against the same PO | per OQ-S12: warn or reject |
| E-16 | Receipt submitted twice (retry) | idempotent; no second receipt or inventory event |
| E-17 | Partial receipt leaves status unchanged (`Partially Received`) | correct by design |
| E-18 | All quantity received | status `Received`; `Receive` action disappears |
| E-19 | Cancelled PO opened | `Receive` disabled/hidden; server rejects |
| E-20 | PO document requested for a non-existent/foreign id | 404 |
| E-21 | KPI cards disagree with the table | impossible by construction (same filtered query) |
| E-22 | Print/download failure | clear error; no partial file; modal stays open |
| E-23 | Very large catalogue page | server pagination; client infinite scroll or paging |
| E-24 | Decimal precision overflow in quantity | inline error; no silent truncation |

---

## 21. Loading, empty, success and failure states

| Surface | Loading | Empty | Success | Failure |
|---|---|---|---|---|
| Catalogue grid | skeleton cards (6) | "No products match this search/filter" + reset filters | — | inline retry banner; filters preserved |
| Cart | — | "Your cart is empty" + "Browse catalogue" | — | — |
| Checkout | supplier/store cards show skeletons while resolving | — | navigate to document modal + toast | field errors + banner; cart preserved |
| PO document | spinner inside modal | — | actions enabled | download/print error toast |
| Orders list | table skeleton + KPI placeholders | "No purchase orders yet" + `New Purchase Order` | — | `Alert tone="danger"` + retry |
| Order detail | skeleton | — | — | not-found panel with back link |
| Receipt modal | lines skeleton | "Nothing outstanding to receive" (modal should not open) | modal closes; listing + status refresh; toast with new status | inline line errors + banner; nothing saved |
| Any submit | button `isLoading`, inputs disabled | — | — | errors cleared on retry |

---

## 22. Testing strategy

| Layer | Cases |
|---|---|
| Unit (FE) | cart maths (qty × price, GST, totals), stepper bounds, category filter, schema validation (expected delivery ≥ order date, challan required, receiving-now ≤ remaining) |
| Component (FE) | `ProductCard`, `QuantityStepper`, `CartPanel`, `NumberedSectionCard`, `ReceiveQuantityTable`, `PurchaseOrderSummaryCards` (status counts/colours) |
| Integration (FE, MSW) | catalogue → cart → checkout → confirm → document; listing filters + search; receive partial → status becomes `Partially Received`; receive remainder → `Received`; `Receive` hidden after full receipt |
| Unit (BE) | line/subtotal/GST/grand-total maths, amount-in-words, status computation, remaining calculation |
| Integration (BE) | PO creation inserts no inventory event and no stock change; receipt inserts one event per line and increments stock; multiple partial receipts; status transitions; rollback on injected mid-transaction failure |
| Reconciliation | `Σ receipt lines = purchase_order_lines.received_quantity`; `Σ purchase_order_lines.quantity = stock increase` after full receipt |
| Concurrency | two receipts on the same remaining quantity; duplicate idempotency keys on create and receipt |
| Security | cross-tenant PO/supplier/store/product ⇒ 404; missing permission ⇒ 403; `TsfAdmin` cannot create/receive |
| Document | totals + words consistent; `Received: 0 kg` present at creation; print hides app chrome |
| Regression | Suppliers, Stores, Buyers, Farmers directories after shared-component additions |

Commands: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`.

---

## 23. File-by-file proposed changes

### 23.1 New — frontend

`src/shared/components/{QuantityStepper,ProductCard,CartPanel,SupplierSummaryCard,StoreSummaryCard,NumberedSectionCard,ReceiveQuantityTable}.tsx` · `src/shared/api/endpoints/supplierProcurement.endpoints.ts` · `src/features/supplier-procurement/**` (see §12.1) · `src/roles/fpc-admin/features/supplier-procurement/pages/{PurchaseCataloguePage,PurchaseOrderCheckoutPage,PurchaseOrderDocumentPage,PurchaseOrdersPage}.tsx`.

### 23.2 Edited — frontend (additive)

`src/shared/components/index.ts` (exports) · `src/shared/api/endpoints/index.ts` · `src/app/api/tagTypes.ts` (`PurchaseOrder`) · `src/shared/layout/navigation.config.ts` (Purchase orders entry) · `src/roles/fpc-admin/routing/index.tsx` (4 routes).

### 23.3 New — backend

`src/Fpc.Domain/Entities/SupplierProcurementEntities.cs` · `src/Fpc.Domain/Enums/SupplierProcurementEnums.cs` · `src/Fpc.Application/Features/SupplierProcurement/{IPurchaseOrderService,IGoodsReceiptService}.cs` + `Dtos/*` · `src/Fpc.Application/Features/Inventory/IInputStockService.cs` · `src/Fpc.Infrastructure/Features/SupplierProcurement/PurchaseOrderService*.cs` · `.../GoodsReceiptService*.cs` · `src/Fpc.Infrastructure/Features/Inventory/InputStockService.cs` · `src/Fpc.Infrastructure/Persistence/Configurations/SupplierProcurementConfigurations.cs` · migration `AddSupplierProcurementAndInputStock` · `src/Fpc.Api/Controllers/V1/SupplierProcurementController.cs` (or two controllers) · tests.

### 23.4 Edited — backend (additive)

`IFpcDbContext` + `FpcDbContext` (9 `DbSet`s) · `Permissions.cs` (purchase group) · `DbInitializer` + `AuthHelpers` + `AuthService.Workflows` (seeding) · `ServiceCollectionExtensions` (DI).

No changes to existing entities, DTOs, controllers, tables or migrations.

---

## 24. Phased implementation sequence

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Decisions: OQ-S01…OQ-S15 (catalogue ownership, availability meaning, supplier binding, batch policy, GST rounding, numbering, receipt fields, cancel) | decisions recorded in this file |
| P1 | Shared UI: `QuantityStepper`, `ProductCard`, `CartPanel`, `SupplierSummaryCard`, `StoreSummaryCard`, `NumberedSectionCard`, `ReceiveQuantityTable` | component tests pass; no existing screen changed |
| P2 | Backend schema: entities + configurations + migration + RLS | migration applies; RLS verified |
| P3 | Catalogue + availability read model (+ optional dev seed) | `/catalogue` returns paginated, filterable data |
| P4 | PO creation: numbering, validation, snapshots, document DTO | PO created with `ReceivedQuantity = 0`; **no stock/event rows** |
| P5 | Catalogue & cart screen | matches reference; totals recompute; cart persists across tabs |
| P6 | Checkout screen (4 sections) | supplier/store cards load; totals and words correct; Back to Cart preserves |
| P7 | PO document modal + download/print | document reflects saved PO |
| P8 | Orders listing + KPIs + filters + detail | KPIs equal row aggregates; `Receive` only where outstanding |
| P9 | Goods receipt + stock posting + events + status | partial → `Partially Received`; full → `Received`; stock and events exactly once |
| P10 | Permissions, navigation, audit, security tests | 403/404 verified; audit rows present |
| P11 | Regression + print verification + deployment smoke | checklist complete |

---

## 25. Acceptance criteria

**Catalogue & cart**
- [ ] Catalogue shows category, availability, name, pack, supplier, batch, expiry, price, GST and a quantity control for every product.
- [ ] Search and category filters work and preserve cart selections.
- [ ] Quantity steps never go negative; adding moves the item into the cart with the correct quantity.
- [ ] Cart totals (items, subtotal, GST, grand total) are correct and recalculate on every change.
- [ ] `Clear all` empties the cart and resets catalogue quantities.
- [ ] `Proceed to Checkout` requires at least one item and preserves product IDs, quantities, units, rates and tax.
- [ ] Three partially-visible catalogue entries are not invented; the catalogue simply lists what the master contains.

**Checkout**
- [ ] Supplier is selected from the Supplier Master and its card shows ID, category, contact, phone, GSTIN, address and payment terms.
- [ ] `Change` keeps the cart and re-evaluates supplier-linked pricing/tax.
- [ ] Receiving store is selected and its card shows ID, location, address, manager and contact.
- [ ] Order date and expected delivery date are captured and validated, with expected delivery mandatory.
- [ ] Ordered-products table, amount in words, subtotal, GST and grand total are correct.
- [ ] `Back to Cart` preserves the cart and creates nothing.
- [ ] `Confirm & Place Purchase Order` creates exactly one PO with a unique number and status `Pending Delivery`.

**Document**
- [ ] Document reflects the saved PO: vendor, destination, expected delivery, product rows with `Received: 0`, totals, words, remarks, terms, signature.
- [ ] Download and print work; `Close` does not cancel the PO.

**Listing & receipt**
- [ ] KPI cards and status filters agree with the table rows.
- [ ] Search matches PO number, supplier, store and product.
- [ ] `Receive` appears only for orders with outstanding quantity.
- [ ] Receipt requires a challan number; accepts officer and optional notes; shows ordered/received/remaining/receiving-now; `Receive All Remaining Outstanding` fills remaining only.
- [ ] Partial receipt leaves the PO `Partially Received`; completing it sets `Received`.
- [ ] Confirming increases stock by the received quantity only and logs one inward event per line, exactly once.
- [ ] PO creation alone never changes stock.
- [ ] `Cancel` writes nothing.

**Cross-cutting**
- [ ] Tenant isolation, permissions and audit verified.
- [ ] No regression in Suppliers, Stores, Buyers, Farmers or Produce Purchase screens.
- [ ] No duplicate product/supplier/store/commodity master structures introduced.

---

## 26. Open questions requiring clarification

| ID | Question | Default if unanswered | Affects |
|---|---|---|---|
| OQ-S01 | Is the input catalogue **tenant-scoped** (each FPC maintains its own products/prices) or a **global master** administered by TSF (like `Commodity`)? | Tenant-scoped `input_products` referencing global `Commodity` | F15–F17, schema |
| OQ-S02 | What does "776 kg available" represent — supplier stock, catalogue quantity, or FPC warehouse stock? Must be labelled. | Catalogue/supplier availability, clearly labelled | F15, cart validation |
| OQ-S03 | Is a product bound to one supplier, or can multiple suppliers offer it at different prices? The card shows a supplier while checkout separately selects one. | Product may have multiple suppliers; checkout filters/re-prices | F15, F16 |
| OQ-S04 | Are batch numbers and expiry mandatory per product, and must the receipt capture the **delivered** batch (the receipt screen has no batch field)? | Batch optional per product; receipt batch captured only if the product is batch-tracked | F15, F19, schema |
| OQ-S05 | GST: is the line total `net + GST`, and is the grand total rounded? The only reference example is 0%. | Line total = net + GST; grand total = subtotal + GST; no extra rounding | F16, F17 |
| OQ-S06 | The checkout shows `Auto PO Number` **before** creation while that number already exists in the listing. Should the number be allocated at checkout entry, at confirm, or previewed without reservation? | Preview only; allocate at confirm | F16, numbering, concurrency |
| OQ-S07 | Where do `Remarks / Instructions` on the PO come from — user input, supplier terms, or company configuration? | User-entered remarks field on checkout (not shown in the reference) | F16, F17 |
| OQ-S08 | How is a single cart line removed (only `Clear all` is visible)? | Per-line remove control in the cart | F15 |
| OQ-S09 | Is `Receiving Officer` mandatory, and should it prefill with the current user? The screenshot's value is muted. | Optional, prefilled with the current user's name | F19 |
| OQ-S10 | Quality/weighment verification is promised in the PO terms, but the receipt has no accepted/rejected quantity or quality status. Is partial acceptance required now? | Not in this scope; record received quantity only | F19 |
| OQ-S11 | What do the tab badge (`0`), the cart badge (`3`) and `View Purchase Orders (4)` count? None matches the five listed POs. | Badge = count of POs needing action; cart badge = units; `View` button = total POs | F15, F18 |
| OQ-S12 | Must a delivery challan/invoice number be unique per PO (and globally)? | Unique per PO; duplicate ⇒ warning | F19, schema |
| OQ-S13 | Date display: `11 Dec 2026` vs `18-12-2026` in the same card. One format for the whole app? | `dd MMM yyyy` everywhere (matches most screens) | all screens |
| OQ-S14 | Placement in the existing navigation: a new `Services & Input Procurement` group, or inside `Business Operations`? | New `Services & Input Procurement` group with `Purchase orders` | nav |
| OQ-S15 | Is PO cancellation in scope? The listing filters `Cancelled` but no action or rules are shown. | Not implemented; filter hidden until rules exist | F18, status model |
| OQ-S16 | Is a PO edit/revision allowed before receipt (no edit action is shown)? | Not in this scope | F18 |
| OQ-S17 | Should the supplier's payment terms shown at checkout be the source for a future payable (out of scope here)? | Display only in this feature | F16, F17 |
| OQ-S18 | Do the three partially visible catalogue cards reveal a unit inconsistency (`kit`, `litre`, `pack`) that the product model must support? | Unit is free-supported per product (any of kg/bag/litre/unit/nos/kit/pack) | F15, schema |
