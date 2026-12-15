# 04 — Implementation Plan Audit Report (FPC Platform)

**Status:** Audit v5 — validation and documentation correction only. No application source code, API, schema or data was modified.
**Auditor inputs:** the 12 existing Markdown documents under `docs/implementation-plans/`, the original `Feature Documentation.docx` (re-extracted and re-read in full), and source verification of both repositories.
**Companions:** `02-cross-feature-architecture-audit.md` (findings A-01…A-24), `03-cross-feature-reusable-components-matrix.md` (component registry).
**Follow-on:** `05-master-feature-integration-and-implementation-blueprint.md` (created after this audit, 2026-12-14) — its §15.4 records ten documentation/code discrepancies (`X-01`–`X-10`) found while cross-checking the plans against the repositories, and §16.1 restates readiness per flow. The counts in §10 below describe the document set audited here and do not include `05`.

---

## 1. Documents reviewed

| # | Document | Lines | Top-level sections | Reviewed |
|---|---|---|---|---|
| 1 | `00-overall-feature-architecture.md` | 538 | 13 (+ addenda v2–v4) | ✔ |
| 2 | `01-reusable-forms-and-components.md` | 416 | 12 (+ addenda v2–v4) | ✔ |
| 3 | `features/produce-purchase/produce-purchase-implementation-plan.md` | 1,207 | 24 | ✔ |
| 4 | `features/produce-purchase/produce-purchase-checklist.md` | 266 | 14 groups, 178 checkboxes | ✔ |
| 5 | `features/buyer-buy-commodity/buyer-buy-commodity-implementation-plan.md` | 704 | 22 | ✔ |
| 6 | `features/buyer-buy-commodity/buyer-buy-commodity-checklist.md` | 207 | 11 groups, 137 checkboxes | ✔ |
| 7 | `features/order-stock-from-supplier/order-stock-from-supplier-implementation-plan.md` | 930 | 26 | ✔ |
| 8 | `features/order-stock-from-supplier/order-stock-from-supplier-checklist.md` | 106 | 12 groups, 76 checkboxes | ✔ |
| 9 | `features/farmer-order-products/farmer-order-products-implementation-plan.md` | 896 | 26 | ✔ |
| 10 | `features/farmer-order-products/farmer-order-products-checklist.md` | 104 | 9 groups, 80 checkboxes | ✔ |
| 11 | `features/supplier-details/supplier-details-implementation-plan.md` | 904 | 26 | ✔ |
| 12 | `features/supplier-details/supplier-details-checklist.md` | 115 | 10 groups, 89 checkboxes | ✔ |
| — | **Created by this audit** | | | |
| 13 | `02-cross-feature-architecture-audit.md` | new | 10 | ✔ |
| 14 | `03-cross-feature-reusable-components-matrix.md` | new | 8 | ✔ |

**Totals:** 5 feature implementation plans, 5 feature checklists, 2 architecture documents reviewed = **12**; 3 audit documents produced (`02`, `03`, `04`).

---

## 2. Feature coverage vs the original document

The document contains **5 business flows / 26 screens**, decomposed here into **27 stable feature IDs (F01–F27)**. Every one is covered.

