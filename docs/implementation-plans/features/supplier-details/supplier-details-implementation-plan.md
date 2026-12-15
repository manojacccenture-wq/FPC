# Supplier Details / Supplier Management — Implementation Plan (Flow 05)

**Feature ID:** F23–F27 (Supplier overview · purchase history · ledger · bank account & payments · account statement)
**Status:** Plan only — not implemented. No source, API, schema or migration was changed.
**Sources:** `Feature Documentation.docx` — Flow 05 "Supplier Management – Supplier Details, Procurement History, Ledger & Banking" (§1–§7); the five supplied reference screens (inspected directly for this task); source verification of `D:\Manoj_Space\projects\FPC` and `D:\Manoj_Space\projects\FPC Backend`.
**Companions:** `00-overall-feature-architecture.md` (§13 addendum v4), `01-reusable-forms-and-components.md` (§12 addendum v4), `03-cross-feature-reusable-components-matrix.md`, `supplier-details-checklist.md`.

> **Audit correction (v5).** Supplier payables post to the shared `party_ledger_entries` with `party_type = Supplier` (not a separate `supplier_ledger_entries` table) and purchase stock reads the shared `inventory_stock_balances` / `inventory_stock_ledger` (`stock_domain = Input`). `supplier_invoices` and `supplier_payments` remain owned by this flow. No requirement or rule changed.

> **Naming.** The document titles the flow **Supplier Management**; its first screen is **Supplier Details**. This plan covers all five screens and lives in `features/supplier-details/` because that is the requested path. "Supplier Details" therefore means *screen 1*, never the whole flow.

---

## 1. Feature overview and business objective

**What it does.** Gives the FPC one supplier record with five connected views: the profile and financial summary, the procurement history with item-level received quantities, the accounts-payable ledger with a running balance, the verified bank beneficiary with the payments sent to it, and a period account statement that reconciles all of it.

**Direction:** neither buying nor selling — this is the **read/aggregate + finance-posting** flow. It creates no transactions of its own; it aggregates Flow 03's purchases and stock receipts, and adds the payables layer (invoices, payments, ledger, statements).

**Business objective.** One supplier identity that ties procurement, stock receipts, invoices, payments, bank details and ledger entries together, so the FPC can answer at any moment: *what did we buy from this supplier, what did we receive, what do we owe, when is it due, and which of our payments cleared?*

**Primary roles:** `FpcAdmin`. `TsfAdmin` is read-only. The reference shows a `TSF Central Admin` actor viewing an FPC supplier (D-10) — the read-only cross-tenant path must be real, not cosmetic.

**The architectural point (verified, §10).** `BusinessPartner` + `BusinessPartnerRole` + 1:1 `Supplier` + `BusinessPartnerBankAccount` + `BusinessPartnerDocument` **already exist**. Flow 05 must extend that model. Any proposal that creates a `supplier` organisation table, a second address table or a second bank-account table is wrong.

**The data point that must be fixed first (§4.4).** The five screens are internally consistent *within* the ledger (₹1,56,564 invoiced − ₹1,37,814 paid = ₹18,750 payable) but the profile and history screens show a completely different dataset (₹45,000, fully paid, zero payable, 10 Oct 2026). One aggregation service with one explicit period must replace per-screen totals.

---

## 2. Requirements extracted from Feature 05 of the document

### 2.1 Screen 01 — Supplier Details / Overview (§1)

| Requirement | Source |
|---|---|
| Breadcrumb `Agri Business → All Suppliers → <supplier>`; actions `Back to all records`, `Edit supplier`, `More`, `Quick view` | §1.1 |
| Header shows name, supplier ID, contact person, location, category, status | §1.1 |
| Four summary cards: open payable, payment terms, total purchases, last purchase | §1.2 |
| **Business & contact details**: GSTIN, contact person, mobile, landline, location, status, address, category, masked bank account with reveal | §1.3 |
| **Payables summary**: open payable, payment terms, "no outstanding dues", `View transactions` | §1.4 |
| **Banking**: masked account ending, `View banking details` | §1.5 |
| **Inventory connection**: supplier-associated products with `Stock received →` | §1.6 |
| **Latest purchase**: reference, date, items, amount, payment status, `View purchase` | §1.7 |
| **Payment & procurement** card consolidating total purchases, payment terms, open payable, last purchase, purchase reference, items received | §1.8 |
| **Contact validation warning**: keep landline and mobile separate; never accept a landline as a mobile; require a valid 10-digit mobile; display the warning until a verified mobile is provided | §1.9 |

### 2.2 Screen 02 — Purchase History & Items (§2)

| Requirement | Source |
|---|---|
| Header plus `Record purchase`, `More`, `Quick view` | §2.1 |
| Summary: total purchases, open payable, orders received, last purchase | §2.2 |
| **Purchase category split** chart with amount per category, total = product of item costs, **calculated from purchase items, not maintained totals** | §2.3 |
| **Stock received** card: reference, date, items, fully paid amount, `View stock received` | §2.4 |
| **Input purchase history**: search by reference/commodity, all-statuses filter, date range, export, pagination; columns reference/date, items, total, paid, payable, status, actions | §2.5 |
| **Purchase item details** (`Items in <reference>`): item, category, quantity, unit, rate, amount, stock status; total row with item count and completion | §2.6 |
| Behaviour: show all supplier purchase transactions; search; filter by payment/purchase status and date; open details; expand items; show received status; export; paginate | §2.7 |

### 2.3 Screen 03 — Supplier Ledger (§3)

| Requirement | Source |
|---|---|
| Header with supplier identity, GSTIN, category, status, `30 days net`; tabs `Transactions`, `Ledger`, `Bank Account`, `Account Statement` | §3.1 |
| Ledger summary: opening balance (as of start), credits·invoices, debits·payments, closing payable (as of end) | §3.2 |
| **Posted-invoice count and cleared-payment count** under each total | §3.2 |
| Ledger entries: accounting period label, search reference/particulars, all-entry-types filter, date range, `Export CSV` | §3.3 |
| Columns: posting date, reference, particulars, debit, credit, running balance | §3.3 |
| Opening, invoices, payments and closing rows; **opening/closing rows are not "posted entries"** | §3.4 |
| Invoices **credit** the payable; payments **debit** it; closing reconciles | §3.5, §3.6 |

### 2.4 Screen 04 — Supplier Bank Account (§4)

| Requirement | Source |
|---|---|
| Heading and description; `Edit bank details`; tabs with Bank Account active | §4.1 |
| **Registered bank account**: primary beneficiary, account holder, bank name, masked account number, account type, IFSC, branch, payment methods (NEFT/RTGS), currency | §4.2 |
| **Verification**: status `Verified`, method note ("cancelled cheque and account holder name matched"), verification date, verifying administrator, primary-beneficiary designation | §4.3 |
| Verification must: maintain status, record date and verifier, retain evidence, **and restrict supplier payments to approved beneficiary details** | §4.3 |
| **Payments to this account**: period total, table of payment date, payment/invoice, mode, bank UTR, amount, status | §4.4, §4.5 |
| Display masked account, verification status, payments with UTR and status, payment audit trail; allow authorised edit | §4.6 |
| **Changing a bank account must not rewrite historical payment records**; each historical transfer retains its own beneficiary and bank reference | §4.6 |

### 2.5 Screen 05 — Account Statement (§5)

| Requirement | Source |
|---|---|
| Heading, description, `Print`, `Download statement`; tabs with Account Statement active | §5.1 |
| **Statement period**: start date, end date, `Apply period`; end ≥ start; retrieve entries in period; recalculate running balance; update totals; regenerate the statement reference where required | §5.2 |
| Statement header: FPC name and registered address, email/telephone, title `SUPPLIER ACCOUNT STATEMENT`, statement number, issued date | §5.3 |
| Supplier details: supplier ID, name, address, statement period, currency, payment terms | §5.4 |
| Table: date, document no., description, payments, invoices, running balance; includes a balance-brought-forward row and a period-totals/closing row | §5.5 |
| **Outstanding invoice** block: invoice number, due date, status (partially paid), payment mode, beneficiary, net amount payable | §5.6 |
| Print/download must preserve the selected period and include all transactions, FPC/supplier details, references, closing payable and outstanding invoice | §5.7 |

### 2.6 Consolidated requirements (§2 of the flow) and acceptance (§6)

- **Profile**: display info/ID/category/status; edit; manage contact information; validate GSTIN; validate mobile and landline **separately**; display address; manage payment terms; display masked bank details; navigate to transactions and banking.
- **Procurement**: create purchase records; associate with supplier; maintain reference numbers and dates; record products, quantities, categories, unit rates; calculate invoice totals; track received stock; display history and item details; export; track fully/partially/unpaid.
- **Financial**: opening balance; record invoices; record payments; debit/credit totals; running payable; outstanding payable; invoice due dates; payments associated with invoices; **partial payments**; payment references; ledger export.
- **Banking**: register accounts; primary designation; holder/bank/number/IFSC/branch; masking; verification status; verifier and date; NEFT/RTGS history; UTR; cleared status.
- **Statements**: custom periods; opening balance; invoices and payments; running balances; closing payable; outstanding invoices; due dates; print; download; statement references.
- The flow's §6 lists **32 acceptance checklist items** — all carried into §25.

### 2.7 Proposed API responsibilities (§5 of the flow — a list to verify, not to adopt blindly)

Supplier get/update/overview metrics · purchases, purchase items, category summary · stock received · ledger and running balances · ledger CSV · verified bank account, bank update, payment history, beneficiary verification · statement generation, download, print. The document itself says: *"The existing API routes and database schema should be inspected before creating new endpoints."*

---

## 3. Detailed user workflow

