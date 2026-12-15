# 01 — Reusable Forms and Components Analysis

**Status:** planning only (v5 — audit consolidation). No frontend or backend source file was modified.
**v5 note:** the canonical registry is now `03-cross-feature-reusable-components-matrix.md` and §13 below. §10–§12 are retained as history; where they disagree with §13/`03`, the latter wins. Corrections applied in this document: `PaymentMethodSelector` and `ProductLineEditor` consumer lists (§3), and the `Table` footer clarification (§6.1).
**Companion documents:** `00-overall-feature-architecture.md` (feature inventory F01–F27), `05-master-feature-integration-and-implementation-blueprint.md` §7 (component integration contracts — the 30-row contract table and the 17-item build backlog are the build order), `features/produce-purchase/produce-purchase-implementation-plan.md`.

This document answers one question: **what must be reused, extended, or newly built once, so that 27 documented features do not each reinvent inputs, dropdowns, tables, validation and styling.**

---

## 1. How the current frontend is organised (verified)

```
src/shared/components/*     30 presentational components, single barrel export at index.ts
src/shared/forms/*          useFpcForm (RHF + Zod + validation-mode switch), useApiErrorHandler,
                            FormServerError, ValidationModeProvider
src/shared/forms/wizard/*   useWizardNavigation, useWizardValidation, useUnsavedChangesWarning
src/shared/validation/*     schemas.ts (Aadhaar + shared primitives), passThroughResolver.ts
src/shared/hooks/*          usePaginationState, useDebouncedValue, useInfiniteSelectOptions,
                            useUploadQueue, useFilePreviews, useDeviceLocation
src/shared/utils/*          cn, date, financialYear, lazyWithRetry, errorNavigation, idempotentUpload
src/shared/api/*            baseApi consumers + endpoints/*.ts (one file per backend controller)
src/app/api/*               baseApi (createApi), baseQueryWithReauth, tagTypes (incl. Voucher, Stock),
                            errorMiddleware
src/features/<domain>/*     api / components / hooks / schemas / services / types / constants
src/roles/<role>/features/<area>/pages/*   route-level page components
src/styles/*                tokens → semantic → components → base, plus print*.css
```

**Conventions that any new component must follow**

- Styling: Tailwind utilities + token-backed semantic classes (`card-padding`, `page-title`, `page-subtitle`, `section-flow`, `border-default`, `text-secondary`, `bg-brand`, `bg-brand-soft`). No hardcoded hex except the established `#0F4C36` used in print/receipt headers.
- Forms: `useFpcForm({ schema, defaultValues })` (not raw `useForm`) so validation-mode and resolver behaviour stay identical.
- API errors: `useApiErrorHandler` / `FormServerError` / `applyApiErrorsToForm` from `src/shared/forms/apiErrors.ts` (RFC 7807, PascalCase keys mapped case-insensitively).
- Server state: RTK Query `injectEndpoints` on `baseApi`; endpoints constants live in `src/shared/api/endpoints/<domain>.endpoints.ts`; `transformResponse: (res: ApiResponse<T>) => res.data`.
- Route pages stay thin (`src/roles/fpc-admin/features/<area>/pages/`), business UI lives in `src/features/<domain>/components/`.

---

## 2. Reusable input components

Legend — **R** = reuse directly, **E** = extend existing (opt-in props), **N** = new shared component, **F** = keep feature-specific.

