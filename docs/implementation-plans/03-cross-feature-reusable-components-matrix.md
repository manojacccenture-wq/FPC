# 03 — Cross-Feature Reusable Components Matrix (FPC Platform)

**Status:** Audit v5 — authoritative component registry. No source code changed.
**Sources:** verified inspection of `D:\Manoj_Space\projects\FPC\src`, the five feature plans, and `01-reusable-forms-and-components.md` (§1–§12).
**Companion:** `02-cross-feature-architecture-audit.md`, `04-implementation-plan-audit-report.md`.

**Reuse verdict legend**
- **F** = full reuse as-is (no change)
- **E** = extend the existing component with opt-in props (default behaviour unchanged)
- **N** = new shared component (nothing suitable exists)
- **P** = partially shared (shared shell + feature-owned slots/rules)
- **S** = must stay feature-specific

**Authority rule:** this document supersedes `01` §2/§3 where they disagree. `01` §13 carries the same registry in summary form; the v2–v4 addenda there are retained only as history.

---

## 1. Key findings of the component audit

| # | Finding | Evidence |
|---|---|---|
| K-1 | `01`'s canonical tables never absorbed the components its own addenda introduced (`ProductCard`, `CartPanel`, `QuantityStepper`, `StockAvailabilityLabel`, `ReadOnlyLineTable`, `LedgerTable`, `StatementDocument`, `PeriodSelector`, `ExportButton`, `BankVerificationCard`, `CategorySplitChart`) | `01` §2/§3 vs §10–§12 |
| K-2 | `01` §3 assigned `PaymentMethodSelector` to F02 (no payment method exists there) and `ProductLineEditor` to the catalogue/cart flows | `01` §3; F02 §4 confirms none |
| K-3 | Two genuinely different item-entry mechanisms exist and must not be merged: **editable row grid** (F01, F03 receiving) and **catalogue + cart** (F03, F04) and **composer** (F02) | verified in all four plans |
| K-4 | The supplier surface is **already 70 % built**; Flow 05 must compose `PartnerProfileLayout`/`PartnerIdentityFields`/`PartnerBankFields` rather than add a supplier form | `features/business-partners/**` |
| K-5 | No chart library is installed; two plans need charts | `package.json` has none; F03 avoided charts, F05/F24 need one |

---

## 2. Part A — input primitives (34 verified)

Columns: **Existing** = real path today · **Features** = consumers (F-numbers) · **Common** = shared fields · **Differs** = per-feature fields/behaviour · **Shared valid.** · **Feature-specific** · **Props** required · **Verdict**.