```
[Suppliers directory]  →  select supplier
        │
        ▼
[1. Supplier Details]  profile + financial summary
        ├─ Edit supplier ──────────────▶ existing SupplierFormPage (PartnerIdentityFields + category + terms + status + bank)
        ├─ Reveal (mobile / bank) ─────▶ reason-gated reveal modal
        ├─ View transactions ──────────▶ Transactions tab (stub today)
        ├─ Stock received → ───────────▶ purchases filtered to received stock (Flow 03 receipts)
        └─ View purchase → ────────────▶ purchase detail / items

[2. Purchase History]  KPIs · category split · stock received
        search / status / date / export
        └─ View purchase → item table (item, category, qty, unit, rate, amount, stock)
        └─ Record purchase → ──────────▶ Flow 03 purchase-order entry (OQ-SD-10)

[3. Supplier Ledger]  period · opening · credits · debits · closing
        search / entry type / date range / Export CSV
        └─ running balance per row, footer totals

[4. Bank Account]  verified beneficiary
        ├─ Edit bank details ──────────▶ bank form (existing) → verification resets to Pending
        └─ Payments to this account ───▶ date · payment/invoice · mode · UTR · amount · status

[5. Account Statement]  period → Apply period
        ├─ Print
        └─ Download statement
```

**Cross-flow entry points.** Flow 03's PO document and receipt screens should link here (supplier profile / ledger); Flow 05's `Record purchase` returns to Flow 03. Those links are additive and must not change Flow 03's behaviour.

**No new transactional step exists in this flow** — every write is profile/bank administration or a finance posting.

---

## 4. Screen and section breakdown

### 4.1 Screen 01 — Supplier Details (verified against the supplied image)

- Breadcrumb `Agri Business > All Suppliers > Utkal Agro Inputs Pvt Ltd`; `DEMO MODE`; workspace `FPC Desk · Green Valley FPC`; actor `Neha Sharma · TSF Central Admin`; sidebar highlights `Onboard New FPC`.
- Header: initials avatar `UA`; `Utkal Agro Inputs Pvt Ltd`; `Anil Mishra · Bhubaneswar, Odisha`; chips `SUP-001`, `Fertiliser`, `✓ Active`; actions `Edit supplier`, `More …`, `Quick view`.
- KPI row (order): `Open payable ₹0` ("No outstanding dues"), `Payment terms 30 days` ("From invoice date"), `Total purchases ₹45,000` ("Sample purchase total"), `Last purchase 10 Oct 2026` ("5 input items").
- **Business & contact details** card ("Supplier information · sensitive values masked"): GSTIN `21AABCU1234A1Z5`; Contact person `Anil Mishra`; Mobile `Not provided - requires 10 digits`; Landline `0674 255 0001`; Location `Bhubaneswar`; Status `Active`; Address `Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha`; Category `Fertiliser`; Bank account `•••• 7342 · Reveal`.
- Right column: **Payables summary** (₹0, 30 days, no outstanding dues, `View transactions →`); **Banking** (ending 7342, masked, `View banking details →`); **Inventory connection** (`DAP, Urea, Paddy seed, Neem pesticide, Vermicompost`, `Stock received →`); **No outstanding dues** card.
- **Latest purchase**: `PUR-IN-2026-0009 · 10 Oct 2026`, `5 items · ₹45,000 · Fully paid`, `View purchase →`.
- **Payment & procurement** card: total purchases ₹45,000, payment terms 30 days, open payable ₹0, last purchase 10 Oct 2026, purchase reference `PUR-IN-2026-0009`, items received `5`.
- Amber **Contact validation**: "06742550001 is an 11-digit landline, not a mobile number. A separate verified 10-digit mobile is still required."

### 4.2 Screen 02 — Purchase History (verified)

- Actions `Record purchase`, `More …`, `Quick view`.
- KPIs (different order/labels from screen 1): `Total purchases ₹45,000` ("FY 2026-27 example data"), `Open payable ₹0` ("Fully paid"), `Orders received 1` ("5 items received"), `Last purchase 10 Oct 2026` (`PUR-IN-2026-0009`).
- **Purchase category split**: Fertiliser ₹30,000; Seed ₹9,000; Pesticide ₹3,000; Organic inputs ₹3,000; total ₹45,000.
- **Stock received**: `PUR-IN-2026-0009`, `10 Oct 2026 · 5 items`, `Fully paid · ₹45,000`, `View stock received →`.
- **Input purchase history** toolbar: search, `All statuses`, `Date range`, `Export ↓`; columns `Reference / date`, `Items`, `Total`, `Paid`, `Payable`, `Status`, `Actions`; row `PUR-IN-2026-0009 / 10 Oct 2026`, `5 items ⌄`, ₹45,000, ₹45,000, ₹0, `Paid`, `View purchase →`; footer `← Previous 1 2 3 Next →`.
- **Items in PUR-IN-2026-0009** (same toolbar repeated) columns `Item`, `Category`, `Quantity`, `Unit`, `Rate`, `Amount`, `Stock`: DAP / Fertiliser / 20 / bag / ₹1,200 / ₹24,000 / Received; Urea / Fertiliser / 20 / bag / ₹300 / ₹6,000 / Received; Paddy seed / Seed / 300 / kg / ₹30 / ₹9,000 / Received; Neem pesticide / Pesticide / 30 / litre / ₹100 / ₹3,000 / Received; Vermicompost / Organic inputs / 600 / kg / ₹5 / ₹3,000 / Received; total row `5 items … ₹45,000 … Complete`.
- Arithmetic verified: 24,000 + 6,000 + 9,000 + 3,000 + 3,000 = **₹45,000**; category split 30,000 / 9,000 / 3,000 / 3,000 = ₹45,000.

### 4.3 Screen 03 — Supplier Ledger (verified)

- Header: `Utkal Agro Inputs Pvt Ltd` `SUP-001`; `Anil Mishra · Bhubaneswar, Odisha · GSTIN 21AABCU1234A1Z5`; chips `Fertiliser`, `Active`, `30 days net`; `Export ledger`.
- Tabs `Transactions · Ledger (active) · Bank Account · Account Statement`.
- Summary: `OPENING BALANCE ₹0` ("As of 01 Oct 2026"); `CREDITS · INVOICES ₹1,56,564` ("4 posted supplier invoices"); `DEBITS · PAYMENTS ₹1,37,814` ("5 cleared NEFT payments"); `CLOSING PAYABLE ₹18,750 Cr` ("As of 11 Dec 2026").
- `Supplier ledger entries` — "Accounts payable journal · 01 October to 11 December 2026", `9 posted entries`; toolbar search + `All entry types` + `01 Oct – 11 Dec 2026` + `Export CSV`.
- Columns `POSTING DATE | REFERENCE | PARTICULARS | DEBIT (₹) | CREDIT (₹) | BALANCE (₹)`; rows: opening 01 Oct; 10 Oct `UAI/26-27/081` purchase invoice 5 items — credit 45,000 → 45,000 Cr; 19 Oct `PAY-2026-0071` NEFT — debit 45,000 → ₹0; 22 Oct `UAI/26-27/096` — credit 82,068 → 82,068 Cr; 10 Nov `PAY-2026-0084` — debit 60,000 → 22,068 Cr; 19 Nov `PAY-2026-0091` — debit 22,068 → ₹0; 28 Nov `UAI/26-27/106` — credit 28,750 → 28,750 Cr; 03 Dec `PAY-2026-0102` — debit 10,000 → 18,750 Cr; 11 Dec `UAI/26-27/119` — credit 746 → 19,496 Cr; 11 Dec `PAY-2026-0118` — debit 746 → 18,750 Cr; footer `Period totals / closing payable ₹1,37,814 ₹1,56,564 ₹18,750`.
- Footer note: "Payments debit the payable account; invoices credit it." · `9 journal entries`.
- Arithmetic verified: credits 45,000 + 82,068 + 28,750 + 746 = **1,56,564**; debits 45,000 + 60,000 + 22,068 + 10,000 + 746 = **1,37,814**; 1,56,564 − 1,37,814 = **18,750**.

### 4.4 Screen 04 — Supplier Bank Account (verified)

- Heading/description; `Edit bank details`; tabs with `Bank Account` active.
- `Registered bank account` — "Primary beneficiary for supplier payments." + `Primary account`; ACCOUNT HOLDER `Utkal Agro Inputs Pvt Ltd`; BANK NAME `State Bank of India`; ACCOUNT NUMBER `•••• •••• 4182`; ACCOUNT TYPE `Current account`; IFSC `SBIN0000041`; BRANCH `Bhubaneswar Main, Odisha`; PAYMENT METHODS `NEFT / RTGS`; CURRENCY `INR – Indian rupee`.
- `Verification`: `Verified` badge; "Cancelled cheque and account holder name matched."; `Verified 06 Oct 2026`; `By Bijay Kumar Mohanty`.
- Notice: "Account number is masked. Only the last four digits are visible in the supplier workspace."
- `Payments to this account` — `₹1,37,814 paid this period`; "Cleared transfers to the verified beneficiary ending in 4182."; columns `PAYMENT DATE | PAYMENT / INVOICE | MODE | BANK UTR | AMOUNT | STATUS`; five rows (₹746, ₹10,000, ₹22,068, ₹60,000, ₹45,000), all `Cleared`; footer `Showing 5 of 5 payments · 01 Oct – 11 Dec 2026`.
- Sum verified: 746 + 10,000 + 22,068 + 60,000 + 45,000 = **₹1,37,814** = ledger debits.

### 4.5 Screen 05 — Account Statement (verified)