| ID | Feature | Doc reference | Plan & section | Open items |
|---|---|---|---|---|
| F01 | Procurement purchase entry | F01 §1 | PP §2.1, §4.1, §5.1 | OQ-01, OQ-03 |
| F02 | Purchase review & submit | F01 §2 | PP §2.2, §4.2 | OQ-05 |
| F03 | Purchase document / receipt | F01 §3 | PP §2.3, §4.3, §5.1 | OQ-13 |
| F04 | Purchase approval queue | F01 §4 | PP §2.4, §4.4 | OQ-06 (accountant role) |
| F05 | Approval posting | F01 §4.5–4.7, §12.4 | PP §8, §11 | OQ-05, OQ-10 |
| F06 | Farmer individual overview | F01 §5 | PP §2.5, §5.2 | — |
| F07 | Farmer transactions | F01 §6 | PP §5.2 | OQ-16 |
| F08 | Farmer account ledger | F01 §7 | PP §5.2 | OQ-10 |
| F09 | Withdrawal history | F01 §8 | PP §5.2 | OQ-15 |
| F10 | New withdrawal request | F01 §9 | PP §5.2 | OQ-15 |
| F11 | Registered bank accounts | F01 §10 | PP §5.2 | — |
| F12 | Buyer sale entry | F02 §4 | BBC §2, §5 | BQ-01…05 |
| F13 | Buyer order review & submit | F02 §5 | BBC §2, §5 | BQ-05, BQ-08 |
| F14 | Sales document | F02 §6 | BBC §2, §5 | BQ-04, BQ-06 |
| F15 | Input catalogue & cart | F03 §3 | OSS §2.1, §5.1 | OQ-S01…03 |
| F16 | Supplier PO checkout | F03 §4 | OSS §2.2, §5.2 | OQ-S05, OQ-S06 |
| F17 | Supplier PO document | F03 §5 | OSS §2.3, §5.3 | OQ-S06, OQ-S07 |
| F18 | Purchase order tracking | F03 §6 | OSS §2.4, §5.4 | OQ-S11, OQ-S15 |
| F19 | Goods receipt & inward stock | F03 §7 | OSS §2.5, §5.5 | OQ-S09, OQ-S10, OQ-S12 |
| F20 | Farmer input catalogue & cart | F04 §3 | FOP §2.2, §5.1 | OQ-F20-01, 04, 06 |
| F21 | Farmer purchase review / issue | F04 §4 | FOP §2.3, §5.2 | OQ-F20-02, 08 |
| F22 | Farmer issue document & wallet posting | F04 §5 | FOP §2.4, §5.3 | OQ-F20-07, 08 |
| F23 | Supplier overview | F05 §1 | SD §2.1, §5.1 | OQ-SD-01, 13 |
| F24 | Supplier purchase history | F05 §2 | SD §2.2, §5.2 | OQ-SD-02, 04, 10 |
| F25 | Supplier ledger | F05 §3 | SD §2.3, §5.3 | OQ-SD-01, 05, 15 |
| F26 | Supplier bank account & payments | F05 §4 | SD §2.4, §5.4 | OQ-SD-06, 09 |
| F27 | Supplier account statement | F05 §5 | SD §2.5, §5.5 | OQ-SD-07, 16 |

**Coverage: 27/27 features.** No feature from the document lacks a plan section. Every screen (26) has a screen-level breakdown with field specification.

### 2.1 Requirements represented, by document section

| Document section | Represented in | Verified |
|---|---|---|
| Flow 01 §1–§10 (10 screens) | PP §2–§5, §12–§13 | ✔ |
| Flow 01 §11–§17 (rules, acceptance) | PP §7, §8, §20 | ✔ |
| Flow 02 §1–§14 (3 screens) | BBC §2–§5, §22 | ✔ |
| Flow 03 §1–§15 (5 screens) | OSS §2–§5, §21, §26 | ✔ |
| Flow 04 §1–§12 (3 screens) | FOP §2–§5, §25, §26 | ✔ |
| Flow 05 §1–§7 (5 screens) | SD §2–§5, §25, §26 | ✔ |
| Global acceptance checklists (27 / 32 items) | PP §20, SD §25, FOP §25, OSS §25 | ✔ |
| Business-partner relationship model | SD §10, `02` §4 | ✔ |

### 2.2 Requirements that the document leaves open (correctly marked, not invented)

| Area | Document statement | How the plans handle it |
|---|---|---|
| Flow 02 stock reservation timing | "not established" (§8.1) | BBC OQ/BQ-05 + `stock_reservations` proposal — never asserted |
| Flow 02 credit-limit enforcement | credit limit displayed, enforcement undefined | BBC BQ policy (off/warn/block) |
| Flow 03 batch/quality on receipt | PO terms promise verification; receipt screen has no fields | OSS OQ-S10 |
| Flow 04 fractional quantities | "does not establish" (§3.6) | FOP OQ-F20-06 |
| Flow 04 stage model | "Pending Delivery" vs "charged on issue" | FOP OQ-F20-08 |
| Flow 05 authoritative dataset | screens show two datasets | SD OQ-SD-01 |
| Flow 05 invoice source | not stated | SD OQ-SD-03 |
| Flow 01 accountant approver | `Accountant` role seeded with zero permissions | PP OQ-06 |

No plan silently invents a rule for any of these; each is an explicit open question with a stated default.

---

## 3. Accuracy findings

