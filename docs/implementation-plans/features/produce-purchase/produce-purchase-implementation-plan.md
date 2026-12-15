# Produce Purchase (Flow 01) — Implementation Plan

**Feature ID:** F01–F11 (Produce Purchase + its farmer-financial screens)
**Status:** Plan only — not implemented. No source, API, schema or migration was changed.
**Sources:** `Feature Documentation.docx` (read in full), the 10 supplied reference screens, and source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`.
**Companions:** `00-overall-feature-architecture.md`, `01-reusable-forms-and-components.md`, `03-cross-feature-reusable-components-matrix.md`, `produce-purchase-checklist.md`.

> **Audit correction (v5).** The ledger table is `party_ledger_entries` (keyed by `party_type` + `party_id`), not `farmer_ledger_entries`; `farmer_wallet_holds` remains farmer-only. The payment enum is the shared `PaymentMethod { FarmerWallet, Cash, Upi, BankTransfer }` (this flow uses the first, second and fourth). The stock tables `inventory_stock_ledger` / `inventory_stock_balances` are now shared with the input flows and carry `stock_domain = Produce` at this flow's posting point. No requirement or rule in this plan changed.

### Required-content map

| Required item | Section |
|---|---|
| 1. Feature overview and business objective | §1 |
| 2. Requirements from the Word document | §2 |
| 3. Reference image analysis | §3 |
| 4. Screen and section breakdown | §4 |
| 5. Field-by-field specifications | §5, §5.2 |
| 6. User workflows and business rules | §6, §7 |
| 7. Reusable components and form sections | §8 |
| 8. Existing frontend implementation analysis | **§22** |
| 9. Existing backend implementation analysis | **§23** |
| 10. Frontend implementation plan | §10 |
| 11. Backend implementation plan | §11 |
| 12. API specifications | §12 |
| 13. Database impact and relationships | §13 |
| 14. Validation requirements | §14 |
| 15. Authentication, authorization, tenant security | §15 |
| 16. Dependencies on other features | **§24** |
| 17. Error and edge-case handling | §16 |
| 18. Testing strategy | §17 |
| 19. File-by-file proposed changes | §18 |
| 20. Phased implementation sequence | §19 |
| 21. Acceptance criteria | §20 |
| 22. Open questions requiring clarification | §21 |

Additional section kept for visual fidelity: §9 UI/UX preservation.

---

## 1. Feature overview

Produce Purchase lets an FPC administrator record agricultural produce received from a registered farmer, compute the payable amount from quantity × unit rate, choose how the farmer will be paid, submit the record as a pending-approval voucher, and — only after approval — post the produce into the receiving godown and credit the farmer's wallet/ledger. It closes with the farmer-financial screens: transactions, chronological ledger, withdrawal requests and the read-only verified bank accounts sourced from farmer registration.

**Business direction:** Farmer → FPC (inward). **Document reference:** Flow 01 §1–§10, with consolidated rules in §12 and acceptance criteria in §16.

**Business objective:** give the FPC one controlled path for buying produce from its own registered farmers — capture quantity and agreed rate at the gate, make the payable auditable, and post stock and farmer money only after an authorised approval, so that inventory, farmer balances and receipts can never disagree.

**Screens in scope (10):**
1. Enter produce purchase
2. Review produce purchase
3. Purchase document (modal)
4. Purchase approvals (queue + details)
5. Farmer individual overview
6. Farmer transactions
7. Farmer account ledger
8. Withdrawal history
9. New withdrawal request
10. Bank account details

**Primary role:** `FpcAdmin` (existing active role). The approval screen's subtitle "Admin / Accountant" cannot be honoured today because `Permissions.IsAllowedRole` denies every role except `FpcAdmin` and `TsfAdmin` (see §10, OQ-06).

---

## 2. Requirements extracted from the Word document

### 2.1 Entry (F01, §1)

| Requirement | Source |
|---|---|
| Page: section label "Farmer Management", heading "Enter produce purchase", description "Record received produce and choose how the farmer will be paid.", Back + Review purchase actions | §1.1 |
| Workflow tabs: Enter produce / Review / Receipt / Approval queue; contextual tabs: Purchase from farmer / Farmer order products / Buyer buy commodity | §1.1 |
| Purchase details: Registered farmer (registered records only), Purchase date (selectable) | §1.2 |
| Farmer must be identifiable by name **and** farmer ID; farmer validated before proceeding | §1.2 |
| Line items columns: Product, Quantity/unit, Unit rate, Receiving godown, Line total, Actions (edit/remove) | §1.3 |
| Add / Edit / Remove line behaviour; quantity and rate editable; godown per line | §1.3 |
| Line total = quantity × unit rate; grand total = Σ lines; totals recalculate on add/remove/edit/qty/rate change | §1.3, §1.5 |
| Unit-aware calculation; **never treat kg and quintal as equivalent**; note `1 quintal = 100 kg` | §1.3 |
| Payment methods: Farmer wallet / Cash / Bank transfer; wallet shows amount to credit; wallet applied **only after approval** | §1.4 |
| Grand total is not independently editable | §1.5 |
| "Review purchase" validates farmer, date, line items (product, qty, unit, rate, godown), payment method, computes total, navigates to review | §1.6 |
| Entering details does not approve or post inventory | §1.6 |

### 2.2 Review & submit (F02, §2)

| Requirement | Source |
|---|---|
| Heading "Review produce purchase", description, Edit purchase + Confirm purchase | §2.1 |
| Three summary cards: Registered farmer (name, ID, Active), Purchase total (₹, INR, "Payable after approval"), Payment method (+ "Approval required") | §2.2 |
| Produce breakdown with farmer name, ID, FPC/location, product, quantity+unit, rate, godown, amount | §2.3 |
| Payment information: "Credit the farmer wallet after approval." | §2.4 |
| Notice: "Approval is required. Submitting reserves one voucher. Stock and wallet balances do not change until approval." | §2.5 |
| Confirm purchase: create/submit voucher, unique reference, status pending approval; **no inventory change, no wallet credit, not "completed"** | §2.5 |
| Duplicate submission prevented on repeated clicks | §2.6 |
| Edit purchase returns with all entered values preserved | §2.6 |

### 2.3 Purchase document (F03, §3)

| Requirement | Source |
|---|---|
| Success heading "Purchase Order Created Successfully"; reference generated | §3.1 |
| Header: logo, company name, registered office, CIN, GSTIN, PAN, email, contact, title "PURCHASE ORDER", PO number, date, delivery status | §3.2 |
| Seller/farmer block: name, farmer ID, address, contact, bank & DBT, account reference, IFSC | §3.3 |
| Buyer/purchaser block: FPC name, CIN, office address, receiving godown, business flow (`Farmer → FPC (Procurement - INWARD)`), purchase/delivery date | §3.4 |
| Product table: SL, description, category, quantity, unit rate, GST %, GST amount, total | §3.5 |
| Financial summary: amount in words, subtotal, applicable GST, grand total | §3.6 |
| Payment status notice (payment pending, scheduled after approval) | §3.7 |
| Terms: admin verifies and approves/rejects; approved amount confirmed; funds transferred by selected mode | §3.8 |
| Actions: Download File, Print Purchase Order, Close (close must not discard the transaction) | §3.9 |
| Document must reflect the same purchase reference and transaction data | §3.9 |
| Do **not** conflate "Pending Delivery" with procurement approval status | §3.9 |

### 2.4 Approval queue (F04, §4)

| Requirement | Source |
|---|---|
| Section "Operations", heading "Purchase approvals", description, action View transactions | §4.1 |
| Tabs: Select farmer / Receipt / Approval queue | §4.1 |
| Filters: All / Pending / Approved / Rejected | §4.2 |
| Table: Voucher, Farmer, Payment method, Amount, Status, Open | §4.3 |
| Details panel: voucher no., purchase date, farmer, ID, godown, products, qty, rate, amount, payment method, submission date, approval status | §4.4 |
| Actions: View receipt, Reject, Approve | §4.5 |
| Reject: no stock posting, no wallet credit, mark rejected, preserve for audit, record reason + approver | §4.5 |
| Approve: verify still pending, record approval, post quantities to the correct godown, process settlement, update farmer financial records, update status, prevent duplicate approval | §4.5 |
| Rule banner: "Stock is posted only on approval. Rejected vouchers never post produce stock, settlement or wallet credit." | §4.6 |
| Approval must not partially succeed; no duplicate ledger/stock entries; idempotent | §4.7 |

### 2.5 Farmer financial screens (F06–F11, §5–§10)

| Requirement | Source |
|---|---|
| Farmer overview: profile, land, crops, livestock, livelihood, bank & KYC, registration status; must not confuse Draft / Pending-verification / Active / Rejected | §5 |
| Transactions: 4 KPI cards, monthly procurement chart (exclude rejected), settlement progress, wallet mini-ledger, receipt history with search + commodity + date filters + pagination + View/Print | §6 |
| Ledger: opening balance, posted closing balance, available to withdraw; chronological; From/To dates, single-day filter, reset; columns Date/Reference/Entry/Credit/Debit/Running balance; closing balance for range | §7 |
| Ledger posting rules: wallet adjustments separate; settlement credited once; **pending withdrawals are holds, not debits**; completed withdrawal = debit; rejected purchase = no credit | §7.7 |
| Withdrawal history: 3 cards; filters All/Pending/Approved/Rejected/Completed; table Request ID/Date/Amount/Bank account/Payment/Approval | §8 |
| New withdrawal: available to withdraw, farmer account, amount (+ presets), verified bank account, payment mode, Confirm Transaction; amount > 0 and ≤ available; server-side balance; concurrent requests must not over-reserve | §9 |
| Bank accounts: read-only "Sourced from Farmer Registration"; masked; verified only; Use for withdrawal | §10 |

### 2.6 Documentation boundary (explicit)

The document does not establish API endpoints, table names, permissions, hidden form fields, or obtaining rules beyond what is visible. Everything in §7–§9 below that is not traceable to a document section is a **technical recommendation**.

---

## 3. Reference image analysis (10 screens)

### 3.1 Screen 1 — Enter produce purchase

- **Chrome (demo only):** left sidebar "FPC Desk / Green Valley FPC" with Dashboard, Monitoring, FPC Management (All FPCs, Onboard New FPC, Pending Approvals), Network Data, Analytics and MIS, Gallery, Administration; toggles "One group at a time", "Connected / All changes synced"; user "Neha Sharma / TSF Central Admin". Top bar: breadcrumb "Farmer management / Produce purchases", "DEMO MODE", "English", bell, avatar "SJ".
- **Content:** three contextual tabs in a white rounded card — `01 PURCHASE FROM FARMER` (active, dark green), `FARMER ORDER PRODUCTS`, `BUYER BUY COMMODITY`.
- Section label `FARMER MANAGEMENT` (small, uppercase, muted green); H1 `Enter produce purchase`; subtitle; right actions `Back` (light-green pill) and `Review purchase` (dark-green pill).
- Stage pills: `2. Enter produce` (active, white with green outline), `3. Review`, `4. Receipt`, `Approval queue`.
- Card **Purchase details** — two-column: *Registered farmer* showing `Ravi Kumar · F-001` with a chevron (custom trigger, not a native `<select>`); *Purchase date* showing `13 Dec 2026` with a chevron.
- Card **Produce line items** — helper text "The unit rate applies to the selected unit. Stock is posted only when this purchase is approved."
  - Header band: Product · Quantity / unit · Unit rate · Receiving godown · Line total · Actions
  - Row 1: `Paddy common` · `240 kg` · `₹25 / kg` · `Jaipur Central · GD-001` · `₹6,000` · `Edit`
  - Row 2: `Maize` · `80 kg` · `₹25 / kg` · `Jaipur Central · GD-001` · `₹2,000` · `Edit` `Remove`
  - `+ Add Item` (light-green) with note "Add maize or adjust its quantity. 1 quintal = 100 kg."
- Card **Payment method** — helper "The payment is recorded or credited when the purchase is approved." Pills: `Farmer wallet`, `Cash` (**selected**), `Bank transfer`. Below: label `Farmer wallet` and `Amount to credit ₹8,000`.
- Card **Calculated purchase total** — `₹8,000` and "Quantity × rate across all included items".
- No GST field, no remarks field, no Save-draft action is visible.

### 3.2 Screen 2 — Review produce purchase

- Breadcrumb reduces to `FARMER MANAGEMENT`; **the contextual tab row is absent** on this screen (unlike the document's §1.1 description).
- H1 `Review produce purchase`; subtitle "Verify the farmer, quantities and payment before sending for approval."; actions `Edit purchase` (light) and `Confirm purchase` (dark).
- Same stage pills with `3. Review` active.
- Three summary cards: **Registered farmer** `Ravi Kumar` / `F-001 · Active`; **Purchase total** `₹8,000` / `INR · payable after approval`; **Payment method** `Farmer wallet` / `Approval required`.
- Card **Produce breakdown** with sub-line `Ravi Kumar · F-001 · Green Valley, Keonjhar, Odisha`; columns Product · Quantity / unit · Rate · Receiving godown · Amount.
- Card **Payment information** — "Credit the farmer wallet after approval."
- Info banner **Approval is required** — "Submitting reserves one voucher. Stock and wallet balances do not change until approval."

### 3.3 Screen 3 — Purchase document (modal)

- Title `Purchase Order Created Successfully` + close `×`.
- Green success banner: "Purchase Order PO-2026-0005 has been created with status Pending Delivery. Inventory will be updated upon goods receipt."
- Letterhead: circular logo, `Green Valley Farmer Producer Company Ltd.`, Registered Office `Plot No. 12, Industrial Estate, Keonjhar Sadar, Keonjhar, Odisha 758001`, `CIN: U01100OD2021PTC035612 | GSTIN: 21AAACG1234F1Z5 | PAN: AAACG1234F`, `Email: office@greenvalleyfpc.in | Tel: +91 9437004412`. Right: `PURCHASE ORDER`, `PO No: PO-2026-0005`, `Date: 11 Dec 2026`, badge `Pending Delivery`.
- Left block `SELLER / FARMER DETAILS` → heading `Utkal Agro Inputs Pvt Ltd` (a supplier name inside the farmer block), then Farmer Name `Ravi Kumar`, Farmer ID `F-001`, Address `Green Valley, Keonjhar Sadar, Keonjhar (Odisha)`, Contact No `9700000000`, Bank & DBT `Odisha Gramya Bank · A/C XXXX-XXXX-4812 (IFSC: IOBA0OGB001)`.
- Right block `BUYER / PURCHASER (FPC) DETAILS` → Purchaser `Green Valley FPC Ltd`, `CIN / Reg No: U01100D2021PTC035612` (differs from the header CIN), Office Address `Village Green Valley, Keonjhar Sadar, Keonjhar, Odisha - 758001`, Receiving Godown `Main Godown Keonjhar`, Business Flow `Farmer → FPC (Procurement · INWARD)`, then an unlabelled `18 Dec 2026`.
- Product table `SL. | PRODUCT DESCRIPTION | CATEGORY | QUANTITY | UNIT RATE | GST % | GST AMT | TOTAL (₹)`; one row: `1 | Paddy (common) / Per kg | FAQ Grade-A (badge) | 100 kg | Rs 52 | 0% | Rs 0 | Rs 5056`.
- Left column: `AMOUNT IN WORDS` → "Rupees One Hundred Fifty Six Only"; below, amber `Payment pending` banner with "Produce purchase entry submitted for intake review. Payment scheduled upon administrative approval."
- Right column summary: `Subtotal Rs 156`, `Applicable GST Rs 0`, `Grand Total Rs 156`.
- `Terms & Conditions:` three lines (admin verifies/approves or rejects; approved amount confirmed; funds transferred by selected payment mode) and a right-aligned signature line `Authorized Signatory / Green Valley FPC Ltd.`
- Footer: `Download File` (outline), `Print Purchase Order` (dark green), `Close` (outline).

### 3.4 Screen 4 — Purchase approvals

- Breadcrumb `Finance / Purchase approvals`; label `OPERATIONS`; H1 `Purchase approvals`; subtitle `Admin / Accountant · Review payment details and release verified stock.`; action `View transactions`.
- Tabs `Select farmer`, `Receipt`, `Approval queue` (**active**).
- Card **Approval queue** with "Filter by decision status. Each voucher can be decided only once." and pills `All` (active) `Pending` `Approved` `Rejected`.
- Table `Voucher | Farmer | Payment method | Amount | Status | Open`; row `PUR-RCP-2026-0025 | Ravi Kumar · F-001 | Farmer wallet | ₹8,000 | Pending approval | Details`.
- Card **Purchase details · PUR-RCP-2026-0025** with sub-line `13 Dec 2026 · Ravi Kumar · F-001 · Jaipur Central godown`; product table Product · Quantity / unit · Rate · Amount; text `Credit the farmer wallet after approval.`; meta `Submitted 13 Dec 2026 · Awaiting review`; actions `View receipt` (text), `Reject` (red), `Approve` (dark green).
- Info banner **Stock is posted only on approval** — "Rejected vouchers never post produce stock, settlement or wallet credit."

### 3.5 Screen 5 — Farmer individual overview

- Label `INDIVIDUAL RECORD`; H1 `Farmer individual overview`; action `View registration A4`.
- Tabs: `Profile` (active) `Transactions` `Account ledger` `Withdrawals` `Bank accounts`.
- Identity card: `Subsh Singh`, `FPC-102 · Farmer registration · Draft`, `Green Valley · Sanapatna · Keonjhar Sadar, Odisha`, photo at right.
- Amber banner: `Sample record · For design approval` / "Illustrative only. Identity, payment and survey data must be confirmed before approval."
- Three cards with a green underline accent: `Total landholding 2.40 acres` ("1.20 irrigated · 1.20 rainfed"), `Crop records 2 crops` ("Paddy · Kharif / Pulses · Rabi"), `Livestock 3 animals` ("2 goats · 1 cow").
- **Personal & family details** (subtitle "Farmer identity and contact information"): Farmer name `Subsh Singh`, Father's name `Ram Singh`, Gender `Male`, Date of birth `21 Aug 1982`, Social category `OBC`, Farmer type `Marginal (< 2.5 acres)`, Mobile number `9437890456`, Aadhaar number `••••••••4821`.
- **Address & location** ("Assigned to Green Valley FPC"): State `Odisha`, District `Keonjhar`, Unit `Keonjhar/Unit`, Block `Keonjhar Sadar`, Gram Panchayat `Sanapatna`, Village `Green Valley`, PIN code `758001`, Postal address `At Green Valley, PO Sanapatna`.
- **Landholding & irrigation** ("2.40 acres total · 1.20 irrigated · 1.20 non-irrigated"): Irrigation source `Well`, Land ownership `Owned`, Survey / plot numbers `10/1, 10/2 (sample)`.
- **Crop details** ("Area in acres · Estimated yield in quintals"): table Crop | Season | Area (ac) | Yield (qtl) → `Paddy | Kharif | 1.80 | 28`, `Pulses | Rabi | 0.60 | 4`.
- **Livestock details** ("Animals recorded during registration"): `Goat | 2 | Meat / income`, `Cow | 1 | Milk / home`.
- **Farming & livelihood activities**: Plantation `Yes · 12 boundary mango saplings`, Pond & fish farming `Yes · 0.10-acre seasonal pond`, Allied activities `12 poultry birds; seasonal wage work`, Agroforestry species `Mango and neem`, NTFP collection `Seasonal sal leaf collection`, Dairy & milk production `1 cow · 4 litres/day for household`.
- **Bank & KYC** ("Sensitive details are masked by default"): Bank name `State Bank of India`, Branch `Keonjhar`, Account type `Savings`, Account holder `Subsh Singh`, Account number `••••••3391`, IFSC `SBIN0002054`; amber KYC banner "Aadhaar, account ownership and consent must be checked before registration is approved."
- **Registration & verification** ("Sample registration ID FPC-102 · SNo 102"): Registration date `09 Nov 2026 · Draft`, Declaration & consent `Unsigned · Farmer review required`, Field verification `Pending · Staff not assigned`, Assigned FPC `Green Valley Farmer Producer Company Ltd (FPC-COD-001)`.
- Footer: "Green Valley FPC · Sensitive details masked · Sample record, not an approved registration".

### 3.6 Screen 6 — Farmer transactions

- Sidebar variant (Overview, Farmer management, Shareholders, Agri business, Inventory, Finance, Compliance; Operations: Approvals 7, Reports; user "Subhashree Jena / FPC Administrator").
- Breadcrumb `Finance / Farmer accounts`; label `FINANCE`; H1 `Farmer transactions`; sub-line `Ravi Kumar · F-001 · Green Valley, Keonjhar, Odisha`; actions `New purchase` (light), `Account ledger` (dark).
- Tabs `Transactions` (active) `Account ledger` `Withdrawals` `Bank accounts`.
- Four KPI cards with icon chips: `Total procured 1,250 kg` ("Across 2 receipts"), `Total value ₹31,250` ("FY 2026-27"), `Pending settlement ₹31,250` ("0% settled"), `Last transaction 12 Oct 2026` ("Produce purchase").
- Chart card `Monthly procurement (kg)` — bars for Apr…Oct, `250` (May, amber) and `1000` (Oct, green) labelled.
- Right column: **Settlement progress · 0%** (₹0 settled of ₹31,250; 2 receipts awaiting settlement; `Settle now →`); **Wallet mini-ledger** (Balance `₹10,000`, Advances `not recorded`, Produce dues `₹31,250`, `Open wallet ledger →`).
- Card **Produce purchase receipts & procurement history** with "2 receipts · values include ₹25 per kg", search `Search reference or commodity...`, pills `Commodity`, `Date range ⌄`.
- Table `Receipt / date ⇅ | Commodity | Quantity | Rate / kg | Amount | Settlement | Actions`; rows `PUR-2026-0001 / 12 Oct 2026 | Paddy common | 1,000 kg | ₹25 | ₹25,000 | Pending Settlement | View Print` and `PUR-2026-0010 / 02 May 2026 | Paddy common | 250 kg | ₹25 | ₹6,250 | Pending Settlement | View Print`; footer `Total | 2 receipts | 1,250 kg | – | ₹31,250 | Settled`.
- Pagination `← Previous 1 2 3 Next →`.
- **Internal inconsistency:** the footer says `Settled` while both rows say `Pending Settlement` (see §13, D-06).

### 3.7 Screen 7 — Farmer account ledger

- H1 `Farmer account ledger`; actions `Transactions` (light), `Request withdrawal` (dark); tabs with `Account ledger` active.
- Cards: `Opening balance ₹10,000` ("As of 10 Dec 2026"), `Posted closing balance ₹10,900` ("Credits less posted debits"), `Available to withdraw ₹10,900` ("Posted balance less pending holds").
- Card **Chronological ledger** ("INR · oldest first · account entries only"); `From 10 Dec 2026`, `To 13 Dec 2026`, buttons `12 Dec only`, `Reset dates`.
- Table `Date | Reference | Entry / description | Credit | Debit | Running balance`:
  - `10 Dec 2026 | Opening balance | Balance brought forward | — | — | ₹10,000`
  - `12 Dec 2026 | PUR-RCP-2026-0024 | Produce purchase credit | ₹8,000 | — | ₹18,000`
  - `12 Dec 2026 | ISS-RCP-2026-0018 | Input purchase debit | — | ₹2,100 | ₹15,900`
  - `12 Dec 2026 | WDL-2026-0007 | Completed withdrawal | — | ₹5,000 | ₹10,900`
- Closing card `Closing balance for date range ₹10,900` ("Includes only entries posted through the end date").
- Info banner **How entries are posted** — "Wallet adjustments are recorded separately. A produce settlement paid to the wallet is credited once. Pending withdrawals are holds, not debits."
- Arithmetic in this screen is correct (10,000 + 8,000 − 2,100 − 5,000 = 10,900).

### 3.8 Screen 8 — Withdrawal history

- H1 `Withdrawal history`; actions `Bank accounts` (light), `New withdrawal` (dark); tab `Withdrawals` active.
- Cards: `Available to withdraw ₹10,900`, `Pending withdrawal holds ₹0` ("Reserved, not yet debited"), `Last completed ₹5,000` ("Paid 12 Dec 2026").
- Card **Withdrawal requests** ("Track approval and bank payment status separately.") with filters `All` (active) `Pending` `Approved` `Rejected` `Completed`.
- Table `Request ID | Date | Amount | Bank account | Payment | Approval`; row `WDL-2026-0007 | 12 Dec 2026 | ₹5,000 | Odisha Gramya Bank · •••• 7890 | Paid | Completed`.

### 3.9 Screen 9 — New withdrawal request

- H1 `New withdrawal request`; action `Back to history`; subtitle "Request a transfer to a verified registered bank account."; tab `Withdrawals` active.
- Cards: `Available to withdraw ₹10,900` ("Posted balance less pending holds"); `Farmer account` → `Ravi Kumar`, `F-001 · Active`.
- Card **Withdrawal details** ("Bank transfer · amounts in INR"): `Withdrawal amount` (placeholder "Choose a sample amount below"), `Registered bank account` (placeholder "Select a verified account", chevron), `Payment mode` showing `Cash` (read-only presentation); preset buttons `₹2500` `₹5000` `₹25000`.
- Static helper texts `Amount not selected`, `No account selected`, `View verified accounts` (link).
- Primary action `Confirm Transaction`.

### 3.10 Screen 10 — Bank account details

- H1 `Bank account details`; action `Withdrawal history`; tab `Bank accounts` active.
- Card **Registered bank account** ("Sourced from Farmer Registration · read-only"); table `Account holder | Bank name | Account number | IFSC | Branch | Verification`; single row `Ravi Kumar | Odisha Gramya Bank | •••• 7890 | IOBA0OGB001 | Not recorded | Verified`.
- Buttons inside the card: `View account details` (light), `Use for withdrawal` (dark).
- Info banner **Verified accounts only** — "Selecting this account returns you to the withdrawal request. No registration record is created or edited."

### 3.11 Image ↔ document differences (reported, not silently resolved)

| # | Image shows | Document says | Consequence |
|---|---|---|---|
| I-01 | `Cash` selected while `Farmer wallet · Amount to credit ₹8,000` is displayed | §1.4 lists three methods without resolving the same conflict (§13) | Payment-method semantics unresolved → OQ-01 |
| I-02 | Stage pills numbered `2. Enter produce`, `3. Review`, `4. Receipt` | §1.1 names them "Enter produce / Review / Receipt / Approval queue" without numbers | Numbering is cosmetic; tab labels follow the image |
| I-03 | Review screen has **no** contextual tab row (`Purchase from farmer` …) | §1.1 shows these tabs on the entry page only | Review screen omits the row (as imaged) |
| I-04 | First line row offers `Edit` only, second offers `Edit` + `Remove` | §1.3 requires remove for line items | Reproduce "at least one row" rule → OQ-12 |
| I-05 | `GD-001` godown code (`Jaipur Central · GD-001`) | Document uses "godown" generically; the app's `Store.StoreCode` is `GD-001`-shaped | Godown must map to a real store record → OQ-09 |
| I-06 | Document shows `Utkal Agro Inputs Pvt Ltd` as the **seller/farmer** heading, `100 kg Paddy @ Rs 52 = Rs 5056`, subtotal `Rs 156`, grand total `Rs 156`, CIN mismatch | §13 already flags supplier name, quantity, rate and amount inconsistencies | The document body must be generated from the voucher, never from sample text; row arithmetic must be computed (100 × 52 = 5,200) |
| I-07 | Receipt says `Pending Delivery` + "Inventory will be updated upon goods receipt" | §2.5 says approval is required and stock posts on approval; §3.9 warns not to conflate the two | Farmer-procurement receipt should not inherit a sales/delivery lifecycle → OQ-04 |
| I-08 | Approval queue voucher `PUR-RCP-2026-0025` vs receipt `PO-2026-0005` | §3.1/§4.3 do not define the reference scheme | One voucher number scheme must be chosen → OQ-13 |
| I-09 | Farmer overview farmer `Subsh Singh · FPC-102 · Draft`; entry/review use `Ravi Kumar · F-001 · Active` | §13 flags this as separate sample farmers | Entry must filter out non-purchasable farmers or warn → OQ-03 |
| I-10 | Transaction table footer `Settled` while rows are `Pending Settlement` | §6.8 requires approval and settlement to remain separate | Footer must be derived from row data, not a fixed label |
| I-11 | Two different sidebars and five different breadcrumbs across the 10 images; "DEMO MODE" chip | §15 excludes sidebar/navigation/global layout from scope | Keep the app's existing shell; see §9 |
| I-12 | New Withdrawal `Payment mode = Cash` while the page requests a registered bank account | §9.6 flags this explicitly as needing confirmation | → OQ-15 |
| I-13 | Settlement progress card offers `Settle now` | §6.4 says the action's rules are undefined | → OQ-16 |

---

## 4. Detailed screen breakdown (target implementation)

### 4.1 `/fpc/procurement/purchases/new` — Enter produce purchase

Layout top→bottom, matching the reference: contextual flow tabs → section label + H1 + subtitle + `Back`/`Review purchase` → stage pills → Purchase details card → Produce line items card → Payment method card → Calculated purchase total card.

- **Purchase details**: farmer trigger (`EntitySelect`, label `Ravi Kumar · F-001`), purchase date (`DatePicker`, dd-mm-yyyy, defaults to today, future dates blocked per OQ-14).
- **Produce line items**: `DynamicRowTable`. Read-only display of product, quantity+unit, rate, godown, line total; row `Edit` opens an inline row editor (or an edit panel) with product/qty/unit/rate/godown; `Remove` disabled when only one row remains. `+ Add Item` appends an empty row in edit mode. Helper note contains the conversion hint.
- **Payment method**: `SegmentedChoice` with the three methods; below the pills a summary row that reflects the **selected** method only (fixes I-01 by construction): wallet → "Amount to credit ₹X"; cash → "Amount to record as cash"; bank transfer → "Bank transfer reference (optional)" per OQ-02.
- **Calculated purchase total**: read-only `MoneyValue` + footnote.
- **Actions**: `Back` (navigate back to the previous safe route), `Review purchase` (validate → persist draft → navigate to review).

### 4.2 `/fpc/procurement/purchases/:voucherId/review` — Review produce purchase

Summary card row (3 `StatCard`s) → Produce breakdown card (with farmer line) → Payment information card → `Alert tone="info"` approval notice → footer actions.

- `Edit purchase` → returns to entry with the draft hydrated (server draft, not only client state).
- `Confirm purchase` → POST submit (idempotent) → navigates to receipt route and opens the document modal.
- Submit button disables while pending and ignores repeat submits.

### 4.3 `/fpc/procurement/purchases/:voucherId/receipt` — Purchase document

Rendered inside `DocumentPreviewModal` over the receipt route (deep-linkable). Document component `PurchaseDocument` renders the letterhead from `useFpcLetterhead`, seller/farmer block from the voucher's farmer snapshot, purchaser block from the FPC record + godown, product table from lines, amount-in-words and totals from the API, payment-status banner from the voucher status, terms and signature. Actions: `Download File`, `Print Purchase Order`, `Close` (returns to the queue or entry page, never discards data).

### 4.4 `/fpc/procurement/approvals` — Purchase approvals

Tabs `Select farmer` / `Receipt` / `Approval queue`. Queue card with `FilterPills`, `Table` of vouchers, `Details` opens the details card below (selected row highlighted). Details card shows header (`Purchase details · <voucher>`), meta line (date · farmer · id · godown), line table, payment note, submission meta, and the action bar `View receipt` / `Reject` / `Approve`. Info banner at the bottom.

- `Approve` → `ConfirmationModal` → POST approve → success toast → row moves to Approved under the current filter.
- `Reject` → modal with mandatory reason textarea (pending OQ-07) → POST reject.
- Both actions refetch the queue and invalidate voucher/stock/ledger tags.

### 4.5 `/fpc/farmers/:farmerId/overview` — Farmer individual overview

Tabs `Profile` (this page) + the four finance tabs (§4.6). Read-only composition of existing farmer + survey data: identity card with photo, sample-record banner (when the farmer is not Approved), three accent cards, then the seven detail cards in the reference order. `View registration A4` reuses the existing farmer registration document route/print.

### 4.6 Farmer finance tabs

| Route | Screen | Content |
|---|---|---|
| `/fpc/farmers/:farmerId/transactions` | Farmer transactions | 4 KPI cards, monthly bar chart, settlement progress card, wallet mini-ledger card, receipts card (search + commodity + date range + table + footer totals + pagination) |
| `/fpc/farmers/:farmerId/ledger` | Farmer account ledger | 3 balance cards, chronological ledger card with From/To + single-day + reset, table with running balance, closing-balance card, posting-rules banner |
| `/fpc/farmers/:farmerId/withdrawals` | Withdrawal history | 3 cards, filter pills, requests table |
| `/fpc/farmers/:farmerId/withdrawals/new` | New withdrawal | available + account cards, form (amount, verified account, payment mode display), presets, validation messages, Confirm |
| `/fpc/farmers/:farmerId/bank-accounts` | Bank account details | read-only verified account table, `View account details`, `Use for withdrawal` |

Tabs are a shared `TransactionTabStrip`; the farmer header (name · member code · location) is shared across all five.

---

## 5. Field-by-field specification (entry, review, document, finance screens)

`Req` = required. Validation column shows the client rule; the server enforces the same rules authoritatively.

### 5.1 Entry, review and document

| Field | Type | Req | Validation | Data source | Reusable component |
|---|---|---|---|---|---|
| Registered farmer | searchable entity select | Yes | must be an existing farmer of the active FPC; must satisfy the purchasable-eligibility predicate | `GET /api/v1/farmers` (existing) | `EntitySelect` + `FarmerSummaryCard` |
| Farmer display label | text (read-only) | — | derived `FullName · MemberCode` | selected farmer | `FarmerSummaryCard` |
| Farmer status chip | badge (read-only) | — | derived from farmer `Status` | selected farmer | `StatusBadge` |
| Purchase date | date picker | Yes | valid date; not future beyond configured allowance; within open period | user input | `DatePicker` |
| Line product | searchable entity select | Yes | must exist in the master catalogue; `itemKind = PRODUCE`; active | `GET /api/v1/catalog/commodities/paged` | `EntitySelect` |
| Line quantity | number | Yes | > 0; max 3 decimals; numeric | user input | `QuantityUnitField` |
| Line unit | select | Yes | one of the supported units; immutable per line once added unless quantity re-entered | unit master (new) | `QuantityUnitField` |
| Line quantity (normalised) | read-only computed | — | = quantity × factor(unit); for quintal factor = 100 | computed | `QuantityUnitField` hint |
| Line unit rate | currency-per-unit | Yes | > 0; max 4 decimals; stored per selected unit | user input (future: rate master) | `Input` + `MoneyValue` |
| Receiving godown | entity select | Yes | active store of the active FPC; `storeType = Warehouse` | `GET /api/v1/stores?storeType=Warehouse` | `EntitySelect` + `StoreSelectCard` |
| Line total | read-only computed | — | `round(quantity × rate, 2)`; server-recomputed on submit | computed | `MoneyValue` |
| Line GST % | read-only snapshot | — | resolved from commodity tax config (default 0%) | server (tax config) | `MoneyValue`/text |
| Line GST amount | read-only computed | — | `round(lineTotal × gst%/100, 2)` | server | `MoneyValue` |
| Payment method | segmented choice | Yes | one of `FarmerWallet` / `Cash` / `BankTransfer` | static enum | `SegmentedChoice` |
| Wallet amount to credit | read-only computed | — | equals grand total; only when method = wallet | computed | `MoneyValue` |
| Bank transfer reference | text (conditional) | TBD (OQ-02) | trim, ≤ 64 chars | user input | `Input` |
| Grand total | read-only computed | — | `Σ lineTotals` (+ rounding policy) | server recomputation | `MoneyValue` |
| Amount in words | read-only text | — | generated from grand total (Indian numbering) | server | `AmountInWords` |
| Submission notes / remarks | textarea | No | ≤ 500 chars | user input | `Textarea` (only if OQ-17 confirms) |
| Voucher reference | read-only text | — | generated per FPC + FY, unique | server sequence | text |
| Rejection reason | textarea | Yes* | 5–500 chars (*pending OQ-07) | approver input | `Textarea` |

**Read-only document fields** (all from the stored snapshot): letterhead (FPC name, office, CIN, GSTIN, PAN, email, phone, logo), voucher number, document date, delivery/approval status, farmer name/ID/address/contact, farmer bank & DBT (masked), purchaser block, receiving godown, business flow, product description, category/grade, quantity+unit, unit rate, GST %, GST amount, line total, subtotal, GST total, grand total, amount in words, payment status text, terms, signature block.

### 5.2 Field specification — farmer overview and finance screens (F06–F11)

`Req` = required for the action. All finance screens are read-only except the withdrawal form.

**F06 — Farmer individual overview**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Farmer name, registration ID, status, location | read-only header | — | must equal the farmer record; status badge reflects `ApprovalStatus` | `GET /farmers/{id}/details` | `PageHeader` + `StatusBadge` |
| Farmer photograph | read-only image | — | initials fallback when absent | farmer documents | `ImagePreview` |
| Sample-record banner | alert | — | shown when status ≠ `Approved` | derived | `Alert tone="warning"` |
| Landholding / crop / livestock summary | 3 stat cards | — | computed from baseline survey | `GET /farmers/{id}/details` + survey | `StatCard` |
| Personal & family, address, landholding, crops, livestock, livelihood, bank & KYC, registration | read-only card grids/tables | — | masked Aadhaar / masked account; no edit affordance | farmer + survey DTOs | `Card`, `Table`, `RevealablePiiField` |
| `View registration A4` | action | — | existing registration document route | existing farmer print | `Button` + `PrintPortal` |

**F07 — Farmer transactions**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Total procured / Total value / Pending settlement / Last transaction | 4 stat cards | — | from approved vouchers only; settlement derived separately | `GET /farmers/{id}/transactions` | `StatCard` |
| Monthly procurement chart | bar chart | — | excludes rejected vouchers; quantity in kg | `GET /farmers/{id}/transactions/monthly` | chart component (feature-specific) |
| Settlement progress | card | — | % settled, settled amount, pending amount, receipts awaiting settlement | same endpoint | feature component |
| Wallet mini-ledger | card | — | balance, advances, produce dues; link to ledger | `GET /farmers/{id}/balances` | feature component |
| Search | text | No | matches receipt reference or commodity; debounced | user input | `Input` + `useDebouncedValue` |
| Commodity filter | select | No | commodity list from the farmer's own receipts | receipts payload | `Select` |
| Date range | date range | No | From ≤ To; invalid ranges rejected | user input | `DatePicker` ×2 |
| Receipts table | table + footer totals + pagination | — | approval and settlement shown as **separate** columns | `GET …/transactions` paged | `Table` (`footerRows`) + `Pagination` |
| `View` / `Print` | row actions | — | opens the voucher document | document endpoint | `Button` |
| `Settle now` | action | — | **not implemented until defined (OQ-16)** | — | disabled/link |

**F08 — Farmer account ledger**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Opening balance / Posted closing / Available to withdraw | 3 stat cards | — | computed from entries; available = posted − active holds | `GET /farmers/{id}/balances` | `StatCard` |
| From / To | date pickers | No | From ≤ To; default current month | user input | `DatePicker` |
| `12 Dec only` (single day) | action | — | sets both dates to one day | derived | `Button` |
| `Reset dates` | action | — | clears the filter | — | `Button` |
| Ledger table | table | — | Date, Reference, Entry/description, Credit, Debit, Running balance; oldest first; `—` for empty side | `GET /farmers/{id}/ledger` | `Table` + `MoneyValue` |
| Closing balance for range | card | — | includes only entries posted through end date | ledger response | feature component |
| Posting-rules banner | alert | — | static explanatory copy from Flow 01 §7.7 | — | `Alert tone="info"` |

**F09 — Withdrawal history**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Available / Pending holds / Last completed | 3 stat cards | — | holds excluded from available | `GET /farmers/{id}/balances` | `StatCard` |
| Status filter | filter pills | — | All / Pending / Approved / Rejected / Completed, independent | — | `FilterPills` |
| Requests table | table | — | Request ID, Date, Amount, Bank account (masked), Payment, Approval — two independent status columns | `GET /farmers/{id}/withdrawals` | `Table` + `StatusBadge` |
| `Bank accounts` / `New withdrawal` | header actions | — | navigate to the sibling tabs | — | `Button` |

**F10 — New withdrawal request**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Available to withdraw | read-only | — | server-computed; refresh before submit | `GET /farmers/{id}/balances` | `StatCard` |
| Farmer account | read-only | — | name, ID, status | farmer record | text |
| Withdrawal amount | currency input + presets | Yes | > 0; ≤ available; 2 decimals; presets ₹2,500 / ₹5,000 / ₹25,000 populate the field | user input | `CurrencyInput` + `Button` presets |
| Registered bank account | select (verified only) | Yes | must belong to the farmer and be `Verified`; masked label | `GET /farmers/{id}/bank-accounts` | `BankAccountSummary` / `EntitySelect` |
| Payment mode | read-only display | — | **value TBC (OQ-15)** — the reference shows `Cash` while requiring a bank account | config | text |
| Validation messages | inline | — | "Amount not selected", "No account selected", "View verified accounts" | client | `FormField` error + link |
| `Confirm Transaction` | submit | Yes | disabled until amount + account valid; idempotent | — | `Button isLoading` |

**F11 — Registered bank accounts**

| Field | Type | Req | Validation / behaviour | Data source | Reusable component |
|---|---|---|---|---|---|
| Account holder, bank name, masked number, IFSC, branch, verification | table | — | read-only; masked by default; `Verified` badge | `GET /farmers/{id}/bank-accounts` | `Table` + `Badge` |
| `View account details` | action | — | read-only detail panel; no registration edit | same | `Modal` |
| `Use for withdrawal` | action | — | returns to the withdrawal form with the account selected; only for verified accounts | — | `Button` |
| Verified-only banner | alert | — | static rule text from Flow 01 §10.5 | — | `Alert tone="info"` |

---

## 6. User workflow

```
[Enter produce]
  choose farmer (eligible) → choose date → add line(s) (product, qty+unit, rate, godown)
  → totals auto-computed → choose payment method
  → Review purchase  ──validation──▶ (invalid: inline errors, stay)
                                    └▶ persist DRAFT voucher → [Review]