- `Print`, `Download statement`; `Statement period` card with `01 Oct 2026` → `11 Dec 2026` and `Apply period`.
- Document: `GREEN VALLEY FARMER PRODUCER COMPANY LTD.`, `Plot No. 12, Industrial Estate, Keonjhar Sadar, Odisha 758001`, `office@greenvalleyfpc.in`, `+91 94370 04412`; title `SUPPLIER ACCOUNT STATEMENT`; `STMT-SUP001-2026-1211`; `Issued 11 Dec 2026`.
- Supplier block: `SUP-001`, `Utkal Agro Inputs Pvt Ltd`, `Plot 44, Rasulgarh Industrial Area, Bhubaneswar, Odisha`; `STATEMENT PERIOD 01 Oct – 11 Dec 2026`; `Currency: INR · Payment terms: 30 days net`.
- Table `DATE | DOCUMENT NO. | DESCRIPTION | PAYMENTS | INVOICES | RUNNING BALANCE`, beginning with `01 Oct — Balance brought forward — — ₹0` and ending with `11 Dec — Period totals / closing payable ₹1,37,814 ₹1,56,564 ₹18,750`.
- `Outstanding invoice: UAI/26-27/106` · `Due 28 Dec 2026` · `Partially paid · NEFT to SBI account ending 4182` · **`NET AMOUNT PAYABLE ₹18,750`**.
- Footer: `FPC Development Project - Green Valley Farmer Producer Company Ltd.` · `Amounts in INR`.

### 4.6 Discrepancies (document §3 + additions from this inspection)

| # | Discrepancy | Evidence | Consequence |
|---|---|---|---|
| D-01 | **Two financial datasets** — overview/history: 1 purchase, ₹45,000, ₹0 payable, last 10 Oct; ledger/statement: 4 invoices ₹1,56,564, ₹18,750 payable, last 11 Dec | §3.1; screens 1–2 vs 3–5 | One aggregation service + explicit period; never per-screen totals |
| D-02 | **Two bank accounts** — overview `•••• 7342`, banking/statement `4182` | §3.2 | One primary-beneficiary source; overview must read it |
| D-03 | **Landline used as mobile** — "Not provided - requires 10 digits", landline `0674 255 0001`, warning echoes `06742550001` | §1.9, §3.3 | Backend currently accepts 10–16 chars for mobile (§12.2), so this can be stored; must be fixed |
| D-04 | **Procurement history ≠ ledger** — 1 purchase vs 4 invoices | §3.4 | Define procurement, invoices, stock receipts and payments as separate datasets |
| D-05 | **Entry count contradiction inside the document** — §3.3 says "ten displayed dated transactions … count says 9", §3.5 says 9 is correct | §3.3 vs §3.5 | Resolve in favour of §3.5: opening/closing rows are not posted entries |
| D-06 | **Outstanding invoice due date (28 Dec 2026) is after the statement end (11 Dec 2026)** | §3.6, screen 5 | Due date is a forward-looking attribute; the statement must not imply it was due within the period |
| D-07 | **Two reference families, no documented link** — purchases `PUR-IN-2026-0009`; invoices `UAI/26-27/081/096/106/119` | screens 1–3 | The invoice must carry the purchase reference; decide which number is supplier-facing |
| D-08 | **KPI cards differ between screens** — overview: open payable, terms, total purchases, last purchase; history: total purchases, open payable, orders received, last purchase | screens 1–2 | One card spec with an explicit metric set and order |
| D-09 | **`Payment & procurement` card duplicates the four KPIs** on the overview with the same values | §1.8, screen 1 | Drop the duplicate or make it the only one |
| D-10 | **Actor context** — `Neha Sharma · TSF Central Admin` viewing an FPC supplier while the sidebar highlights `Onboard New FPC` | screen 1 | Define the TSF read-only path explicitly; do not rely on demo chrome |
| D-11 | **Masking format differs** — `•••• 7342` vs `•••• •••• 4182` | screens 1, 4 | One masking helper |
| D-12 | **Category vocabulary drift** — `Seed` (F05) vs `Seeds` (F03/F04); `Organic inputs` vs enum `OrganicInputs`; `Farming inputs` exists in the F03 catalogue but not in `SupplierCategory` | screens 1–2, §2.3 | One category vocabulary shared by catalogue, supplier and charts |
| D-13 | **Item table repeats the history table's search/status/date/Export controls** with no distinct scope | §2.5–2.6, screen 2 | Only one toolbar per data set, or define what the second filters |
| D-14 | **Pagination shows `1 2 3` for one row**, and `‹ 1 ›` with "5 of 5" | screens 2, 4 | Real counts; hide pagination when a single page |
| D-15 | **`Record purchase` has no documented destination** | §2.1 | Define it as Flow 03's purchase entry with the supplier pre-selected (OQ-SD-10) |
| D-16 | **Branding/numbering** — statement says "Green Valley Farmer Producer Company Ltd." while the workspace says "Green Valley FPC"; statement number `STMT-SUP001-2026-1211` embeds supplier code + MMDD | screen 5 | Statement reference format must be decided (§8.3) |
| D-17 | **`₹18,750 Cr`** — a credit suffix on a payable balance | screen 3 | Define the sign convention once (§8.2) |

---

## 5. Field-by-field specification

`Req` = required. Existing fields are the ones already implemented (verified in `CommonPartnerInputDto`, `Supplier`, `BusinessPartnerBankAccount`).

### 5.1 Supplier Details — profile & header (F23)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Supplier name | text | Yes | 2–200 chars | `BusinessPartner.BusinessName` | `PartnerIdentityFields` (read-only here) |
| Supplier ID / code | read-only chip | — | `SUP-###` sequence | `Supplier.SupplierCode` | `Badge` |
| Category | read-only chip (editable in form) | — | `SupplierCategory` enum | `Supplier.SupplierCategory` | `Badge` |
| Status | read-only badge (editable) | — | `Active`/`Inactive` | `Supplier.Status` | `StatusBadge` |
| Contact person | read-only text | — | 2–150 | `BusinessPartner.ContactPerson` | `DetailRow` |
| GSTIN | read-only text | — | exactly 15 chars (see §7 for checksum gap) | `BusinessPartner.Gstin` | `DetailRow` |
| PAN | read-only text | — | exactly 10 chars | `BusinessPartner.Pan` | `DetailRow` |
| Mobile | read-only, masked, revealable | **Yes (business rule)** | exactly 10 digits, starts 6–9; never the landline | `BusinessPartner.MobileNumber` | `RevealablePiiField` + `PartnerRevealModal` |
| Landline | read-only text | No | ≤ 20 chars; may be 11 digits with STD | `BusinessPartner.LandlineNumber` | `DetailRow` |
| Email | read-only | Yes | valid email, ≤ 254 | `BusinessPartner.Email` | `DetailRow` |
| Address | read-only multi-line | Yes | 3–2000 | `BusinessPartner.Address` | `DetailRow` |
| State / District / PIN | read-only | Yes | codes present; PIN 6 digits | codes + `State`/`District`/`PinCode` | `DetailRow` |
| Payment terms | read-only | Yes | 0–365 days | `Supplier.PaymentTermsDays` | `DetailRow` |
| Bank account (masked) | read-only + reveal | No | masked `•••• <last4>` | `BusinessPartnerBankAccount` (primary) | `BankAccountSummary` + `PartnerRevealModal` |
| Contact warning | inline banner | — | shown while mobile is missing/invalid | derived | `InlineValidationBanner` |
| KPIs: open payable, payment terms, total purchases, last purchase | stat cards | — | computed, one period | overview endpoint | `StatCard` |

### 5.2 Purchase history & items (F24)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Search (reference/commodity) | text | No | debounced; matches purchase reference or item name | query | `Input` + `useDebouncedValue` |
| Status filter | select | No | all / paid / partially paid / unpaid | derived from invoice state | `Select` |
| Date range | period selector | No | from ≤ to | query | `PeriodSelector` |
| Export | button | No | CSV of the filtered set | export endpoint | `ExportButton` |
| Category split | horizontal bars | — | computed from items; total = Σ items | category endpoint | `CategorySplitChart` |
| Stock received card | summary card | — | latest fully-received purchase | purchases + receipts | `Card` |
| History table | table | — | reference/date, items, total, paid, payable, status, actions | purchases endpoint | `Table` (+ footer row) |
| Item table | table | — | item, category, quantity, unit, rate, amount, stock status; total row | items endpoint | `Table` (+ footer row) |
| `View purchase` | action | — | opens the purchase detail | — | `Button` / `RowActionsMenu` |
| `Record purchase` | action | — | navigates to Flow 03 entry with supplier prefilled (OQ-SD-10) | — | `Button` |
| Pagination | pagination | — | server-side; hidden for one page | paged result | `Pagination` + `usePaginationState` |

### 5.3 Supplier ledger (F25)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Opening balance (+ as-of date) | read-only | — | opening entry for the period | ledger endpoint | `LedgerSummaryCards` |
| Credits · invoices (+ count) | read-only | — | Σ invoice credits | ledger endpoint | `LedgerSummaryCards` |
| Debits · payments (+ count) | read-only | — | Σ payment debits | ledger endpoint | `LedgerSummaryCards` |
| Closing payable (+ as-of) | read-only | — | opening + credits − debits | ledger endpoint | `LedgerSummaryCards` |
| Accounting period label | read-only | — | from applied range | derived | text |
| Search reference/particulars | text | No | debounced | query | `Input` |
| Entry type filter | select | No | all / invoice / payment / opening / adjustment | enum | `Select` |
| Date range | period selector | Yes (defaults to FY start → today) | from ≤ to | query | `PeriodSelector` |
| Export CSV | button | No | filtered set | export endpoint | `ExportButton` |
| Ledger table | table | — | posting date, reference, particulars, debit, credit, running balance; footer totals; posted-entry count excludes opening/closing | ledger endpoint | `LedgerTable` |

