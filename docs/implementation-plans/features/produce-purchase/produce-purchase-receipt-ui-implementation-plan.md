# Produce Purchase Receipt UI — Pixel-Perfect Matching Implementation Plan

**Status:** Plan Only — Awaiting Explicit Approval (No Source Code Modified)  
**Feature:** Produce Purchase (Flow 01)  
**Reference Image:** Uploaded screenshot (`Purchase Order Created Successfully` modal layout)  
**Date:** 2026-12-15

---

## 1. Reference Image Analysis

The reference image shows a **clean, print-ready document preview modal** framed on a dark backdrop with a crisp white rounded container:

1. **Modal Top Bar**
   - Bold dark title on the left, `×` close button on the right, hairline bottom divider.
2. **Status / Success Banner**
   - Soft green rounded alert (`bg-success-soft`, `border-success-border`) with left circular check icon and concise status message spanning full document width.
3. **Document Outer Frame**
   - White card with crisp `1px` neutral border, rounded corners, generous internal padding (`p-6`).
4. **Document Header (2-column split)**
   - **Left:** Rounded-square bordered FPC logo container (~56×56 px) + bold brand-green company name + 3 compact muted metadata lines (`Registered Office`, `CIN | GSTIN | PAN`, `Email | Tel`).
   - **Right:** Bold uppercase brand-green document title, document number (`No: ...`), `Date: ...`, and a subtle neutral bordered status pill below.
5. **Two-Column Party Details Card**
   - Soft mint-tinted rounded box with subtle border (`bg-neutral-50` / soft forest tint).
   - **Left — `SELLER / FARMER DETAILS`:** uppercase muted micro-label, bold primary heading, stacked `Label: Value` rows (`Farmer Name`, `Farmer ID`, `Address`, `Contact No`, `Bank & DBT` with masked account + IFSC).
   - **Right — `BUYER / PURCHASER (FPC) DETAILS`:** uppercase muted micro-label, stacked `Label: Value` rows (`Purchaser`, `CIN / Reg No`, `Office Address`, `Receiving Godown`, `Business Flow: Farmer → FPC (Procurement - INWARD)`), plus bold green date.
6. **Item Table (8 columns)**
   - Soft neutral rounded header bar (`bg-neutral-50`) with compact uppercase column headers:
     `SL.` | `PRODUCT DESCRIPTION` | `CATEGORY` | `QUANTITY` | `UNIT RATE` | `GST %` | `GST AMT` | `TOTAL (₹)`
   - Product cell shows **bold name** + muted unit line (`Per kg` / `Per qtl`).
   - Category cell shows a soft mint pill badge.
   - Numeric columns right-aligned except `QUANTITY` centered/right-aligned; `TOTAL (₹)` bold brand-green.
7. **Summary & Payment Split Row (2 columns)**
   - **Left column (stacked):**
     - `AMOUNT IN WORDS` soft-gray rounded box with bold brand-green Indian rupee words string.
     - Payment status callout box (`bg-warning-soft`, `border-warning-border` when pending; green success tint when settled/wallet credited).
   - **Right column:**
     - Soft mint-tinted bordered summary card: `Subtotal:`, `Applicable GST:`, hairline divider, bold larger `Grand Total:`.
8. **Footer Row (2-column split)**
   - **Left:** `Terms & Conditions:` with 3 concise lines.
   - **Right:** Thin horizontal signature rule + `Authorized Signatory` + bold `<FPC Name>`.
9. **Modal Footer Actions (right-aligned)**
   - `Download File` (outline `Button` with download icon)
   - `Print` (solid primary `Button` with printer icon)
   - `Close` (outline `Button`)