| # | Finding | Document / section | Severity | Status |
|---|---|---|---|---|
| B-01 | `01` §3 assigned `PaymentMethodSelector` to F02, which has no payment method | `01` §3 | Medium | **Corrected** |
| B-02 | `01` §3 assigned `ProductLineEditor` to F12/F15/F20/F21, which use composer/cart instead | `01` §3 | Medium | **Corrected** |
| B-03 | `00` §5.2 modelled the shared stock ledger as commodity-only, incompatible with input stock | `00` §5.2 | High | **Corrected** |
| B-04 | `Table` already supports a `footer` prop; the component matrix described the footer as missing | `01` §6.1; `03` §2 row 25 | Low | **Corrected** (footer exists; only `dense`/`footerRows` are new) |
| B-05 | Flow 05 plan defined `supplier_ledger_entries` while its own §9.3 said "reuse the ledger service" | SD §14, §17 | High | **Corrected** (`party_ledger_entries`) |
| B-06 | Flow 03/04 defined a second stock pair (`inventory_events`, `input_stock_balances`) | OSS §17, FOP §17 | High | **Corrected** |
| B-07 | F01 defined `PurchasePaymentMethod` with 3 members; F04 defined `PaymentMethod` with 4 | PP §11, FOP §13.2 | Medium | **Corrected** |
| B-08 | Flow numbering in the document contradicts itself (Flow 04 §10) | doc preamble; all plans | Medium | **Documented**, section order used |
| B-09 | Flow 05 folder (`supplier-details`) names one screen but scopes five | SD header | Low | **Documented** |
| B-10 | Backend `MobileNumber` accepts 10–16 chars, contradicting the 10-digit rule | `CommonPartnerInputDto`; SD V-04 | High | **Recommendation** (code change, not applied) |
| B-11 | GSTIN validated by length only, no checksum | `CommonPartnerInputDto`; SD V-02 | Low | **Recommendation** |
| B-12 | No plan defines a document-type registry; all flows emit "PURCHASE ORDER" | PP §4.3, OSS §5, FOP D-07 | High | **Clarification** (A-11) |
| B-13 | Permission naming varies across plans | PP §15, OSS §18, FOP §18, SD §18 | Low | **Recommendation** (A-16) |
| B-14 | Two "SKU" models with near-identical names | BBC §16, OSS §16 | Medium | **Recommendation** (A-08) |
| B-15 | All five checklists already contain the required gate groups; depth varies (76–178 items) | all checklists | Low | **Verified**, no change needed |

---

## 4. Cross-feature dependency issues

Full matrix in `02` §3; the issues that matter:

| # | Issue | Consequence if unaddressed |
|---|---|---|
| D-1 | F02, F03, F04, F05 all post stock/ledger; only F01 originally owned the ledger | Four implementations of balance maths |
| D-2 | F04 is not independently buildable (needs F03 catalogue + F01 ledger) | Duplicate catalogue or premature abstractions |
| D-3 | F05 needs F03 purchases but F03 has no invoices | F05 cannot produce the ledger it designs |
| D-4 | F02's `sales_product_skus` has no master today | F02 cannot price any line |
| D-5 | Supplier purchase reference split across `PO-` and `PUR-IN-` | Statements cannot reconcile to POs |
| D-6 | No flow owns buyer receivables or farmer credit sales | Clearly stated as out of scope, not a silent gap |

**Circular dependencies: none.** The DAG is `P → F01 → {F02, F04}`, `P → F03 → {F04, F05}`, `F01 → {F04, F05}`.

---

## 5. Frontend architecture issues

| # | Issue | Evidence | Correction |
|---|---|---|---|
| FE-1 | `01` canonical component tables contradicted its addenda | `01` §2/§3 vs §10–§12 | `01` §13 + `03` are authoritative |
| FE-2 | `PartnerProfileLayout` hard-codes four tabs; F05 needs five supplier tabs while buyers must not change | `PartnerProfileLayout.tsx` line 46 | Tabs become props (SD §13.2) |
| FE-3 | No chart library installed, yet F05's category split needs one | `package.json` | CSS/SVG bars (OQ-SD-11) |
| FE-4 | Money formatting duplicated ad-hoc in ~8 files | verified `grep` | `MoneyValue` in the shared backlog |
| FE-5 | Every plan correctly avoids new Redux slices and unnecessary `useEffect` | 5 plans | verified compliant |
| FE-6 | Routing additions are non-colliding in all five plans | `roles/fpc-admin/routing/index.tsx` | verified |

---

## 6. Backend architecture issues

| # | Issue | Evidence | Correction |
|---|---|---|---|
| BE-1 | No financial ledger, wallet, stock or sales entity exists | `grep` for wallet/`PaymentMethod`/`StockMovement` → no matches | F01 must build the backbone first |
| BE-2 | Business Partner roles already exist; Flow 05 correctly extends them | `BusinessPartnerEntities.cs` | verified; no duplicate org table proposed |
| BE-3 | Mobile validation too loose | `CommonPartnerInputDto` | tighten to 10 digits (B-10) |
| BE-4 | Three permission-seeding sites must stay in sync (`Permissions.cs`, `DbInitializer`, `AuthHelpers`/`AuthService.Workflows`) | verified | every plan names all of them |
| BE-5 | RLS policy name consistent across all plans | `fpc_tenant_isolation_policy` | verified |
| BE-6 | Ledger/stock writers must be single-owner services | corrected by A-01/A-02 | `IPartyLedgerService` + stock posting service |