### 5.4 Bank account & payments (F26)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Account holder | read-only (editable in form) | Yes | 2–200 | `BusinessPartnerBankAccount.AccountHolderName` | `PartnerBankFields` |
| Bank name | read-only | Yes | 2–150 | `BankName` | `DetailRow` |
| Account number | masked read-only + reveal | Yes | 9–18 digits stored encrypted; display `•••• •••• 4182` | `AccountNumberEncrypted`/`LastFour` | `BankAccountSummary` |
| Account type | read-only | No | ≤ 30 | `AccountType` | `DetailRow` |
| IFSC | read-only | Yes | `^[A-Z]{4}0[A-Z0-9]{6}$` | `IfscCode` | `DetailRow` |
| Branch | read-only | No | ≤ 150 | `BranchName` | `DetailRow` |
| Payment methods | read-only chips | — | NEFT / RTGS | config | `Badge` |
| Currency | read-only | — | INR | config | `DetailRow` |
| Primary flag | read-only badge | — | one primary per partner | `IsPrimary` | `Badge` |
| Verification status | read-only badge | — | `Pending` / `Verified` / `Rejected` (**does not exist yet** — §17) | new column | `StatusBadge` |
| Verification method/notes | read-only | — | ≤ 500 | new column | `DetailRow` |
| Verified on / by | read-only | — | date + user | new columns | `DetailRow` |
| `Edit bank details` | action | — | re-verification on change (OQ-SD-06) | — | `Button` |
| Payments table | table | — | date, payment/invoice, mode, UTR, amount, status; period total | payments endpoint | `PaymentHistoryTable` |

### 5.5 Account statement (F27)

| Field | Input Type | Required | Validation | Data Source | Reusable Component |
|---|---|---|---|---|---|
| Start date | date picker | Yes | ≤ end; defaults to FY start | user input | `PeriodSelector` |
| End date | date picker | Yes | ≥ start; ≤ today | user input | `PeriodSelector` |
| `Apply period` | action | Yes | triggers reload + statement regeneration | — | `Button` |
| Statement number | read-only text | — | unique; format per §8.3 | server | text |
| Issued date | read-only | — | generation date | server | text |
| FPC letterhead | read-only block | — | name, registered address, email, phone | `useFpcLetterhead` | `DocumentLetterhead` |
| Supplier block | read-only | — | ID, name, address, period, currency, terms | snapshot | `StatementDocument` |
| Statement rows | table | — | date, document no., description, payments, invoices, running balance | ledger | `LedgerTable` (statement variant) |
| Totals row | read-only | — | period payments / invoices / closing | ledger | `StatementDocument` |
| Outstanding invoice | read-only block | — | invoice no., due date, status, mode, beneficiary, net payable | invoices + payments | `StatementDocument` |
| `Print` / `Download statement` | actions | — | preserve the applied period | document endpoint | `Button` + `PrintPortal` |

### 5.6 Edit supplier form (existing — must be reused, not rebuilt)

`PartnerIdentityFields` (business name, GSTIN, PAN, contact person, mobile, landline, email, address, state/district, PIN) + supplier category + payment terms (0–365) + status + optional bank account fields at create. Schema: `commonPartnerSchema` (+`bankAccountSchema` on create). **No new form.**

---

## 6. Required and optional fields (summary)

**Required to create/update a supplier (existing DTOs):** business name, GSTIN (15), PAN (10), contact person, mobile (10–16 in the backend today — must become exactly 10, §7), email, address, state code, district code, PIN (6), supplier category, payment terms.
**Optional:** landline, branch name, account type, bank account (only at create in the current form), set-primary flag.
**Required for financial views:** a primary verified bank account before any payment is recorded (§2.4 rule).
**System-generated:** supplier code, partner code, masked account, ledger running balance, closing payable, statement number, issued date, payment/UTR references.
**Defaults (existing DTOs):** `PaymentTermsDays = 30`, `Status = Active`, `SupplierCategory = Fertiliser`, `IsPrimary = true`.
**Not documented / not built:** supplier credit notes, debit notes, TDS, advances, multi-currency (currency is fixed `INR`), supplier portal access.

---

## 7. Validation rules

| # | Rule | Where | Status |
|---|---|---|---|
| V-01 | Business name 2–200 | DTO + Zod | exists |
| V-02 | GSTIN exactly 15 chars | DTO `[StringLength(15, MinimumLength=15)]`, Zod regex | exists — **no checksum validation** (OQ-SD-08) |
| V-03 | PAN exactly 10 | DTO + Zod | exists |
| V-04 | **Mobile exactly 10 digits, starting 6–9, and never equal to the landline** | Zod has a 10-digit regex; **backend allows 10–16** → an 11-digit landline passes | **backend gap — must fix** (D-03) |
| V-05 | Landline optional, ≤ 20, may include STD code; stored separately from mobile | DTO | exists |
| V-06 | Email valid, ≤ 254 | DTO + Zod | exists |
| V-07 | PIN exactly 6 digits | DTO + Zod | exists |
| V-08 | IFSC `^[A-Z]{4}0[A-Z0-9]{6}$` | DTO + Zod | exists |
| V-09 | Account number 9–18 digits | DTO + Zod | exists |
| V-10 | Category must be a `SupplierCategory` value | enum | exists |
| V-11 | Payment terms 0–365 | `[Range(0,365)]` | exists |
| V-12 | One primary bank account per partner | service | exists |
| V-13 | **Changing bank details must set verification back to `Pending`** and must not alter historical payments | service | **missing** |
| V-14 | **Payments may only be recorded to a `Verified` primary beneficiary** | service | **missing** |
| V-15 | Statement end date ≥ start date; both within the FPC's FY where relevant | Zod + service | missing |
| V-16 | Ledger/closing balance must equal `opening + Σcredits − Σdebits` exactly | service | missing |
| V-17 | Invoice paid amount ≤ invoice total; outstanding = total − applied payments | service | missing |
| V-18 | Partial payments allowed; multiple payments per invoice (document §4.5, §5.6) | service | missing |
| V-19 | Payment UTR required for NEFT/RTGS | service | missing |
| V-20 | Posted ledger entries are immutable; corrections use adjustments | service | missing |
| V-21 | Every financial endpoint is tenant-scoped and permission-gated | controller | required |
| V-22 | Money `numeric(18,2)`; never float; round each posting, then sum | schema | required |

---

## 8. Business rules and calculations

### 8.1 Documented rules

| # | Rule | Source |
|---|---|---|
| BR-01 | Display supplier information, ID, category and status; support edit | §2.1 |
| BR-02 | Validate GSTIN; validate mobile and landline **separately** | §2.1 |
| BR-03 | Do not accept a landline as a mobile; require a verified 10-digit mobile; show the warning until provided | §1.9 |
| BR-04 | Manage payment terms; display masked bank details; navigate to transactions and banking | §2.1 |
| BR-05 | Associate purchases with the supplier; maintain reference numbers and dates | §2.2 |
| BR-06 | Record products, quantities, categories and unit rates; calculate invoice totals | §2.2 |
| BR-07 | Track received stock; display history and item details; export | §2.2 |
| BR-08 | Track fully paid, partially paid and unpaid purchases | §2.2 |
| BR-09 | Category split must be computed from purchase items, not maintained totals | §2.3 |
| BR-10 | Maintain the supplier opening balance | §2.3 |
| BR-11 | Record invoices and payments; calculate debit/credit totals | §2.3 |
| BR-12 | **Invoices credit the payable; payments debit it** | §3.6 |
| BR-13 | Compute a running payable balance and closing payable | §3.5 |
| BR-14 | Associate payments with invoices; support partial payments; display payment references | §2.3 |
| BR-15 | Track invoice due dates and outstanding payable | §2.3 |
| BR-16 | Register bank accounts; support primary designation; store holder/bank/number/IFSC/branch | §2.4 |
| BR-17 | Mask account numbers; only the last four digits are visible | §4.2 |
| BR-18 | Maintain verification status, verifier and verification date; retain evidence | §4.3 |
| BR-19 | **Restrict supplier payments to approved beneficiary details** | §4.3 |
| BR-20 | Display NEFT/RTGS payment history with bank UTR and cleared status | §4.4, §2.4 |
| BR-21 | **Changing a bank account must not rewrite historical payment records**; each transfer keeps its own beneficiary and UTR | §4.6 |
| BR-22 | Generate statements for custom periods with opening balance, invoices, payments, running balance, closing payable | §2.5 |
| BR-23 | Identify outstanding invoices with due dates | §2.5, §5.6 |
| BR-24 | Print and download statements with the same saved data and a statement reference | §5.7 |
| BR-25 | Opening and closing rows are not counted as posted transactions | §3.5 |

### 8.2 Calculations (all verified against the reference figures)

| Quantity | Formula | Reference check |
|---|---|---|
| Line amount | `quantity × rate` | 20 × 1,200 = 24,000 ✓ |
| Purchase total | `Σ line amounts` | 24,000 + 6,000 + 9,000 + 3,000 + 3,000 = **45,000** ✓ |
| Category split | `Σ line amounts per category` | Fertiliser 24,000 + 6,000 = 30,000; Seed 9,000; Pesticide 3,000; Organic 3,000 → **45,000** ✓ |
| Credits total | `Σ posted invoices` | 45,000 + 82,068 + 28,750 + 746 = **1,56,564** ✓ |
| Debits total | `Σ cleared payments` | 45,000 + 60,000 + 22,068 + 10,000 + 746 = **1,37,814** ✓ |
| Running balance | `previous balance + credit − debit` | 28,750 → −10,000 → 18,750 → +746 → 19,496 → −746 → **18,750** ✓ |
| Closing payable | `opening + credits − debits` | 0 + 1,56,564 − 1,37,814 = **18,750** ✓ |
| Invoice outstanding | `invoice total − Σ applied payments` | 28,750 − 10,000 = **18,750** ✓ |
| Payments to account | `Σ cleared payments to that account` | 746 + 10,000 + 22,068 + 60,000 + 45,000 = **1,37,814** ✓ |
| Statement totals | same as ledger, for the period | 1,37,814 / 1,56,564 / 18,750 ✓ |