| # | Component | Where it is implemented today | Used / required by | Verdict | Notes |
|---|---|---|---|---|---|
| 1 | Text input | `shared/components/Input.tsx` | all forms (27) | **R** | supports `label`, `error`, `helperText`, `guidance`, sizes |
| 2 | Number input | `Input` (`type="number"`) | F01 qty/rate, F16, F19, F21 | **E** | add optional `min`/`max`/`step` passthrough already supported; add `inputMode` guidance + `selectOnFocus` |
| 3 | Currency input | — | F10 amount, F16/F21 (display) | **N** | `CurrencyInput`: ₹ prefix, Indian grouping, 2-decimal policy, value in paise-or-rupees decision (recommend integer rupees + 2 decimals), never floats |
| 4 | Currency display | ad-hoc `₹{n.toLocaleString('en-IN')}` in several components | 24 features | **N** | `MoneyValue`: one formatter, negative styling, optional `/unit` suffix |
| 5 | Date picker | `shared/components/DatePicker.tsx` | F01 purchase date, F13 invoice/due, F16 order/expected delivery, F08/F27 ranges | **R** | dd-mm-yyyy, `minDate`, `maxDate`, `disablePastDates`, `clearable`, `onDateChange` |
| 6 | Textarea | `shared/components/Textarea.tsx` | F04 rejection reason, F16 remarks, F19 inspection notes | **R** | |
| 7 | Single select | `shared/components/Select.tsx` | 20+ places | **R** | options, placeholder, error, helperText, `searchable` + `onSearchChange` + `onLoadMore` |
| 8 | Multi select | `shared/components/MultiSelect.tsx` | future filters (F24, F25) | **R** | |
| 9 | Searchable remote select | `Select` (`searchable`) + `shared/hooks/useInfiniteSelectOptions.ts` | farmer picker (F01), commodity picker (F01/F15), store picker (F01/F16), account picker (F10) | **E→N** | wrap into `EntitySelect` so each caller stops re-wiring search/pagination/error |
| 10 | Cascading select | `LgdStateDistrictFields`, `VillageInfiniteSelect` (locations feature) | F06/F23/F26 address blocks; F01 does not need it | **R** | already dependency-aware |
| 11 | Checkbox | `shared/components/Checkbox.tsx` | consent flows | **R** | |
| 12 | Radio group | `shared/components/Radio.tsx` | payment method candidates (F01, F21) | **E** | reference design uses *pills*, not radios → wrap in `SegmentedChoice` (see #21) |
| 13 | Toggle | `shared/components/Switch.tsx` | settings only | **R** | |
| 14 | File upload | `shared/components/FileUpload.tsx` + `UploadQueueList` + `useUploadQueue` + `idempotentUpload` | F26 verification evidence, F19 challan scan (if required) | **R** | reusable as-is |
| 15 | Information tooltip | `shared/components/InfoTooltip.tsx` + `FormField guidance` | field-level help everywhere | **R** | |
| 16 | Address form section | `features/farmers/components/...` + `LgdStateDistrictFields` | F06/F23/F26 | **E/N** | create `AddressFormSection` (state/district/block/GP/village/PIN/address) — currently only farmers/onboarding render it inline |
| 17 | Contact information section | inline in `PartnerIdentityFields`, `FpcBasicDetailsForm` | F23, F26 | **E/N** | `ContactDetailsSection` (contact person, mobile, landline, email) with the 10-digit-mobile vs landline rule the document demands |
| 18 | Bank details form | `features/business-partners/components/PartnerBankFields.tsx` | F11/F26 (display), partner forms (input) | **R/E** | reuse for input; add read-only `BankAccountSummary` for F11/F26 display |
| 19 | Identity details section | `shared/components/identity/*`, `security/RevealablePiiField` | F06 | **R** | masked display + reveal-with-reason already centralised |
| 20 | Document/attachment section | `features/*/components/print/*`, `FileUpload` | F03/F14/F17/F22/F27 | **F** | document bodies differ per type; shell is shared (#24) |
| 21 | Status / segmented selector | `Badge` + inline button groups | F04 filters, F09 filters, F18 filters, payment method | **N** | `SegmentedChoice` (single-select pill group, `aria-pressed`) and `FilterPills` |
| 22 | Remarks / description field | `Textarea` | F04, F16, F19, F22 | **R** | |
| 23 | Quantity + unit pair | — | F01, F12, F15, F19, F20, F21 | **N** | `QuantityUnitField`: numeric + unit select + normalized base quantity + inline conversion hint (`1 quintal = 100 kg`) |

**Existing near-duplicates worth consolidating (do not add more):**

| Duplicate today | Files | Action |
|---|---|---|
| Listing table cards | `features/farmers/components/directory/FarmersTableCard.tsx`, `features/stores/components/StoresTableCard.tsx`, `features/shareholders/components/directory/ShareholdersTableCard.tsx`, `features/farmer-surveys/components/directory/SurveysTableCard.tsx`, `features/business-partners/components/PartnerListingTable.tsx` | Leave as-is (working code). New features compose `Table` + `Pagination` directly and do **not** copy another table card. |
| KPI card rows | `features/stores/components/StoreStatsCards.tsx`, `StoreAnalyticsRow.tsx` | New `StatCard` is the shared shape; the store components are not refactored in this feature |
| Status badge mapping | inline ternaries in several components | New `StatusBadge` with one mapping table; migrating existing call sites is out of scope |
| Validation regexes | `businessPartner.schema.ts` (GSTIN, mobile), `FarmerBankKycStep.tsx` (IFSC), `shared/validation/schemas.ts` (Aadhaar, Verhoeff) | Move GSTIN/MOBILE/IFSC/PIN into `shared/validation/schemas.ts` as exported primitives; leave the existing copies untouched until a later cleanup |
| Currency formatting | ad-hoc `toLocaleString('en-IN')` in ~8 files | `MoneyValue`; new code uses it, existing code untouched |

---

## 3. Reusable form sections

These are **business-shaped** sections that recur across flows. Each is a composition of the primitives above, not a new framework.

| Section | Composed of | Reused by | Status |
|---|---|---|---|
| `FarmerSummaryCard` | `Card` + name/memberCode/status + location | F01, F02, F04, F06, F07, F08, F09, F10, F11, F21 | New |
| `ProductLineEditor` | `QuantityUnitField`, rate input, godown `EntitySelect`, `MoneyValue`, row actions | **F01 only** (editable row grid). F02 uses `AddItemComposer`; F03/F04 use `ProductCard` + `CartPanel`; F19 uses input cells in a read-only table | New |
| `StoreSelectCard` (godown / issue location) | `EntitySelect` over `/stores?storeType=Warehouse` + address summary | F01, F02, F16, F19, F21 | New |
| `PaymentMethodSelector` | `SegmentedChoice` + contextual summary lines | **F01, F04** (corrected — F02 has no payment method; it uses credit terms only) | New (feature-owned rules) |
| `TotalsCard` (was `PurchaseTotalsCard`) | label/value stack + `MoneyValue` + footnote | F01, F02, F13, F16, F21 | New — named generically after Flow 02 reuses it for "Order total"/"Invoice total" |
| `ApprovalActionBar` | `Button`, `ConfirmationModal`, reason `Textarea` | F04, F19 | New |
| `BankAccountSummary` | `Card`, masked fields, `Badge` verified, `RevealablePiiField` | F10, F11, F26 | New |
| `ContactDetailsSection` | `Input`s + mobile/landline rules | F23, F26, F10 | New (extracted from partner forms, not replacing them) |
| `AddressFormSection` | LGD fields + village select + PIN | F06, F23, F26 | New (thin wrapper over existing LGD components) |
| `DocumentLetterhead` | FPC name/address/CIN/GSTIN/PAN/email/phone/logo | F03, F14, F17, F22, F27 | New (reads existing `useFpcLetterhead`) |
| `TransactionTabStrip` | page tabs (Transactions / Account ledger / Withdrawals / Bank accounts) | F07, F08, F09, F10, F11 | New |
| `WorkflowStagePills` | Enter → Review → Receipt → Approval | F01–F04 | New |

**Explicitly feature-specific (must not be promoted to shared):** the purchase document body, the receipt modal copy, farmer eligibility rules, tax resolution, settlement rules, approval permission rules, and the produce-purchase Zod schemas.

---

## 4. Common validation patterns

### 4.1 What exists

| Concern | Where | Reuse |
|---|---|---|
| Form wrapper with validation-mode switch | `shared/forms/useFpcForm.ts` | **Yes — mandatory** |
| Server field errors → RHF | `shared/forms/apiErrors.ts` | **Yes** |
| Server form banner | `shared/forms/FormServerError.tsx` | **Yes** |
| Aadhaar (12-digit + Verhoeff) | `shared/validation/schemas.ts` (`aadhaarSchema`) | **Yes** |
| GSTIN / 10-digit mobile | `features/business-partners/schemas/businessPartner.schema.ts` (local constants) | Promote to shared primitives |
| IFSC | `features/farmers/components/FarmerBankKycStep.tsx` (local const, plus IFSC lookup API) | Promote pattern; reuse `onboarding/api/ifscApi` |
| Date normalisation | `shared/utils/date.ts` (`formatDateToISO`, `parseDateString`, `isPastDate`) | **Yes** |
| Wizard step gating | `shared/forms/wizard/useWizardValidation.ts` | **Yes** for multi-step flows |
| Pagination state | `shared/hooks/usePaginationState.ts` | **Yes** |

### 4.2 Patterns the new features need (build once, in `src/shared/validation/schemas.ts`)

| Primitive | Rule (source) | Consumers |
|---|---|---|
| `gstinSchema` | 15-char GSTIN regex (already in partner schema) | F23, F26 |
| `mobileSchema` | `^[6-9]\d{9}$` | F01 (farmer), F10, F23 |
| `landlineSchema` | 10–11 digits with STD, **never** accepted as mobile (Flow 05 §1.9) | F23, F26 |
| `ifscSchema` | `^[A-Z]{4}0[A-Z0-9]{6}$` | F10, F11, F26 |
| `pinCodeSchema` | 6 digits, first digit ≠ 0 | F06, F23 |
| `positiveQuantitySchema` | > 0, ≤ 3 decimals, ≤ available where applicable | F01, F12, F15, F19, F20, F21 |
| `positiveRateSchema` | > 0, ≤ 4 decimals | F01, F12, F16, F21 |
| `moneyAmountSchema` | > 0, 2 decimals, ≤ available balance (F10) | F10 |
| `purchaseDateSchema` | required, not in the future beyond a configured window (needs decision) | F01 |

**Rules that stay server-side only** (client may pre-validate for UX, server is authoritative): available balance, stock availability, farmer eligibility, voucher status transitions, duplicate submission, GST resolution, totals recomputation.

### 4.3 Validation architecture for Produce Purchase

- One Zod schema per *screen stage* in `src/features/procurement/schemas/producePurchase.schema.ts`:
  - `purchaseEntrySchema` (farmer + date + ≥1 line + each line: product, qty, unit, rate, godown + payment method)
  - `purchaseSubmitSchema` (re-validates the same payload plus idempotency key)
- Line-level errors mapped by index (`lines.<index>.quantity`), rendered by the row editor.
- Cross-field rules as Zod `.superRefine`: duplicate product in one voucher (policy TBD), quantity-unit consistency, total > 0.
- Server mirrors every rule with FluentValidation/DataAnnotations-style checks and returns RFC 7807 `errors` keyed `Lines[0].Quantity` → mapped case-insensitively by the existing handler.

---

## 5. Shared dropdowns and selectors

| Selector | Data source (existing endpoint) | Component | Notes |
|---|---|---|---|
| Farmer | `GET /api/v1/farmers?search=&status=&pageNumber=&pageSize=` (`farmersApi`) | `EntitySelect` + `FarmerSummaryCard` | Filter by eligibility **server-side** (OQ-03). Show `Ravi Kumar · F-001` exactly as the reference does |
| Commodity / product | `GET /api/v1/catalog/commodities/paged?search=&itemKind=PRODUCE` (`catalog.endpoints.ts`) | `EntitySelect` | Grade/category, unit and GST% come from the product, not typed by the user |
| Godown | `GET /api/v1/stores?storeType=Warehouse&status=Active` (`stores.endpoints.ts`) | `EntitySelect` | Label format `Jaipur Central · GD-001` (storeName · storeCode); confirm "GD-" prefix or use `StoreCode` as-is (OQ-09/OQ-13) |
| Verified bank account | Farmer bank accounts (`MemberBankAccountsSection` / bank account API) | `BankAccountSummary` list | Only `Verified` selectable (F10/F11) |
| Payment method | static enum | `SegmentedChoice` | Farmer wallet / Cash / Bank transfer |
| Status filters | static enum | `FilterPills` | All / Pending / Approved / Rejected |

All async selectors use the same pattern: debounce → `useInfiniteSelectOptions` → `Select` with `isLoading`/`hasMore`/`loadError`/`onRetry`; selected value carried as an id, label rendered from the picked option (never re-typed).

---

## 6. Reusable tables and dynamic rows

### 6.1 `Table<T>` (exists — reuse)

`data`, `columns[{id, header, cell, align, tone, widthClassName}]`, `getRowKey`, `isLoading`, `loadingState`, `error`, `emptyState`, `onRowClick`, `rowClassName`, `footer`, `ariaLabel`. Already renders the grey header band and row borders used by the reference screens.

**Audit clarification:** `footer` **already exists** and is what the totals rows in F07/F25/F27 use. The plans' earlier wording ("footer row missing") was inaccurate; only the convenience props below are genuinely new.

**Opt-in extensions requested by this feature (defaults preserve today's rendering):**
- `dense?: boolean` (compact reference-style rows)
- `footerRows?: ReactNode` (optional multi-row totals helper on top of the existing `footer`)
- `stickyHeader?: boolean`

### 6.2 `DynamicRowTable` (new shared)

Mechanics only: columns definition, `rows`, `onAdd`, `onRemove(index, { keepAtLeastOne })`, `onEdit(index)`, per-row error lookup, disabled states, keyboard order. Used by F01 (produce lines), F12/F15/F20 (order lines), F19 (receiving quantities), F21 (issue lines).

Business rules stay in the feature: default godown, rate resolution, tax resolution, unit conversion policy, duplicate-product policy, min-one-line rule.

**Reference-image nuance to reproduce:** in the entry table the first row shows only `Edit`, the second shows `Edit` + `Remove` (Flow 01 image 1). This is not explained by the document. Recommended behaviour: allow `Remove` on every row but keep at least one row (and disable `Remove` when only one row exists) — flagged as OQ-12.

### 6.3 Listing tables in this flow

| Screen | Table | Footer | Actions |
|---|---|---|---|
| F04 approval queue | Voucher / Farmer / Payment method / Amount / Status / Open | — | `Details` link opens the details card below |
| F04 details | Product / Quantity·unit / Rate / Amount | — | View receipt · Reject · Approve |
| F07 receipts | Receipt·date / Commodity / Quantity / Rate/kg / Amount / Settlement / Actions | Total row | View · Print |
| F08 ledger | Date / Reference / Entry·description / Credit / Debit / Running balance | Closing balance card | — |
| F09 withdrawals | Request ID / Date / Amount / Bank account / Payment / Approval | — | — |
| F11 bank accounts | Account holder / Bank name / Account number / IFSC / Branch / Verification | — | View account details · Use for withdrawal |

---

## 7. Existing components that must **not** be redesigned

`AppLayout`, `AppHeader`, `AppSidebar`, `navigation.config.ts`, `GlobalLoadingOverlay`, `NotificationProvider`, wizard shell (`WizardSharedComponents`), `FileUpload`/`UploadQueueList`, `ConfirmationModal`, `RevealablePiiField`/`IdentityLookupBanner`, print stylesheets, and all Farmers/Surveys/Stores/Buyers/Suppliers screens. Produce Purchase composes them; it does not restyle them.

If a shared component needs a new capability, add **opt-in props with unchanged defaults** and verify one existing consumer still renders identically (named in the feature plan's verification section).

---

## 8. Reuse strategy and architectural recommendations

1. **Two-layer reuse.** Layer A = generic primitives in `src/shared/components` (no business vocabulary). Layer B = domain sections in `src/features/procurement/components` (business vocabulary, flow-agnostic where possible, e.g. `ProductLineEditor`). Pages compose Layer B only.
2. **No universal form.** Do not build a schema-driven form generator. Each screen keeps an explicit Zod schema and explicit JSX; the planner explicitly rejected a universal form component per the brief.
3. **Extend, never fork.** Any missing capability is added to the existing component behind a default-off prop. Creating `Table2`/`Select2` for a flow is prohibited.
4. **One money formatter, one date formatter.** All new code uses `MoneyValue` and `src/shared/utils/date.ts`. Amount-in-words is rendered from an API field, not recomputed on the client.
5. **One status→badge map.** `StatusBadge` owns the mapping for `Draft / Submitted / Approved / Rejected / OnHold / Pending Settlement / Settled / Paid / Completed`.
6. **Feature-owned business logic.** Eligibility, tax, settlement, posting and permissions remain in the feature/backend; they never leak into `src/shared`.
7. **Registration of new shared pieces.** New shared components are exported from `src/shared/components/index.ts`; new validation primitives from `src/shared/validation/schemas.ts`; new endpoints from `src/shared/api/endpoints/index.ts` — matching current conventions.
8. **Test the shared pieces once.** Component tests for `MoneyValue`, `QuantityUnitField`, `DynamicRowTable`, `StatusBadge`, `SegmentedChoice`, `EntitySelect` payoff across all 27 features; feature tests cover only the business rules.

---

## 9. Build order for the reusable layer (before Produce Purchase UI)

| Step | Deliverable | Reason |
|---|---|---|
| 1 | `MoneyValue`, `MoneyValue` formatting helper (**display only**) | Used by every screen in the flow |
| 2 | `StatusBadge` + status map | Approval queue, receipts, ledger |
| 3 | `PageHeader` | Four screens immediately |
| 4 | `TabNav` + `WorkflowStagePills` + `FilterPills` | Four screens immediately |
| 5 | `StatCard` + `StatCardGrid` | Farmer transactions, withdrawals |
| 6 | `EntitySelect` (wraps `Select` + `useInfiniteSelectOptions`) | Farmer, product, godown pickers |
| 7 | `QuantityUnitField` + unit model | Line editor |
| 8 | `DynamicRowTable` | Line editor |
| 9 | `Table` opt-in props (`dense`, `footerRows`) | Entry, queue, receipts, ledger |
| 10 | `DocumentPreviewModal` + `DocumentLetterhead` | Receipt document |
| 11 | `AmountInWords` (renders API string) | Receipt document |

Shared validation primitives (`gstinSchema`, `mobileSchema`, `ifscSchema`, `positiveQuantitySchema`, …) are added in the same step as the first consumer.

---

## 10. Addendum v2 — findings from Buyer Buy Commodity (F12–F14)

Added after analysing the three buyer-sale screens. §1–§9 remain valid; this section records what Flow 02 changes in the reusable layer.

### 10.1 Components Flow 02 confirms as shared (no change to §2/§3)

| Component | Flow 02 usage | Note |
|---|---|---|
| `PageHeader` | "Enter produce sale" / "Review buyer order" with right-side actions | same label + H1 + description + actions shape |
| `EntitySelect` | Buyer (`BUY-001`), dispatch godown (`GD-001`), product (`Paddy`) | buyer options come from the existing buyers endpoint |
| `QuantityUnitField` | `45 KG` composer field | unit is shown with the quantity in the reference |
| `MoneyValue` | `₹30 / kg`, `₹3,600`, `₹5,000` | `/unit` suffix support required (already planned) |
| `TotalsCard` | "Order total" / "Invoice total" cards | **renamed from `PurchaseTotalsCard`** — it is not purchase-specific |
| `StatusBadge` | line status `Confirmed`, document status `Pending Delivery` | one map, extended with sales statuses |
| `Table` (`dense`) | 7-column product table (Product, SKU, Grade/category, Quantity, Unit rate, Amount, Line status) | identical rendering needs to Flow 01 |
| `Alert` (`tone="info"`, `variant="card"`) | blue "Order review" panel with heading | **confirmed reusable** — no new `InfoPanel` component is needed |
| `DocumentPreviewModal` + `DocumentLetterhead` + `AmountInWords` | PO modal with download/print/close | same shell, different body component |

### 10.2 New shared components this flow justifies

| Component | Why now | Consumers |
|---|---|---|
| `AddItemComposer` | The reference uses a distinct **add-row form** (Product + quantity + right-aligned `Add Item`) instead of Flow 01's editable row grid. The same composer reappears in the supplier and farmer carts (Flow 03 §3.3.3, Flow 04 §3.6) | F12, F15, F20 |
| `ReadOnlyLineTable` | A presentation-only line table (no actions column) appears in both review screens and both documents; distinct from `DynamicRowTable` which owns editing | F12, F13, F14, F17, F22 |
| `CreditTermsSummary` | "Payment terms / Due date / Credit limit" trio recurs in buyer documents and supplier payables | F13, F14, F23, F25, F27 |

### 10.3 Components Flow 02 does **not** need

`StageStepper` (no stage pills in the buyer flow), `TransactionTabStrip` (no tabs), `ApprovalActionBar` (no approval), `BankAccountSummary` (no farmer bank block on screen), `FilterPills` (no status filters), `CurrencyInput` (no amount entry). Their build order is unaffected; they stay sequenced for Flow 01.

### 10.4 Feature-to-component reuse matrix

| Component | F01–F05 | F06–F11 | F12–F14 | F15–F19 | F20–F22 |
|---|---|---|---|---|---|
| `MoneyValue` / `AmountInWords` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `PageHeader` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `EntitySelect` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `QuantityUnitField` | ✔ | — | ✔ | ✔ | ✔ |
| `DynamicRowTable` | ✔ | — | — | ✔ | ✔ |
| `AddItemComposer` | — | — | ✔ | ✔ | ✔ |
| `ReadOnlyLineTable` | ✔ | — | ✔ | ✔ | ✔ |
| `TotalsCard` | ✔ | — | ✔ | ✔ | ✔ |
| `StatusBadge` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `StageStepper` | ✔ | — | — | — | — |
| `FilterPills` | ✔ | ✔ | — | ✔ | — |
| `TabNav` / `TransactionTabStrip` | ✔ | ✔ | — | ✔ | — |
| `DocumentPreviewModal` / `DocumentLetterhead` | ✔ | — | ✔ | ✔ | ✔ |
| `ApprovalActionBar` | ✔ | — | — | ✔ | ✔ |
| `BankAccountSummary` / `CurrencyInput` | — | ✔ | — | — | ✔ |
| `CreditTermsSummary` | — | — | ✔ | — | — |
| `ProductCard` / `QuantityStepper` / `CartPanel` (Flow 03 addendum) | — | — | — | ✔ | ✔ |
| `PaymentMethodSelector` | ✔ | — | — | — | ✔ |
| `WalletDeltaCards` | — | ✔ | — | — | ✔ |
| `LedgerTable` / `LedgerSummaryCards` (Flow 05) | ✔ | — | — | — | ✔ |
| `PartnerProfileLayout` / `PartnerIdentityFields` / `PartnerBankFields` (Flow 05) | — | — | — | — | ✔ |
| `PeriodSelector` / `StatementDocument` / `ExportButton` (Flow 05) | ✔ | — | — | — | ✔ |
| `StatCard` | ✔ | ✔ | — | ✔ | ✔ |

### 10.5 Rule reaffirmed

The two flows share components, **never policies**. Buyer sale must not reuse Produce Purchase's approval status, wallet settlement, farmer block, or inward-stock rules; it must reuse its money, unit, selector, document and table mechanics. Any attempt to parameterise one "transaction form" across both directions was rejected during this analysis.

---

## 11. Addendum v3 — findings from Farmer Order Products (F20–F22)

Added after analysing Flow 04's three screens. §1–§10 remain valid; this section records what the farmer-purchase flow confirms, adds, or rules out.

### 11.1 Components Flow 04 confirms as shared

| Component | Flow 04 usage | Note |
|---|---|---|
| `ProductCard` | identical catalogue card (category chip, availability, name, pack, supplier, batch/expiry, price, GST chip, stepper/Add) | **the same catalogue as Flow 03** — one component, two audiences |
| `CartPanel` | `Your Order Cart`, `Clear all`, totals, `Proceed to Checkout` | same panel; the checkout CTA label changes to `Review Purchase` |
| `QuantityStepper` | `− 3 +`, `3 in cart` | no change |
| `FilterPills` | All / Seeds / Fertiliser / Pesticide / Equipment / Tools / Farming inputs | identical category list to Flow 03 |
| `ReadOnlyLineTable` | review screen's 7-column table (Product, SKU, Grade/category, Quantity, Unit rate, Amount, **Line status**) | needs one extra optional **status column** |
| `TotalsCard` | `Debit on issue ₹2,100`; subtotal/GST/grand total on the document | same label/value block |
| `EntitySelect` | farmer account, issue location | farmer options from the existing farmers endpoint |
| `FarmerSummaryCard` | `Ravi Kumar · F-001` in `Issue details` | already planned for Flow 01 |
| `PaymentMethodSelector` | `Take from Wallet` / `Cash` / `UPI` + wallet hint | **confirms it is not Produce-Purchase-specific** — same control, different option set |
| `DocumentPreviewModal` + `DocumentLetterhead` + `AmountInWords` | confirmation modal + document | same shell; **body and title differ** |
| `StatusBadge` | `Ready to issue` line status, `Pending Delivery` document status | one map with per-flow status sets |

### 11.2 New shared components this flow justifies

| Component | Why | Consumers |
|---|---|---|
| `WalletDeltaCards` | Four-card block `Opening balance / Purchase amount / Wallet debit / Closing balance` is a reusable balance-change presentation, not a farmer-specific one | F07, F10, F22, F25, F27 |
| `StockAvailabilityLabel` | "776 kg available" must be one formatted, labelled component with a defined source (already introduced by Flow 03) | F15, F20, F12 |
| `BalanceSourceNote` | Tiny caption distinguishing "account balance" vs "wallet available" vs "credit" — the reference shows three conflicting figures under similar labels | F08, F21, F25 |

### 11.3 Components Flow 04 does **not** need

`AddItemComposer` (this flow uses the catalogue + cart, not an add-row form), `DynamicRowTable` (no editable line rows anywhere in the three screens), `StageStepper`, `CreditTermsSummary`, `DocumentUpload`, `ApprovalActionBar`, `ReceiveQuantityTable`. Their absence here is evidence that the catalogue/cart pattern and the editable-row pattern are genuinely two different mechanisms and should stay separate.

### 11.4 Requested reusability matrix (Flow 04 view)

| Reusable Component | Farmer Order Products (F20–F22) | Produce Purchase (F01–F11) | Buyer Buy Commodity (F12–F14) | Order Stock from Supplier (F15–F19) | Other Features |
|---|---|---|---|---|---|
| Product selector | **Required** — catalogue grid of input products | Not used (produce lines are typed, not selected from a product master) | Required (produce product picker) | Required (supplier catalogue) | F05 supplier-linked products (read-only) |
| Commodity selector | Indirect — via product → `Commodity` | **Required** (commodity per line) | Required | Indirect (product → commodity) | F23–F24 category analytics |
| Quantity fields | **Required** (`− n +` stepper + unit) | Required (typed qty + unit) | Required (composer) | Required (stepper + receiving-now) | F19 receiving quantities |
| Dynamic item rows | **Not used** — cart lines are added from cards | **Required** (editable line grid) | Not used (composer) | Not used (cart) | F19 receipt lines (read-only + input column) |
| Pricing fields | Read-only from catalogue (₹52/kg, GST chip) | **Required** (user-entered rate) | Read-only from product | Read-only from catalogue | F25/F26 supplier payments |
| Order details | **Required** — issue details, payment method, debit | Required (date, godown, payment) | Required (buyer, terms, delivery) | Required (supplier, store, dates) | F23 purchase history |
| Payment / settlement block | **Required** — Wallet / Cash / UPI + wallet availability | Required — Wallet / Cash / Bank | Not used (credit terms only) | Not used (payable later) | F26 supplier NEFT/RTGS |
| Party summary card | Farmer (`Ravi Kumar · F-001`) | Farmer | Buyer + credit limit | Supplier + terms | F23 supplier header |
| Money + words | Document totals + words | Document totals + words | Document totals + words | Document totals + words | F27 statement |
| Document shell | Issue receipt (title **contested**) | Purchase receipt | Buyer order | Supplier PO | F25/F27 statements |
| Approval controls | **Not used** | Required | Not used | Not used | — |

### 11.5 Rule reaffirmed (four flows)

Four directions, four policies, one set of mechanics. The catalogue/cart pair is proven shared by Flow 03 and Flow 04 (same products, same prices, same GST, same panel), while Flow 01's editable-row grid and Flow 02's composer stay distinct. No "universal transaction form" was justified by this analysis either.

---

## 12. Addendum v4 — findings from Supplier Management (F23–F27)

Added after analysing Flow 05's five screens. §1–§11 remain valid; this section records the supplier/business-partner findings.

### 12.1 The supplier profile already exists — extend it, do not rebuild it

| Asset | Path | Current behaviour | Verdict |
|---|---|---|---|
| `PartnerProfileLayout` | `src/features/business-partners/components/PartnerProfileLayout.tsx` | partner header (initials, name, contact, code/category/status chips) + tabs `overview` / `details` / `transactions` / `documents`; bank-account CRUD, reveal, primary, delete; **transactions tab is a stub** | **E** — make the tab list a prop so supplier tabs can be added without changing the buyer screen |
| `PartnerIdentityFields` | `.../components/PartnerIdentityFields.tsx` | business name, GSTIN, PAN, contact person, mobile, landline, email | **R** |
| `PartnerBankFields` | `.../components/PartnerBankFields.tsx` | holder, account number, IFSC, bank, branch, account type | **R** (add verification later, not in the form) |
| `PartnerRevealModal` | `.../components/PartnerRevealModal.tsx` | reason-gated PII reveal | **R** |
| `PartnerListingTable` | `.../components/PartnerListingTable.tsx` | directory table | **R** |
| `commonPartnerSchema` / `bankAccountSchema` | `.../schemas/businessPartner.schema.ts` | GSTIN/PAN/mobile/PIN/IFSC/account validation | **R** — extend, never fork |
| `businessPartnersApi` | `.../api/businessPartnersApi.ts` | suppliers CRUD + status, bank CRUD + reveal, documents | **E** — add the five finance queries |

**Rule:** Supplier Details adds **no** new supplier form, identity section, address block, bank field or document uploader. It composes the ones above and adds finance views.

### 12.2 Components Flow 05 confirms as shared

| Component | Flow 05 usage | Note |
|---|---|---|
| `PageHeader` / breadcrumb | `Agri Business → All Suppliers → <name>` | existing pattern |
| `StatCard` / `StatCardGrid` | 4 KPI cards on overview **and** purchase history **with different labels per screen** (flagged D-21) | one component, one card spec |
| `Card` + `DetailRow` | business & contact details, payables, banking, inventory connection | `DetailRow` is local to the layout today → promote |
| `Table` (`dense`) | purchase history, purchase items, ledger, payments | add a **footer/summary row** |
| `Badge` | `SUP-001`, `Fertiliser`, `Active`, `Paid`, `Received`, `Cleared`, `Verified` | extend `StatusBadge` maps |
| `Modal` + `useFpcForm` | add/edit bank, reveal | existing |
| `PrintPortal` + `print-document.css` + `useFpcLetterhead` | account statement print | existing |

### 12.3 New shared components this flow justifies

| Component | Why | Consumers |
|---|---|---|
| `LedgerSummaryCards` | opening / credits / debits / closing quartet with an "as of" date | F25, F27, F08 (farmer, mirrored) |
| `LedgerTable` | posting date, reference, particulars, debit, credit, **running balance**, footer totals, credit/debit suffix | F25, F27, F08 |
| `PeriodSelector` | start + end + `Apply period`, with end ≥ start validation | F25, F27, F08 |
| `CategorySplitChart` | horizontal bars with amount per category and a total | F24 (and F01/F15 dashboards later) |
| `BankVerificationCard` | verified badge, method note, verified date, verified-by | F26, F04/F11 |
| `PaymentHistoryTable` | date, payment/invoice, mode, bank UTR, amount, status | F26, F27, F25 |
| `StatementDocument` | FPC letterhead + statement number + party block + period + journal + outstanding invoice | F27 (and buyer statements later) |
| `ExportButton` | CSV/PDF export with the applied filters | F24, F25, F26, F27 |

### 12.4 Components Flow 05 does **not** need

`ProductCard`, `CartPanel`, `QuantityStepper`, `AddItemComposer`, `DynamicRowTable`, `PaymentMethodSelector`, `CurrencyInput`, `StageStepper`, `ReceiveQuantityTable`. Flow 05 creates no transactions; its money surfaces are read-only.

### 12.5 Requested feature-to-component reuse matrix (Flow 05 view)

| Candidate | Existing path | Current behaviour | Features that use/need it | Direct reuse? | Extension? | Shared validation | Shared API/data | Must stay feature-specific |
|---|---|---|---|---|---|---|---|---|
| Business partner identity form | `features/business-partners/components/PartnerIdentityFields.tsx` | GSTIN, PAN, contact, mobile, landline, email, address | F23, F12, F03, buyer/supplier create | **Yes** | No | GSTIN 15, PAN 10, mobile 10, PIN 6 | `POST/PUT /suppliers`, `/buyers` | supplier category + payment terms |
| Partner profile layout | `PartnerProfileLayout.tsx` | header + 4 tabs + bank CRUD | F23, F24–F27, buyer profile | Yes | **Tabs as prop** | — | `GET /suppliers/{id}` | ledger/bank/statement tab content |
| Bank account fields | `PartnerBankFields.tsx` | holder, number, IFSC, bank, branch, type | F23, F26, buyer bank | Yes | No | IFSC `^[A-Z]{4}0[A-Z0-9]{6}$`, account 9–18 digits | `/business-partners/{id}/bank-accounts` | verification status/date/verifier |
| PII reveal | `PartnerRevealModal.tsx` | reason-gated reveal | F23, F26, F04, F11 | Yes | No | reason 3–300 | `/reveal`, `/reveal-mobile` | — |
| Document upload | `PartnerProfileLayout` documents tab + `BusinessPartnerDocument` | list/upload/delete | F23, F26 | Yes | No | type, size, content type | `/business-partners/{id}/documents` | cancelled-cheque evidence type |
| KPI row | `Card` + `StatCard` (planned) | ad-hoc today | F23, F24, F07, F18 | No | **New shared** | numeric formatting | metrics endpoints | which metrics, which period |
| Ledger table | none | — | F25, F27, F08 | No | **New shared** | debit/credit sign, running balance | ledger endpoints | payable vs receivable direction |
| Statement document | none (`PrintPortal` shell only) | — | F27 | Partial | **New shared** | period validation | statement endpoints | footer/outstanding-invoice block |
| Contact validation warning | none | — | F23 | No | **New shared** `InlineValidationBanner` | mobile ≠ landline | — | wording |

### 12.6 Rule reaffirmed (five flows)

Flow 05 proves the partner model: one `BusinessPartner`, roles as rows, one encrypted bank-account table, one document table. Supplier “details” is a **composition**, not a new form. The only genuinely new surface is the payables ledger, which must mirror the farmer ledger's mechanics with the opposite sign.

---

## 13. Consolidated registry (audit v5 — authoritative)

This section replaces the scattered component lists above. The **detailed matrix** (existing path, common vs differing fields, shared vs feature-specific validation, required props, verdict) is `03-cross-feature-reusable-components-matrix.md`; this is the summary.

### 13.1 Counts

| Category | Count |
|---|---|
| Input primitives catalogued | 34 |
| Business form sections | 22 |
| Table / repeatable-row patterns | 7 |
| Shared validation schemas / primitives | 7 |
| **Total reusable items** | **70** |
| Already existing (reuse or opt-in extension) | 41 |
| New shared builds required (`03` §6) | 17 |
| Must remain feature-specific (`03` §5) | 12 |

### 13.2 The three item-entry mechanisms (do not merge)

| Mechanism | Components | Flows | Why separate |
|---|---|---|---|
| Editable row grid | `DynamicRowTable` + `ProductLineEditor` | F01 (and F19's quantity column) | rows are authored in place, godown/rate typed per line |
| Catalogue + cart | `ProductCard` + `CartPanel` + `QuantityStepper` | F03, F04 | products are browsed and added, price is authoritative |
| Single add-row composer | `AddItemComposer` | F02 | one product at a time, right-aligned `Add Item` |

### 13.3 Existing components that must be reused, not re-created

`Input`, `Textarea`, `Select`, `MultiSelect`, `DatePicker`, `Checkbox`, `Radio`, `Switch`, `FileUpload`/`UploadQueueList`, `InfoTooltip`, `FormField`, `Badge`, `Alert`, `Card`, `Button`, `Modal`, `ConfirmationModal`, `Table`, `Pagination`/`usePaginationState`, `RowActionsMenu`, `ProgressBar`, `ImagePreview`, `Table`-based listing pattern, `PartnerProfileLayout`, `PartnerIdentityFields`, `PartnerBankFields`, `PartnerRevealModal`, `PartnerListingTable`, `LgdStateDistrictFields`/`VillageInfiniteSelect`, `PrintPortal`, `useFpcLetterhead`, `useFpcForm`, `useApiErrorHandler`, `useDebouncedValue`, `useInfiniteSelectOptions`.

### 13.4 Boundary rule

Shared layer owns **mechanics**: layout, masking, formatting, selection, table rendering, document chrome, validation primitives. Feature layer owns **policy**: which metrics, which statuses, which direction money and stock move, which prices apply, who may approve. No component in this registry may encode a business rule that differs between flows.