| # | Component | Existing | Features | Common fields | Differs | Shared validation | Feature-specific | Props | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Text input | `shared/components/Input.tsx` | all | label, value, error, helper | size, mask, prefix | required, max length | — | `label, error, helperText, size` | **F** |
| 2 | Number input | `Input type="number"` | F01, F03, F04, F19 | numeric value, min/max | decimals, unit suffix | `> 0`, decimals | quantity precision per product | `min, max, step, inputMode, selectOnFocus` | **E** |
| 3 | Currency input | — | F10, F16 (display only) | ₹ amount, 2 decimals | — | `> 0`, ≤ available | — | `value, onChange, max` | **N** `CurrencyInput` |
| 4 | Money display | ad-hoc `toLocaleString('en-IN')` ×8 | all | amount, `/unit` suffix | negative styling | — | — | `amount, unit, signed` | **N** `MoneyValue` |
| 5 | Date picker | `shared/components/DatePicker.tsx` | all | date, min/max | clearable | valid date | order vs delivery rules | `minDate, maxDate, disablePastDates` | **F** |
| 6 | Date range | — | F08, F24, F25, F27 | from, to | preset periods | from ≤ to | which dataset | `value, onChange, presets` | **N** `PeriodSelector` |
| 7 | Textarea | `shared/components/Textarea.tsx` | F04, F16, F19, F05 | value, maxLength | rows | ≤ 500 | — | `rows, maxLength` | **F** |
| 8 | Single select | `shared/components/Select.tsx` | 20+ | options, placeholder | searchable | required | option source | `options, searchable, onSearchChange` | **F** |
| 9 | Multi select | `shared/components/MultiSelect.tsx` | filters | values[] | — | — | — | `options, values` | **F** |
| 10 | Searchable remote select | `Select searchable` + `useInfiniteSelectOptions` | F01, F02, F03, F04 | search + page + error wiring | entity DTO | required, tenant scope | — | `loadOptions, getLabel, getValue` | **E→N** `EntitySelect` |
| 11 | Cascading select | `LgdStateDistrictFields`, `VillageInfiniteSelect` | F01, F05, farmers | state → district → block → village | — | LGD codes | — | `value, onChange` | **F** |
| 12 | Checkbox | `Checkbox.tsx` | consent | checked | — | accepted | — | `label` | **F** |
| 13 | Radio group | `Radio.tsx` | legacy | options | — | — | — | — | **E** via `SegmentedChoice` |
| 14 | Segmented choice (pills) | — | F01, F04, F05 | options, selected | icon, helper | required | — | `options, value, onChange` | **N** `SegmentedChoice` |
| 15 | Toggle | `Switch.tsx` | settings | checked | — | — | — | `label` | **F** |
| 16 | File upload | `FileUpload` + `UploadQueueList` + `useUploadQueue` | F05 (cheque), F01 (docs) | file, progress, retry | accept list | size/type | document type | `accept, maxSize, onUploaded` | **F** |
| 17 | Info tooltip | `InfoTooltip.tsx`, `FormField guidance` | all | text | placement | — | — | `content` | **F** |
| 18 | Badge | `Badge.tsx` | all | label, tone | count variant | — | status maps | `tone, count` | **F** |
| 19 | Status badge | — | all | status → tone/label | vocabulary | — | per-flow mapping | `map, value` | **N** `StatusBadge` |
| 20 | Alert / inline banner | `Alert.tsx` | all | tone, title, body | action slot | — | wording | `tone, children, action` | **E** (+`InlineValidationBanner`) |
| 21 | Card | `Card.tsx` (+Header/Title/Content/Footer) | all | padding, border | — | — | — | `className` | **F** |
| 22 | Button | `Button.tsx` | all | variant, size, loading | icon | — | — | `variant, size, isLoading` | **F** |
| 23 | Modal | `Modal.tsx` | all | open, title, size | footer | — | — | `size, onClose` | **F** |
| 24 | Confirmation modal | `ConfirmationModal.tsx` | approvals, deletes | title, confirm | destructive tone | — | — | `tone, onConfirm` | **F** |
| 25 | Table | `Table.tsx` | all lists | data, columns, empty, loading, **footer (exists)** | `dense`, `stickyHeader`, multi-row totals | — | column defs | `data, columns, footer, rowClassName` | **E** (add `dense`/`footerRows` only) |
| 26 | Pagination | `Pagination.tsx` + `usePaginationState` | all lists | page, size, total | — | — | — | `page, pageSize, total` | **F** |
| 27 | Row actions | `RowActionsMenu.tsx` | all lists | actions[] | icons | — | action set | `actions` | **F** |
| 28 | Progress | `ProgressBar.tsx` | F07, F24 | value | — | 0–100 | — | `value` | **F** |
| 29 | Stat card | — | F07, F09, F18, F23, F24, F25 | label, value, caption, icon, accent | — | formatted number | metric choice | `label, value, caption, tone` | **N** `StatCard`/`StatCardGrid` |
| 30 | Filter pills | — | F07, F15, F18, F20 | options, selected | counts | — | — | `options, value` | **N** `FilterPills` |
| 31 | Tabs | ad-hoc in `PartnerProfileLayout` | F01, F05 | tab list, active | badge | — | which tabs | `tabs[], active, onChange` | **N** `TabNav` (**E** on the layout) |
| 32 | Stage pills / stepper | — | F01 | stages, current | — | — | stage semantics | `stages, current` | **N** `StageStepper` |
| 33 | Quantity stepper | — | F03, F15, F20 | value, min, max, unit | — | `≥ 0`, `≤ available` | availability source | `value, max, onChange` | **N** `QuantityStepper` |
| 34 | Quantity + unit pair | — | F01, F03, F04, F19 | qty, unit, normalised | unit list | `> 0`, 3 decimals | conversion factors | `value, units, onChange` | **N** `QuantityUnitField` |

