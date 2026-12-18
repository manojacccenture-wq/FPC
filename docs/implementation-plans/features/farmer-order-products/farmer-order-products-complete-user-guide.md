# Farmer Order Products (Flow 04) — Complete UI User Guide & End-to-End Technical Documentation

**Document Version:** 1.0 (As-Built Verification & User Guide)  
**Verified Against Repositories:**
- **Frontend:** `D:\Manoj_Space\projects\FPC`
- **Backend:** `D:\Manoj_Space\projects\FPC Backend`
- **Database:** PostgreSQL local database `fpc_management_dev` (`20261218083126_AddFarmerPurchases`)

**Verification Date:** `2026-12-18`  
**Primary Application URL:** `http://localhost:5173/fpc/procurement/farmer-orders`

---

## Table of Contents

- [1. Overview & How to Read This Guide](#1-overview--how-to-read-this-guide)
- [2. Business Purpose & Key Capabilities](#2-business-purpose--key-capabilities)
- [3. Roles, Permissions & Access Control](#3-roles-permissions--access-control)
- [4. Navigation, Routes & Screen Directory](#4-navigation-routes--screen-directory)
- [5. Prerequisites & Operational Setup Checklist](#5-prerequisites--operational-setup-checklist)
- [6. Non-Technical Guide: Managing Prices, Approvals & Store Batches](#6-non-technical-guide-managing-prices-approvals--store-batches)
- [7. Non-Technical Guide: Issuing Products to a Farmer (Catalogue to Receipt)](#7-non-technical-guide-issuing-products-to-a-farmer-catalogue-to-receipt)
- [8. Non-Technical Guide: History, 24-Hour Cancellations, Partial Returns & Refunds](#8-non-technical-guide-history-24-hour-cancellations-partial-returns--refunds)
- [9. Complete Field-by-Field & Control Reference](#9-complete-field-by-field--control-reference)
- [10. GST-Inclusive Pricing & Tax Extraction Rules](#10-gst-inclusive-pricing--tax-extraction-rules)
- [11. Store Batch Stock & FEFO Allocation Rules](#11-store-batch-stock--fefo-allocation-rules)
- [12. Payment Methods, Farmer Wallet & Ledger Impact](#12-payment-methods-farmer-wallet--ledger-impact)
- [13. Cancellation, Inspection & Reversal Rules](#13-cancellation-inspection--reversal-rules)
- [14. Business Rules Verification Classification](#14-business-rules-verification-classification)
- [15. Frontend Architecture (React, Redux Toolkit & RTK Query)](#15-frontend-architecture-react-redux-toolkit--rtk-query)
- [16. Shared UI Component Reuse](#16-shared-ui-component-reuse)
- [17. Backend Architecture (.NET 10, Clean Layers & Services)](#17-backend-architecture-net-10-clean-layers--services)
- [18. Concurrency Control, Idempotency & Number Sequences](#18-concurrency-control-idempotency--number-sequences)
- [19. Goods Receipt & Cross-Feature Integration](#19-goods-receipt--cross-feature-integration)
- [20. PostgreSQL Schema, Constraints, Indexes & RLS Policies](#20-postgresql-schema-constraints-indexes--rls-policies)
- [21. Complete End-to-End Lifecycle Diagram](#21-complete-end-to-end-lifecycle-diagram)
- [22. REST API Reference](#22-rest-api-reference)
- [23. UI-to-Database Data Mapping Matrix](#23-ui-to-database-data-mapping-matrix)
- [24. Security, Privacy & Audit Trail Guarantees](#24-security-privacy--audit-trail-guarantees)
- [25. Automated Tests & Live Runtime Verification Results](#25-automated-tests--live-runtime-verification-results)
- [26. Known Limitations, Pending Business Decisions & Troubleshooting](#26-known-limitations-pending-business-decisions--troubleshooting)
- [27. Glossary](#27-glossary)

---

## 1. Overview & How to Read This Guide

**Farmer Order Products (Flow 04)** is the FPC-to-Farmer agricultural input issue module (`FarmerPurchases` on the backend, `farmer-purchases` on the frontend). It allows an **FPC Administrator** (`FpcAdmin`) to sell/issue stocked farming inputs (seeds, fertilisers, pesticides, equipment, tools, and other farming inputs) from a specific FPC store to an approved farmer against **Farmer Wallet**, **Cash**, or **UPI**, while **Platform Administrators** (`TsfAdmin`) have strictly read-only visibility across all screens.

### Who Should Read What
- **Non-Technical Users (FPC Staff / Admins / Reviewers):** Start with **Sections 2–14** and **Sections 26–27** for plain-language operational workflows, screen guides, and troubleshooting.
- **Technical Users (Frontend, Backend & Database Engineers):** Focus on **Sections 3–4** and **Sections 14–26** for exact routes, RTK Query cache/state flows, C# service logic, SQL constraints, advisory locks, PostgreSQL RLS policies, and API contracts.

---

## 2. Business Purpose & Key Capabilities

Flow 04 connects **Supplier Procurement (Flow 03)** inward store inventory with **Farmer Finance (Flow 01 Wallet)** and store-level batch traceability:

1. **GST-Inclusive Farmer Selling Price Control:** FPC Admins configure product-level FPC default prices or store-specific overrides (`Manual` fixed inclusive price or `Benchmark Cost + Margin %`), never exposing supplier purchase rates or supplier identities in farmer-facing endpoints or UI cards.
2. **Product Visibility Approval Governance:** Products with active supplier links are visible to farmers unless explicitly **Rejected** or **Revoked**; products without an active supplier link (e.g., manual opening stock batches) remain hidden until explicitly **Approved** by an FPC Admin, with an immutable approval history audit log.
3. **Store-Wise Batch Tracking & FEFO Issue:** Every store batch (`store_input_batches`) is tracked by expiry date, received/issued/returned quantities, and immutable movement ledger (`store_input_batch_ledger`). Orders automatically allocate stock **First-Expired, First-Out (FEFO)**.
4. **Live Server-Verified Quote:** Before submitting an order, the Review screen computes a real-time quote (`POST /api/v1/farmer-purchases/quote`) verifying farmer eligibility, store active status, product approval, GST-inclusive pricing, FEFO batch splits, inclusive GST extraction (`CGST/SGST` vs `IGST`), and farmer wallet balance (`postedBalance - activeHolds`).
5. **Single-Step Atomic Issue & Official Receipt (`FI` / `FIR`):** Submitting immediately creates the transaction (`FI-<FY>-<seq>`), issues the official `FARMER ISSUE RECEIPT` (`FIR-<FY>-<seq>`), deducts store batches and shared `InventoryStockBalances`, records `FarmerPayment`, and debits the farmer's `party_ledger_entries` wallet (when `FarmerWallet` is selected).
6. **24-Hour Reversal & Refund Settlement (`RV`):** Full or partial cancellations/returns are allowed within 24 hours of issue, producing a separate `FARMER ISSUE REVERSAL VOUCHER` (`RV-<FY>-<seq>`), restoring non-expired saleable units to store batches and `InventoryStockBalances`, immediately crediting the wallet (if paid by wallet), or tracking Cash/UPI refunds through `PendingRefund` → `RefundCompleted`.

---

## 3. Roles, Permissions & Access Control

### 3.1 Backend Permission Constants
Defined in `Fpc.Application/Common/Security/Permissions.cs` (`Permissions.FarmerSale`):

| Permission Key | Description | `FpcAdmin` (`FPC Administrator`) | `TsfAdmin` (`Platform Administrator`) | Other Roles (Accountant, CEO, BoD, Field Officer, Farmer Shareholder) |
| :--- | :--- | :---: | :---: | :---: |
| `farmer_sale:view` | View catalogue, purchase history, issue receipts, reversal vouchers, pricing configs, approval queue, approval history, and store batches | Allowed | Allowed (Read-Only) | Denied |
| `farmer_sale:create` | Fetch live quote (`POST /quote`), issue farmer purchase (`POST /`), and add manual store batch intake (`POST /store-batches`) | Allowed | Denied (`403`) | Denied |
| `farmer_sale:cancel` | Cancel / partially return purchase within 24h (`POST /{id}/cancel`) and confirm Cash/UPI refund (`POST /reversals/{reversalId}/confirm-refund`) | Allowed | Denied (`403`) | Denied |
| `farmer_sale:manage_pricing` | Configure or update FPC-default or store-specific GST-inclusive selling prices (`PUT /products/{productId}/price`) | Allowed | Denied (`403`) | Denied |
| `farmer_sale:approve_product` | Approve, Reject, or Revoke farmer visibility on an input product (`POST /products/{productId}/approval`) | Allowed | Denied (`403`) | Denied |

**Verified in live PostgreSQL `roles` table (`2026-12-18`):**
- `FPC Administrator` has all 5 permissions (`view`, `create`, `cancel`, `manage_pricing`, `approve_product` = `true`).
- `Platform Administrator` has `farmer_sale:view = true` and `false` for the 4 mutation permissions.
- `Accountant`, `Board of Directors Member`, `Chief Executive Officer`, `Farmer Shareholder`, and `Field Officer` have `false` for all 5 permissions.
- Backend `FarmerPurchaseService` also calls `EnsureFpcAdmin()` in every mutation method (`CreatePurchaseAsync`, `CancelPurchaseAsync`, `ConfirmRefundAsync`, `UpsertProductPriceAsync`, `UpdateProductApprovalAsync`, `AddStoreBatchAsync`), enforcing role protection even at service layer.

---

## 4. Navigation, Routes & Screen Directory

### 4.1 Sidebar Location
In `src/shared/layout/navigation.config.ts` (under `FpcAdmin` → `Business Operations` collapsible group):
- **Menu Item:** `Farmer Order Products` (`id: 'fpc-farmer-orders'`)
- **Primary Path:** `/fpc/procurement/farmer-orders`
- **Active Path Highlights:** Also stays highlighted on `/fpc/procurement/farmer-orders/review`, `/fpc/procurement/farmer-orders/history`, `/fpc/procurement/farmer-orders/manage`, and `/fpc/procurement/farmer-orders/reversals/*`.

### 4.2 Complete Route Table (`src/roles/fpc-admin/routing/index.tsx`)

| Screen | Route | Component | Required Permission | Fallback Redirect |
| :--- | :--- | :--- | :--- | :--- |
| **1. Farmer Product Catalogue & Cart (and Recent Purchases Tab)** | `/fpc/procurement/farmer-orders` | `FarmerCataloguePage.tsx` | `farmer_sale:view` | `/fpc/dashboard` |
| **2. Review Issue & Payment** | `/fpc/procurement/farmer-orders/review` | `FarmerPurchaseReviewPage.tsx` | `farmer_sale:create` | `/fpc/procurement/farmer-orders` |
| **3. Farmer Issue Receipt & Reversal Controls** | `/fpc/procurement/farmer-orders/:id/confirmation` | `FarmerPurchaseConfirmationPage.tsx` | `farmer_sale:view` | `/fpc/dashboard` |
| **4. Farmer Purchase History** | `/fpc/procurement/farmer-orders/history` | `FarmerPurchaseHistoryPage.tsx` | `farmer_sale:view` | `/fpc/dashboard` |
| **5. Pricing, Product Approvals & Store Batches** | `/fpc/procurement/farmer-orders/manage` | `FarmerPricingAndApprovalsPage.tsx` | `farmer_sale:view` | `/fpc/dashboard` |
| **6. Reversal Voucher & Inspection Breakdown** | `/fpc/procurement/farmer-orders/reversals/:reversalId` | `FarmerReversalVoucherPage.tsx` | `farmer_sale:view` | `/fpc/dashboard` |

> **Read-Only UI Behavior:** When a user without `farmer_sale:create` (such as `TsfAdmin`) visits `/fpc/procurement/farmer-orders`, an informational alert (`"You have read-only access. Only FPC Admin can issue farmer purchases, configure pricing, or approve products."`) is displayed, product `+ Add` / quantity stepper buttons are disabled, and the cart sidebar is hidden. Similarly, mutation buttons (`+ Configure Selling Price`, `Update Price`, `Approval`, `+ Add Store Batch Intake`, `Cancel / Return`, `Confirm Refund`) are hidden for non-authorized roles.

---

## 5. Prerequisites & Operational Setup Checklist

Before an FPC Admin can successfully see products in the **Farmer Product Catalogue** and issue an order, the following records must exist for the active FPC tenant:

1. **Approved & Active Farmer (`farmers`):**
   - Registration `status = 'Approved'` and `is_active = true` (`GET /api/v1/procurement/eligible-farmers`).
   - If using **Farmer Wallet**, the farmer must have sufficient posted balance minus active wallet holds (`posted - activeHolds >= grandTotalAmount`).
2. **Active Issuing Store (`stores`):**
   - `status = 'Active'` and not soft-deleted (`GET /api/v1/stores`).
3. **Active Input Product (`input_products`):**
   - Created in Supplier Procurement (`Input Catalogue`) linked to a valid Global `commodity_id`.
   - Must NOT be `Rejected` or `Revoked` for farmer sale.
   - If the product has **no active supplier link** (`input_product_suppliers`), its `farmer_approval_status` MUST be `Approved`.
4. **Store Batch Stock (`store_input_batches` & `inventory_stock_balances`):**
   - Product must have at least one active, non-expired batch (`remaining_quantity > 0`, `expiry_date IS NULL OR expiry_date >= indian_today`) in an active store **and** positive net available stock (`on_hand_quantity - reserved_quantity > 0`) in `inventory_stock_balances` (`StockDomain.Input`, matching normalized `unit`).
   - Stock enters `store_input_batches` either automatically upon Supplier Purchase Order **Goods Receipt confirmation** (`GoodsReceiptService`) or manually via **Pricing & Approvals → Store Input Batches → `+ Add Store Batch Intake`**.
5. **Active GST-Inclusive Selling Price (`input_product_farmer_prices`):**
   - Configured in **Pricing & Approvals → Store-wise Selling Prices**.
   - If the user has not selected a store in the Catalogue filter (`All stores / FPC default price`), the product must have an **FPC-default price** (`store_id IS NULL`) active on `today`. Once a specific store is selected, either a store-specific override or FPC default suffices.
6. **Optional — Commodity GST Configuration (`commodity_tax_rates`):**
   - Configured by TSF Admin. If missing/expired for the product's `commodity_id`, orders are **still allowed** at **0% GST** with an amber warning banner (`"One or more products do not have active GST configuration..."`).

---

## 6. Non-Technical Guide: Managing Prices, Approvals & Store Batches

Navigate to **Business Operations → Farmer Order Products** and click **`Pricing & Approvals`** in the top-right header (opens `/fpc/procurement/farmer-orders/manage`). This workspace has **3 tabs**.

### 6.1 Tab 1: Store-wise Selling Prices
Use this tab to set what farmers pay per unit (**always GST-inclusive**).

1. **Search / Filter existing prices:** Enter product name or SKU in **Search products**, or filter by **Price scope** (`All scopes`, or a specific store).
2. **Create a new price:** Click **`+ Configure Selling Price`**.
3. **Update an existing price:** Click **`Update Price`** on any row (the Product selector is locked to that row's product; you can switch scope or pricing method).
4. In the modal:
   - **Product** *(required when creating)*: Pick any active Input Product.
   - **Price scope**: Choose **`FPC default (all stores)`** or select a **specific active Store** to create a store-level override.
   - **Pricing method**:
     - **`Manual Fixed Price`**: Enter **GST-inclusive selling price** (e.g., `118.00`).
     - **`Margin %`**: Enter **Confirmed benchmark cost** (FPC internal cost), **Margin %** (`0.01` to `1000`), and optional **Cost basis source** note. System calculates `benchmark * (1 + margin / 100)`.
   - **Effective from**: Optional date (`YYYY-MM-DD`; defaults to today in IST).
   - **Remarks**: Optional notes (up to 500 chars).
5. Click **`Save Price`**. Any previous active price for the same product + scope is automatically retired (`is_active = false`), and the new price takes effect immediately.

### 6.2 Tab 2: Product Approvals
Use this tab to control whether an Input Product can appear in the Farmer Product Catalogue.

- **Approval visibility rules:**
  - Products with an **Active Supplier Link** are visible even if status is `Pending` or `Approved`, unless **Rejected** or **Revoked**.
  - Products **without an Active Supplier Link** require status **`Approved`** (plus eligible store batch stock > 0) before appearing in the Farmer Catalogue.
- **Filter:** Use **Search products** and **Approval status** pills (`All`, `Pending`, `Approved`, `Rejected`, `Revoked`).
- **Approve / Reject / Revoke:**
  1. Click **`Approval`** on the product row.
  2. Choose **`Approve`**, **`Reject`**, or **`Revoke`**.
  3. Enter **Reason** *(mandatory for Reject or Revoke; optional for Approve, up to 500 chars)*.
  4. Click **`Update Approval`**.
- **Audit History:** Click **`History`** on any row to view every `From Status → To Status` transition, user name, date, and reason.

### 6.3 Tab 3: Store Input Batches
Use this tab to inspect store batch stock and add opening/manual batches (for example, stock on hand that was not received through a Supplier Goods Receipt).

1. **Filter batches:** Select **Store** (`All stores` or a specific store) and optionally check **Include expired batches**.
2. Notice the informational banner: *"Non-batch legacy store stock backfill remains pending owner approval. New stock enters store batches through goods receipt or manual batch intake."*
3. **Add a manual batch:** Click **`+ Add Store Batch Intake`**.
   - Select **Store** *(required)* and **Product** *(required)*.
   - Enter **Batch number** *(required, max 80 chars, unique per store + product + unit + expiry)*.
   - Optionally select **Expiry date**.
   - Enter **Quantity** *(> 0)*.
   - Click **`Record Batch`**. This creates both the store batch and posts inward stock into shared store inventory balances.

---

## 7. Non-Technical Guide: Issuing Products to a Farmer (Catalogue to Receipt)

### 7.1 Step 1 — Browse Catalogue & Build Cart (`/fpc/procurement/farmer-orders`)
1. Stay on the **`Farmer Product Catalogue & Cart`** tab.
2. *(Optional)* Choose a specific store under **Issuing store (price & stock scope)**:
   - Leaving it on **`All stores / FPC default price`** displays FPC-default prices and combined eligible stock across all active stores.
   - Selecting a store displays store-specific price overrides (if any, else FPC default) and that store's eligible non-expired batch stock.
3. Filter by **Search** (product name or SKU) or **Category pills** (`All`, `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `Farming inputs`).
4. Each product card shows: Category badge, available stock in normalized unit, product name & pack description, earliest FEFO batch number & expiry date *(no supplier name is shown)*, GST-inclusive price per unit, and GST % chip.
5. Click **`+ Add`** or use the **Quantity Stepper** (`-` / `+`) to adjust whole-number quantities (automatically capped at available integer stock).
6. Review **Your Order Cart** on the right (persists across page refreshes for your active FPC + user session) and click **`Review Purchase Order`** / checkout button when ready.

### 7.2 Step 2 — Review Details, Live Quote & Payment (`/fpc/procurement/farmer-orders/review`)
1. **1. Issue details:**
   - Select **Farmer** *(only Approved & Active farmers appear)*.
   - Select **Issuing store** *(if you chose a store on the catalogue page, it pre-fills; if not, select it here)*. Once selected, a **Store Summary Card** shows store code, address, manager, and contact phone.
2. **2. Products & FEFO batch allocation:**
   - Automatically fetches a live server quote (`Calculating quote...`).
   - Each row displays product, ordered quantity, `Available` / `Insufficient stock` status pill, **FEFO split** preview (e.g., `FEFO split: B001 · 5 kg (Exp 31 Jan 2027) + B002 · 2 kg`), GST-inclusive unit rate, extracted CGST/SGST or IGST breakdown, and line total.
   - If any product lacks GST configuration, a yellow alert warns that GST is calculated at **0%**.
   - Any server blocking issues (e.g., ineligible farmer, missing selling price, insufficient store batch stock) appear in a red **Resolve before issuing** alert.
3. **3. Remarks:** *(Optional)* Enter issue remarks up to 500 characters (`0/500 characters`).
4. **4. Payment method:** Choose one option:
   - **`Cash`** *(default)* — Collected at issue; no farmer wallet debit.
   - **`UPI`** — Reveals required **UPI reference** field (max 100 chars).
   - **`Farmer Wallet`** — Displays **BalanceSourceNote** (`Posted balance − active holds = available balance`) and **Debit on issue** amount. If available balance is lower than the Grand Total, a red alert blocks submission.
5. **5. Totals (Right Sidebar):** Shows **Taxable Subtotal**, **Included GST**, **Grand Total (incl. GST)**, and **Amount in Words**.
6. Click **`Issue Products & Record Payment`**. On success, your cart and idempotency key are cleared and you are taken directly to the Receipt screen.

### 7.3 Step 3 — Official Farmer Issue Receipt (`/fpc/procurement/farmer-orders/:id/confirmation`)
- Displays confirmation header with **Receipt No (`FIR-...`)** and **Transaction No (`FI-...`)**, status badge (`Issued`, `Partially Cancelled`, or `Cancelled`), payment method/status, and **24-hour cancellation window** end timestamp.
- If paid via **Farmer Wallet**, shows **WalletDeltaCards** (Opening balance, Wallet debit, Closing balance).
- Printable receipt (`FARMER ISSUE RECEIPT`) displays FPC letterhead, Farmer/Recipient block, Issuing Store block, itemized table with batch & inclusive GST details, taxable subtotal, included GST, grand total in figures and words, remarks, terms & conditions, and signatory (`Issued By`).
- Action buttons below receipt:
  - **`Download File`**: Sets browser print title to `Farmer_Issue_Receipt_<receiptNumber>` and opens print/Save-as-PDF dialog.
  - **`Print Receipt`**: Opens browser print dialog for clean print layout.

---

## 8. Non-Technical Guide: History, 24-Hour Cancellations, Partial Returns & Refunds

### 8.1 Browsing History (`/fpc/procurement/farmer-orders/history`)
Accessible from the **`Purchase History`** button on the Catalogue/Manage pages, or via the **`Farmer Purchases`** tab (`Recent farmer purchases` + `Open Full History`) on `/fpc/procurement/farmer-orders`.
- Filter by **Search** (Receipt/transaction no, farmer, store, product), **Farmer**, **Store**, **Payment method** (`All`, `Farmer Wallet`, `Cash`, `UPI`), **From date**, **To date**, and **Status pills** (`All`, `Issued`, `Partially Cancelled`, `Cancelled`). Click **`Clear Filters`** to reset.
- Each row shows whether the **24h window** is open or closed, reversed total (if any), reversal count, and **`Open Receipt`** / **`Receipt & Reversals`**.

### 8.2 Cancelling or Partially Returning an Order (Within 24 Hours)
1. Open the receipt confirmation page (`/fpc/procurement/farmer-orders/:id/confirmation`). While the 24-hour window is open and status is not `Cancelled`, FPC Admin sees the red **`Cancel / Return`** button.
2. Click **`Cancel / Return`** to open the modal:
   - Choose **`Full Cancellation`** (auto-selects full remaining returnable quantity across all lines) or **`Partial Return`** (check lines to return and enter custom **Return qty**).
   - Enter **Cancellation reason** *(required, 3–500 characters)*.
   - In the **Return inspection** table, split Return qty into **Saleable** and **Damaged** (`Saleable + Damaged = Return qty`), and optionally add **Notes**.
     > **Important:** Currently, entering any **Damaged > 0** is blocked by business rule (`Damaged or unsaleable return handling is pending owner approval. Enter 0 for damaged quantity to proceed with saleable returns.`).
   - If the original payment was **Cash** or **UPI**:
     - Leave **Refund paid immediately** unchecked to record as **`Pending Refund`** (can be confirmed later).
     - Or check **Refund paid immediately** and enter **Refund reference** *(required)* + optional **Refund remarks** to mark **`Refund Completed`** immediately.
   - If original payment was **Farmer Wallet**, the reversed amount is credited back to the farmer's wallet automatically upon confirmation.
3. Click **`Confirm Reversal`**. The system creates a reversal voucher (`RV-...`) and updates the receipt page.

### 8.3 Viewing Reversal Vouchers & Confirming Pending Refunds
- From the Receipt page **Reversal Vouchers** card:
  - Click **`View Reversal Voucher`** to open `/fpc/procurement/farmer-orders/reversals/:reversalId`. This shows **WalletDeltaCards** (credit direction if wallet-paid), **Batch restoration & inspection** table (Returned, Saleable, Damaged/Unsaleable, Restored batches), and the printable `FARMER ISSUE REVERSAL VOUCHER` (`Download File` / `Print Reversal Voucher`).
  - If a Cash/UPI reversal is **`PendingRefund`**, click **`Confirm Refund`**, enter mandatory **Refund reference** (UTR/payout receipt, max 120 chars), optional **Refund date**, and **Refund remarks**, then click **`Confirm Refund Paid`**.

---

## 9. Complete Field-by-Field & Control Reference

### 9.1 `FarmerCataloguePage` (`/fpc/procurement/farmer-orders`)
| Control / Element | Type | Options / Constraints | Behaviour |
| :--- | :--- | :--- | :--- |
| Top Action: `Purchase History` | Button (`outline`) | Always enabled with `view` | Navigates to `/fpc/procurement/farmer-orders/history` |
| Top Action: `Pricing & Approvals` | Button (`primary`) | Visible when user has `manage_pricing`, `approve_product`, `create`, or `view` | Navigates to `/fpc/procurement/farmer-orders/manage` |
| Tabs | `TabNav` | `Farmer Product Catalogue & Cart`, `Farmer Purchases` | Switches between catalogue workspace and recent 25 purchases preview |
| `Issuing store (price & stock scope)` | Select | `All stores / FPC default price` + active FPC stores | Filters catalogue API by `storeId`, resets pagination to page 1 |
| `Search farmer products` | Search input | Free text | Filters backend query on product `name` / `sku`, resets page to 1 |
| `Farmer product categories` | `FilterPills` | `All`, `Seeds`, `Fertiliser`, `Pesticide`, `Equipment`, `Tools`, `Farming inputs` | Maps UI pill values to backend `InputProductCategory` |
| Product Card `+ Add` / `QuantityStepper` | Card action | Integer `0` .. `Math.floor(availableQuantity)` | Disabled when read-only (`!canCreate`) or stock = 0; updates Redux cart + `sessionStorage` |
| `FarmerCartPanel` | Aside panel | Visible only when `canCreate` is true | Shows cart lines, remove/clear, computed inclusive subtotal/GST/total, checkout button |

### 9.2 `FarmerPurchaseReviewPage` (`/fpc/procurement/farmer-orders/review`)
| Control / Field | Required | Validation (`farmerPurchase.schema.ts` + BE) | Behaviour |
| :--- | :---: | :--- | :--- |
| `Farmer` select | Yes | Non-empty UUID; farmer must be `Approved` & `IsActive` | Re-triggers `POST /quote` with wallet balance check |
| `Issuing store` select | Yes | Non-empty UUID; store must be `Active` | Pre-filled from catalogue filter if set; triggers `POST /quote` + renders `StoreSummaryCard` |
| `Remarks` textarea | No | Max `500` chars | Live character counter `X/500 characters` |
| `Payment method` | Yes | `FarmerWallet` \| `Cash` \| `Upi` | Default `'Cash'`; `FarmerWallet` validates `grandTotalAmount <= availableWalletBalance` |
| `UPI reference` input | Conditional (if `Upi`) | `1..100` non-empty trimmed chars | Hidden unless `'Upi'` selected |
| `Issue Products & Record Payment` | Button | Disabled if quote has blocking issues, UPI ref missing, wallet insufficient, or fetching | Sends `POST /api/v1/farmer-purchases` with stable payload `idempotencyKey` |

### 9.3 `CancelFarmerPurchaseModal` & `ConfirmRefundModal`
| Modal | Field | Required | Constraint |
| :--- | :--- | :---: | :--- |
| `CancelFarmerPurchaseModal` | `Reversal type` (`Full` \| `Partial`) | Yes | Full auto-selects all remaining returnable lines; Partial lets user select lines & custom `Return qty` |
| `CancelFarmerPurchaseModal` | `Cancellation reason` | Yes | Trimmed `3..500` chars |
| `CancelFarmerPurchaseModal` | Per-line `Return qty`, `Saleable`, `Damaged`, `Notes` | Yes (selected lines) | `0 < returnQty <= remaining`; `saleable + damaged == returnQty`; `damaged > 0` rejected by backend; `notes <= 500` chars |
| `CancelFarmerPurchaseModal` | `Refund paid immediately` (Cash/UPI only) | Conditional | If checked, `Refund reference` (`1..120` chars) is required; `Refund remarks <= 500` |
| `ConfirmRefundModal` | `Refund reference` | Yes | `1..120` non-empty chars |
| `ConfirmRefundModal` | `Refund date` | No | Date input converted to ISO UTC, or null for server UTC timestamp |
| `ConfirmRefundModal` | `Refund remarks` | No | Max `500` chars |

### 9.4 `FarmerPricingModal`, `ProductApprovalModal` & `StoreBatchIntakeModal`
| Modal | Field | Required | Constraint |
| :--- | :--- | :---: | :--- |
| `FarmerPricingModal` | `Product` | Yes | Active InputProduct (disabled on edit) |
| `FarmerPricingModal` | `Price scope` | No | Empty = `FPC default (all stores)`, or specific active Store |
| `FarmerPricingModal` | `Pricing method` | Yes | `Manual` (`manualInclusivePrice > 0`) or `MarginPercentage` (`benchmarkCostPrice > 0` and `0 < marginPercent <= 1000` on FE; BE allows `<= 1000` & `> 0`) |
| `FarmerPricingModal` | `Effective from` / `Remarks` | No | Default today IST; remarks `<= 500` chars |
| `ProductApprovalModal` | `Approval status` (`toStatus`) | Yes | `Approved` \| `Rejected` \| `Revoked` (cannot transition back to `Pending`) |
| `ProductApprovalModal` | `Reason` | Conditional | Required if `Rejected` or `Revoked`; max `500` chars |
| `StoreBatchIntakeModal` | `Store`, `Product`, `Batch number`, `Quantity` | Yes | `Batch number` `1..80` chars (unique per store/product/unit/expiry); `Quantity > 0`; `Expiry date` optional |

---

## 10. GST-Inclusive Pricing & Tax Extraction Rules

Implemented identically in backend (`TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`) and frontend (`src/shared/utils/tax.ts` → `computeInclusiveLineTaxBreakdown`):

1. **All farmer prices are GST-inclusive.**
   - `lineTotalAmount = Round2(quantity * inclusiveUnitPrice)`
2. **If Commodity Tax is NOT configured (`!tax.TaxConfigured` or `totalRate <= 0`):**
   - `gstAmount = 0.00`, `cgstAmount = 0.00`, `sgstAmount = 0.00`, `igstAmount = 0.00`
   - `taxableAmount = lineTotalAmount`
   - `hasUnconfiguredTaxWarning = true` (non-blocking warning on Review screen and Receipt).
3. **Supply Type Determination (`FarmerPurchaseService.ResolveSupplyType`):**
   - Compares **FPC Origin State** (`fpc.StateCode` / `fpc.State`) against **Issuing Store State** (`store.StateCode` / `store.State`).
   - Same state → `IntraState` (`CGST` + `SGST`); different state → `InterState` (`IGST`).
4. **Inclusive Extraction Math (AwayFromZero rounding to 2 decimals):**
   - `taxableAmount = Round2(lineTotalAmount / (1 + totalRate / 100))`
   - `totalGstAmount = Round2(lineTotalAmount - taxableAmount)` *(guarantees `taxable + totalGst == lineTotal`)*
   - If `IntraState`: `cgstAmount = Round2(totalGstAmount * cgstRatePercent / totalRate)` and `sgstAmount = Round2(totalGstAmount - cgstAmount)`.
   - If `InterState`: `igstAmount = totalGstAmount`.
   - Stored net `UnitPrice` on `farmer_purchase_lines` (`numeric(18,4)`) is derived as `Round4(taxableAmount / quantity)`.
5. **Reversal Line Tax Calculation:**
   - When returning the entire remaining quantity of a line (`isReturningAllRemaining`), exact prior reversed amounts are subtracted from original line totals (`line.LineTotalAmount - prior.Total`, `line.TaxableAmount - prior.Taxable`, etc.) so multiple partial returns always reconcile cleanly to 100% with zero rounding drift.

---

## 11. Store Batch Stock & FEFO Allocation Rules

1. **Eligible Batch Filter:**
   - `fpc_id = activeTenant`, `!is_deleted`, `is_active = true`, matching `store_id`, `input_product_id`, normalized `unit`, `remaining_quantity > 0`, and `expiry_date IS NULL OR expiry_date >= indianToday`.
2. **FEFO Sort Order:**
   - Expiring batches before non-expiring batches (`ExpiryDate == null ? 1 : 0`), then earliest `ExpiryDate` ascending, then earliest `CreatedAtUtc`, then `BatchNumber`.
3. **Double Cap with Shared Inventory:**
   - Store available stock for a product = `Min(SUM(eligible store_input_batches.remaining_quantity), Max(0, SUM(inventory_stock_balances.on_hand_quantity - reserved_quantity)))`.
4. **Multi-Batch Splitting:**
   - If a farmer requests 50 bags and Batch A has 40 (expiring sooner) while Batch B has 25, FEFO allocates 40 from Batch A + 10 from Batch B, recording two rows in `farmer_purchase_line_batch_allocations` and two `Outward` rows in `store_input_batch_ledger`, plus one aggregate `Outward` posting via `IStockPostingService` on `inventory_stock_balances` / `inventory_stock_ledger`.
5. **Reversal LIFO-Allocation Consumption & Expiry Guard:**
   - On cancellation/return, consumed `FarmerPurchaseLineBatchAllocation` rows are walked in reverse (`OrderByDescending CreatedAtUtc`, `ThenByDescending Id`).
   - If the original batch is still non-expired (`ExpiryDate == null || ExpiryDate >= indianToday`), units are restored (`returned_saleable_quantity`, `remaining_quantity += restored`, `StoreInputBatchLedger` `MovementType = Reversal`, plus `IStockPostingService.PostReversalAsync`).
   - If a batch has expired between issue and return, `RestoredToBatchQuantity = 0` and it is NOT restored to saleable batch stock.

---

## 12. Payment Methods, Farmer Wallet & Ledger Impact

| Payment Method | Issue-Time Behaviour | Ledger Posting (`party_ledger_entries`) | Reversal / Cancellation Behaviour |
| :--- | :--- | :--- | :--- |
| **`FarmerWallet`** | Requires `availableWalletBalance >= grandTotalAmount` (`posted - activeHolds`); acquires PostgreSQL farmer ledger & wallet locks; snapshots `WalletOpeningBalance`, `WalletDebitAmount`, `WalletClosingBalance` on `farmer_payments` | `PostDebitAsync` (`PartyType = Farmer`, `ReferenceType = "FARMER_PURCHASE"`, `EntryType = Debit`, amount = `grandTotalAmount`) | Automatically posts `PostCreditAsync` (`ReferenceType = "FARMER_PURCHASE_REVERSAL"`, `EntryType = Credit`, amount = `reversedTotalAmount`), updates `RefundStatus = NotApplicable`, and sets purchase `PaymentStatus` to `WalletCredited` or `PartiallyWalletCredited` |
| **`Cash`** | Collected physically at issue (`Reference = null`, wallet balances on `farmer_payments` still record `WalletOpeningBalance = WalletClosingBalance = posted` with `WalletDebitAmount = 0`) | None | Either `ConfirmImmediateRefund = true` (with mandatory `RefundReference` → `RefundStatus = RefundCompleted`) OR creates `PendingRefund` confirmed later via `ConfirmRefundModal` (`PaymentStatus`: `RefundPending` → `Refunded` / `PartiallyRefunded`) |
| **`Upi`** | Requires `UpiReference` (`1..100` chars); stored on `farmer_payments.reference` | None | Same as `Cash`: immediate refund confirmation with reference or `PendingRefund` confirmed later |

---

## 13. Cancellation, Inspection & Reversal Rules

- **Eligibility:** Only `FpcAdmin`, only within **24 hours** of `IssuedAtUtc` (`nowUtc <= IssuedAtUtc.AddHours(24)`), and only while `Status != Cancelled`.
- **Two Modes:**
  - `Full`: Consumes full remaining returnable quantity across every line that still has `quantity - returned_quantity > 0`.
  - `Partial`: Returns selected lines/quantities (`0 < returnQty <= remaining`); multiple partial returns are permitted within 24 hours until all quantities are returned (`PartiallyCancelled` → `Cancelled`).
- **Immutability:** Original `farmer_purchases`, `farmer_purchase_lines`, `farmer_payments`, and `FIR` receipt stay intact with cumulative `reversed_*` counters updated and references to separate `RV-*` `farmer_purchase_reversals` vouchers.

---

## 14. Business Rules Verification Classification

| Rule / Requirement | Classification | Evidence / Exact Current Behaviour |
| :--- | :--- | :--- |
| Role-based access (`FpcAdmin` full ops, `TsfAdmin` read-only) | **Verified in implementation** | `Permissions.cs`, `FarmerPurchasesController.cs`, `FarmerPurchaseService.cs`, DB `roles` table, `FarmerPurchaseTests.cs` |
| Supplier identity & supplier prices hidden from farmer catalogue & receipts | **Verified in implementation** | `FarmerCatalogueItemDto` omits supplier fields; `FarmerCatalogueGrid.tsx` passes `showSupplier={false}` to `ProductCard` |
| GST-inclusive pricing & inclusive tax extraction (`CGST+SGST` vs `IGST`) | **Verified in implementation** | `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`, `src/shared/utils/tax.ts`, `FarmerPurchaseTests.cs`, `farmerPurchase.test.ts` |
| 0% GST allowed when Commodity GST is unconfigured + warning banner | **Verified in implementation** | Verified in `QuoteAsync`, `CreatePurchaseAsync`, `ReviewItemsTable.tsx`, `FarmerPurchaseReviewPage.tsx` |
| Store-wise price override precedence over FPC-default price | **Verified in implementation** | `ResolvePricesAsync` (`OrderBy StoreId == null ? 1 : 0`) + partial unique index `uq_input_product_farmer_prices_active` |
| Product approval governance (supplier-linked vs unlinked + audit history) | **Verified in implementation** | `ValidateProductApprovalForFarmerSale`, `InputProductApprovalHistories` |
| FEFO store batch allocation & GRN `StoreInputBatch` projection | **Verified in implementation** | `GoodsReceiptService.cs` lines 341–445, `FarmerPurchaseService.Queries/Workflows.cs` |
| Wallet holds consideration (`posted - activeHolds`) & atomic ledger debit/credit | **Verified in implementation** | `GetWalletBalancesAsync`, `CreatePurchaseAsync`, `CancelPurchaseAsync`, `PartyLedgerService` |
| Whole-number quantity enforcement | **Partially implemented** | Enforced strictly in frontend (`farmerPurchaseCartSlice` `Math.floor`, Zod `.int()`); backend `RoundQty(..., 3)` accepts positive decimals up to 3 decimal places in direct API calls |
| Financial year code format in generated voucher numbers | **Partially implemented** | `FinancialYearHelper.GetFinancialYearCode(today)` produces the 4-digit start year (e.g., `2026` → `FI-2026-0001`), whereas UI tests mock `2026-27`; both work consistently per sequence service, though formatting differs from `2026-27` mock examples |
| Damaged / unsaleable return refund handling (`damagedQty > 0`) | **Requires business clarification** | Explicitly blocked by backend (`409 DAMAGED_RETURN_REFUND_RULE_PENDING`) and UI warning in `CancelFarmerPurchaseModal.tsx` pending owner approval |
| Legacy non-batch `inventory_stock_balances` backfill into `store_input_batches` | **Requires business clarification** | Explicitly noted as pending owner approval in UI banner (`FarmerPricingAndApprovalsPage.tsx`); manual batch intake modal is provided as interim mechanism |
| End-to-end live UI submission, PostgreSQL persistence, & multi-user concurrency under live test data | **Not verified** | Live DB currently has `0` farmers, `0` stores, `0` input products, and `0` purchases; automated tests use mocked `IFpcDbContext` (no integration/RLS test cases written yet in `FarmerPurchaseTests.cs`) |
| Offline sync / queued farmer issue | **Not implemented** | Intentional: server-generated sequential numbers, live FEFO advisory locks, and wallet balance checks require online execution |

---

## 15. Frontend Architecture (React, Redux Toolkit & RTK Query)

### 15.1 State & Cache Structure
- **RTK Query API Slice (`src/features/farmer-purchases/api/farmerPurchasesApi.ts`):**
  - Injects 16 endpoints onto `baseApi` using tag type `TAG_TYPES.FarmerSale` (`src/app/api/tagTypes.ts`), plus cross-invalidating `TAG_TYPES.Farmer`, `TAG_TYPES.Stock`, and `TAG_TYPES.Catalog` on mutations so Farmer wallet balances, Store stock levels, and Input Catalogue stay synchronized.
- **Redux Cart Slice (`src/features/farmer-purchases/store/farmerPurchaseCartSlice.ts`):**
  - Registered as `farmerPurchaseCart` in `src/app/store/rootReducer.ts`.
  - Reducers: `addFarmerCartItem`, `setFarmerCartItemQuantity`, `incrementFarmerCartItem`, `decrementFarmerCartItem`, `removeFarmerCartItem`, `clearFarmerCart`, `hydrateFarmerCart`.
  - Automatically clears on `auth/setActiveFpc` and `auth/loggedOut`, and re-hydrates on `auth/setCredentials`.
- **Session Persistence (`src/features/farmer-purchases/store/farmerPurchaseCartPersistence.ts` + listener middleware in `src/app/store/index.ts`):**
  - Persisted to `window.sessionStorage` keyed strictly by FPC & user ID: `farmer_purchase_cart:v1:<fpcId>:<userId>`.
- **Client Idempotency (`src/features/farmer-purchases/utils/farmerPurchase.utils.ts` + `useFarmerPurchaseReview.ts`):**
  - Uses `buildFarmerPurchaseFingerprint` + `getOrCreateFarmerPurchaseIdempotencyKey` (`farmer-sale:create:<fpcId>:<userId>`) so double-clicks or network retries reuse the same UUID key for identical payloads while generating a new key if cart, farmer, store, payment method, UPI ref, or remarks change.
- **Validation (`src/features/farmer-purchases/schemas/farmerPurchase.schema.ts`):**
  - Zod schemas: `farmerPurchaseCreateSchema`, `cancelFarmerPurchaseSchema`, `confirmFarmerRefundSchema`, `farmerSellingPriceSchema`, `productApprovalSchema`.

---

## 16. Shared UI Component Reuse

Flow 04 reuses existing shared components rather than duplicating UI primitives:
- `ProductCard` (`src/shared/components/ProductCard.tsx`) with additive `showSupplier={false}` and optional `batchNumber` / `expiryDate` lines.
- `CartPanel` (`src/shared/components/CartPanel.tsx`) wrapped by `FarmerCartPanel.tsx`.
- `ReadOnlyLineTable` (`src/shared/components/ReadOnlyLineTable.tsx`) with additive `lineStatus` & `batchSummary` columns in `ReviewItemsTable.tsx`.
- `TotalsCard`, `NumberedSectionCard`, `StoreSummaryCard`, `SegmentedChoice`, `FilterPills`, `Table`, `Pagination`, `Modal`, `Alert`, `Badge`, `PageHeader`, `TabNav`.
- `TransactionReceipt` + `PrintPortal` + `useReceiptPrint` (`src/shared/components/receipt/`, `print/`, `hooks/`) driven by pure mappers in `farmerPurchaseReceiptModel.ts` (`mapFarmerPurchaseDocumentToReceipt`, `mapFarmerReversalVoucherToReceipt`).
- **Additive Shared Farmer Finance Components:**
  - `WalletDeltaCards` (`src/shared/components/WalletDeltaCards.tsx`) — renders server-supplied `Opening balance`, `Wallet movement` (`debit` or `credit`), and `Closing balance`.
  - `BalanceSourceNote` (`src/shared/components/BalanceSourceNote.tsx`) — explains `Posted balance − active holds = available balance`.
- `StatusBadge` (`src/shared/components/StatusBadge.tsx`) — styles `Issued` (`info`), `PartiallyCancelled` (`warning`), `Cancelled` (`danger`), `PendingRefund` (`warning`), `RefundCompleted` (`success`), `Approved` (`success`), `Rejected`/`Revoked` (`danger`), `Pending` (`warning`).

---

## 17. Backend Architecture (.NET 10, Clean Layers & Services)

- **API Controller (`src/Fpc.Api/Controllers/V1/FarmerPurchasesController.cs`):** Thin controller under `[Route("api/v1/farmer-purchases")]`, `[Authorize(Policy = PolicyNames.AuthenticatedOnly)]`, per-action `[RequirePermission(...)]`.
- **DI Registration (`src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs`):**
  - `IFarmerEligibilityPolicy` → `FarmerEligibilityPolicy`
  - `IFarmerPurchaseService` → `FarmerPurchaseService`
- **Service Partitioning (`src/Fpc.Infrastructure/Features/FarmerPurchases/`):**
  - `FarmerPurchaseService.cs` — dependencies (`IFpcDbContext`, `ITenantContext`, `ICurrentUserService`, `INumberSequenceService`, `ICommodityTaxService`, `IStockPostingService`, `IPartyLedgerService`, `IFarmerEligibilityPolicy`), price resolution, supplier-link check, approval validation, wallet helper, DTO mappers.
  - `FarmerPurchaseService.Queries.cs` — `GetCatalogueAsync`, `QuoteAsync`, `GetPurchasesAsync`, `GetPurchaseByIdAsync`, `GetDocumentAsync`, `GetReversalVoucherAsync`.
  - `FarmerPurchaseService.Workflows.cs` — `CreatePurchaseAsync`, `CancelPurchaseAsync`, `ConfirmRefundAsync`, SHA-256 payload hashing, advisory lock orchestration, atomic transactions.
  - `FarmerPurchaseService.Management.cs` — `GetPricingConfigsAsync`, `UpsertProductPriceAsync`, `GetApprovalQueueAsync`, `UpdateProductApprovalAsync`, `GetApprovalHistoryAsync`, `GetStoreBatchesAsync`, `AddStoreBatchAsync`.
- **Shared Engines Used:**
  - `ICommodityTaxService` / `TaxCalculationHelper.ComputeLineTaxFromInclusivePrice`
  - `IStockPostingService` (`PostInwardAsync`, `PostOutwardAsync`, `PostReversalAsync`)
  - `IPartyLedgerService` (`GetPostedBalanceAsync`, `PostDebitAsync`, `PostCreditAsync`)
  - `INumberSequenceService` (`NextFormattedNumberAsync`)
  - `IFarmerEligibilityPolicy` (`EnsureEligibleForPurchaseAsync`)

---

## 18. Concurrency Control, Idempotency & Number Sequences

1. **Npgsql Retrying Execution Strategy:** All write methods wrap work in `RunInTransactionAsync`, which executes `_db.Database.CreateExecutionStrategy().ExecuteAsync(...)` and opens a single `BeginTransactionAsync` inside the delegate.
2. **PostgreSQL Transaction Advisory Locks (`pg_advisory_xact_lock`):**
   - `farmer-purchase-create-idem:<fpcId>:<idempotencyKey>` — serializes concurrent duplicate create submissions.
   - `farmer-purchase-cancel-idem:<fpcId>:<idempotencyKey>` — serializes concurrent duplicate cancel submissions.
   - `stock-input:<fpcId>:<productId>` (sorted by product ID via `InputStockAllocationHelper.AcquireSortedProductLocksAsync`) — prevents deadlocks across multi-line orders.
   - `store-batch:<fpcId>:<storeId>:<productId>` (`AcquireStoreBatchLocksAsync`) — protects FEFO batch allocation and restoration.
   - `ledger:<fpcId>:Farmer:<farmerId>` and `farmer-wallet:<fpcId>:<farmerId>` — serializes wallet debit/credit checks and prevents overdraft race conditions.
   - `farmer-purchase-lifecycle:<fpcId>:<purchaseId>` — serializes reversals/cancellations against the same order.
   - `farmer-refund-confirm:<fpcId>:<reversalId>` — prevents duplicate Cash/UPI refund confirmations.
   - `farmer-price:<fpcId>:<productId>:<scopeKey>` — serializes retiring old active price rows and inserting new ones.
3. **Optimistic Concurrency & Database Idempotency:** All mutable tables configure `.Property(x => x.ConcurrencyToken).IsRowVersion()`. `farmer_purchases` and `farmer_purchase_reversals` enforce filtered unique indexes on `(fpc_id, idempotency_key)` and compare canonical SHA-256 `idempotency_payload_hash`; reusing an existing key with changed parameters returns `409 Conflict` (`IDEMPOTENCY_KEY_REUSED`).
4. **Generated Document Numbers:**
   - Transaction No: `FI` prefix (`docType = FARMER_PURCHASE`)
   - Receipt No: `FIR` prefix (`docType = FARMER_PURCHASE_RECEIPT`)
   - Reversal Voucher No: `RV` prefix (`docType = FARMER_PURCHASE_REVERSAL`)

---

## 19. Goods Receipt & Cross-Feature Integration

- **Supplier Procurement → Store Batches (`GoodsReceiptService.cs`, lines 341–445):** When a supplier PO Goods Receipt is confirmed (`InspectionStatus = Completed` or `PartiallyAccepted`), every accepted input batch slice is automatically projected into `store_input_batches` (creating or incrementing `received_quantity` and `remaining_quantity`) and recorded as an `Inward` entry with `ReferenceType = "GOODS_RECEIPT"` in `store_input_batch_ledger`.
- **Farmer Finance / Wallet Ledger (`FarmerFinanceService.cs` + `SharedEngineServices.cs`):** Whenever a farmer issue is paid with `FarmerWallet` or reversed, `PartyLedgerEntries` receives a `Debit` (`FARMER_PURCHASE`) or `Credit` (`FARMER_PURCHASE_REVERSAL`), which immediately reflects in the Farmer Account Ledger and available balance calculation (`GetAvailableFarmerBalanceAsync`).
- **Farmer Eligibility & Store Master:** Reuses `GET /api/v1/procurement/eligible-farmers` and `GET /api/v1/stores` instead of duplicating farmer/store search APIs.

---

## 20. PostgreSQL Schema, Constraints, Indexes & RLS Policies

Verified directly against local `fpc_management_dev` on `2026-12-18`:

### 20.1 Summary of All 11 Flow 04 Tables (`rowsecurity = true`, `FORCE ROW LEVEL SECURITY`)

| Table Name | Columns | Key Purpose | Notable Unique / Check Constraints |
| :--- | :---: | :--- | :--- |
| `farmer_purchases` | 47 | Master farmer issue header + immutable farmer/store snapshots + reversal totals | `uq_farmer_purchases_fpc_transaction_number`, `uq_farmer_purchases_fpc_receipt_number`, `uq_farmer_purchases_fpc_idempotency_key`; status, payment_status, supply_type, non-negative check constraints |
| `farmer_purchase_lines` | 27 | Line items, inclusive & net unit rate (`18,4`), CGST/SGST/IGST, returned qty | `quantity > 0`, `inclusive_unit_price > 0`, `unit_price > 0`, `returned_quantity <= quantity` |
| `farmer_payments` | 12 | 1:1 payment & wallet balance snapshot (`Method`, `Amount`, `WalletOpening/Debit/Closing`) | `uq_farmer_payments_purchase`; `method IN ('FarmerWallet','Cash','Upi')`; `wallet_closing_balance = wallet_opening_balance - wallet_debit_amount` |
| `input_product_farmer_prices` | 18 | FPC-default (`store_id IS NULL`) & store-override GST-inclusive pricing | `uq_input_product_farmer_prices_active` (`COALESCE(store_id, zero_uuid)`); `Manual`/`MarginPercentage` check constraint; `effective_inclusive_price > 0` |
| `store_input_batches` | 21 | Store-wise batch stock balances with expiry & GRN linkage | `uq_store_input_batches_key` (`COALESCE(expiry_date, '0001-01-01')`); `remaining_quantity = received_quantity - issued_quantity + returned_saleable_quantity` |
| `store_input_batch_ledger` | 19 | Append-only batch movement audit ledger (`Inward`, `Outward`, `Reversal`) | `uq_store_input_batch_ledger_ref`; `quantity > 0` |
| `farmer_purchase_line_batch_allocations` | 15 | FEFO batch-level allocation per purchase line + return/damaged counters | `restored_to_saleable_quantity + damaged_or_unsaleable_quantity = returned_quantity` |
| `input_product_approval_histories` | 11 | Audit trail of farmer visibility status transitions | `from_status IN ('Pending','Approved','Rejected','Revoked')`, `to_status IN ('Approved','Rejected','Revoked')` |
| `farmer_purchase_reversals` | 32 | Reversal voucher header (`RV-...`), wallet credit snapshot & refund status | `uq_farmer_purchase_reversals_number`, `uq_farmer_purchase_reversals_idempotency`; `wallet_closing_balance = wallet_opening_balance + wallet_credit_amount`; refund completion integrity check |
| `farmer_purchase_reversal_lines` | 29 | Line-level returned/saleable/damaged quantities and reversed GST components | `saleable_returned_quantity + damaged_or_unsaleable_quantity = quantity` |
| `farmer_purchase_reversal_batch_allocations` | 12 | Exact batch restoration trace per reversal line | `restored_to_batch_quantity <= saleable_returned_quantity` |

### 20.2 Additive Columns on `input_products`
Migration `20261218083126_AddFarmerPurchases` also added 4 columns to `input_products`:
- `farmer_approval_status` (`character varying`, `NOT NULL`, default `'Pending'`)
- `farmer_approval_updated_at_utc` (`timestamp with time zone`, nullable)
- `farmer_approval_updated_by_user_id` (`uuid`, nullable)
- `farmer_approval_reason` (`character varying`, nullable)

### 20.3 Row-Level Security Policy (`fpc_tenant_isolation_policy`)
Applied on all 11 tables (`ENABLE` + `FORCE ROW LEVEL SECURITY`):
- **READ (`USING`):** `fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid OR current_setting('app.is_tsf_admin', true) = 'true'`
- **WRITE (`WITH CHECK`):** `fpc_id = NULLIF(current_setting('app.current_fpc_id', true), '')::uuid`

---

## 21. Complete End-to-End Lifecycle Diagram

```mermaid
flowchart TD
    Setup["Prerequisites: Approved Farmer + Active Store + Approved/Linked Product + GST-Inclusive Price + Store Batch Stock"] --> Cat["1. Farmer Product Catalogue (/fpc/procurement/farmer-orders)"]
    Cat -->|"Select Store (optional), Filter, +Add to Cart (Redux + sessionStorage)"| Review["2. Review & Quote (/fpc/procurement/farmer-orders/review)"]
    Review -->|"POST /quote: Checks Eligibility, FEFO Split, Tax Extraction, Wallet Balance"| Submit{"Can Submit?"}
    Submit -->|"No (Blocking issues / Wallet low / No UPI ref)"| Review
    Submit -->|"Yes: POST /api/v1/farmer-purchases + IdempotencyKey"| Atomic["3. Atomic Backend Transaction: Advisory Locks -> Allocate FEFO Batches -> Deduct Stock -> Generate FI & FIR -> Record Payment -> Post Wallet Debit (if Wallet)"]
    Atomic --> Receipt["4. Farmer Issue Receipt (/fpc/procurement/farmer-orders/:id/confirmation)"]
    Receipt -->|"Print / Download PDF"| Doc["PrintPortal / Browser Save-as-PDF"]
    Receipt -->|"Within 24h & Not Cancelled: FPC Admin clicks Cancel / Return"| Cancel["5. CancelFarmerPurchaseModal (Full or Partial, Saleable vs Damaged inspection)"]
    Cancel -->|"POST /{id}/cancel"| ReversalTx["6. Atomic Reversal Transaction: Restore Non-Expired Saleable Batches -> Generate RV -> Credit Wallet (if Wallet) or Record PendingRefund/RefundCompleted"]
    ReversalTx --> RV["7. Reversal Voucher (/fpc/procurement/farmer-orders/reversals/:reversalId)"]
    ReversalTx -->|"Cash/UPI with PendingRefund"| Confirm["8. ConfirmRefundModal -> POST /reversals/{reversalId}/confirm-refund -> RefundCompleted"]
```

---

## 22. REST API Reference

Base route: `/api/v1/farmer-purchases` (all require `AuthenticatedOnly`; responses wrapped in `ApiResponse<T>`).

| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/catalogue` | `farmer_sale:view` | Paged farmer-eligible catalogue items with inclusive pricing, GST rates, and available FEFO stock |
| `POST` | `/quote` | `farmer_sale:create` | Live quote preview (farmer/store checks, FEFO split preview, inclusive GST breakdown, wallet balances, blocking issues) |
| `POST` | `/` | `farmer_sale:create` | Atomically create farmer purchase (`201 Created` + `FarmerPurchaseDetailDto`) |
| `GET` | `/` | `farmer_sale:view` | Paged purchase history (`search`, `farmerId`, `storeId`, `paymentMethod`, `status`, `fromDate`, `toDate`) |
| `GET` | `/{id:guid}` | `farmer_sale:view` | Purchase detail including lines, FEFO batch allocations, wallet snapshot, and reversal summaries |
| `GET` | `/{id:guid}/document` | `farmer_sale:view` | Printable `FARMER ISSUE RECEIPT` payload (`FarmerPurchaseDocumentDto` + FPC letterhead) |
| `POST` | `/{id:guid}/cancel` | `farmer_sale:cancel` | Record Full or Partial reversal within 24h (`FarmerPurchaseReversalDto`) |
| `GET` | `/reversals/{reversalId:guid}/voucher` | `farmer_sale:view` | Printable `FARMER ISSUE REVERSAL VOUCHER` (`FarmerPurchaseReversalVoucherDto`) |
| `POST` | `/reversals/{reversalId:guid}/confirm-refund` | `farmer_sale:cancel` | Mark a `PendingRefund` Cash/UPI reversal as `RefundCompleted` |
| `GET` | `/pricing` | `farmer_sale:view` | Paged active GST-inclusive selling price configurations |
| `PUT` | `/products/{productId:guid}/price` | `farmer_sale:manage_pricing` | Create/replace active FPC-default or store-specific inclusive price |
| `GET` | `/products/approvals` | `farmer_sale:view` | Paged product visibility approval queue with supplier link flag & store stock |
| `POST` | `/products/{productId:guid}/approval` | `farmer_sale:approve_product` | Transition product `FarmerApprovalStatus` (`Approved`/`Rejected`/`Revoked`) |
| `GET` | `/products/{productId:guid}/approval-history` | `farmer_sale:view` | Paged approval transition audit log for a product |
| `GET` | `/store-batches` | `farmer_sale:view` | Paged store input batches (`storeId`, `inputProductId`, `includeExpired`) |
| `POST` | `/store-batches` | `farmer_sale:create` | Manually add an opening/unlinked store input batch (`201 Created`) |

Supporting existing endpoints reused by Flow 04 UI:
- `GET /api/v1/procurement/eligible-farmers` (`ProcurementController`) — Farmer dropdown options on Review & History pages.
- `GET /api/v1/stores` — Store dropdown options across Catalogue, Review, History, and Manage pages.
- `GET /api/v1/input-procurement/catalogue` — Input product options in Pricing & Store Batch Intake modals.

---

## 23. UI-to-Database Data Mapping Matrix

| UI Screen / Element | Frontend Type / Field | Backend DTO Property | PostgreSQL Table.Column |
| :--- | :--- | :--- | :--- |
| Order / Receipt No | `receiptNumber`, `transactionNumber` | `FarmerPurchaseDetailDto.ReceiptNumber` / `TransactionNumber` | `farmer_purchases.receipt_number` / `transaction_number` |
| Order Status & Payment | `status`, `paymentStatus`, `paymentMethod` | `Status`, `PaymentStatus`, `PaymentMethod` | `farmer_purchases.status`, `payment_status`, `farmer_payments.method` |
| UPI / Refund Reference | `upiReference`, `refundReference` | `FarmerPurchasePaymentDto.Reference`, `FarmerPurchaseReversalDto.RefundReference` | `farmer_payments.reference`, `farmer_purchase_reversals.refund_reference` |
| Wallet Snapshots | `walletOpeningBalance`, `walletDebitAmount`, `walletClosingBalance` | `WalletOpeningBalance`, `WalletDebitAmount`, `WalletClosingBalance` | `farmer_payments.wallet_opening_balance`, `wallet_debit_amount`, `wallet_closing_balance` |
| Selling Price (Inclusive) | `unitPrice` (catalogue), `inclusiveUnitPrice` (review/receipt) | `EffectiveInclusivePrice`, `InclusiveUnitPrice` | `input_product_farmer_prices.effective_inclusive_price`, `farmer_purchase_lines.inclusive_unit_price` |
| Line Tax Breakdown | `cgstRatePercent`, `cgstAmount`, `sgstAmount`, `igstAmount`, `taxableAmount`, `gstAmount` | `FarmerPurchaseLineDto.*` | `farmer_purchase_lines.cgst_rate_percent`, `cgst_amount`, `sgst_amount`, `igst_amount`, `taxable_amount`, `gst_amount` |
| FEFO Batch Allocation | `batchAllocations[].batchNumber`, `allocatedQuantity` | `FarmerPurchaseLineBatchAllocationDto` | `farmer_purchase_line_batch_allocations.batch_number_snapshot`, `allocated_quantity` |
| Store Batch Balance | `receivedQuantity`, `issuedQuantity`, `returnedSaleableQuantity`, `remainingQuantity` | `StoreInputBatchDto.*` | `store_input_batches.received_quantity`, `issued_quantity`, `returned_saleable_quantity`, `remaining_quantity` |
| Product Approval | `farmerApprovalStatus`, `farmerApprovalReason` | `InputProductApprovalItemDto.*` | `input_products.farmer_approval_status`, `farmer_approval_reason` + `input_product_approval_histories` |

---

## 24. Security, Privacy & Audit Trail Guarantees

1. **Tenant Isolation:** Every service query explicitly filters `x.FpcId == fpcId`, EF Core applies global query filters (`CurrentTenantFpcId`), and PostgreSQL enforces `FORCE ROW LEVEL SECURITY` on all 11 Flow 04 tables.
2. **Supplier Confidentiality:** Supplier IDs, supplier names, and supplier purchase prices are excluded from `FarmerCatalogueItemDto`, `FarmerPurchaseQuoteDto`, and `FarmerPurchaseDetailDto`. `MarginPercentage` benchmark costs are entered manually by FPC Admin (`BenchmarkCostPrice`) rather than leaked from supplier contracts.
3. **Immutable Snapshots:** At purchase and reversal time, farmer identity/address, store identity/contact, issuer name, product SKU/pack, and batch numbers/expiries are snapshotted onto transaction tables so historical `FIR` and `RV` documents remain accurate even if master records later change.
4. **Comprehensive Audit Trail:** Every price change, product approval transition, manual batch creation, purchase creation, purchase cancellation, and Cash/UPI refund confirmation writes a structured `AuditLog` JSON record plus append-only rows in `store_input_batch_ledger`, `inventory_stock_ledger`, and (for wallet transactions) `party_ledger_entries`.

---

## 25. Automated Tests & Live Runtime Verification Results

### 25.1 Automated Tests Executed (`2026-12-18`)
- **Frontend Unit & Component Tests (`npx vitest run src/features/farmer-purchases`):**
  - `src/features/farmer-purchases/utils/farmerPurchase.test.ts`: **17 passed** (inclusive tax extraction, `ComputeLineTax` preservation, unconfigured tax handling, FEFO multi-batch formatting, Redux cart integer bounds & FPC/user scoping, Zod validation schemas, idempotency fingerprinting, `FIR` / `RV` receipt mappers).
  - `src/features/farmer-purchases/components/farmerPurchaseComponents.test.tsx`: **8 passed** (`WalletDeltaCards`, `BalanceSourceNote`, `ProductCard` with `showSupplier={false}`, `ReviewItemsTable` FEFO preview, `PaymentMethodCard` UPI/wallet checks, `ConfirmRefundModal`, `ProductApprovalModal`).
  - **Result:** **2 test files, 25/25 tests passed**.
- **Backend Unit Tests (`dotnet test tests/Fpc.Tests/Fpc.Tests.csproj --filter "FullyQualifiedName~FarmerPurchaseTests"`):**
  - **23/23 tests passed** (canonical role permission wiring, `TsfAdmin` read-only enforcement across all 5 `farmer_sale:*` permissions, `FpcAdmin` authorization, inclusive tax extraction math, `TsfAdmin` rejection on create/cancel/confirm-refund, UPI/duplicate/zero-qty/short-reason/invalid-approval validation).
  - *Gap noted:* These 23 backend tests use mocked `IFpcDbContext`; live PostgreSQL integration, multi-thread concurrency, and RLS isolation tests specifically covering `FarmerPurchaseService` are not yet included in `FarmerPurchaseTests.cs`.

### 25.2 Live Environment & UI Inspection (`2026-12-18`)
- **Servers Confirmed Running:** Frontend Vite dev server on `http://localhost:5173` and Backend API on port `5000`.
- **PostgreSQL Live Schema Verified (`fpc_management_dev`):**
  - Migration `20261218083126_AddFarmerPurchases` applied.
  - All 11 tables exist with `rowsecurity = t` and `fpc_tenant_isolation_policy` active; 27 check constraints verified; `input_products` approval columns verified; `roles` permission JSON verified.
- **Read-Only Live Browser Check (`http://localhost:5173/fpc/procurement/farmer-orders`):**
  - Because no authenticated session cookie existed in the isolated verification browser and modifying/creating credentials or seed records was disallowed, navigating to `/fpc/procurement/farmer-orders` redirected cleanly to `http://localhost:5173/login` (`GET /api/v1/auth/me` returned HTTP `429 Too Many Requests` without session; zero browser console errors).
  - Furthermore, read-only database inspection confirmed `0` active rows in `farmers`, `stores`, `input_products`, `store_input_batches`, `input_product_farmer_prices`, and `farmer_purchases`.
- **Honest Verification Boundary:**
  - *Verified:* Complete source code, API contracts, Zod/backend validations, DB schema/constraints/RLS, role permissions, automated test suites (25 FE + 23 BE passing), and auth guard redirect behavior.
  - *Not verified live in browser:* Authenticated rendering of `/fpc/procurement/farmer-orders`, `/review`, `/:id/confirmation`, `/history`, `/manage`, `/reversals/:reversalId`, or end-to-end transaction creation/reversal screenshots — blocked by missing active authenticated browser session and zero operational seed rows in `fpc_management_dev`.

---

## 26. Known Limitations, Pending Business Decisions & Troubleshooting

### 26.1 Known Limitations & Open Owner Approvals
1. **Damaged / Unsaleable Returns Blocked:** Returning any quantity with `damagedQty > 0` throws `409 DAMAGED_RETURN_REFUND_RULE_PENDING` until business owners finalize whether damaged returns receive partial/zero/conditional refunds.
2. **Legacy Non-Batch Store Stock Not Auto-Backfilled:** Existing non-batch stock in `inventory_stock_balances` cannot be allocated to farmer orders until either owner-approved backfill runs or stock is added via Supplier Goods Receipt / `+ Add Store Batch Intake`.
3. **Cart Whole-Number Bound vs. Backend Decimal Support:** UI enforces whole integers; direct API calls allow up to 3 decimal places.
4. **Pending Refund Settlement Flow:** Cash/UPI cancellations do not integrate with external payment gateways; refund payout references are recorded manually by FPC Admin.

### 26.2 Operational Troubleshooting Guide
| Symptom / Error | Likely Cause | Resolution |
| :--- | :--- | :--- |
| Product missing from Farmer Catalogue | Product lacks active price (`FPC default` if no store picked), lacks non-expired store batch stock > 0, `inventory_stock_balances` available <= 0, product is `Rejected`/`Revoked`, or product has no supplier link and is still `Pending` | Check all 3 tabs in **Pricing & Approvals** (`/manage`): configure an active price, approve the product if unlinked, and ensure active non-expired batch + positive balance exist |
| `GST not configured` badge & amber warning | TSF Admin has not configured an active GST rate for the product's Global `CommodityId` on today's business date | Order can still proceed at **0% GST**; ask TSF Admin to configure GST in Master Catalog for tax extraction on future orders |
| `Insufficient farmer wallet balance` | Farmer's `postedBalance - activeHolds < grandTotalAmount` | Choose `Cash` or `UPI`, or settle/reduce active withdrawal holds before using `Farmer Wallet` |
| `Cancel / Return` button missing on Receipt | Either user lacks `farmer_sale:cancel`, `Status == Cancelled`, or **24 hours** have elapsed since `IssuedAtUtc` | Only FPC Admin can reverse within 24 hours of issue |
| `IDEMPOTENCY_KEY_REUSED` (`409`) | Request retried with the same idempotency key after modifying payload | Refresh or reopen Review page so a fresh idempotency key is generated for the updated payload |

---

## 27. Glossary

- **FI (`FARMER_PURCHASE`):** Transaction number prefix assigned to each farmer input issue (e.g., `FI-2026-0001`).
- **FIR (`FARMER_PURCHASE_RECEIPT`):** Official printable `FARMER ISSUE RECEIPT` number (e.g., `FIR-2026-0001`).
- **RV (`FARMER_PURCHASE_REVERSAL`):** Separate reversal voucher number for full/partial returns within 24 hours (e.g., `RV-2026-0001`).
- **FEFO (First-Expired, First-Out):** Batch selection rule issuing batches with earliest valid expiry dates first (non-expiring batches last).
- **GST-Inclusive Price:** Final unit price paid by the farmer including applicable GST; taxable base and `CGST/SGST` or `IGST` are back-calculated from this price.
- **Eligible Store Stock:** Active, non-expired `store_input_batches.remaining_quantity` capped by `inventory_stock_balances (on_hand - reserved)`.
- **Posted vs. Available Wallet Balance:** `Posted Balance` is the farmer's latest running balance in `party_ledger_entries`; `Available Balance = Posted Balance − Active Wallet Holds` (`farmer_wallet_holds`).
- **Saleable Return:** Returned units in good condition that have not passed their batch expiry date and can be restored to `store_input_batches` and store stock balances.