### Reference Image Mock-Data Artifacts & Business-Rule Conflicts (Do Not Blindly Copy)
1. **Conflicting mock math:** Image shows `100 kg × Rs 52 = Rs 5056` while `Grand Total` is `Rs 156` (`Rupees One Hundred Fifty Six Only`). Live backend/voucher calculations MUST remain authoritative.
2. **Stray mock vendor label:** Image shows `"Utkal Agro Inputs Pvt Ltd"` above `"Farmer Name: Ravi Kumar"` (copy-paste artifact from an input-order mockup). Do NOT render a supplier company name above a farmer's name.
3. **`Pending Delivery` / `PURCHASE ORDER` vs `OQ-04` & `OQ-13`:** Confirmed business decisions explicitly specify **approval-only** (no GRN / no `Pending Delivery`), voucher prefix **`PUR-RCP-<FY>-<seq>`**, and Produce Purchase Receipt wording. **See Open Questions (§11).**

---

## 2. Existing Receipt Implementation Analysis

**Current file:** `src/features/procurement/components/PurchaseReceiptCard.tsx` (169 lines)  
**Consumers:**
- `src/features/procurement/pages/ProducePurchasePage.tsx` (Step 3 inline receipt view)
- `src/features/procurement/pages/ProcurementApprovalsPage.tsx` (`Modal` preview)

**Data model already available (`PurchaseVoucherDetailDto`):**
- `id`, `fpcId`, `voucherNumber`, `financialYear`, `farmerId`, `farmerName`, `farmerMemberCode`, `purchaseDate`, `paymentMethod`, `subtotalAmount`, `totalGstAmount`, `grandTotalAmount`, `amountInWords`, `totalQuantityKg`, `status`, `settlementStatus`, `hasUnconfiguredTax`, `rejectionRemarks`, `submittedAtUtc`, `approvedAtUtc`, `createdAtUtc`, `lines: PurchaseVoucherLineDto[]`, `settlement`

**Reusable hooks/utilities already available:**
- `useFpcLetterhead()` (`src/features/fpc/hooks/useFpcLetterhead.ts`) — returns `{ fpcName, addressLines, contactLine, logoUrl, initials }` from cached `useGetFpcDetailsQuery`.
- `PrintPortal` (`src/features/farmers/components/print/PrintPortal.tsx`) — browser Print / Save as PDF.
- `formatIndianCurrency`, `formatQuantity`, `formatRateUnit`.

---

## 3. Visual Comparison Matrix (Current vs Reference)