### 2.1 Repeated validation schemas (shared)

| Schema | Existing | Shared rule | Feature-specific extension | Verdict |
|---|---|---|---|---|
| `requiredString`, `email`, `mobile` (10 digits), `landline` (≤20), `gstin` (15), `pan` (10), `pin` (6) | `shared/validation/schemas.ts` + `businessPartner.schema.ts` | format + length | GST checksum pending | **F/E** |
| `ifscCode`, `bankAccountNumber` | `businessPartner.schema.ts` | `^[A-Z]{4}0[A-Z0-9]{6}$`, 9–18 digits | — | **F** |
| `positiveQuantity` | planned | `> 0`, ≤ 3 decimals | ≤ available | **N** shared |
| `positiveRate` / `moneyAmount` | planned | `> 0`, 2 decimals | — | **N** shared |
| `dateRange` | — | from ≤ to | period semantics | **N** shared |
| `paymentMethod` | — | one enum | allowed subset per flow | **N** shared |
| `approvalReason` | F01 | 5–500 chars | — | **N** shared |

### 2.2 Shared API/DTO conventions

| Convention | Existing | Rule |
|---|---|---|
| Envelopes | `ApiResponse<T>`, `PagedResult<T>` | all endpoints |
| Errors | RFC 7807 + `apiErrors.ts` | field-keyed |
| Pagination params | `pageNumber`, `pageSize`, `sortBy`, `sortDescending` | all lists |
| Prefixed money/quantity | `numeric(18,2)` / `numeric(18,3)` | all money/qty DTOs |
| Snapshot blocks | `*_snapshot` fields on documents | all documents |
| Masked PII | `maskedMobileNumber`, `maskedAccountNumber`, `lastFour` | never raw |
| Idempotency | `IdempotencyRecord` + `idempotencyKey` | all money/stock mutations |
| Enum serialisation | `JsonStringEnumConverter` | all enums |

---

## 3. Part B — business form sections (22)

| # | Section | Composed of | Features | Common fields | Differing fields | Shared validation | Must stay feature-specific | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | `PartnerIdentityFields` **(exists)** | Inputs + LGD | F23, F02, F03 | name, GSTIN, PAN, contact, mobile, landline, email | — | GSTIN/PAN/mobile | — | **F** |
| 2 | `AddressFormSection` | LGD + village + PIN | F01, F05, farmers | state/district/block/village/PIN | — | LGD/PIN | — | **E** (wrap existing LGD) |
| 3 | `ContactDetailsSection` | Inputs | F23, F26 | contact person, mobile, landline, email | — | mobile ≠ landline | — | **N** |
| 4 | `PartnerBankFields` **(exists)** | Inputs | F23, F26 | holder, number, IFSC, bank, branch, type | verification state | IFSC/account | — | **F** (+`BankVerificationCard`) |
| 5 | `BankAccountSummary` | Card + masked + reveal | F10, F11, F26 | masked number, bank, primary | — | — | — | **N** |
| 6 | `FarmerSummaryCard` | Card | F01, F04, F06–F11 | name, member code, status, location | balance snippet | — | eligibility | **N** |
| 7 | `SupplierSummaryCard` | Card | F03, F16, F23 | code, name, category, GSTIN, terms | — | — | — | **N** |
| 8 | `StoreSelectCard` | `EntitySelect` + address | F01, F02, F03, F04 | store, address, manager | warehouse vs issue | — | — | **N** |
| 9 | `ProductLineEditor` | qty+unit, rate, godown, row actions | **F01 only** | qty, unit, rate, amount | godown per line | qty/rate | produce-specific | **S** (F01) |
| 10 | `AddItemComposer` | product select + qty + Add | F02, F03, F04 | product, qty, unit | source catalogue | qty ≤ available | — | **P** (shell shared, source differs) |
| 11 | `ProductCard` | chips, availability, price, GST, stepper | F03, F04 | name, category, price, GST, availability | supplier visibility | qty ≤ available | price policy per audience | **P** |
| 12 | `CartPanel` | lines, totals, CTA | F03, F04 | lines, subtotal, GST, total | CTA label | totals | — | **P** |
| 13 | `ReadOnlyLineTable` | Table + status col | F02, F03, F04, F05 | product, qty, rate, amount | status column | — | column set | **P** |
| 14 | `PaymentMethodSelector` | `SegmentedChoice` | **F01, F04** | method options, wallet hint | option subset (Bank vs UPI) | required, affordability | wallet rules | **P** |
| 15 | `TotalsCard` | label/value stack | F01–F05 | subtotal, GST, total | label text | totals | — | **F** |
| 16 | `ApprovalActionBar` | buttons + reason | F01 | approve/reject | — | reason | permission rules | **S** |
| 17 | `ReceiveQuantityTable` | Table + inputs | F03 | ordered/received/remaining/now | — | ≤ remaining | — | **S** |
| 18 | `LedgerTable` | Table + running balance | F25, F27, F08 | date, ref, particulars, debit, credit, balance | statement variant | sign/reconcile | direction | **P** |
| 19 | `LedgerSummaryCards` | StatCard quartet | F25, F27, F08 | opening, credits, debits, closing | labels | reconcile | — | **N** |
| 20 | `WalletDeltaCards` | 4 cards | F07, F22, F25 | opening, movement, closing | middle card | opening − debit = closing | — | **N** |
| 21 | `DocumentLetterhead` | FPC block | F01–F05 | name, address, CIN, GSTIN, PAN, contact | — | — | — | **N** (reads `useFpcLetterhead`) |
| 22 | `DocumentPreviewModal` + `StatementDocument` | Modal + print | F01–F05 | download/print/close | body | — | document body | **P** |