[Review]
  ← Edit purchase (draft re-opened, all values preserved)
  → Confirm purchase ──idempotent submit──▶ voucher status = Submitted (Pending approval)
                                          ▶ no stock, no wallet movement
                                          ▶ [Receipt document modal]

[Receipt]
  Download / Print / Close  (voucher untouched)

[Approval queue]
  filter Pending → select voucher → inspect details / view receipt
  → Approve  ▶ transaction: lock voucher → post stock (per line godown)
                          → post farmer wallet credit (wallet method)
                          → status = Approved + approval history + audit
                          → exactly once (idempotent)
  → Reject   ▶ reason recorded → status = Rejected → no stock, no credit

[Farmer finance]
  transactions / ledger reflect posted entries only
  New withdrawal → hold reserved (status Pending) → approved → paid → ledger debit
```

---

## 7. Business rules

### 7.1 From the document (authoritative)

| # | Rule | Source |
|---|---|---|
| BR-01 | Line total = quantity × unit rate; grand total = Σ line totals | §1.3, §1.5 |
| BR-02 | Totals recompute on add/remove/edit/qty/rate change; the total is never independently editable | §1.5 |
| BR-03 | Unit-aware quantities; kg ≠ quintal; `1 quintal = 100 kg` | §1.3 |
| BR-04 | Farmer must be registered and validated; purchase retains the correct farmer association | §1.2, §12.1 |
| BR-05 | Product, quantity > 0, rate > 0, unit and godown are all required per line | §12.2 |
| BR-06 | Submit creates a unique voucher reference in a pending-approval state | §2.5 |
| BR-07 | Submitting does **not** change stock or wallet balances | §2.5 |
| BR-08 | Duplicate submission must be impossible (repeated clicks/retries) | §2.6, §4.7 |
| BR-09 | Only pending vouchers may be approved or rejected; a voucher cannot be approved twice | §12.4 |
| BR-10 | Approval records approver identity and timestamp | §12.4 |
| BR-11 | Approval posts each line's quantity to its receiving godown | §4.5, §12.5 |
| BR-12 | Rejection posts no stock, no settlement, no wallet credit, and the voucher is retained for audit | §4.5, §4.6, §12.5 |
| BR-13 | Approval, stock posting and settlement must not partially succeed; no duplicate ledger/stock entries | §4.7 |
| BR-14 | Wallet settlement is credited exactly once; rejected purchases create no credit | §7.7, §12.6 |
| BR-15 | Pending withdrawals are holds, not debits; completed withdrawals create a debit | §7.7 |
| BR-16 | Ledger running balance must be chronologically consistent and computed from real entries | §7.8, §12.6 |
| BR-17 | Withdrawal amount > 0 and ≤ available balance, validated server-side; concurrent requests cannot over-reserve | §9.8, §9.9, §12.7 |
| BR-18 | Only verified bank accounts, belonging to the farmer, may be used for withdrawal | §9.5, §10.6, §12.7 |
| BR-19 | Bank details are masked by default; registration remains the source of truth (read-only here) | §10.2, §10.6 |
| BR-20 | Document must be generated from saved transaction data; amount in words must equal the payable total | §3.6, §3.9 |
| BR-21 | Do not conflate approval status, delivery status and settlement status | §11.4, §6.8 |

### 7.2 Technical recommendations (not in the document)

| # | Recommendation | Rationale |
|---|---|---|
| TR-01 | Model `Submitted` as the "Pending approval" state using the existing `ApprovalStatus` enum | avoids a parallel status vocabulary |
| TR-02 | Persist a `Draft` voucher when the user leaves entry for review; drafts never appear in the queue | makes "Edit purchase" survive refresh and deep links |
| TR-03 | Store both entered quantity/unit and normalised kg quantity | BR-03 without lossy conversion |
| TR-04 | Snapshot commodity name, category, unit, rate, GST % on the line at submit | historical documents must not change when masters change (§11.3) |
| TR-05 | Voucher numbering `PUR-RCP-<FY start year>-<4 digits>` allocated per FPC inside the submit transaction | matches the reference voucher `PUR-RCP-2026-0025` |
| TR-06 | All money in `numeric(18,2)`, rates `numeric(18,4)`, quantities `numeric(18,3)`; no floating point | financial correctness |
| TR-07 | Amount-in-words generated server-side and returned in the DTO | single source for screen + document |
| TR-08 | GST % per commodity from a tax configuration with default 0% and a per-line snapshot | FS-19 (no tax field is visible on entry) |
| TR-09 | Round each line to 2 decimals; grand total = sum of rounded lines; optional rounding of the grand total to the rupee behind a config flag | keeps document arithmetic self-consistent |
| TR-10 | Idempotency key required on submit/approve/reject/withdraw; store in `IdempotencyRecord` | BR-08, BR-13, BR-17 |
| TR-11 | Settlement status derived: wallet + Approved → Settled; cash/bank + Approved → Pending settlement until finance confirms | BR-21 without inventing a payment workflow |
| TR-12 | Available-to-withdraw = posted balance − active holds, computed in one service | BR-15/BR-17, avoids circular dependency |

---

## 8. Reusable components used by this feature

Reuse (unchanged): `Button`, `Card` (+ subcomponents), `Badge`, `Alert`, `Table`, `Modal`, `ConfirmationModal`, `Select`, `Input`, `Textarea`, `DatePicker`, `FormField`, `InfoTooltip`, `Pagination`, `ProgressBar`, `RowActionsMenu`, `FileUpload`, `PageLoadingFallback`, `GlobalLoadingOverlay`, `NotificationProvider`, `RevealablePiiField`, `usePaginationState`, `useDebouncedValue`, `useInfiniteSelectOptions`, `useFpcForm`, `useApiErrorHandler`, `date.ts`, `financialYear.ts`, `PrintPortal`, `print-document.css`, `useFpcLetterhead`.

Extend (opt-in, defaults unchanged): `Table` (`dense`, `footerRows`, `stickyHeader`), `Select` (`optionHint`), `Input` (`prefix`/`suffix`), `Modal` (`stickyFooter`).

New shared: `PageHeader`, `StatCard`/`StatCardGrid`, `TabNav`, `StageStepper`, `FilterPills`, `SegmentedChoice`, `MoneyValue`, `CurrencyInput`, `QuantityUnitField`, `DynamicRowTable`, `EntitySelect`, `StatusBadge`, `AmountInWords`, `DocumentPreviewModal`, `DocumentLetterhead`, `BankAccountSummary`, `PurchaseTotalsCard`, `ApprovalActionBar`.

Feature-specific (not shared): `PurchaseLineEditor`, `PurchaseDocument`, `PaymentMethodSelector`, `FarmerEligibilityBanner`, `MonthlyProcurementChart`, `SettlementProgressCard`, `WalletMiniLedgerCard`, `PurchaseReceiptsCard`, `LedgerTable`, `WithdrawalForm`, `WithdrawalRequestsTable`, and all Zod schemas for this flow.

---

## 9. UI/UX preservation

1. **Shell untouched.** The images show two different sidebars and five breadcrumbs; Flow 01 §15 excludes global layout. Use the existing `AppLayout`/`AppHeader`/`AppSidebar`. Only additions: navigation entries for Procurement and Finance, and the route definitions. No restyling of the header, search, toggles or user menu.
2. **Page rhythm.** Keep the established `section-flow space-y-6` wrapper, `page-title`, `page-subtitle`, and `Card` padding classes so Produce Purchase sits visually with Farmers/Stores/Buyers.
3. **Colour + typography from tokens.** Dark-green primary (`bg-brand`), light-green secondary (`bg-brand-soft`), white cards on the neutral page background, thin `border-default`, muted `text-secondary` descriptions, grey table header band — all already produced by `Button`, `Card`, `Table`, `Badge`, `Alert`.
4. **Input sizing.** Use the existing `md` size (`h-11`) for the farmer/product/date/form fields, matching the reference's input heights; `sm` only inside table rows.
5. **Reference-specific shapes** (pill buttons, pill stage stepper, pill filters, rounded cards) are achieved with existing radius tokens via `rounded-full`/card tokens — implemented once in `SegmentedChoice`/`FilterPills`/`StageStepper`, not copy-pasted per screen.
6. **Document letterhead** reuses the print stylesheet and `useFpcLetterhead`; the A4 registration view (`View registration A4`) reuses the existing farmer document + `PrintPortal`.
7. **No component restyling.** Extensions are additive props; a named existing consumer is re-checked after each extension (see §17 verification).
8. **Responsive behaviour.** Cards stack to one column below `lg`; the line-item table becomes horizontally scrollable inside its card (never a page-level horizontal scroll); the three action buttons wrap under the title on narrow screens. The reference images are desktop-only, so mobile layout follows existing project patterns.

---

## 10. Frontend implementation plan

### 10.1 Proposed structure (matches existing conventions)

```
src/shared/components/
  PageHeader.tsx  StatCard.tsx  TabNav.tsx  StageStepper.tsx  FilterPills.tsx
  SegmentedChoice.tsx  MoneyValue.tsx  CurrencyInput.tsx  QuantityUnitField.tsx
  DynamicRowTable.tsx  EntitySelect.tsx  StatusBadge.tsx  AmountInWords.tsx
  DocumentPreviewModal.tsx  DocumentLetterhead.tsx  BankAccountSummary.tsx