---

## 7. Corrections completed

| # | Correction | Files |
|---|---|---|
| 1 | Stock ledger/balance names unified | OSS, FOP, SD plans + 2 checklists, `00` |
| 2 | Party ledger unified as `party_ledger_entries` | PP, FOP, SD + checklists, `00` |
| 3 | Payment enum unified as `PaymentMethod` (4 members) | PP |
| 4 | `01` §3 consumer corrections | `01` |
| 5 | `00` §5.2 stock table generalised | `00` |
| 6 | Consolidated component registry | `01` §13, `03` |
| 7 | Reference/numbering registry | `02` §6, `00` §14 |
| 8 | Status-vocabulary registry | `02` §7 |
| 9 | Dependency matrix + ownership table | `02` §3–§4 |
| 10 | Audit findings register (24) | `02` §8 |
| 11 | Readiness assessment | `04` §9 |
| 12 | Per-plan correction notes | PP, OSS, FOP, SD |

**No requirement, business rule, acceptance criterion or open question was deleted.** The only semantic changes are table/enum names, which now match a single shared model.

---

## 8. Unresolved questions

**Count:** 89 feature-level open questions (PP 21, BBC 18, OSS 18, FOP 16, SD 16) plus 10 architecture-level questions in `00` §10. None blocks *documentation* approval; ~12 block *implementation*.

### 8.1 The 12 decisions needed before coding

| # | Decision | Blocks | Options |
|---|---|---|---|
| 1 | Stock model: one ledger for produce + inputs, or two with one posting service | F01, F02, F03, F04 | merged (recommended) / split |
| 2 | Party ledger: one `party_ledger_entries` or two tables | F01, F04, F05 | merged (recommended) / split |
| 3 | Produce stock timing for buyer sales (reserve on submit vs deduct on dispatch) | F02 | reserve (recommended) |
| 4 | Credit-limit enforcement for buyers | F02 | off / warn / block |
| 5 | Seller-side invoice source for suppliers (from receipt vs manual) | F05 | from receipt (recommended) |
| 6 | Supplier purchase reference scheme (`PO-` vs `PUR-IN-`) | F03, F05 | PO = order, PUR-IN = inward voucher |
| 7 | Farmer purchase stage model (single issue vs order→issue) | F04 | single (recommended) |
| 8 | Farmer document type/title | F04 | issue receipt |
| 9 | Wallet vs account balance vs available credit definitions | F01, F04 | three explicit fields |
| 10 | Input catalogue ownership (tenant vs global) and availability source | F03, F04 | tenant catalogue |
| 11 | GST arithmetic and rounding policy across all flows | all | net + GST, per-line rounding |
| 12 | Accountant approver role for the approval queue | F01/F04 | grant permissions or FpcAdmin only |

### 8.2 Questions explicitly marked as unverified in the document (stay open by design)

Flow 02 stock timing and credit enforcement; Flow 03 batch/quality and challan uniqueness; Flow 04 fractional quantities and stage model; Flow 05 authoritative dataset, invoice source and statement persistence.

---

## 9. Readiness assessment

| Flow | Documentation | Implementation | Blockers |
|---|---|---|---|
| F01 Produce Purchase | **Ready** | **Blocked** | stock/ledger/money backbone must be built; 6 decisions (1, 2, 9, 11, 12) |
| F02 Buyer Buy Commodity | **Ready** | **Blocked** | needs F01 stock; no produce SKU/price master; 3 decisions (3, 4, 11) |
| F03 Order Stock from Supplier | **Ready** | **Blocked** | input catalogue + stock decisions; 3 decisions (1, 10, 11) |
| F04 Farmer Order Products | **Ready** | **Blocked** | needs F03 + F01; 4 decisions (2, 7, 8, 9) |
| F05 Supplier Management | **Ready** | **Blocked** | needs F03 purchases + ledger; 3 decisions (2, 5, 6) |

**Verdict:** documentation is **internally consistent and complete** after this audit; no flow is implementation-ready until the 12 decisions above are made. Recommended decision order: 1 → 2 → 9 → 11 → 12 (platform backbone), then 3 → 4 → 10 (catalogue/stock policy), then 5 → 6 (supplier finance), then 7 → 8 (farmer sale).

**Recommended build order:** `P` (platform primitives) → F01 → F03 → F02 → F04 → F05, with shared components built once in the order given by `03` §6.