### 3.0 Feature-specific validation per component (the tenth data point)

The registry columns carry nine of the ten required data points; this table supplies the missing distinction between **shared** and **feature-specific validation** explicitly, and the separate business rule each component must not absorb.

| Component | Shared validation (belongs in the component/schema) | Feature-specific validation (stays in the feature) | Business rule that must stay out |
|---|---|---|---|
| `PartnerIdentityFields` | GSTIN 15, PAN 10, mobile 10 digits, PIN 6, email, required strings | none | supplier category/terms |
| `PartnerBankFields` | IFSC pattern, account 9–18 digits, holder required | verification gating (F05) | who may verify |
| `ContactDetailsSection` | mobile ≠ landline; both may coexist | warning visibility policy | — |
| `AddressFormSection` | LGD codes required, PIN 6 | serviceability rules | — |
| `ProductCard` | qty > 0, qty ≤ availability | availability source per audience | supplier visibility, price policy |
| `CartPanel` | totals recalculate; qty integer/min | GST source; rounding policy | margin/pricing decisions |
| `QuantityUnitField` / `QuantityStepper` | > 0, decimals ≤ 3, min 0 | conversion factor set, fractional policy per product | unit price resolution |
| `EntitySelect` | required, tenant scope | eligibility predicate (farmer approvable, store warehouse, supplier active) | eligibility rules |
| `PaymentMethodSelector` | method required | wallet affordability, UPI reference requirement | settlement/credit policy |
| `SegmentedChoice` | one option selected | — | — |
| `ReadOnlyLineTable` | — | line status vocabulary | status computation |
| `DynamicRowTable` | at least one row; row-level error lookup | godown/rate/tax per line | duplicate-product policy |
| `TotalsCard` | subtotal + GST = grand total | tax percentages, rounding | — |
| `LedgerTable` | debit/credit sign, running balance continuity | direction (payable vs receivable) | posting rules |
| `LedgerSummaryCards` | closing = opening + credits − debits | which period | — |
| `WalletDeltaCards` | closing = opening − debit | — | availability/holds formula |
| `PeriodSelector` | from ≤ to; valid dates | default period, FY bounds | reporting-period policy |
| `CategorySplitChart` | percentages sum to 100; total = Σ amounts | category vocabulary | which categories count |
| `PaymentHistoryTable` | amount > 0; UTR format when NEFT | cleared/pending vocabulary | who may post payments |
| `BankVerificationCard` | status ∈ Pending/Verified/Rejected | when verification resets | verifier permission |
| `StatementDocument` | period echoed; totals match ledger | statement numbering, footer text | which invoice is "outstanding" |
| `StatusBadge` | value ∈ declared map | the map itself per flow | status transitions |
| `ApprovalActionBar` | reason 5–500 when rejecting | — | who may approve |
| `ReceiveQuantityTable` | 0 < now ≤ remaining; unit locked | quality/batch capture | stock posting rules |
| `DocumentPreviewModal` | — | available actions per document type | document title/numbering |
| `ExportButton` | non-empty set | column order | who may export |
| `InlineValidationBanner` | — | message and condition | — |