src/shared/validation/schemas.ts            (+ gstin/mobile/ifsc/pin/quantity/rate/amount primitives)
src/shared/utils/money.ts                   (formatIndianCurrency, parseAmount)
src/shared/utils/units.ts                   (unit catalogue + toBaseQuantity)
src/shared/api/endpoints/procurement.endpoints.ts
src/shared/api/endpoints/farmerFinance.endpoints.ts

src/features/procurement/
  api/procurementApi.ts
  components/PurchaseDetailsCard.tsx
  components/PurchaseLineEditor.tsx
  components/PaymentMethodSelector.tsx
  components/PurchaseTotalsCard.tsx
  components/PurchaseSummaryCards.tsx
  components/PurchaseBreakdownCard.tsx
  components/PurchaseApprovalQueue.tsx
  components/PurchaseApprovalDetails.tsx
  components/ApprovalActionBar.tsx
  components/document/PurchaseDocument.tsx
  hooks/useProducePurchaseForm.ts
  hooks/usePurchaseLines.ts
  hooks/usePurchaseDraft.ts
  hooks/usePurchaseApprovalActions.ts
  schemas/producePurchase.schema.ts
  types/procurement.types.ts
  constants/procurementOptions.ts

src/features/farmer-finance/
  api/farmerFinanceApi.ts
  components/FarmerHeader.tsx  TransactionTabStrip.tsx
  components/TransactionsKpiCards.tsx  MonthlyProcurementChart.tsx
  components/SettlementProgressCard.tsx  WalletMiniLedgerCard.tsx
  components/PurchaseReceiptsCard.tsx
  components/LedgerTable.tsx  LedgerFilters.tsx  LedgerClosingBalanceCard.tsx
  components/WithdrawalSummaryCards.tsx  WithdrawalRequestsTable.tsx
  components/WithdrawalForm.tsx  BankAccountsPanel.tsx
  hooks/useLedgerFilters.ts  hooks/useWithdrawalForm.ts
  schemas/withdrawal.schema.ts
  types/farmerFinance.types.ts