| Receipt Section | Reference Appearance | Current Appearance (`PurchaseReceiptCard.tsx`) | Required Visual Correction |
|---|---|---|---|
| Modal header & top banner | Title + `×` close + green check success banner | Plain `Modal` title only; no top status banner | Add soft-green `Alert` banner at top of receipt showing voucher number + status text |
| Document header | Square FPC logo + bold green FPC name + office/CIN/GSTIN/PAN/email/tel; right side uppercase title + `No:` + `Date:` + bordered status pill | Text-only heading (`Produce Purchase Receipt` + voucher #); no FPC logo or letterhead | Integrate `useFpcLetterhead` (+ optional CIN/GSTIN/PAN from cached `useGetFpcDetailsQuery`) in 2-column header |
| Party details box | Single soft mint-tinted bordered card split into `SELLER / FARMER DETAILS` (with address, phone, masked bank/IFSC) and `BUYER / PURCHASER (FPC) DETAILS` (with CIN, address, godown, flow) | 3 separate gray mini-cards (`Registered farmer`, `Payment method`, `Total weight`) | Replace with 2-column party details box (`Seller / Farmer` left, `Buyer / Purchaser (FPC)` right) |
| Item table | 8 columns: `SL.`, `PRODUCT DESCRIPTION` (+ `Per kg`), `CATEGORY` pill, `QUANTITY`, `UNIT RATE`, `GST %`, `GST AMT`, `TOTAL (₹)` | 6 columns: `Commodity`, `Qty / unit`, `Rate`, `Godown`, `GST`, `Amount` | Align to 8-column layout using shared `<Table<PurchaseVoucherLineDto>>` (move Godown to Buyer details box) |
| Financial summary | Right-side soft mint bordered card (`Subtotal`, `Applicable GST`, divider, bold `Grand Total`) | Plain right-aligned flex column with no bordered card | Wrap totals inside soft mint bordered summary card matching proportions |
| Amount in words & Payment status | Left side stacked: gray `AMOUNT IN WORDS` box (green bold text) + amber `Payment pending` callout box | Single italic line below Grand Total; no payment callout box | Move `AmountInWords` into left soft-gray rounded box + add `Alert` payment status box below |
| Footer | Left `Terms & Conditions:` (3 lines); right signature line + `Authorized Signatory` + bold FPC name | None | Add 2-column footer section with `Terms & Conditions` + `Authorized Signatory` |
| Action bar | Bottom right-aligned: `Download File`, `Print`, `Close` | Top card with single `Print / Save PDF` button | Place right-aligned action bar at bottom (`Download File`, `Print Receipt`, `Close` when `onClose` passed) |

---

## 4. Shared Components & Centralized Styles Reuse

### Existing Shared Components Reused (No Duplicates)
- `Alert` (top status banner & payment status callout)
- `Badge` / `StatusBadge` (document status pill & category pill)
- `Button` (`Download File` outline, `Print` primary, `Close` outline)
- `Table` with typed `TableColumn<PurchaseVoucherLineDto>[]` (8-column commodity table)
- `MoneyValue` (all INR amounts)
- `AmountInWords` (API-computed rupee words string)
- `Card` (outer container where appropriate)
- `PrintPortal` (`window.print()` PDF export)
- Lucide icons: `CheckCircle2`, `Download`, `Printer`

### Existing Centralized Styles Reused (`src/styles/`)
- `src/styles/semantic/colors.css` (`.bg-status-success`, `.bg-status-warning`, `--color-success-soft`, `--color-warning-soft`, `--color-border-default`)
- `src/styles/tokens/` (`--color-brand`, spacing, radius, typography)
- **One new receipt-specific print stylesheet:** `src/styles/print-receipt.css` (mirroring the existing `src/styles/print-document.css` and `src/styles/print-certificate.css` convention), imported by `src/styles/index.css`. Holds only print-specific sizing, color-adjust (`print-color-adjust: exact`), and page-break rules.

---

## 5. Proposed Modular Component Structure (Zero `useEffect`)

Keep `PurchaseReceiptCard.tsx` concise and presentational by splitting into cohesive sub-components under `src/features/procurement/components/receipt/`:
- `PurchaseReceiptCard.tsx` — thin orchestrator (top banner, document frame, action bar, `PrintPortal`).
- `ReceiptHeader.tsx` — FPC logo + letterhead + document title/number/date/status pill.
- `ReceiptPartyDetails.tsx` — 2-column `Seller / Farmer Details` and `Buyer / Purchaser (FPC) Details`.
- `ReceiptItemsTable.tsx` — 8-column shared `<Table<PurchaseVoucherLineDto>>` (derives `SL.` index cleanly during render).
- `ReceiptTotalsAndPayment.tsx` — 2-column `AmountInWords` + payment callout (left) and `Subtotal` / `Applicable GST` / `Grand Total` card (right).
- `ReceiptFooter.tsx` — `Terms & Conditions` + `Authorized Signatory` rule.

All components are **purely presentational** — **zero `useEffect`**, **zero API calls**, **zero math duplication**.

---

## 6. Files That Would Be Created / Modified (After Approval)

**New files:**
- `src/styles/print-receipt.css`
- `src/features/procurement/components/receipt/ReceiptHeader.tsx`
- `src/features/procurement/components/receipt/ReceiptPartyDetails.tsx`
- `src/features/procurement/components/receipt/ReceiptItemsTable.tsx`
- `src/features/procurement/components/receipt/ReceiptTotalsAndPayment.tsx`
- `src/features/procurement/components/receipt/ReceiptFooter.tsx`

**Modified files:**
- `src/styles/index.css` (import `./print-receipt.css`)
- `src/features/procurement/components/PurchaseReceiptCard.tsx` (compose the 5 sub-components + action bar)
- `src/features/procurement/pages/ProcurementApprovalsPage.tsx` (pass optional `onClose` callback to `PurchaseReceiptCard` inside modal — no behavior change)

**Backend / Database:** None required for the visual layout. *(If farmer address, phone, masked bank/IFSC, commodity category, or FPC CIN/GSTIN/PAN are not yet on `PurchaseVoucherDetailDto`, they can be displayed as `'—'` gracefully or added to the DTO in a separate approved backend task — see Open Questions.)*

---

## 7. Functionality & Behaviour Preservation

- Zero changes to voucher calculations (`Subtotal`, `Applicable GST`, `Grand Total`, `AmountInWords` remain server-computed).
- Zero changes to `SaveDraft`, `Submit`, `Approve`, `Reject`, or `Settle` workflows.
- `PrintPortal` + `window.print()` continues to drive **Print / Save PDF** without introducing any new PDF library.
- Modal open/close, keyboard Escape, and permissions remain identical.

---

## 8. Print & PDF Considerations

- `Download File`: triggers `window.print()` (Save as PDF via browser print dialog) matching the existing confirmed `ShareholderCertificate` decision (no extra PDF library).
- `print-receipt.css` sets `-webkit-print-color-adjust: exact; print-color-adjust: exact;`, `@page { size: A4 portrait; margin: 12mm; }`, and hides modal chrome/buttons during print.

---

## 9. Visual Verification & Acceptance Criteria

- [ ] Side-by-side comparison at 1280 px viewport matches reference proportions, borders, rounded corners, and visual hierarchy.
- [ ] Logo, FPC name, address, CIN/GSTIN/PAN, email, and phone render cleanly from `useFpcLetterhead` / cached FPC details (no hardcoded demo strings).
- [ ] 8-column table renders cleanly with no horizontal overflow inside modal and A4 print preview.
- [ ] `AmountInWords`, `Subtotal`, `Applicable GST`, and `Grand Total` display real backend values (never mock math).
- [ ] `Payment pending` / `Approved` / `Settled` callout box dynamically reflects real voucher status.
- [ ] Zero raw `<table>` / `<button>` tags; zero `useEffect` hooks.
- [ ] `npx tsc --noEmit` and `npx vite build --mode production` pass with 0 errors.
- [ ] Browser print preview shows clean A4 portrait output with modal buttons hidden.

---

## 10. Risks

- **Data availability gap:** `PurchaseVoucherDetailDto` currently contains `farmerName`, `farmerMemberCode`, `storeName`, `storeCode`, and line details, but does **not** carry farmer address/phone/masked bank account/IFSC or commodity category. Without a small DTO extension, those rows would show `—` or require an optional extra lookup.
- **Multi-godown vouchers:** If a voucher has lines pointing to different godowns, `Receiving Godown` in the right header box should display `"Multiple godowns"` (or comma-joined unique godown names).

---

## 11. Unresolved Questions (Please Confirm Before Coding)

1. **Document title & status wording:** Should we keep the confirmed **OQ-04 / OQ-13** wording (`PRODUCE PURCHASE RECEIPT`, `PUR-RCP-<FY>-<seq>`, `Submitted` / `Approved` / `Rejected` — NO `Pending Delivery` / NO `Purchase Order`), or match the literal screenshot text?
2. **Missing DTO fields (Farmer address/phone/masked bank/IFSC & commodity category):** Should we extend `PurchaseVoucherDetailDto` on the backend to include those read-only snapshot fields so the Seller/Farmer box and `CATEGORY` pill match the screenshot 100%, or leave them omitted / `—` for now?
3. **Download File button:** Confirm using the existing browser Print / Save as PDF (`window.print()`) mechanism rather than introducing a new PDF library?
4. **Terms & Conditions text:** Are the 3 lines in the reference image (*"Admin verifies and approves or rejects the request. / Approved amount is confirmed. / Funds are transferred using the selected payment mode."*) the exact approved text?