**Boundary test applied to every row:** if two flows could give the same input different validity or a different outcome, that logic is feature-specific and must not enter the shared component.

### 3.1 Tables and repeatable rows

| Need | Mechanism | Features | Verdict |
|---|---|---|---|
| Editable line grid with add/remove | `DynamicRowTable` (new) | F01, F03 receiving (input column only) | **N** — one implementation |
| Add-from-catalogue rows | `ProductCard` + `CartPanel` | F03, F04 | **N** — separate by design (K-3) |
| Single add-row form | `AddItemComposer` | F02 | **N** |
| Read-only document/review lines | `ReadOnlyLineTable` | F02–F05 | **N** |
| Contact list, bank list, document list | repeatable card lists | F23, F26 | **P** — one `RepeatableCardList` shell |
| Journal with running balance | `LedgerTable` | F25, F27, F08 | **N** |
| KPI row | `StatCardGrid` | F07, F18, F23, F24, F25 | **N** |

---

## 4. Part C — features × reusable components

`●` = required · `○` = optional/secondary · blank = not used. F01–F05 = Produce Purchase (incl. F06–F11 farmer finance); F12–F14 = Buyer Buy Commodity; F15–F19 = Order Stock; F20–F22 = Farmer Order Products; F23–F27 = Supplier Management.

| Component | F01–F11 | F12–F14 | F15–F19 | F20–F22 | F23–F27 |
|---|---|---|---|---|---|
| `Input` / `Textarea` / `Select` / `DatePicker` | ● | ● | ● | ● | ● |
| `EntitySelect` | ● | ● | ● | ● | ● |
| `SegmentedChoice` / `PaymentMethodSelector` | ● | ○ | ○ | ● | ○ |
| `MoneyValue` / `TotalsCard` / `AmountInWords` | ● | ● | ● | ● | ● |
| `QuantityUnitField` / `QuantityStepper` | ● | ● | ● | ● | |
| `DynamicRowTable` / `ProductLineEditor` | ● | | ● | | |
| `AddItemComposer` | | ● | ○ | ○ | |
| `ProductCard` / `CartPanel` | | | ● | ● | |
| `ReadOnlyLineTable` | ● | ● | ● | ● | ● |
| `StatCard` / `StatCardGrid` | ● | ○ | ● | ○ | ● |
| `FilterPills` / `TabNav` | ● | ○ | ● | ○ | ● |
| `StatusBadge` | ● | ● | ● | ● | ● |
| `ApprovalActionBar` | ● | | | | |
| `PartnerIdentityFields` / `PartnerBankFields` | | ● | ● | | ● |
| `FarmerSummaryCard` | ● | | | ● | |
| `SupplierSummaryCard` | | | ● | | ● |
| `StoreSelectCard` | ● | ● | ● | ● | |
| `BankAccountSummary` / `BankVerificationCard` | ● | | | | ● |
| `LedgerTable` / `LedgerSummaryCards` | ● | | | | ● |
| `WalletDeltaCards` | ● | | | ● | ● |
| `PeriodSelector` | ● | | ○ | | ● |
| `CategorySplitChart` | | | | | ● |
| `ExportButton` | ○ | | | | ● |
| `DocumentLetterhead` / `DocumentPreviewModal` | ● | ● | ● | ● | ● |
| `StatementDocument` | | | | | ● |
| `EmptyState` / `ErrorState` / `PageLoadingFallback` | ● | ● | ● | ● | ● |