src/roles/fpc-admin/features/procurement/pages/
  EnterProducePurchasePage.tsx  ReviewProducePurchasePage.tsx
  PurchaseReceiptPage.tsx       PurchaseApprovalsPage.tsx
src/roles/fpc-admin/features/farmer-finance/pages/
  FarmerTransactionsPage.tsx  FarmerAccountLedgerPage.tsx
  WithdrawalHistoryPage.tsx   NewWithdrawalPage.tsx  FarmerBankAccountsPage.tsx
src/roles/fpc-admin/features/farmers/pages/FarmerOverviewPage.tsx
```

### 10.2 Form state

- `useFpcForm({ schema, defaultValues })` — React Hook Form, `onBlur` validate, `onChange` revalidate (existing defaults).
- Field array for lines (`useFieldArray`) mirrors the server DTO shape `lines[{ commodityId, quantity, unit, unitRate, storeId }]`.
- Derived values (line total, GST, grand total, amount-in-words) are **never** form fields; they come from a `watch()` computation for preview and from the server response after submit/save.
- Draft persistence: `usePurchaseDraft` debounces (via `useDebouncedValue`) a `PUT /draft` only when the user leaves the entry screen (`Review purchase`); no autosave loop, no `useEffect` polling.
- `useEffect` is used only for (a) hydrating the form once from a fetched draft, (b) focusing the new row after `Add Item`, and (c) closing the document modal on route change — each with a documented reason.

### 10.3 RTK Query

- `procurementApi.injectEndpoints` with tags `Voucher` (already declared) and `Stock`.
- Queries: `getPurchaseVouchers`, `getPurchaseVoucher`, `getPurchaseDocument`, `getPurchaseSummary`.
- Mutations: `savePurchaseDraft`, `submitPurchaseVoucher`, `approvePurchaseVoucher`, `rejectPurchaseVoucher`.
- `farmerFinanceApi.injectEndpoints` with tags `Voucher`, `Stock`, plus a new `FarmerLedger` and `Withdrawal` tag (added to `tagTypes.ts`).
- Invalidations: submit → `Voucher` list + item; approve/reject → `Voucher` (list+item), `Stock`, `FarmerLedger`; withdrawal create/confirm → `Withdrawal`, `FarmerLedger`.
- No `useEffect`-driven fetching; `skip` tokens for conditional queries.

### 10.4 States

| State | Treatment |
|---|---|
| Loading (page) | `PageLoadingFallback` for lazy routes; `GlobalLoadingOverlay` only for blocking submits (matching Farmers/Stores pages) |
| Loading (table) | `Table isLoading` with skeleton rows |
| Empty (no lines yet) | one editable empty row + hint (not a blank table) |
| Empty (queue / receipts / ledger / withdrawals) | `Table emptyState` with a task-specific sentence |
| Error (query) | `Alert tone="danger"` with retry; `Table error` slot |
| Error (mutation) | `useApiErrorHandler` → field errors mapped into RHF + banner via `FormServerError` |
| Success | `NotificationProvider` toast + navigate/invalidate |
| Partial/invalid input | inline field errors, first invalid field focused |

### 10.5 Routing and permissions

Routes added to `src/roles/fpc-admin/routing/index.tsx`, each wrapped in `RoleGuard allowedRoles={['FpcAdmin']}` consistent with Farmers/Stores:

```
fpc/procurement/purchases/new
fpc/procurement/purchases/:voucherId/review
fpc/procurement/purchases/:voucherId/receipt
fpc/procurement/approvals
fpc/farmers/:farmerId/overview
fpc/farmers/:farmerId/transactions
fpc/farmers/:farmerId/ledger
fpc/farmers/:farmerId/withdrawals
fpc/farmers/:farmerId/withdrawals/new
fpc/farmers/:farmerId/bank-accounts
```

Careful: `fpc/farmers/:id` already exists for the registration wizard — the finance routes use a distinct `:farmerId` segment path so they cannot collide with `farmers/:id`.

Navigation additions in `src/shared/layout/navigation.config.ts` (FpcAdmin group `Business Operations` or a new `Procurement` group): `Purchase from farmer` → `/fpc/procurement/purchases/new`, `Purchase approvals` → `/fpc/procurement/approvals`. Farmer-finance screens are reached from the farmer record, not the sidebar (matching the images' in-page tab navigation).

---

## 11. Backend implementation plan

### 11.1 Domain (new files)

`src/Fpc.Domain/Entities/ProcurementEntities.cs`
- `PurchaseVoucher : BaseEntity, IMustHaveTenant, IAuditableEntity, IApprovableEntity, ISoftDeletableAudit`
  `FpcId`, `VoucherNumber`, `FarmerId`, `FarmerNameSnapshot`, `FarmerMemberCodeSnapshot`, `FarmerBankSnapshotJson?`, `PurchaseDate (DateOnly)`, `PaymentMethod`, `Status (ApprovalStatus)`, `Subtotal`, `GstAmount`, `GrandTotal`, `GrandTotalInWords`, `Notes?`, `SubmittedAtUtc?`, `SubmittedByUserId?`, `DecidedAtUtc?`, `DecidedByUserId?`, `RejectionReason?`, `FinancialYear`, `IdempotencyKey?`
- `PurchaseVoucherLine : BaseEntity, IMustHaveTenant, IAuditableEntity`
  `FpcId`, `PurchaseVoucherId`, `CommodityId`, `CommodityNameSnapshot`, `CategorySnapshot?`, `Quantity (decimal 18,3)`, `Unit`, `QuantityInKg (decimal 18,3)`, `UnitRate (18,4)`, `GstPercentage (5,2)`, `GstAmount (18,2)`, `LineTotal (18,2)`, `StoreId` (receiving godown), `DisplayOrder`

`src/Fpc.Domain/Entities/InventoryEntities.cs`
- `InventoryStockLedger` (`FpcId`, `StoreId`, `CommodityId`, `MovementType`, `Quantity`, `Unit`, `QuantityInKg`, `ReferenceType`, `ReferenceId`, `PostedAtUtc`, `PostedByUserId`)
- `InventoryStockBalance` (`FpcId`, `StoreId`, `CommodityId`, `Unit`, `OnHandQuantity`) — unique `(FpcId, StoreId, CommodityId, Unit)`

`src/Fpc.Domain/Entities/FarmerFinanceEntities.cs`
- `PartyLedgerEntry` (`FpcId`, `PartyType` = `Farmer`, `PartyId`, `EntryDate`, `ReferenceType`, `ReferenceId`, `EntryType` Credit/Debit, `Description`, `CreditAmount`, `DebitAmount`, `RunningBalance`, `PostedAtUtc`)
- `FarmerWalletHold` (`FpcId`, `FarmerId`, `SourceType`, `SourceId`, `Amount`, `Status` Active/Released/Consumed, `CreatedAtUtc`)
- `WithdrawalRequest` (`FpcId`, `FarmerId`, `RequestNumber`, `Amount`, `BankAccountId`, `ApprovalStatus`, `PaymentStatus`, `RequestedAtUtc`, `DecidedAtUtc`, `DecidedByUserId`, `PaidAtUtc`, `PaymentReference?`)

`src/Fpc.Domain/Enums/ProcurementEnums.cs`: `PaymentMethod { FarmerWallet, Cash, BankTransfer }`, `InventoryMovementType { Inward, Outward, Reversal }`, `LedgerEntryType { Credit, Debit }`, `WithdrawalPaymentStatus { NotPaid, Processing, Paid, Failed }`. Reuse `ApprovalStatus`.

### 11.2 Application (interfaces + DTOs)

- `Features/Procurement/IProcurementService.cs`, `Features/Procurement/Dtos/*.cs`:
  `PurchaseVoucherListItemDto`, `PurchaseVoucherDetailDto`, `PurchaseLineDto`, `SavePurchaseDraftRequest`, `SubmitPurchaseResponse`, `ApprovePurchaseRequest`, `RejectPurchaseRequest`, `PurchaseDocumentDto`, `PurchaseSummaryDto`.
- `Features/Inventory/IStockPostingService.cs` (`PostInwardAsync`, `PostOutwardAsync`, `ReverseAsync`, `GetAvailableAsync`).
- `Features/Ledger/IPartyLedgerService.cs` (`PostCreditAsync`, `PostDebitAsync`, `GetBalanceAsync`, `GetAvailableAsync`).
- `Features/FarmerFinance/IFarmerFinanceService.cs` + DTOs: `FarmerTransactionsDto`, `FarmerLedgerDto`, `FarmerBalancesDto`, `WithdrawalListDto`, `CreateWithdrawalRequest`, `FarmerBankAccountsDto`.

### 11.3 Infrastructure (services)

`Features/Procurement/ProcurementService.cs` (+ `.Queries.cs`, `.Workflows.cs`, `.Posting.cs`) — same partial-class convention as `StoreService`/`BusinessPartnerService`. Injected: `IFpcDbContext`, `ITenantContext`, `ICurrentUserService`, `IStockPostingService`, `IPartyLedgerService`, `ILogger<>`.

Responsibilities:
- **Draft/save**: validate payload, upsert lines, recompute totals, no status change beyond `Draft`.
- **Submit**: idempotency check → allocate voucher number (sequence in transaction) → re-validate → snapshot line data → `Status = Submitted` → `SubmittedAtUtc/By` → `ApprovalHistory` entry.
- **Approve**: load voucher `ForUpdate`-style (transaction + row lock), assert `Submitted`, post `InventoryStockLedger` + `InventoryStockBalance` per line, post wallet credit when method = wallet, set `Approved`, write approval record + audit log, commit. All inside one `IDbContextTransaction`.
- **Reject**: assert `Submitted`, set `Rejected` + reason + decider, no stock/ledger.
- **Document**: build `PurchaseDocumentDto` from the stored snapshot + FPC letterhead + amount-in-words; never from live master data.
- **Eligibility**: `IFarmerEligibilityPolicy.IsPurchasable(farmer)` used by the picker, submit and approve.

`Features/Inventory/StockPostingService.cs` — single writer of `inventory_stock_ledger`/`balances`; validates positive quantity, store belongs to tenant, commodity exists.
`Features/Ledger/PartyLedgerService.cs` — single writer of `party_ledger_entries`; computes running balance under a lock per farmer; exposes available = posted balance − active holds.
`Features/FarmerFinance/FarmerFinanceService.cs` — read models for transactions/ledger/balances; withdrawal create (server-side balance check + hold) and status transitions.

### 11.4 API layer

`src/Fpc.Api/Controllers/V1/ProcurementController.cs` (`[Route("api/v1/procurement")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, `[RequirePermission(...)]` per action) and `FarmerFinanceController.cs` (`api/v1/farmers/{farmerId:guid}/...` reads + `api/v1/withdrawals` writes).

Register in `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` next to the existing `IStoreService` registration (line ~219).

### 11.5 Validation, transactions, errors, auth

- **Validation**: request DTO validators (FluentValidation is already referenced) + service-level business rules; problems returned through the existing `GlobalExceptionMiddleware` as RFC 7807 with `errors` keyed by property path (`Lines[0].Quantity`).
- **Transactions**: submit (sequence + insert), approve (stock + ledger + status), withdraw (hold + insert) each in one transaction with `FOR UPDATE` locks and idempotency guard; on any failure the whole unit rolls back.
- **Tenant**: every query via `IFpcDbContext` (global tenant filter) + RLS on new tables; writes resolve FPC through `ITenantContext`/`ActiveFpcId`, and `TsfAdmin` is denied operational writes (same rule as `StoreService.ResolveTargetFpcIdForWrite`).
- **Authorization**: new permissions `procurement:view|create|submit|approve|reject`, `inventory:view`, `finance:view|withdraw|approve_withdrawal`. Added to `Permissions.cs` **and** to all three seeding/claim sites (`DbInitializer.GetCanonicalSystemRoles`, `AuthHelpers.ResolveActiveAccess`, `AuthService.Workflows.cs`) for the `FpcAdmin` role. `TsfAdmin` gets read-only `procurement:view`/`inventory:view`.
- **Audit**: `ApprovalHistory` + `AuditLog` for submit/approve/reject; withdrawal transitions audited.

---

## 12. API specification (proposed)

All responses use the existing envelope: `{ success, data, ... }` (`ApiResponse<T>`), lists `PagedResult<T>`. All require an authenticated `FpcAdmin` (or read-only `TsfAdmin` where noted).

| # | Method & path | Purpose | Request | Response | Notes |
|---|---|---|---|---|---|
| 1 | `GET /api/v1/procurement/farmers/options` | Farmer picker options | `search, pageNumber, pageSize` | `PagedResult<FarmerOptionDto>` (`id, label, memberCode, status, village`) | Could be folded into existing `/farmers`; separate endpoint allows server-side eligibility filtering (OQ-03) |
| 2 | `GET /api/v1/procurement/commodities/options` | Produce picker options | `search, pageNumber, pageSize` | `PagedResult<CommodityOptionDto>` (`id, name, category, defaultUnit, gstPercentage`) | Wraps the existing catalog; `itemKind=PRODUCE` |
| 3 | `GET /api/v1/procurement/godowns` | Receiving godown options | — | `IReadOnlyList<GodownOptionDto>` (`storeId, name, code, label, district`) | Reuses `stores` with `StoreType.Warehouse`; pending OQ-09 |
| 4 | `PUT /api/v1/procurement/purchases/draft` | Create/update draft | `SavePurchaseDraftRequest` (+ `idempotencyKey`) | `PurchaseVoucherDetailDto` | Recomputes totals server-side |
| 5 | `POST /api/v1/procurement/purchases/{id}/submit` | Submit for approval | `{ idempotencyKey }` | `SubmitPurchaseResponse` (`voucherId, voucherNumber, status, grandTotal, grandTotalInWords`) | 409 on non-Draft; idempotent replay returns the same result |
| 6 | `GET /api/v1/procurement/purchases` | Queue/list | `status?, search?, fromDate?, toDate?, pageNumber, pageSize, sortBy, sortDescending` | `PagedResult<PurchaseVoucherListItemDto>` | Default filter = all; `Pending` maps to `Submitted` |
| 7 | `GET /api/v1/procurement/purchases/{id}` | Voucher detail | — | `PurchaseVoucherDetailDto` | Includes lines + farmer + godown + payment method + audit fields |
| 8 | `GET /api/v1/procurement/purchases/{id}/document` | Document payload | — | `PurchaseDocumentDto` | Snapshot + letterhead + words |
| 9 | `GET /api/v1/procurement/purchases/{id}/document/download?format=pdf` | File | — | `application/pdf` | Print endpoint may reuse the same generator with `format=print` |
| 10 | `POST /api/v1/procurement/purchases/{id}/approve` | Approve + post | `{ idempotencyKey, remarks? }` | `PurchaseVoucherDetailDto` | 409 if not Submitted; 403 without `procurement:approve` |
| 11 | `POST /api/v1/procurement/purchases/{id}/reject` | Reject | `{ idempotencyKey, reason }` | `PurchaseVoucherDetailDto` | Reason mandatory pending OQ-07 |
| 12 | `GET /api/v1/procurement/summary` | KPI cards for the queue | — | counts by status + total value | Optional; can be derived client-side from the paged list |
| 13 | `GET /api/v1/farmers/{farmerId}/transactions` | KPI + receipts | `search?, commodityId?, fromDate?, toDate?, pageNumber, pageSize` | `FarmerTransactionsDto` | Approved-only rows; settlement separate |
| 14 | `GET /api/v1/farmers/{farmerId}/transactions/monthly?from=&to=` | Chart series | — | `[{ yearMonth, quantityInKg }]` | Excludes rejected (BR) |
| 15 | `GET /api/v1/farmers/{farmerId}/balances` | Opening/closing/available + wallet summary | `asOf?, from?, to?` | `FarmerBalancesDto` | One formula for available = posted − holds |
| 16 | `GET /api/v1/farmers/{farmerId}/ledger` | Ledger page | `from?, to?, pageNumber, pageSize` | `FarmerLedgerDto` (`entries[]`, `openingBalance`, `closingBalance`) | Oldest first |
| 17 | `GET /api/v1/farmers/{farmerId}/withdrawals` | History | `status?, pageNumber, pageSize` | `PagedResult<WithdrawalListItemDto>` | Approval and payment as separate fields |
| 18 | `POST /api/v1/farmers/{farmerId}/withdrawals` | Create request | `{ amount, bankAccountId, paymentMode?, idempotencyKey }` | `WithdrawalDetailDto` | Server-side balance check + hold; 409 on insufficient funds |
| 19 | `POST /api/v1/withdrawals/{id}/approve` \| `/reject` \| `/mark-paid` | Transitions | `{ idempotencyKey, reason?, paymentReference? }` | `WithdrawalDetailDto` | Pending OQ-10/OQ-15 |
| 20 | `GET /api/v1/farmers/{farmerId}/bank-accounts` | Read-only verified accounts | — | `FarmerBankAccountsDto` | Existing bank account data; only `Verified` flagged selectable |

**Error contract**: 400 validation (field dictionary), 403 permission/tenant, 404 not found *within tenant*, 409 state conflict or idempotency conflict, 422 business-rule violation (e.g. insufficient balance), 500 with `correlationId`.

---

## 13. Database impact

### 13.1 Reused (no change)

`farmers`, `farmer_bank_accounts`, `fpcs`, `stores`, `commodities`, `fpc_commodities`, `roles`, `user_fpc_memberships`, `approval_histories`, `audit_logs`, `idempotency_records`, `lgd_*`.

### 13.2 New tables (all tenant-scoped + RLS)

| Table | Columns (key) | Constraints / indexes |
|---|---|---|
| `purchase_vouchers` | `id`, `fpc_id`, `voucher_number`, `farmer_id`, `farmer_name_snapshot`, `farmer_member_code_snapshot`, `farmer_bank_snapshot_json`, `purchase_date`, `payment_method`, `status`, `subtotal`, `gst_amount`, `grand_total`, `grand_total_in_words`, `notes`, `financial_year`, `submitted_at_utc`, `submitted_by_user_id`, `decided_at_utc`, `decided_by_user_id`, `rejection_reason`, `idempotency_key`, audit + soft-delete columns | UQ `(fpc_id, voucher_number)`; IX `(fpc_id, status, purchase_date)`; IX `(fpc_id, farmer_id, purchase_date)`; FK `farmer_id → farmers` (Restrict) |
| `purchase_voucher_lines` | `id`, `fpc_id`, `purchase_voucher_id`, `commodity_id`, `commodity_name_snapshot`, `category_snapshot`, `quantity`, `unit`, `quantity_in_kg`, `unit_rate`, `gst_percentage`, `gst_amount`, `line_total`, `store_id`, `display_order` | FK voucher (Cascade on delete while Draft); FK `commodity_id`, FK `store_id` (Restrict); IX `(purchase_voucher_id, display_order)`; CHECK `quantity > 0`, `unit_rate > 0` |
| `fpc_document_sequences` | `id`, `fpc_id`, `document_type`, `last_number`, `updated_at_utc` | UQ `(fpc_id, document_type)` |
| `inventory_stock_ledger` | `id`, `fpc_id`, `store_id`, `commodity_id`, `movement_type`, `quantity`, `unit`, `quantity_in_kg`, `reference_type`, `reference_id`, `posted_at_utc`, `posted_by_user_id` | IX `(fpc_id, store_id, commodity_id, posted_at_utc)`; UQ `(reference_type, reference_id, commodity_id, store_id, movement_type)` to make re-posting impossible |
| `inventory_stock_balances` | `id`, `fpc_id`, `store_id`, `commodity_id`, `unit`, `on_hand_quantity` | UQ `(fpc_id, store_id, commodity_id, unit)`; CHECK `on_hand_quantity >= 0` (pending OQ-18) |
| `party_ledger_entries` | `id`, `fpc_id`, `farmer_id`, `entry_date`, `reference_type`, `reference_id`, `entry_type`, `description`, `credit_amount`, `debit_amount`, `running_balance`, `posted_at_utc`, `posted_by_user_id` | UQ `(reference_type, reference_id, entry_type)` for settlement idempotency; IX `(fpc_id, farmer_id, entry_date)` |
| `farmer_wallet_holds` | `id`, `fpc_id`, `farmer_id`, `source_type`, `source_id`, `amount`, `status`, `created_at_utc`, `released_at_utc` | UQ `(source_type, source_id)`; IX `(fpc_id, farmer_id, status)` |
| `withdrawal_requests` | `id`, `fpc_id`, `farmer_id`, `request_number`, `amount`, `bank_account_id`, `approval_status`, `payment_status`, `requested_at_utc`, `decided_at_utc`, `decided_by_user_id`, `paid_at_utc`, `payment_reference` | UQ `(fpc_id, request_number)`; IX `(fpc_id, farmer_id, requested_at_utc)` |
| `commodity_tax_configs` (if OQ-05 requires configuration rather than a column) | `id`, `commodity_id`, `gst_percentage`, `effective_from`, `effective_to` | UQ `(commodity_id, effective_from)` |

### 13.3 Migration requirements

- One migration `AddProduceProcurementAndFarmerFinance` creating the tables above, in dependency order, then applying the RLS loop **exactly like** `20261208123301_AddMultiStoreTablesAndRls.cs`:
  `ALTER TABLE {t} ENABLE ROW LEVEL SECURITY; FORCE ROW LEVEL SECURITY; CREATE POLICY fpc_tenant_isolation_policy ... USING (fpc_id = current_setting('app.current_fpc_id')::uuid OR app.is_tsf_admin) WITH CHECK (fpc_id = current_setting('app.current_fpc_id')::uuid)`.
- Seed the FPC-facing `FpcAdmin` role permissions through the existing role synchronisation (`DbInitializer.SeedSystemRolesAsync` already updates `PermissionsJson` for existing roles).
- No data backfill required for the new tables; no change to existing tables.
- Down(): drop in reverse order and disable RLS.

---

## 14. Validation requirements (consolidated)

**Entry / draft / submit**
- Farmer required, exists in tenant, purchasable (predicate TBD → OQ-03).
- Purchase date required, parseable, not beyond allowed future window, within the open financial period.
- ≥ 1 line; each line: commodity required + active + `PRODUCE`, quantity > 0 (≤ 3 dp), unit supported, rate > 0 (≤ 4 dp), godown required + active + tenant-owned.
- Payment method required; if `BankTransfer`, reference rule per OQ-02.
- Grand total > 0; totals recomputed server-side and compared (mismatch ⇒ 422 so the client cannot desync).
- Duplicate product policy: unclear in the document (two lines of the same produce may be legitimate, different godowns) — allow by default, flag as OQ-19.

**Approval**
- Voucher must be `Submitted`; actor must hold `procurement:approve`; not the same idempotency key twice; postings must be exactly-once; reject requires a reason (pending OQ-07).

**Withdrawal**
- amount > 0, ≤ available (posted − active holds), account exists, belongs to farmer, is `Verified`; one active hold per request; concurrent requests serialised by a per-farmer lock.

**Document**
- Generated only for `Submitted`/`Approved`/`Rejected` vouchers; amount-in-words equals grand total; totals internally consistent (subtotal + GST = grand total).

---

## 15. Authorization and tenant requirements

| Action | Permission (new) | Roles | Tenant rule |
|---|---|---|---|
| View queue/voucher/document | `procurement:view` | FpcAdmin (read-write), TsfAdmin (read-only) | FPC from tenant context; RLS enforces |
| Create/edit draft, submit | `procurement:create`, `procurement:submit` | FpcAdmin only | Write FPC = resolved tenant; mismatch ⇒ 403 |
| Approve / reject | `procurement:approve` | FpcAdmin (pending OQ-06: Accountant) | Must not approve a voucher of another FPC |
| View farmer finance | `finance:view` | FpcAdmin | RLS + farmer must belong to tenant |
| Create withdrawal | `finance:withdraw` | FpcAdmin | Server-side balance |
| Approve/complete withdrawal | `finance:approve_withdrawal` | FpcAdmin (maker-checker TBD) | — |
| View stock | `inventory:view` | FpcAdmin, TsfAdmin (read-only) | RLS |

Non-negotiable invariants: no cross-tenant read/write; `TsfAdmin` cannot mutate FPC operational data; every mutation writes an audit record; every money/stock mutation is idempotent.

---

## 16. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Farmer selected then deactivated before submit | Server rejects with 422 + message; UI returns to farmer field |
| E-02 | Commodity deactivated between add and submit | 422 with line index; row highlighted |
| E-03 | Godown deactivated / not in tenant | 422; godown picker refreshed |
| E-04 | Rate or quantity zero/negative | Inline error, submit blocked |
| E-05 | Decimal precision overflow (e.g. 7 decimals) | Inline error; server truncation never silent |
| E-06 | Double-click `Confirm purchase` | Button disabled while pending + idempotent server ⇒ one voucher |
| E-07 | Network drops after submit succeeded | Retry with same idempotency key returns the existing voucher |
| E-08 | Two approvers approve simultaneously | First wins; second gets 409 and the queue refreshes |
| E-09 | Approve after reject (or vice versa) | 409 state conflict, no side effects |
| E-10 | Reject without reason (if mandatory) | Inline error |
| E-11 | Document opened for a Draft voucher | 404/422 — documents exist only after submit |
| E-12 | Print/download while offline | Clear error, no partial file |
| E-13 | No produce receipts yet | KPI cards show 0/—, chart empty state, table empty state |
| E-14 | Farmer with zero ledger entries | Ledger shows opening balance 0 and an explanatory empty state |
| E-15 | Withdrawal amount > available | Inline error; server 422; no hold created |
| E-16 | Concurrent withdrawals | Per-farmer lock; second request fails with insufficient funds |
| E-17 | Unverified bank account | Not selectable; server rejects if forced |
| E-18 | Session expiry mid-flow | Existing `baseQueryWithReauth` behaviour; unsaved draft retained locally |
| E-19 | Stale list after approve | Invalidation refetches queue |
| E-20 | Duplicate voucher number allocation under concurrency | Sequence row locked; numbers unique per FPC/FY |
| E-21 | Amount in words mismatch (data corruption) | Never render; server regenerates from the stored total |
| E-22 | Chart/receipts include rejected voucher | Must exclude; enforced by query filter |

---

## 17. Testing strategy

| Layer | Scope | Examples |
|---|---|---|
| Unit (FE) | money/date/unit utils, schemas | `MoneyValue` formatting, `toBaseQuantity('quintal', 1) === 100`, entry schema rejects qty 0 / missing godown |
| Component (FE) | shared + feature components | `DynamicRowTable` add/remove/min-one-row; `SegmentedChoice` keyboard; `QuantityUnitField` conversion hint; `StatusBadge` mapping |
| Integration (FE) | page flows with MSW | entry→review→submit; approve updates row; reject requires reason; withdrawal over-balance blocked |
| Unit (BE) | services + validators | totals recomputation, document arithmetic, available-balance formula |
| Integration (BE) | DB-backed | approve posts stock once + ledger once; second approve returns 409 and no extra rows; reject posts nothing; rollback on injected failure mid-posting |
| Security | tenant + permissions | cross-tenant voucher id ⇒ 404; TsfAdmin approve ⇒ 403; role without `procurement:approve` ⇒ 403 |
| Concurrency | parallel requests | two approves, two withdrawals, two submits with same idempotency key |
| Print/document | rendered output | totals + amount in words + line arithmetic consistent; print CSS hides app chrome |
| Regression | named existing consumers | Farmers directory, Stores list/details, Buyers/Suppliers profile after any `Table`/`Select`/`Input`/`Modal` extension |

Commands (existing): `npm run test`, `npm run lint`, `npm run build` (frontend), `dotnet test tests/Fpc.Tests` (backend). No new test framework introduced.

---

## 18. File-by-file proposed changes

### 18.1 Frontend — new files

| File | Purpose |
|---|---|
| `src/shared/components/PageHeader.tsx` (+ export in `index.ts`) | label/title/description/actions |
| `src/shared/components/StatCard.tsx` | KPI card + grid |
| `src/shared/components/TabNav.tsx` | page tabs |
| `src/shared/components/StageStepper.tsx` | workflow stage pills |
| `src/shared/components/FilterPills.tsx` | status filter group |
| `src/shared/components/SegmentedChoice.tsx` | payment method / option pills |
| `src/shared/components/MoneyValue.tsx` | ₹ rendering |
| `src/shared/components/CurrencyInput.tsx` | money entry (withdrawal) |
| `src/shared/components/QuantityUnitField.tsx` | qty + unit pair |
| `src/shared/components/DynamicRowTable.tsx` | repeatable rows |
| `src/shared/components/EntitySelect.tsx` | remote searchable select |
| `src/shared/components/StatusBadge.tsx` | status→badge map |
| `src/shared/components/AmountInWords.tsx` | renders API string |
| `src/shared/components/DocumentPreviewModal.tsx` | print/download modal shell |
| `src/shared/components/DocumentLetterhead.tsx` | FPC header block |
| `src/shared/components/BankAccountSummary.tsx` | masked verified account |
| `src/shared/utils/money.ts`, `src/shared/utils/units.ts` | formatters + unit catalogue |
| `src/shared/api/endpoints/procurement.endpoints.ts` | endpoint constants + DTO types |
| `src/shared/api/endpoints/farmerFinance.endpoints.ts` | endpoint constants + DTO types |
| `src/features/procurement/**` (see §10.1) | feature UI, hooks, schemas, types |
| `src/features/farmer-finance/**` (see §10.1) | finance UI, hooks, schemas |
| `src/roles/fpc-admin/features/procurement/pages/*.tsx` (4 files) | routes |
| `src/roles/fpc-admin/features/farmer-finance/pages/*.tsx` (5 files) | routes |
| `src/roles/fpc-admin/features/farmers/pages/FarmerOverviewPage.tsx` | F06 |
| `src/features/procurement/components/FarmerProfileCards.tsx` | F06 detail cards (consumed by the overview page) |

### 18.2 Frontend — edited files (minimal, additive)

| File | Change |
|---|---|
| `src/shared/components/index.ts` | export new components |
| `src/shared/components/Table.tsx` | optional `dense`, `footerRows`, `stickyHeader` |
| `src/shared/components/Select.tsx` | optional `optionHint` |
| `src/shared/components/Input.tsx` | optional `prefix`/`suffix` |
| `src/shared/components/Modal.tsx` | optional `stickyFooter` |
| `src/shared/validation/schemas.ts` | add GSTIN/mobile/IFSC/PIN/quantity/rate/amount primitives (existing exports untouched) |
| `src/shared/api/endpoints/index.ts` | export the two new endpoint modules |
| `src/app/api/tagTypes.ts` | add `FarmerLedger`, `Withdrawal` (existing entries unchanged) |
| `src/shared/layout/navigation.config.ts` | add Procurement entries under FpcAdmin |
| `src/roles/fpc-admin/routing/index.tsx` | add 10 lazy routes |

No edits to Farmers/Surveys/Stores/Shareholders/Buyers/Suppliers pages, no changes to `AppLayout`, `AppHeader`, `AppSidebar`, print stylesheets or existing endpoints.

### 18.3 Backend — new files

| File | Purpose |
|---|---|
| `src/Fpc.Domain/Entities/ProcurementEntities.cs` | voucher + lines |
| `src/Fpc.Domain/Entities/InventoryEntities.cs` | stock ledger + balances |
| `src/Fpc.Domain/Entities/FarmerFinanceEntities.cs` | ledger, holds, withdrawals |
| `src/Fpc.Domain/Enums/ProcurementEnums.cs` | new enums |
| `src/Fpc.Application/Features/Procurement/IProcurementService.cs` + `Dtos/*.cs` | contract + DTOs |
| `src/Fpc.Application/Features/Inventory/IStockPostingService.cs` | stock contract |
| `src/Fpc.Application/Features/Ledger/IPartyLedgerService.cs` | ledger contract |
| `src/Fpc.Application/Features/FarmerFinance/IFarmerFinanceService.cs` + `Dtos/*.cs` | finance contract |
| `src/Fpc.Application/Common/AmountInWords.cs` (or `Common/Money/`) | Indian-numbering converter |
| `src/Fpc.Infrastructure/Features/Procurement/ProcurementService*.cs` | implementation (partial classes) |
| `src/Fpc.Infrastructure/Features/Inventory/StockPostingService.cs` | stock writer |
| `src/Fpc.Infrastructure/Features/Ledger/PartyLedgerService.cs` | ledger writer |
| `src/Fpc.Infrastructure/Features/FarmerFinance/FarmerFinanceService*.cs` | finance implementation |
| `src/Fpc.Infrastructure/Persistence/Configurations/ProcurementConfigurations.cs` | EF mapping (tables, precision, indexes, FKs) |
| `src/Fpc.Infrastructure/Persistence/Configurations/InventoryConfigurations.cs` | same |
| `src/Fpc.Infrastructure/Persistence/Configurations/FarmerFinanceConfigurations.cs` | same |
| `src/Fpc.Infrastructure/Migrations/<timestamp>_AddProduceProcurementAndFarmerFinance.cs` | schema + RLS |
| `src/Fpc.Api/Controllers/V1/ProcurementController.cs` | endpoints 1–12 |
| `src/Fpc.Api/Controllers/V1/FarmerFinanceController.cs` | endpoints 13–20 |
| `tests/Fpc.Tests/**` new test files | service/permission/concurrency tests |

### 18.4 Backend — edited files (minimal, additive)

| File | Change |
|---|---|
| `src/Fpc.Application/Common/Interfaces/IFpcDbContext.cs` | add the 8 new `DbSet`s |
| `src/Fpc.Infrastructure/Persistence/FpcDbContext.cs` | same `DbSet` properties |
| `src/Fpc.Application/Common/Security/Permissions.cs` | new permission groups |
| `src/Fpc.Infrastructure/Persistence/DbInitializer.cs` | grant new permissions to `FpcAdmin` (and read-only to `TsfAdmin`) |
| `src/Fpc.Infrastructure/Features/Auth/AuthHelpers.cs` | include new permissions in the `TsfAdmin` claim list (read-only set) |
| `src/Fpc.Infrastructure/Features/Auth/AuthService.Workflows.cs` | same fallback list |
| `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` | register the four new services |

No change to existing controllers, existing DTOs, existing tables or existing migrations.

---

## 19. Implementation sequence

| Step | Work | Exit check |
|---|---|---|
| 1 | Shared FE primitives (`MoneyValue`, `StatusBadge`, `PageHeader`, `TabNav`, `StageStepper`, `FilterPills`, `SegmentedChoice`) | renders in a scratch route, unit tests pass, existing pages unchanged |
| 2 | Shared validation + `money.ts`/`units.ts` | unit tests for conversion/formatting |
| 3 | Backend enums + entities + EF configurations + migration + RLS | `dotnet build`, migration applies to a local DB, RLS smoke test |
| 4 | `PartyLedgerService` + `StockPostingService` + `AmountInWords` | unit tests for balances, idempotency, words |
| 5 | `ProcurementService` draft → submit | draft round-trip, submit creates `PUR-RCP-…`, no stock/ledger rows |
| 6 | Approve/reject with posting | exactly-once postings, 409 on repeat, reject posts nothing |
| 7 | Entry screen (details + line editor + payment method + totals) | UI matches reference, totals recompute |
| 8 | Review screen + draft hydrate | Edit purchase preserves values |
| 9 | `PurchaseDocument` + preview modal + print/download | totals/words/line arithmetic consistent |
| 10 | Approval queue + details + action bar | filters, approve/reject, optimistic refresh |
| 11 | Farmer overview page | read-only parity with existing farmer/survey data |
| 12 | Transactions + chart + settlement/wallet cards + receipts | rejected excluded; footer derived from rows |
| 13 | Ledger + filters + closing balance | running balance reconciles |
| 14 | Withdrawals history + new request + bank accounts | server balance check, holds, verified-only |
| 15 | Regression + security + print verification | §17 test matrix green |

---

## 20. Acceptance criteria

**Entry / review / submit**
- [ ] Farmer selectable from registered farmers with `Name · MemberCode` and status.
- [ ] Purchase date selectable and validated.
- [ ] Multiple lines addable, editable, removable; at least one line enforced.
- [ ] Line total = quantity × rate; grand total = Σ lines; recalculation on every change; total not editable.
- [ ] Quintal/kg handled explicitly; `1 quintal = 100 kg` visible.
- [ ] Payment method selectable; contextual summary matches the selected method.
- [ ] `Review purchase` validates everything and navigates with values preserved.
- [ ] `Edit purchase` restores all values.
- [ ] `Confirm purchase` creates exactly one voucher with a unique reference and status Pending approval.
- [ ] No stock and no wallet movement on submit.

**Document**
- [ ] Generated from saved data with reference, farmer, godown, lines, totals and amount in words consistent.
- [ ] Print output contains only the document; download produces a valid file; Close preserves the transaction.

**Approval**
- [ ] Queue lists pending vouchers with filters working independently.
- [ ] Details show voucher, date, farmer, godown, lines, payment method, submission date, status.
- [ ] Approve posts stock to each line's godown and credits the wallet exactly once; status and approver recorded.
- [ ] Reject posts nothing and records rejection.
- [ ] Repeated/parallel approve cannot double-post.

**Farmer finance**
- [ ] KPI cards, chart, settlement progress and wallet summary derive from posted data; rejected excluded.
- [ ] Ledger running balance is chronologically correct; date range and single-day filters work; closing balance matches.
- [ ] Pending withdrawal appears as a hold, not a debit; completed withdrawal is a debit.
- [ ] Withdrawal validates amount > 0 and ≤ available server-side; concurrent requests cannot over-reserve.
- [ ] Only verified farmer bank accounts can be used; details masked; nothing is written back to registration.

**Cross-cutting**
- [ ] Tenant isolation verified (RLS + service guards); TsfAdmin read-only.
- [ ] Permissions enforced server-side; UI hidden actions match.
- [ ] Existing features unaffected (regression set in §17).

---

## 21. Open questions requiring approval before implementation

| ID | Question | Default if approved silently | Affects |
|---|---|---|---|
| OQ-01 | Payment method on entry: image shows `Cash` selected while displaying "Farmer wallet · Amount to credit ₹8,000". Which is authoritative, and should the summary follow the selection? | Summary follows the selection; wallet card hidden unless wallet chosen | Entry, review, document |
| OQ-02 | What does `Bank transfer` capture (reference/date/proof)? Does `Cash` create a settlement record? | Bank transfer: optional reference field; Cash: recorded on the voucher only | Entry, approval, ledger |
| OQ-03 | Which farmer statuses are purchasable? (A `Draft` farmer is shown in the overview sample.) | Only `Approved` + `IsActive` | Farmer picker, submit, overview banner |
| OQ-04 | Should the farmer procurement receipt say "Pending Delivery / inventory on goods receipt" (as imaged) or "Pending approval"? Is there a separate delivery lifecycle? | Say "Pending approval"; no delivery lifecycle in Flow 01 | Receipt, approval |
| OQ-05 | Where does GST % come from, and is the grand total rounded? | Commodity tax config, default 0%; round lines to 2dp; no grand-total rounding | Entry, document, ledger |
| OQ-06 | May the `Accountant` role perform approvals (per the screen subtitle)? That role is currently hard-denied. | Approvals restricted to `FpcAdmin` for now | Approval queue, permissions |
| OQ-07 | Is a rejection reason mandatory? | Mandatory, 5–500 chars | Approval |
| OQ-08 | Supported units per line, and can one voucher mix units? Is the quintal conversion a computation or only a note? | Units: kg + quintal (extensible); mixed units allowed; conversion computed and stored | Entry, stock |
| OQ-09 | Is "godown" the existing `Store` with `StoreType.Warehouse`? Is `GD-001` a `StoreCode`? | Yes to both | Picker, stock, document |
| OQ-10 | Does approval auto-settle the wallet, or is settlement a separate step? (Ledger/withdrawal screens imply separate.) | Wallet method credits on approval and is marked Settled; Cash/Bank stay Pending settlement | Ledger, withdrawals |
| OQ-11 | Are the reference screens' stage numbers (`2. Enter produce`, `3. Review`, `4. Receipt`) literal labels or illustrative? | Render exactly as imaged | Entry, review |
| OQ-12 | Should every line offer `Remove`, or only the last line (as imaged)? | Every row, disabled when one row remains | Line editor |
| OQ-13 | One voucher-number scheme: `PUR-RCP-2026-0025` (queue) or `PO-2026-0005` (document)? | `PUR-RCP-<FY>-<seq>` everywhere in Flow 01 | Voucher, document |
| OQ-14 | Can a purchase date be in the future / backdated beyond the open period? | No future dates; backdating allowed within the current FY | Entry |
| OQ-15 | New withdrawal shows `Payment mode = Cash` while requiring a registered bank account. What should the field be? | Remove the field or show a read-only "Bank transfer" derived from the selected account | Withdrawal |
| OQ-16 | What does `Settle now` on the settlement-progress card do? | Not implemented until defined (card is read-only) | Transactions |
| OQ-17 | Are submission remarks/notes part of entry (not visible in the image)? | Not implemented | Entry, document |
| OQ-18 | Should stock be allowed to go negative if a godown has no opening balance (no opening-stock module exists)? | Allow negative with a warning flag, or block until opening stock is configured — **decision needed** | Approval posting |
| OQ-19 | May the same commodity appear on two lines (e.g. two godowns)? | Allowed | Entry, stock |
| OQ-20 | Are the demo sidebar/breadcrumb/"DEMO MODE" elements to be reproduced? | No — existing app shell is preserved (Flow 01 §15) | All screens |
| OQ-21 | Should `Farmer transactions` show a `New purchase` action (as imaged) that jumps to entry with the farmer pre-selected? | Yes, pre-select the farmer | Transactions |

---

## 22. Existing frontend implementation analysis

Verified against `D:\Manoj_Space\projects\FPC`. This section records what exists **today**, so nothing in §10 duplicates a working implementation.

### 22.1 Screen-by-screen: existing equivalent, reuse, gap

| Screen | Closest existing implementation | What can be reused directly | What is missing (must be built) |
|---|---|---|---|
| Entry — Enter produce purchase | No purchase screen exists. Closest patterns: `Features/stores/pages/CreateStorePage` + `features/stores/components/StoreForm` (multi-field card form), `Features/farmers/pages/FarmerWizardPage` (step form) | `Card`, `Button`, `Input`, `Select`, `DatePicker`, `FormField`, `useFpcForm`, layout classes (`section-flow`, `page-title`, `page-subtitle`) | farmed picker, line editor, godown picker, payment method, totals, draft persistence |
| Review | No equivalent | `Card`, `Alert`, `Table` | 3 summary cards, breakdown table, submit flow |
| Document modal | `features/farmers/components/print/FarmerRegistrationDocument` + `PrintPortal`, `features/shareholders/components/receipt/ShareholderReceiptDocument`, `features/stores/components/StoreAcknowledgementDocument` | letterhead hook, print portal, print CSS, document layout conventions | purchase document body, document API, download/print actions |
| Approval queue | No equivalent. `features/farmers/components/directory/FarmersTableCard` shows the table + filter + pagination pattern | `Table`, `Pagination`, `usePaginationState`, `RowActionsMenu` | queue tabs, status filters, details panel, approve/reject actions |
| Farmer overview | `Features/farmers/pages/FarmerWizardPage` (edit), `FarmerAcknowledgementPage` (A4 print); farmer detail data already fetched via `getFarmerDetailById` | `getFarmerDetailById`, `RevealablePiiField`, `Badge`, `Card`, `Table`, print route | the profile *read* composition (cards for land/crops/livestock/livelihood/bank/KYC) |
| Transactions | `features/stores/components/StoreStatsCards` + `StoreAnalyticsRow` (KPI + chart patterns), `FarmersTableCard` (search/filter/table/pagination) | KPI card layout ideas, table/pagination hooks, `ProgressBar` | procurements API, chart, settlement card, wallet card, receipts table |
| Account ledger | No equivalent. `ShareholderReceipt*` shows money rows only | `Table`, `MoneyValue` (new), `DatePicker` | ledger API, running-balance column, range filter, closing balance |
| Withdrawals | No equivalent | `Table`, `FilterPills` (new), `StatusBadge` (new) | withdrawals API, holds model, request form |
| New withdrawal | No equivalent. `FpcFinancialInformationForm` shows money inputs | `useFpcForm`, `Input`, `Button`, `Modal` | amount validation against server balance, verified-account selector |
| Bank accounts | `features/identity/components/MemberBankAccountsSection`, `features/farmers/components/FarmerBankKycStep`, `features/business-partners/components/PartnerProfileLayout` (masked account + reveal) | masked rendering, reveal pattern, `RevealablePiiField` | read-only finance-tab presentation, verified-only gating, "use for withdrawal" |

### 22.2 Frontend assets that already exist and must be reused

| Asset | Path | Note |
|---|---|---|
| Component barrel | `src/shared/components/index.ts` | all primitives imported from here |
| Form hook + server errors | `src/shared/forms/useFpcForm.ts`, `useApiErrorHandler.ts`, `apiErrors.ts`, `FormServerError.tsx` | mandatory for every new form |
| Validation primitives | `src/shared/validation/schemas.ts` (+ `passThroughResolver.ts`) | extend, don't fork |
| Date utilities | `src/shared/utils/date.ts` (`parseDateString`, `formatDateToISO`, `formatDateToDMY`, `formatDateTimeLocal`) | all date I/O |
| Financial year | `src/shared/utils/financialYear.ts` | for `FY 2026-27` labels |
| Pagination | `src/shared/hooks/usePaginationState.ts` + `components/Pagination.tsx` | queue/receipts/withdrawals |
| Debounce | `src/shared/hooks/useDebouncedValue.ts` | search inputs |
| Remote select | `src/shared/hooks/useInfiniteSelectOptions.ts` + `Select` (`searchable`) | farmer/product/godown pickers |
| Letterhead | `src/features/fpc/hooks/useFpcLetterhead.ts` | document headers |
| Print | `features/farmers/components/print/PrintPortal.tsx`, `src/styles/print-document.css` | print parity |
| API base | `src/app/api/baseApi.ts`, `baseQueryWithReauth.ts`, `errorMiddleware.ts`, `tagTypes.ts` (`Voucher`, `Stock` already declared) | inject endpoints |
| Endpoint constants | `src/shared/api/endpoints/*.ts` + `index.ts` | one file per backend controller |
| Loading | `src/shared/loading/GlobalLoadingOverlay` | blocking submits only |
| Notifications | `src/shared/notifications/NotificationProvider.tsx` | success toasts |

### 22.3 Frontend gaps confirmed by inspection

1. No procurement, inventory, ledger, wallet or withdrawal code anywhere in `src/` (only unrelated textual mentions).
2. No money formatting utility; `toLocaleString('en-IN')` is hand-rolled in ~8 places.
3. No currency input, quantity+unit pair, dynamic editable rows, stat cards, tab strip, filter pills or stage stepper as shared components.
4. `Table` has no footer-row support, which the receipts table needs.
5. No sales/procurement navigation group; `navigation.config.ts` has `Organization`, `Members & Community`, `Business Operations` (Stores, Buyers, Suppliers) only.
6. `RoleGuard` admits `FpcAdmin` only for operational routes; no accountant/approver route exists.
7. No charting library is installed — the monthly procurement chart must be built with inline SVG/divs or a dependency decision must be approved (no package installed in this task).

---

## 23. Existing backend implementation analysis

Verified against `D:\Manoj_Space\projects\FPC Backend`. Nothing in §11 duplicates an existing service.

### 23.1 Capability map

| Need | Exists today | Evidence | Reuse decision |
|---|---|---|---|
| Tenant isolation | Yes | `IMustHaveTenant`, `FpcDbContext` filters, RLS policy `fpc_tenant_isolation_policy` | reuse for all new tables |
| Approval vocabulary | Yes | `Fpc.Domain/Enums/ApprovalStatus.cs` (`Draft/Submitted/Approved/Rejected/OnHold`) | reuse; map "Pending approval" → `Submitted` |
| Approval audit | Yes | `ApprovalHistory`, `AuditLog`, `IApprovableEntity` | reuse |
| Idempotency | Yes | `IdempotencyRecord`, `IdempotentJobExecution` | reuse for submit/approve/withdraw |
| Sequences | Pattern exists | `FpcFarmerSequence`, `FpcPartnerSequence` + `ResolverTargetFpcId` pattern | add a generic document sequence; do not touch the two existing ones |
| Company letterhead data | Yes | `Fpc` (`Cin`, `Pan`, `Gstin`, `PrimaryEmail`, `PrimaryMobile`, address fields) | reuse |
| Farmer master | Yes | `Farmer` (`MemberCode`, `ApprovalStatus`, `IsActive`), `FarmerBankAccount` (AES-GCM + blind index + last4) | reuse |
| Farmer produce data for the overview | Yes | `FarmerSurvey` + `FarmerLandIrrigation`, `FarmerCrop`, `FarmerLivestock`, `FarmerPlantation`, `FarmerAlliedActivity`, `FarmerProduceDetail` | reuse (read-only) |
| Commodity master | Yes | `Commodity` (+ `ItemKind`), `FpcCommodity` | reuse for the product picker |
| Godown | Partially | `Store` (`StoreType.Warehouse`) + `StoreInventorySummary` (aggregate placeholder) | reuse `Store`; **new** per-SKU stock tables |
| Purchase voucher | **No** | no entity/controller/service | build (this feature) |
| Stock ledger/balances | **No** | `store_inventory_summaries` is aggregate only | build |
| Farmer ledger/wallet/holds | **No** | no financial entity except shareholder payments | build |
| Withdrawals | **No** | — | build |
| Document generation | Partially | print CSS on the frontend; no server-side document model | add a document DTO builder; PDF rendering is a decision |
| Amount in words | **No** | only `features/shareholders/utils/hindiNumberWords.ts` (Hindi, share certificates) | build an English INR converter server-side |
| Permissions | Pattern exists | `Permissions` static classes, `[RequirePermission]`, `PermissionAuthorizationHandler` | extend with new groups |
| Role gating | Restrictive | `Permissions.IsAllowedRole` allows **only** `FpcAdmin` and `TsfAdmin` | cannot support an `Accountant` approver without a role decision (OQ-06) |
| Error contract | Yes | `GlobalExceptionMiddleware` → RFC 7807 `ProblemDetails` | reuse |
| Envelopes | Yes | `ApiResponse<T>`, `PagedResult<T>` | reuse |
| Service registration | Yes | `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs` (~line 219 registers `IStoreService`) | add registrations there |
| DB context surface | Yes | `IFpcDbContext` + `FpcDbContext` `DbSet`s | add new sets to both |

### 23.2 Patterns to copy exactly

| Concern | Reference file | Rule |
|---|---|---|
| Entity shape | `Fpc.Domain/Entities/StoreEntities.cs` | `BaseEntity, IMustHaveTenant, IAuditableEntity, ISoftDeletableAudit` + explicit audit columns |
| EF mapping | `Persistence/Configurations/StoreConfigurations.cs` | table name, enum→string conversion, max lengths, precision, filtered unique index (`is_deleted = false`) |
| RLS migration | `Migrations/20261208123301_AddMultiStoreTablesAndRls.cs` | `ENABLE` + `FORCE` + policy per table, with `Down()` reversal |
| Service structure | `Infrastructure/Features/Stores/StoreService{,.Queries,.Workflows}.cs` | partial classes by concern |
| Tenant guard | `StoreService.ResolveTargetFpcIdForWrite` / `ResolveScopeFpcIdForRead` | same resolution order and `TsfAdmin` read-only rule |
| Controller | `Api/Controllers/V1/StoresController.cs` | route attribute, `AuthenticatedOnly`, `[RequirePermission]`, `[AllowCrossTenant]` only on reads |
| Permission seeding | `DbInitializer.GetCanonicalSystemRoles` + `AuthHelpers.ResolveActiveAccess` + `AuthService.Workflows.cs` | all three must list a new permission |

### 23.3 Backend gaps that block this feature

1. No financial transaction backbone (stock, ledger, holds) — the eight new tables in §13.
2. No document numbering and no server-side document model.
3. No GST/tax configuration source.
4. No amount-in-words converter.
5. No unit master (kg/quintal) — quantities are currently free-form decimals with incidental unit strings.
6. Role model cannot express an approver other than `FpcAdmin` (OQ-06).

---

## 24. Dependencies on other features

### 24.1 Dependency table

| Dependency | Direction | Type | Current state | What it blocks |
|---|---|---|---|---|
| Auth/session, tenant context, `RoleGuard` | prerequisite | existing | ready | everything |
| Farmer master + eligibility | prerequisite | existing (eligibility rule pending OQ-03) | ready | F01, F02, F04 |
| Commodity master | prerequisite | existing | ready | F01 |
| Store master as godown | prerequisite | existing (mapping pending OQ-09) | ready | F01, F04, F05 |
| Money/GST/amount-in-words engine | prerequisite | **to build** | missing | F01–F03, F05, F07, F08 |
| Unit + conversion model | prerequisite | **to build** | missing | F01, F05 |
| Document sequences | prerequisite | **to build** | missing | F02, F10 |
| Approval + posting engine | internal | **to build** | missing | F02 → F04 → F05 |
| Inventory ledger + balances | internal | **to build** | missing | F05, F07 |
| Party ledger + wallet + holds | internal | **to build** | missing | F05, F07, F08, F09, F10 |
| Print/PDF rendering | prerequisite | partially existing | partial | F03 |
| Buyer sale (F12–F14) | **consumer** | reverse | planned | consumes produce stock this feature creates; supplies nothing |
| Supplier PO (F15–F19) | consumer | reverse | planned | consumes sequence/numbering/document patterns |
| Farmer input purchase (F20–F22) | consumer | reverse | planned | consumes wallet/ledger/holds built here |
| Supplier management (F23–F27) | consumer | reverse | planned | consumes ledger conventions (payables direction) |

### 24.2 Diagram

```
            ┌──────────── existing masters ────────────┐
            │ farmers · commodities · stores · roles    │
            │ FPC letterhead · approval vocabulary      │
            └───────┬───────────────┬───────────────┬───┘
                    │               │               │
        ┌───────────▼──┐   ┌────────▼─────┐   ┌─────▼──────────┐
        │ M1 money/units│  │ M3 documents  │   │ M8 sequences   │
        └───────┬───────┘  └───────┬──────┘   └─────┬──────────┘
                │                  │                │
                └──────────┬───────┴────────┬───────┘
                           ▼                ▼
                     F01 entry ─────▶ F02 review ─────▶ F03 document
                                                │
                                                ▼
                                          F04 approval queue
                                                │
                                                ▼
                                          F05 posting
                                          │          │
                                ┌─────────┘          └─────────┐
                                ▼                              ▼
                        M5 stock ledger                 M6/M7 ledger+wallet+holds
                                │                              │
                                ▼                              ▼
                           F07 transactions            F08 ledger ──▶ F09 withdrawals ──▶ F11 ──▶ F10
                                │
                                ▼
                           F06 overview (independent; masters only)
```

### 24.3 Circular-dependency analysis

| Potential cycle | Why it exists | Break |
|---|---|---|
| F10 needs available balance → F08 needs postings → F05 needs wallet → F10 | withdrawal vs ledger | one server-side formula `available = posted − active holds`; no cross-feature calls |
| F07 needs settlement → settlement happens in F05 → F05 needs approval | read vs write | F07 is read-only over posted rows; no settlement state machine in F07 |
| F03 document needs voucher → voucher created by F02 → F02 needs totals engine | document vs creation | document reads the persisted voucher; never recomputes from masters |
| F06 overview needs survey data → survey needs farmer approval | read-only layering | overview reads what exists and shows the status banner; it never gates procurement |

### 24.4 External/feature-boundary exclusions

Buyer sales, supplier procurement, farmer input purchase and supplier finance **must not** be implemented as part of this feature; they are separate plans that consume this feature's shared engines. No approval queue exists outside Flow 01.


---

## 25. Confirmed Business Decisions (`OQ-01` – `OQ-21`) & Delta Summary

All 21 open questions in §21 are now **resolved and confirmed** per `21 Question Answer.md`. Where an earlier draft section in this plan listed an open question, the confirmed decision below is authoritative:

| ID | Confirmed Decision | Implementation Impact |
|---|---|---|
| **OQ-01** | Payment methods: `Farmer Wallet` (credits wallet on approval), `Cash` (separate settlement), `Bank Transfer` (separate settlement + proof). | Dynamic payment summary; only `Farmer Wallet` creates wallet credit. |
| **OQ-02** | Cash and Bank Transfer have separate settlement workflows after approval. Bank Transfer requires amount, verified farmer bank account, date, UTR/ref, and mandatory proof upload. | Separate `PurchaseSettlement` workflow; duplicate settlements blocked. |
| **OQ-03** | Farmer eligibility: `RegistrationStatus = Approved && IsActive = true` enforced in frontend picker and backend submit/approve. | Historical purchases remain readable if farmer later becomes inactive. |
| **OQ-04** | Approval-only workflow (`Pending Approval` → `Approved`/`Rejected`). No GRN, no `Pending Delivery`, no partial delivery. | Godown (`Store(Warehouse)`) selected per line; stock/wallet post on approval. |
| **OQ-05** | GST from `commodity_tax_configs` (no manual line GST). Fallback `0%` flagged to admin; snapshot rate on line. Line-level rounding to 2 decimals; grand total = sum of rounded lines. | Authoritative backend calculation; frontend shows preview only. |
| **OQ-06** | Only `FpcAdmin` can approve/reject. `Accountant` cannot approve; `TsfAdmin` is read-only. | Enforced via `[RequirePermission]` + `Permissions.IsAllowedRole`. |
| **OQ-07** | Mandatory rejection reason (5–500 chars, non-whitespace) + rejecting admin + timestamp. | Rejected vouchers never post stock, wallet credit, or settlement. |
| **OQ-08** | Units: `kg` and `qtl` (`1 qtl = 100 kg`), mixable within one voucher. Backend normalizes to `kg`. | Store entered qty, entered unit, and normalized `kg`. |
| **OQ-09** | Reuse `Store` where `StoreType = Warehouse` (`StoreCode` = Godown Code). No separate Godown master. | Active warehouse stores scoped to tenant FPC. |
| **OQ-10** | Wallet credits on approval; Cash/Bank Transfer remain pending until separately settled. | Idempotent guards prevent duplicate stock/wallet/settlement postings. |
| **OQ-11** | Exactly 3 numbered UI stages: `1. Enter Produce`, `2. Review`, `3. Receipt`. | Do not use 2/3/4 numbering. |
| **OQ-12** | Every line has Remove action (disabled when 1 line remains); totals recalculate immediately. | Backend also requires ≥ 1 valid line. |
| **OQ-13** | Voucher reference format: `PUR-RCP-<FY>-<sequence>` (concurrency-safe per FPC + FY). | Do not use `PO-2026-0005`. |
| **OQ-14** | Purchase date: no future dates; backdating allowed within current FPC financial year only. | Validated on frontend and backend using FPC FY config. |
| **OQ-15** | Remove Payment Mode from Farmer Wallet Withdrawal form; withdrawals to verified bank accounts are Bank Transfers. | Does not affect Produce Purchase's 3 payment methods. |
| **OQ-16** | `Settle now` action on Settlement Progress card opens separate Cash / Bank Transfer settlement workflow. | Updates Settlement Progress card; never duplicates voucher or stock. |
| **OQ-17** | No purchase submission remarks/notes field on entry, review, document, or DB entity. | Keep mandatory rejection reason separate (`OQ-07`). |
| **OQ-18** | Block negative stock (`inventory_stock_balances.on_hand_quantity >= 0`) with concurrency safety. | Opening-stock module is separate; Produce Purchase is inward (+stock). |
| **OQ-19** | Allow duplicate commodities across multiple lines in one voucher; never auto-merge lines. | Each line posts independently to its selected Store. |
| **OQ-20** | Reuse existing `AppLayout`, `AppHeader`, `AppSidebar` (no `DEMO MODE` or demo sidebar). | Minimal navigation additions under FPC Admin. |
| **OQ-21** | Add `New Purchase` shortcut on Farmer Transactions screen preselecting that farmer. | Still enforces `Approved + IsActive` and full 3-stage + approval flow. |