**Sign convention (D-17).** A supplier balance is a **liability**: invoices increase it (credit), payments reduce it (debit). The UI may show `Cr` on the balance (as the reference does) but the API must return a single signed `payableAmount` plus an explicit `balanceSide`, so no screen has to interpret a suffix.

### 8.3 References and numbering

| Reference | Evidence | Decision needed |
|---|---|---|
| Supplier code `SUP-001` | `Supplier.SupplierCode` | exists; sequence `FpcPartnerSequence` |
| Purchase `PUR-IN-2026-0009` | screens 1–2 | produced by Flow 03 (OQ-SD-04: `PUR-IN` vs Flow 03's `PO-2026-0005`) |
| Invoice `UAI/26-27/081` | screens 3–5 | supplier's own invoice number, stored on the invoice record |
| Payment `PAY-2026-0071` | screens 3–4 | new sequence `PAY-<FY>-####` |
| Statement `STMT-SUP001-2026-1211` | screen 5 | `<supplier code>-<FY>-<MMDD of period end>` — confirm uniqueness rule |

**Invoice vs purchase reference (D-07):** the invoice row must store both the supplier's invoice number and the originating purchase reference, so the statement can print either.

---

## 9. Reusable components and shared services

### 9.1 Reuse from the existing supplier/business-partner feature (no rebuild)

`PartnerProfileLayout`, `PartnerIdentityFields`, `PartnerBankFields`, `PartnerRevealModal`, `PartnerListingTable`, `PartnerExistingLookupBanner`, `usePartnerFilters`, `commonPartnerSchema`, `bankAccountSchema`, `businessPartnersApi`, `SUPPLIER_ENDPOINTS`/`BUSINESS_PARTNER_ENDPOINTS`.
Server: `IBusinessPartnerService`/`BusinessPartnerService` (Queries/Workflows), `SuppliersController`, `BusinessPartnersController`, `BusinessPartnerConfigurations`, `FpcPartnerSequence`.

### 9.2 Requested reuse matrix (nine columns)

| Candidate | Existing path | Current behaviour | Features needing it | Direct reuse? | Extension? | Shared validation | Shared API/data | Must stay specific |
|---|---|---|---|---|---|---|---|---|
| Partner identity form | `business-partners/components/PartnerIdentityFields.tsx` | identity + address + contact | F23, F12, F03 | **Yes** | No | GSTIN 15, PAN 10, mobile 10, PIN 6 | `/suppliers`, `/buyers` | category, terms |
| Partner profile shell | `PartnerProfileLayout.tsx` | header + 4 tabs + bank CRUD | F23–F27, buyer profile | Yes | **Tabs as prop** | — | `GET /suppliers/{id}` | finance tab content |
| Bank fields | `PartnerBankFields.tsx` | holder, number, IFSC, bank, branch, type | F23, F26 | Yes | No | IFSC + account number | bank-account endpoints | verification state |
| PII reveal | `PartnerRevealModal.tsx` | reason-gated reveal | F23, F26, F04, F11 | Yes | No | reason 3–300 | `/reveal*` | — |
| Documents | layout tab + `BusinessPartnerDocument` | list/upload/delete | F23, F26 | Yes | No | size/type | `/documents` | cancelled-cheque type |
| Supplier directory | `PartnerListingTable.tsx`, `SuppliersPage` | list + filters | F23 | Yes | No | — | `/suppliers` | — |
| KPI row | `StatCard` (planned) | ad-hoc cards | F23, F24, F07, F18 | No | **New shared** | numeric format | metrics endpoints | which metrics/period |
| Ledger table | none | — | F25, F27, F08 | No | **New shared** | sign, running balance | ledger endpoints | payable vs receivable |
| Statement document | none | — | F27 | No | **New shared** | period | statement endpoints | outstanding-invoice block |
| Chart | none | — | F24 | No | **New shared** `CategorySplitChart` | totals equal | category endpoint | — |

### 9.3 Shared backend services

| Service | Responsibility | Reused by |
|---|---|---|
| `BusinessPartnerService` (existing) | identity, roles, bank accounts, documents, reveal | F23–F27 |
| `IPartyLedgerService` (Flow 01) | single writer of ledger entries; running balance under lock | F25, F27, **F08** — the same service, opposite sign |
| `IPurchaseOrderService` (Flow 03) | purchases, items, receipts | F24, F25 |
| `ISupplierFinanceService` (**new here**) | invoices, payments, outstanding, statement assembly | F25–F27 |
| `IDocumentSequenceService` (Flow 01) | `PAY-`, `STMT-` numbers | F26, F27 |

**Rule:** the ledger writer is shared with the farmer ledger; the *direction and entity* are parameters of the posting call, not a duplicated implementation.

---

## 10. Business Partner architecture analysis (the decisive section)

### 10.1 What exists today (source-verified)

```
BusinessPartner (FpcId, PartnerCode, BusinessName, Gstin, Pan, ContactPerson,
                 MobileNumber, LandlineNumber, Email, Address,
                 StateCode, DistrictCode, State, District, PinCode, Status)
   ├── BusinessPartnerRole [BUYER | SUPPLIER]         ← role, not a duplicate org
   ├── Buyer (1:1, BuyerCode, BuyerType, CreditLimit, PaymentTermsDays, Status)
   ├── Supplier (1:1, SupplierCode, SupplierCategory, PaymentTermsDays, Status)
   ├── BusinessPartnerBankAccount[] (encrypted number + hash + last4, IFSC,
   │                                 BankName, BranchName, AccountType, IsPrimary)
   └── BusinessPartnerDocument[] (DocumentType, FileName, StorageProvider, StorageKey, …)
```

| Question from the brief | Answer |
|---|---|
| Is Supplier a role/category of an existing Business Partner? | **Yes.** `BusinessPartnerRole.RoleType = SUPPLIER`, plus a 1:1 `Supplier` profile holding category, payment terms and status. |
| Does a separate supplier organisation record exist? | **No**, and none may be created. |
| Are organisation details duplicated for buyers and suppliers? | **No.** Identity, address, contact and bank accounts live once on `BusinessPartner`. |
| Can one organisation be both buyer and supplier? | **Yes** — `CreateSupplierRequest.ExistingBusinessPartnerId` / `CreateBuyerRequest.ExistingBusinessPartnerId` link an existing partner. |
| Is the bank account shared across roles? | **Yes** — `BusinessPartnerBankAccount.BusinessPartnerId`. |
| Is the bank account encrypted? | **Yes** — AES-256-GCM ciphertext + blind-index hash + last4, mirroring `FarmerBankAccount`. |
| Are documents supported? | **Yes** — `BusinessPartnerDocument` with Cloudinary key. |
| What is missing for Flow 05? | Bank **verification** fields; supplier **invoices/payments/ledger/opening balance**; statements; the finance UI. |

### 10.2 What Flow 05 must therefore do

1. **Extend** `business_partner_bank_accounts` with verification columns (additive, nullable, backfilled as `Pending`).
2. **Add** `supplier_invoices`, `supplier_payments`, `party_ledger_entries` — new *financial* tables keyed by `supplier_id`, never new organisation tables.
3. **Consume** Flow 03 for purchases, items and stock receipts — do not copy purchase data into supplier tables.
4. **Reuse** `PartnerProfileLayout` with tabs supplied as props, so the Buyer profile is unchanged.
5. **Not create**: a supplier address table, a supplier contact table, a second bank-account table, a second document table, or a supplier-specific identity form.

---

## 11. Existing frontend implementation analysis

| Need | Existing | Classification |
|---|---|---|
| Supplier directory | `roles/fpc-admin/features/business-partners/pages/SuppliersPage.tsx` + `PartnerListingTable` | **existing, reusable** |
| Supplier profile | `SupplierProfilePage.tsx` → `PartnerProfileLayout` + `commercialTermsCard` | **existing — extend** |
| Supplier create/edit | `SupplierFormPage.tsx`, `PartnerIdentityFields`, `PartnerBankFields`, `commonPartnerSchema` | **existing, reusable** |
| Profile header/chips/initials | inside `PartnerProfileLayout` | **existing, reusable** |
| Tabs: overview, details, documents | `PartnerProfileLayout` tabs | **existing** |
| Tabs: transactions, ledger, bank account, statement | `transactions` is a stub ("No transactions recorded yet"); the other three do not exist | **missing** |
| KPI cards | none (cards are inline `<div>`s) | **missing shared** |
| Purchase history / items | none | **missing** |
| Category chart | none, and **no charting library is installed** | **missing** — dependency decision (OQ-SD-11) |
| Ledger table + running balance | none | **missing shared** |
| Bank verification UI | none | **missing** |
| Payments table | none | **missing** |
| Statement document | `PrintPortal` + `print-document.css` + `useFpcLetterhead`; shareholder receipt/farmer registration are the precedent | **existing shell, new body** |
| Export | none | **missing** `ExportButton` |
| PII reveal | `PartnerRevealModal` | **existing, reusable** |
| API | `businessPartnersApi` suppliers/bank/documents/reveal | **existing — add finance slices** |
| Routing | `roles/fpc-admin/routing/index.tsx` — `suppliers`, `suppliers/new`, `suppliers/:supplierId`, `suppliers/:supplierId/edit` | **existing — add tab routes** |
| Navigation | `Business Operations → Suppliers` | **existing** |

**Concrete extension constraint:** `PartnerProfileLayout`'s `ProfileTab` union is `'overview' | 'details' | 'transactions' | 'documents'`, hard-coded. Adding four tabs must be done through a `tabs` prop (with the current set as default) or the Buyer profile silently changes.

---

## 12. Existing backend implementation analysis

| Need | Existing | Classification |
|---|---|---|
| `BusinessPartner`, roles, `Supplier`, bank accounts, documents | `BusinessPartnerEntities.cs` | **existing, reusable** |
| Supplier CRUD + status + delete | `SuppliersController` → `IBusinessPartnerService` | **existing, reusable** |
| Bank account add/primary/delete/reveal | `BusinessPartnersController` (`BankAccount.Manage`, `Pii.Reveal`) | **existing, reusable** |
| Documents list/upload/delete | `BusinessPartnersController` | **existing, reusable** |
| Partner lookup | `GET /business-partners/lookup` | **existing, reusable** |
| Supplier code sequence | `FpcPartnerSequence` (`SUPPLIER`) | **existing, reusable** |
| Bank verification status/date/verifier | **absent** — no such columns | **missing — schema extension** |
| Supplier invoices | absent (only Flow 03 POs, not yet built) | **missing — depends on F03** |
| Supplier payments (NEFT/RTGS/UTR) | absent | **missing** |
| Supplier ledger / running payable / opening balance | absent | **missing** |
| Statement generation/numbering | absent (numbering pattern exists) | **missing** |
| Overview metrics (open payable, total purchases, last purchase) | absent | **missing** |
| Purchase history / items / category split | absent (F03 owns purchases) | **missing — depends on F03** |
| Mobile validation strictness | `CommonPartnerInputDto.MobileNumber` = `[StringLength(16, MinimumLength=10)]` — **accepts 11 digits** | **existing but wrong for BR-03** |
| GSTIN validation | length only (15) — no checksum | **existing but weak** |
| RLS + tenant filters | `fpc_tenant_isolation_policy`, `IMustHaveTenant` | **existing, reusable** |
| Permissions | `Permissions.Supplier.*`, `BusinessPartner.*`, `BankAccount.Manage`, `Pii.Reveal` | **existing — extend for finance** |
| Error contract / envelopes / audit / idempotency | RFC 7807, `ApiResponse<T>`, `AuditLog`, `IdempotencyRecord` | **existing, reusable** |

---

## 13. Frontend implementation plan

### 13.1 Structure

```
src/features/supplier-finance/
  api/supplierFinanceApi.ts
  components/overview/SupplierOverviewCards.tsx        (StatCardGrid)
  components/overview/SupplierContactWarning.tsx       (InlineValidationBanner)
  components/overview/SupplierLatestPurchaseCard.tsx
  components/overview/SupplierInventoryConnection.tsx
  components/purchases/PurchaseHistoryTable.tsx
  components/purchases/PurchaseItemsTable.tsx
  components/purchases/CategorySplitChart.tsx
  components/purchases/StockReceivedCard.tsx
  components/ledger/SupplierLedgerTab.tsx
  components/bank/SupplierBankTab.tsx
  components/bank/BankVerificationCard.tsx
  components/bank/PaymentHistoryTable.tsx
  components/statement/SupplierStatementTab.tsx
  components/statement/SupplierAccountStatementDocument.tsx
  hooks/useSupplierFinancePeriod.ts
  types/supplierFinance.types.ts

src/shared/components/LedgerSummaryCards.tsx
src/shared/components/LedgerTable.tsx
src/shared/components/PeriodSelector.tsx
src/shared/components/CategorySplitChart.tsx
src/shared/components/PaymentHistoryTable.tsx
src/shared/components/BankVerificationCard.tsx
src/shared/components/ExportButton.tsx
src/shared/components/StatementDocument.tsx
src/shared/components/InlineValidationBanner.tsx

src/shared/api/endpoints/supplierFinance.endpoints.ts

src/roles/fpc-admin/features/business-partners/pages/
  SupplierProfilePage.tsx            (extended: tab routes)
  SupplierLedgerPage.tsx             (or tab-hosted)
  SupplierBankAccountPage.tsx
  SupplierAccountStatementPage.tsx
  SupplierPurchaseHistoryPage.tsx
```

### 13.2 Layout strategy

Extend `PartnerProfileLayout` with an optional `tabs` prop: `{ id, label, badge?, content }[]`, defaulting to the current four tabs. Supplier composition passes `overview | purchases | ledger | bank | statement`; buyer composition is untouched.

### 13.3 State and data

- RTK Query only; one `supplierFinanceApi` with `SupplierFinance` tag; invalidate on invoice/payment/bank changes.
- Period state lives in a `useSupplierFinancePeriod` hook backed by URL search params, so print/download and refresh preserve the applied period (§5.2).
- No `useEffect` beyond URL→form hydration.
- No Redux slice: nothing here is global state.

### 13.4 Routing

```
fpc/suppliers/:supplierId                     overview (existing route)
fpc/suppliers/:supplierId/purchases           purchase history
fpc/suppliers/:supplierId/ledger              ledger
fpc/suppliers/:supplierId/bank-account        bank account & payments
fpc/suppliers/:supplierId/statement           account statement
```
`RoleGuard(['FpcAdmin'])` write; `TsfAdmin` read-only (routes already exist for both roles).

---

## 14. Backend implementation plan

### 14.1 Domain

- **Extend** `BusinessPartnerBankAccount` with `VerificationStatus` (`Pending|Verified|Rejected`), `VerifiedAtUtc`, `VerifiedByUserId`, `VerificationNotes`.
- **New** `SupplierInvoice` — `FpcId`, `SupplierId`, `PurchaseOrderId?`, `InvoiceNumber`, `InvoiceDate`, `DueDate`, `TaxableAmount`, `GstAmount`, `TotalAmount`, `Status`.
- **New** `SupplierPayment` — `FpcId`, `SupplierId`, `SupplierInvoiceId?`, `PaymentNumber`, `PaymentDate`, `Mode` (`Neft`/`Rtgs`/`Cheque`/`Upi`), `BankAccountId`, `BankUtr`, `BeneficiarySnapshot`, `Amount`, `Status`, `Remarks`.
- **New** `SupplierLedgerEntry` — `FpcId`, `SupplierId`, `EntryDate`, `ReferenceType` (`Invoice`/`Payment`/`Opening`/`Adjustment`), `ReferenceId`, `EntryType`, `Particulars`, `DebitAmount`, `CreditAmount`, `RunningBalance`, `PostedAtUtc`, `PostedByUserId`.

### 14.2 Application / infrastructure

- `ISupplierFinanceService` — Queries (overview, purchases, items, category split, ledger, payments, statement), Workflows (post invoice, record payment, verify bank, adjust), Document (statement assembly).
- Reuse `IPartyLedgerService` for posting + running balance; reuse `IDocumentSequenceService` for `PAY-`/`STMT-`.
- **One aggregation source**: overview KPIs, ledger summary and statement totals all read the same ledger/period query. This is the fix for D-01.
- Payment posting requires a `Verified` primary beneficiary (BR-19) and writes: payment row → ledger debit → invoice outstanding update, in one transaction.
- Bank edit resets verification to `Pending` (V-13) without touching posted payments (BR-21).
- Statement number generated per request; whether a statement is persisted as an immutable document is OQ-SD-07.

### 14.3 Cross-cutting
- Permissions: `supplierFinance:view|export|manage`, `bankAccount:verify`.
- `TsfAdmin` read-only; all finance endpoints tenant-scoped.
- CSV export streams the filtered set with a stable column order.

---

## 15. API endpoint specifications

| # | Method & path | Purpose | Reuse |
|---|---|---|---|
| 1 | `GET /api/v1/suppliers/{id}` | Profile | **existing** |
| 2 | `PUT /api/v1/suppliers/{id}` | Edit | **existing** |
| 3 | `PATCH /api/v1/suppliers/{id}/status` | Status | **existing** |
| 4 | `GET /api/v1/suppliers/{id}/overview` | KPI metrics (one period) | new |
| 5 | `GET /api/v1/suppliers/{id}/purchases` | History (`search`, `status`, `from`, `to`, paging) | new (F03 data) |
| 6 | `GET /api/v1/suppliers/{id}/purchases/{purchaseId}/items` | Item table | new |
| 7 | `GET /api/v1/suppliers/{id}/purchases/category-split` | Chart | new |
| 8 | `GET /api/v1/suppliers/{id}/stock-received` | Stock received card | new (F19 receipts) |
| 9 | `GET /api/v1/suppliers/{id}/ledger` | Entries + summary (`from`, `to`, `entryType`, `search`) | new |
| 10 | `GET /api/v1/suppliers/{id}/ledger/export?format=csv` | CSV | new |
| 11 | `GET /api/v1/suppliers/{id}/payments` | Payments to account (`accountId`, period) | new |
| 12 | `POST /api/v1/suppliers/{id}/payments` | Record payment (verified beneficiary only) | new |
| 13 | `POST /api/v1/suppliers/{id}/invoices` | Post invoice | new (OQ-SD-09: manual vs from Flow 03) |
| 14 | `GET /api/v1/suppliers/{id}/bank-accounts` | Accounts (masked) | **existing via business-partners** |
| 15 | `POST /api/v1/suppliers/{id}/bank-accounts/{bankId}/verify` | Verify beneficiary | new |
| 16 | `GET /api/v1/suppliers/{id}/statement?from&to` | Statement payload | new |
| 17 | `GET /api/v1/suppliers/{id}/statement/download?from&to&format=pdf` | File | new |

All new endpoints: `ApiResponse<T>`/`PagedResult<T>`, RFC 7807 errors, `[RequirePermission]`, tenant scope.

---

## 16. Request and response DTO requirements

**SupplierOverviewDto** — `supplierId`, `supplierCode`, `category`, `status`, `paymentTermsDays`, `openPayable`, `totalPurchases`, `lastPurchaseDate`, `lastPurchaseReference`, `lastPurchaseItemCount`, `latestPaymentStatus`, `primaryBankAccount{ maskedNumber, lastFour, isVerified }`, `contactIssue{ hasMobile, message }`, `period{ from, to }`.

**PurchaseHistoryItemDto** — `purchaseId`, `reference`, `date`, `itemCount`, `total`, `paid`, `payable`, `status` (`Paid|PartiallyPaid|Unpaid`), `hasStockReceived`.
**PurchaseItemDto** — `item`, `category`, `quantity`, `unit`, `rate`, `amount`, `stockStatus`.
**CategorySplitDto** — `total`, `categories[]{ category, amount, percentage }`.
**SupplierLedgerDto** — `openingBalance`, `openingAsOf`, `creditsTotal`, `invoiceCount`, `debitsTotal`, `paymentCount`, `closingPayable`, `closingAsOf`, `balanceSide`, `entries[]{ postingDate, reference, particulars, debit, credit, runningBalance, entryType }`, `postedEntryCount`.
**SupplierPaymentDto** — `paymentNumber`, `paymentDate`, `invoiceNumber`, `mode`, `bankUtr`, `amount`, `status`, `bankAccountLastFour`.
**BankAccountDto (extended)** — existing fields + `verificationStatus`, `verifiedAtUtc`, `verifiedBy`, `verificationNotes`, `isPrimary`.
**AccountStatementDto** — `statementNumber`, `issuedDate`, `period{ from, to }`, `fpc` (letterhead), `supplier` (snapshot), `openingBalance`, `rows[]`, `totals{ payments, invoices, closingPayable }`, `outstandingInvoice{ number, dueDate, status, mode, beneficiaryLastFour, netPayable }`, `currency`.

Validation attributes mirror §7; all DTOs are read-only except the existing supplier update and the new payment/invoice requests.

---

## 17. Database tables and relationships

### 17.1 Reused (no change)

`business_partners`, `business_partner_roles`, `suppliers`, `business_partner_bank_accounts`, `business_partner_documents`, `fpcs`, `fpc_partner_sequences`, `audit_logs`, `idempotency_records`, plus Flow 03's `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `goods_receipt_lines`, `inventory_stock_balances`, `inventory_stock_ledger`.

### 17.2 Extended (additive migration)

`business_partner_bank_accounts` + `verification_status` (string enum, default `Pending`), `verified_at_utc`, `verified_by_user_id`, `verification_notes`. No data loss; existing rows backfill as `Pending`.

### 17.3 New tables

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `supplier_invoices` | `id, fpc_id, supplier_id, purchase_order_id?, invoice_number, invoice_date, due_date, taxable_amount, gst_amount, total_amount, status` + audit | UQ `(fpc_id, supplier_id, invoice_number)`; IX `(fpc_id, supplier_id, invoice_date)`, `(due_date, status)`; FK supplier Restrict |
| `supplier_payments` | `id, fpc_id, supplier_id, supplier_invoice_id?, payment_number, payment_date, mode, bank_account_id, bank_utr, beneficiary_snapshot, amount, status, remarks` + audit | UQ `(fpc_id, payment_number)`; IX `(fpc_id, supplier_id, payment_date)`, `(bank_account_id)`; CHECK `amount > 0` |
| `party_ledger_entries` | `id, fpc_id, supplier_id, entry_date, reference_type, reference_id, entry_type, particulars, debit_amount, credit_amount, running_balance, posted_at_utc, posted_by_user_id` | UQ `(reference_type, reference_id, entry_type)` (idempotent posting); IX `(fpc_id, supplier_id, entry_date)`; CHECK `debit_amount >= 0 AND credit_amount >= 0 AND NOT (debit_amount > 0 AND credit_amount > 0)` |

### 17.4 Relationships

```
business_partners 1─1 suppliers 1─n supplier_invoices 1─n supplier_payments
business_partners 1─n business_partner_bank_accounts 1─n supplier_payments
suppliers 1─n party_ledger_entries
supplier_invoices ──1 purchase_orders (optional link, F03)
party_ledger_entries (Invoice|Payment|Opening|Adjustment) ──▶ reference row
```

### 17.5 Integrity invariants

1. `Σ credits − Σ debits + opening = closing` for every supplier and period.
2. `party_ledger_entries` has exactly one entry per invoice and one per payment (unique reference key).
3. `invoice.outstanding = total − Σ applied payments ≥ 0`.
4. One primary bank account per partner; payments only reference a `Verified` account at the time of posting.
5. Historical payments keep their `beneficiary_snapshot` even after the bank account changes.

---

## 18. Authentication, authorization and tenant isolation

| Action | Permission | Roles | Notes |
|---|---|---|---|
| View supplier profile / overview | `Supplier.View` | FpcAdmin; TsfAdmin read-only | existing |
| View purchases / ledger / payments / statement | `supplierFinance:view` (new) | FpcAdmin; TsfAdmin read-only | tenant-scoped |
| Export ledger / history | `supplierFinance:export` | FpcAdmin | audit the export |
| Record invoice / payment | `supplierFinance:manage` | FpcAdmin | verified beneficiary required |
| Verify bank beneficiary | `bankAccount:verify` | FpcAdmin | records verifier identity |
| Edit supplier / bank details | `Supplier.Update`, `BankAccount.Manage` | FpcAdmin | existing |
| Reveal mobile / account number | `Pii.Reveal` | FpcAdmin | reason required, audited |

Invariants: no cross-tenant supplier finance; `TsfAdmin` cannot post or verify; every reveal and export is audited; RLS applies to all three new tables; permissions seeded in `Permissions.cs`, `DbInitializer`, `AuthHelpers`, `AuthService.Workflows`.

---

## 19. Dependencies on other features

| Dependency | Type | State | Blocks |
|---|---|---|---|
| Business Partner / Supplier master | prerequisite | **exists** | F23–F27 |
| Partner bank accounts + documents + reveal | prerequisite | **exists** | F26 |
| Flow 03 purchase orders + receipts + input stock | **hard dependency** | planned | F24, F25 |
| Money/GST engine + document sequences (Flow 01) | prerequisite | planned | F25, F27 |
| Ledger writer (`IPartyLedgerService`, Flow 01) | shared | planned | F25, F27 |
| Print/document shell | prerequisite | exists | F27 |
| Flow 01/02/04 | independent | planned | — |
| Future buyer receivables | consumer of this pattern | — | mirrors the payable ledger |

```
BusinessPartner/Supplier (exists)
        │
        ├── BankAccount + Documents (exists) + verification (new)
        │
Flow 03 ── purchases ── receipts ── stock
        │
        ▼
 Flow 05: invoices ─▶ ledger (credit) ◀─ payments (debit) ─▶ bank UTR
        │                                   │
        └────────▶ overview KPIs ◀──────────┘
        └────────▶ purchase history / items / category split
        └────────▶ account statement (+ outstanding invoice)
```

**Sequence:** Flow 05 is last because it aggregates Flow 03 and reuses Flow 01's ledger/sequence primitives. Building it first would force placeholder purchases and a second ledger.

---

## 20. Error and edge-case handling

| # | Case | Expected behaviour |
|---|---|---|
| E-01 | Supplier not found / foreign tenant | 404 panel with back link (existing pattern) |
| E-02 | No purchases yet | empty history + category chart hidden, not zero bars |
| E-03 | No ledger entries in period | opening/closing rows only; `0 posted entries` |
| E-04 | Start date > end date | inline error; `Apply period` disabled |
| E-05 | Period outside any data | zero totals, clear "no activity" message |
| E-06 | Two bank accounts, none primary | cannot happen (enforced); if legacy data, block payments and prompt |
| E-07 | Bank account changed during an open payment | payment keeps its beneficiary snapshot (BR-21) |
| E-08 | Payment posted to an unverified account | 422 with a verification link |
| E-09 | Payment exceeds invoice outstanding | 422 (or allow advance only if OQ-SD-05 approves) |
| E-10 | Duplicate payment submission | idempotency key; one payment + one ledger debit |
| E-11 | Invoice number duplicate for the supplier | 409 |
| E-12 | Statement download fails | error toast; period preserved |
| E-13 | Export with no rows | disabled export, not an empty file |
| E-14 | Mobile missing | persistent warning banner (BR-03), edit CTA |
| E-15 | Landline entered as mobile | rejected (V-04) — currently possible in the backend |
| E-16 | Very long ledger | server pagination; running balance remains continuous (computed server-side, not per page) |
| E-17 | Currency/rounding drift | `numeric(18,2)`; round each posting before summing |
| E-18 | Supplier is both buyer and supplier | one identity; roles badge shows both; no duplicated finance |

---

## 21. Loading, empty, success and failure states

| Surface | Loading | Empty | Success | Failure |
|---|---|---|---|---|
| Overview | KPI skeletons | metrics 0 with "no purchases yet" | — | banner + retry |
| Purchase history | table skeleton | "No purchases recorded" | — | alert + retry |
| Category chart | skeleton bars | hidden | — | replace with totals table |
| Ledger | summary + table skeleton | opening/closing only | — | alert + retry; period preserved |
| Bank account | card skeleton | "No verified bank account" + add CTA | verify/payment toast | field errors + banner |
| Payments | table skeleton | "No payments to this account" | — | alert + retry |
| Statement | document skeleton | "No activity in this period" | print/download enabled | error toast, period kept |
| Bank edit | button loading | — | toast + verification resets | field errors |

---

## 22. Testing strategy

| Layer | Cases |
|---|---|
| Unit (FE) | KPI formatting, category split percentages, running balance render, period validation, mask formatting |
| Component (FE) | `LedgerTable` footer/running balance, `LedgerSummaryCards`, `PeriodSelector`, `CategorySplitChart`, `BankVerificationCard`, `PaymentHistoryTable`, `StatementDocument` |
| Integration (FE, MSW) | overview → purchases → items → ledger → bank → statement navigation; apply period; export; print |
| Unit (BE) | ledger posting direction, running balance, outstanding invoice, statement totals, statement numbering |
| Integration (BE) | invoice posts credit; payment posts debit; closing reconciles; payment to unverified account rejected; bank edit resets verification and preserves payment snapshots |
| Persistence | additive migration keeps existing suppliers/bank rows; backfilled `Pending`; unique invoice/payment numbers |
| Business Partner relationship | buyer+supplier on one partner shows one identity, shared bank account, both roles |
| Duplicate validation | duplicate supplier (same GSTIN/PAN in an FPC), duplicate invoice number, duplicate payment submit |
| Authorization | `supplierFinance:*` enforced; `TsfAdmin` cannot post; reveal requires permission + reason |
| Tenant isolation | cross-tenant supplier, ledger, payment, statement ⇒ 404; RLS verified on the three new tables |
| Regression | Buyers directory/profile/form, supplier create/edit, bank CRUD, documents, reveal |
| Data-consistency regression | overview KPIs, ledger summary and statement totals must agree for the same period (guards D-01) |

Commands: `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`.

---

## 23. File-by-file proposed changes

### 23.1 New — frontend
`src/shared/components/{LedgerSummaryCards,LedgerTable,PeriodSelector,CategorySplitChart,PaymentHistoryTable,BankVerificationCard,ExportButton,StatementDocument,InlineValidationBanner}.tsx` · `src/shared/api/endpoints/supplierFinance.endpoints.ts` · `src/features/supplier-finance/**` (§13.1) · `src/roles/fpc-admin/features/business-partners/pages/{SupplierPurchaseHistoryPage,SupplierLedgerPage,SupplierBankAccountPage,SupplierAccountStatementPage}.tsx`.

### 23.2 Edited — frontend (additive)
`src/shared/components/index.ts` · `src/features/business-partners/components/PartnerProfileLayout.tsx` (**optional `tabs` prop**, default unchanged) · `SupplierProfilePage.tsx` (compose supplier tabs) · `src/shared/api/endpoints/index.ts` · `src/app/api/tagTypes.ts` (`SupplierFinance`) · `roles/fpc-admin/routing/index.tsx` (4 tab routes) · `navigation.config.ts` (no change expected).

### 23.3 New — backend
`Fpc.Domain/Entities/SupplierFinanceEntities.cs` (+ enums `SupplierInvoiceStatus`, `SupplierPaymentMode`, `SupplierPaymentStatus`, `BankAccountVerificationStatus`, `SupplierLedgerEntryType`) · `Fpc.Application/Features/SupplierFinance/ISupplierFinanceService.cs` + DTOs · `Fpc.Infrastructure/Features/SupplierFinance/SupplierFinanceService{,.Queries,.Workflows,.Document}.cs` · `Configurations/SupplierFinanceConfigurations.cs` · migration `AddSupplierFinanceAndBankVerification` · `Fpc.Api/Controllers/V1/SupplierFinanceController.cs` · tests.

### 23.4 Edited — backend (additive)
`BusinessPartnerEntities.cs` (4 verification columns on `BusinessPartnerBankAccount`) · `BusinessPartnerConfigurations.cs` · `CommonPartnerInputDto` (mobile regex — **behavioural fix**, V-04) · `IFpcDbContext` + `FpcDbContext` · `Permissions.cs` / `DbInitializer` / `AuthHelpers` / `AuthService.Workflows` · `ServiceCollectionExtensions`.

No destructive change; the only behaviour change to existing code is stricter mobile validation, which is required by BR-03 and must be called out in the release notes.

---

## 24. Phased implementation sequence

| Phase | Scope | Exit criteria |
|---|---|---|
| P0 | Decisions OQ-SD-01…OQ-SD-14; confirm Flow 03 schema exists | decisions recorded |
| P1 | Shared components: `LedgerSummaryCards`, `LedgerTable`, `PeriodSelector`, `ExportButton`, `InlineValidationBanner` | component tests |
| P2 | Migration: 3 new tables + 4 verification columns + RLS + permissions | migration applies; RLS verified; existing rows intact |
| P3 | `SupplierFinanceService` posting: invoices, payments, ledger, running balance | ledger reconciles to the reference figures exactly |
| P4 | Overview + purchase history + items + category split (reads F03) | KPIs equal ledger aggregates for the same period |
| P5 | Ledger tab + CSV export | running balance continuous; footer totals correct |
| P6 | Bank tab: verification UI + payments + UTR | payment blocked on unverified account; snapshots preserved |
| P7 | Statement tab: period, document, print/download, outstanding invoice | totals match ledger; period preserved |
| P8 | Contact validation fix + warning banner (mobile/landline) | 11-digit landline rejected as mobile |
| P9 | Finance permissions, audit, navigation, tab routing | 403/404 verified |
| P10 | Regression (buyers, supplier CRUD, bank, documents) + print verification | checklist complete |

---

## 25. Acceptance criteria

**Supplier profile** — [ ] Supplier overview · [ ] Edit supplier details · [ ] Contact validation · [ ] GSTIN validation · [ ] Payment terms · [ ] Supplier status
**Procurement** — [ ] Purchase history · [ ] Purchase-item details · [ ] Category-wise purchase chart · [ ] Stock received navigation · [ ] Purchase export · [ ] Purchase reference tracking
**Financial ledger** — [ ] Opening balance · [ ] Invoice credits · [ ] Payment debits · [ ] Running balance · [ ] Outstanding payable · [ ] Partial payment tracking · [ ] Ledger CSV export
**Bank account** — [ ] Primary bank account · [ ] Account masking · [ ] Bank verification · [ ] Edit bank details · [ ] Payment history · [ ] Bank UTR tracking
**Account statement** — [ ] Custom statement period · [ ] Opening balance · [ ] Invoice/payment entries · [ ] Running balance · [ ] Outstanding invoice · [ ] Print statement · [ ] Download statement

**Added by this analysis**
- [ ] Overview KPIs, ledger summary and statement totals reconcile for the same period (D-01)
- [ ] The overview shows the same primary bank account as the banking and statement tabs (D-02)
- [ ] A landline can never be stored as a 10-digit mobile (D-03)
- [ ] Procurement, invoices, stock receipts and payments are separately defined datasets (D-04)
- [ ] Opening/closing rows are excluded from posted-entry counts (D-05)
- [ ] Invoice carries the originating purchase reference (D-07)
- [ ] No new supplier organisation, address, contact, bank-account or document table was created
- [ ] `PartnerProfileLayout` changes are additive — the Buyer profile is unchanged
- [ ] Historical payments retain their own beneficiary snapshot after a bank change
- [ ] Every finance endpoint is tenant-scoped and permission-gated

---

## 26. Open questions requiring clarification

| ID | Question | Default if unanswered | Affects |
|---|---|---|---|
| OQ-SD-01 | **Which dataset is authoritative** — the ₹45,000 single-purchase view or the ₹1,56,564 / ₹18,750 ledger view? | Ledger is authoritative; overview derives from it for a stated period | F23–F27 |
| OQ-SD-02 | What is the default **reporting period** for KPIs — FY, current month, or last 12 months? | Current FY | F23, F24 |
| OQ-SD-03 | Are **invoices** posted manually (finance) or generated from Flow 03's purchase orders/receipts? | Generated from a received purchase; manual entry only as an exception | F24, F25 |
| OQ-SD-04 | Purchase numbering: the screens show `PUR-IN-2026-0009` while Flow 03 plans `PO-2026-0005`. One scheme or two? | One scheme, `PUR-IN-<FY>-####` for received procurements | F24, F25 |
| OQ-SD-05 | Can a payment exceed the invoice outstanding (advance/on-account)? | No; reject | F25, F26 |
| OQ-SD-06 | When bank details change, does verification reset to `Pending` and block payments? | Yes | F26 |
| OQ-SD-07 | Must a generated statement be **persisted and immutable** (its number already encodes the period end), or regenerated on demand? | Regenerated; number deterministic per period | F27 |
| OQ-SD-08 | Is **GSTIN checksum** validation required, or length/regex only (current state)? | Checksum + regex | F23, V-02 |
| OQ-SD-09 | Is manual **payment recording** in scope, or only viewing recorded payments? | Recording in scope (document §2.3 requires it) | F26 |
| OQ-SD-10 | Where does `Record purchase` go — Flow 03's purchase entry with the supplier prefilled? | Yes, F03 entry | F24 |
| OQ-SD-11 | The category chart needs a chart library; none is installed. Approve a dependency or build with CSS bars? | CSS/SVG bars, no dependency | F24 |
| OQ-SD-12 | Is the **Transactions** tab (currently a stub) required, and does it differ from the ledger? | Merge into the ledger; remove the stub | F23 |
| OQ-SD-13 | Should the overview show `Payment & procurement` *and* the four KPI cards (they duplicate)? | One only | F23 |
| OQ-SD-14 | TSF-admin access: read-only across FPCs for supplier finance, or hidden? | Read-only (matches existing `AllowCrossTenant` reads) | F23–F27 |
| OQ-SD-15 | Opening balance: a ledger entry at FY start, a supplier field, or an import? | Ledger entry `Opening` per FY | F25 |
| OQ-SD-16 | Statement footer/terms and FPC branding (the document shows two different company names) | Letterhead from `Fpc` | F27 |