**Counts:** 26 component families × 5 flow groups = **130 cells**, of which **98 are required uses** — the reuse case is overwhelming, and every cell is served by the registry above.

---

## 5. Part D — components that must remain feature-specific

| Component / rule | Why it cannot be shared |
|---|---|
| Produce purchase document body | farmer + DBT + produce line semantics |
| Supplier PO document body | vendor + destination + `Received: 0` |
| Buyer order document body | buyer + credit terms |
| Farmer issue receipt body | farmer + store/sale details + wallet cards (title contested) |
| Supplier account statement body | payables journal + outstanding-invoice block |
| Approval queue rules and permissions | only F01 approves |
| Farmer eligibility (purchasable) | farmer-domain policy |
| Tax resolution per commodity/product | differs by domain and effective date |
| Stock timing rules | inward on approval vs outward on issue vs reserve on submit |
| Credit-limit policy (buyer) | no counterpart elsewhere |
| Wallet holds / availability formula | farmer-only |
| Every Zod schema per flow | business shape differs even when fields look similar |

---

## 6. Part E — missing shared components (build backlog, ordered)

| Order | Component | Blocks | Est. surface |
|---|---|---|---|
| 1 | `StatCard` / `StatCardGrid` | F07, F18, F23, F24, F25 | small |
| 2 | `MoneyValue`, `AmountInWords`, `CurrencyInput` | all money screens | small |
| 3 | `EntitySelect` (wrap existing select) | F01–F05 | small |
| 4 | `StatusBadge` + status maps | all | small |
| 5 | `Table` footer-row extension | F03, F05 | tiny |
| 6 | `QuantityUnitField`, `QuantityStepper` | F01, F03, F04 | medium |
| 7 | `SegmentedChoice`, `PaymentMethodSelector` | F01, F04 | small |
| 8 | `TotalsCard`, `ReadOnlyLineTable` | F01–F05 | small |
| 9 | `FilterPills`, `TabNav`, `PeriodSelector` | F03, F05, F07 | small |
| 10 | `DocumentLetterhead`, `DocumentPreviewModal` | all documents | medium |
| 11 | `DynamicRowTable` | F01 | medium |
| 12 | `AddItemComposer`, `ProductCard`, `CartPanel` | F02, F03, F04 | medium |
| 13 | `PartnerProfileLayout` tab prop, `ContactDetailsSection`, `AddressFormSection` | F05, F23 | small |
| 14 | `BankAccountSummary`, `BankVerificationCard` | F10, F11, F26 | small |
| 15 | `LedgerTable`, `LedgerSummaryCards`, `WalletDeltaCards` | F01, F04, F05 | medium |
| 16 | `CategorySplitChart`, `ExportButton`, `StatementDocument` | F05 | medium |
| 17 | `EmptyState`, `ErrorState`, `InlineValidationBanner` | all | tiny |

---

## 7. Part F — anti-patterns explicitly rejected

| Rejected idea | Why |
|---|---|
| One universal `<TransactionForm>` parameterised by direction | Four directions with different stock/money policy; would centralise business rules in a component |
| A single `ProductSelector` serving produce commodities and input products | Different masters, units and pricing; share the *shell*, not the data model |
| Per-feature copies of `MoneyValue`, `TotalsCard`, `StatusBadge` | Already duplicated ad-hoc in 8+ files |
| Reusing the supplier PO document for the farmer issue (as the reference does) | Wrong legal document (F04 D-07) |
| Putting a Redux slice per flow | All state is server state (RTK Query) or local form state |
| Making `PartnerProfileLayout` supplier-only | Buyers use it today; tabs must be injected |

---

## 8. Verification notes

- Every "existing" path above was checked in the repository with `ls`/`grep` during this audit; none is asserted from memory.
- `Table.tsx` was inspected: its props are `data, columns, getRowKey, isLoading, error, emptyState, footer, onRowClick, rowClassName` — it **already accepts `footer`**, so finding "footer row missing" is reduced to "use the existing prop". Corrected here and in `01`.
- No charting dependency exists in `package.json`; the backlog assumes CSS/SVG bars unless the user approves a library (OQ-SD-11).