---

## 10. Final counts

| Metric | Value |
|---|---|
| Feature implementation plans reviewed | **5** |
| Feature checklists reviewed | **5** |
| Supporting architecture documents reviewed | **2** (`00`, `01`) |
| Audit documents created | **3** (`02`, `03`, `04`) |
| Features identified in the original document | **27** (F01–F27 across 5 flows / 26 screens) |
| Features with a dedicated plan section | **27 / 27** |
| Reusable items catalogued | **70** (34 input primitives, 22 business form sections, 7 table patterns, 7 validation schemas) |
| New shared components required | **17 build entries** (`03` §6) |
| Components that must stay feature-specific | **12** (`03` §5) |
| Cross-feature dependencies identified | **20** (`02` §3.1) |
| Circular dependencies found | **0** |
| Inconsistencies found | **24** (14 confirmed & corrected, 4 recommendations, 6 clarifications) |
| Additional accuracy findings | **15** (B-01…B-15) |
| Documentation corrections completed | **12** correction groups across **12 existing files**, plus 3 audit documents created |
| Source paths cited and verified | **126** (28 exist and are correctly cited as existing; 98 are proposed new files; 0 false "exists" claims) |
| Cross-document contradictions after correction | **0** (stale names, filename references, feature IDs, status reuse, write ownership all checked) |
| Open questions remaining | **99** (89 feature-level + 10 architecture-level) |
| Implementation-blocking decisions | **12** |
| Application source files modified | **0** |
| Database structures or data modified | **0** |
| Migrations created or executed | **0** |
| Packages installed | **0** |

---

## 11. Path verification (final-check item 7)

Every source file path cited across the 15 documents was extracted mechanically and tested against the two repositories.

| Measure | Result |
|---|---|
| Distinct source paths cited | **126** |
| Cited paths that exist today | **28** — all cited as existing and verified present |
| Cited paths that do not exist | **98** — every one is a **proposed new file** in a "new files" section or a wildcard/placeholder (`*`, `<domain>`, `<role>`, `<timestamp>`) |
| False "already exists" claims | **0** |

Exist verified (sample): `src/app/api/baseApi.ts`, `src/app/api/tagTypes.ts`, `src/features/business-partners/components/PartnerProfileLayout.tsx`, `src/features/fpc/hooks/useFpcLetterhead.ts`, `src/Fpc.Api/Extensions/ServiceCollectionExtensions.cs`, plus the 23 others in the same set.

Non-existent paths are all intentional targets, e.g. `src/shared/components/{MoneyValue,StatCard,LedgerTable,ProductCard}.tsx` (new shared builds), `src/Fpc.Domain/Entities/{Procurement,Inventory,Sales,SupplierProcurement,FarmerPurchase,FarmerFinance}Entities.cs` (new domain files) and `src/Fpc.Infrastructure/Migrations/<timestamp>_…` (future migration). One near-miss worth recording: `src/roles/fpc-admin/features/farmers/pages/FarmerOverviewPage.tsx` is cited **only** in PP §10.1 and §18.1 "new files" — the existing farmer pages are `FarmersPage`, `FarmerWizardPage` and `FarmerAcknowledgementPage`, so the citation is correctly a proposal, not an assumption.

### 11.1 Cross-document contradiction scan

| Check | Method | Result |
|---|---|---|
| Retired table/enum names | `grep` for `farmer_ledger_entries`, `supplier_ledger_entries`, `inventory_events`, `input_stock_balances`, `PurchasePaymentMethod`, `farmer_sales` | only one deliberate explanatory mention in `00` §13.4b; no stale usage |
| Cross-document filename references | every `0N-*.md` and `*-plan/checklist.md` token resolved on disk | **0 missing** |
| Feature ID collisions | F01–F27 unique across plans and `00` §1 | none |
| Status vocabulary reuse | searched each flow for foreign status enums | none (F02–F05 do not use `ApprovalStatus`) |
| Stock/ledger posting ownership | ownership table vs each plan's write statements | single writer per table |

## 12. Confirmation statement

- No file under `src/` in either repository was modified (`git status`: frontend shows only the untracked `docs/implementation-plans/` tree; backend shows only pre-existing `docs/db-cleanup/*` changes untouched by this work).
- No database schema, migration or record was created, altered or executed.
- No API was changed and no package was installed.
- Every "existing component/entity" claim in `02`, `03` and `04` was verified in the repository during this audit.
- All previously valid documentation is preserved; addenda were retained as history and superseded only where they contradicted the consolidated registries.

**Awaiting approval of the corrected documentation before any implementation begins.**
