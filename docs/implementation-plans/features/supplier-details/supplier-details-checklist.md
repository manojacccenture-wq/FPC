# Supplier Details / Supplier Management — Implementation Checklist

**Companion to:** `supplier-details-implementation-plan.md` (Flow 05, F23–F27)
**Rule:** tick in order; a group is complete only when its verification passes. Nothing is implemented — every box starts unchecked.

**Gate G0**
- [ ] OQ-SD-01…OQ-SD-16 answered (especially OQ-SD-01 authoritative dataset and OQ-SD-03 invoice source)
- [ ] Flow 03 purchase orders, receipts and input stock exist
- [ ] Flow 01 ledger writer + document sequences exist
- [ ] Confirmed no supplier/business-partner code changed since this plan was written

## 1. Business Partner integration
- [ ] **No new supplier/organisation table** created — reuse `business_partners`, `suppliers`, `business_partner_roles`
- [ ] Bank accounts stay on `business_partner_bank_accounts` (shared by buyer and supplier roles)
- [ ] Documents stay on `business_partner_documents` (cancelled cheque uses `DocumentType`)
- [ ] `PartnerProfileLayout` extended with an optional `tabs` prop; **default output unchanged**
- [ ] Buyer profile verified unchanged (same tabs, same behaviour)
- [ ] One partner that is both buyer and supplier shows one identity and both role chips
- [ ] `PartnerIdentityFields` / `PartnerBankFields` / `commonPartnerSchema` reused, not forked

## 2. Database
- [ ] `business_partner_bank_accounts` + `verification_status`, `verified_at_utc`, `verified_by_user_id`, `verification_notes` (nullable, backfilled `Pending`)
- [ ] `supplier_invoices` (unique invoice number per supplier)
- [ ] `supplier_payments` (unique payment number, UTR, beneficiary snapshot)
- [ ] `party_ledger_entries` (unique reference+type for idempotent posting)
- [ ] EF configurations: enums→string, `numeric(18,2)`, filtered unique indexes, CHECK constraints
- [ ] Migration `AddSupplierFinanceAndBankVerification` + RLS `ENABLE`/`FORCE`/policy on the three new tables
- [ ] `Down()` reverses cleanly; no existing row altered or deleted
- [ ] Verify with `dotnet ef migrations script` (not applied)

## 3. Backend
- [ ] Extend `BusinessPartnerBankAccount` entity + configuration
- [ ] `SupplierInvoice`, `SupplierPayment`, `SupplierLedgerEntry` entities + enums
- [ ] `ISupplierFinanceService` split Queries / Workflows / Document
- [ ] Posting: invoice → credit ledger; payment → debit ledger; running balance under lock
- [ ] Closing = opening + credits − debits, asserted in tests
- [ ] Outstanding = total − applied payments (≥ 0); partial payments supported
- [ ] Payment requires `Verified` primary beneficiary; bank edit resets verification to `Pending`
- [ ] Payment stores `beneficiary_snapshot`; historical rows never rewritten
- [ ] Reuse `IPartyLedgerService` and `IDocumentSequenceService` — no second ledger implementation
- [ ] **One aggregation source** for overview KPIs, ledger summary and statement totals
- [ ] Mobile validation tightened to exactly 10 digits starting 6–9 (fixes D-03); release note written

## 4. APIs
- [ ] `GET /suppliers/{id}/overview`
- [ ] `GET /suppliers/{id}/purchases` (+ items, category-split, stock-received)
- [ ] `GET /suppliers/{id}/ledger` + `/ledger/export?format=csv`
- [ ] `GET /suppliers/{id}/payments` + `POST /suppliers/{id}/payments`
- [ ] `POST /suppliers/{id}/invoices`
- [ ] `POST /suppliers/{id}/bank-accounts/{bankId}/verify`
- [ ] `GET /suppliers/{id}/statement?from&to` + `/statement/download`
- [ ] Existing supplier CRUD, bank CRUD, documents and reveal untouched
- [ ] All new endpoints `[RequirePermission]` + tenant scoped; `ApiResponse<T>`/`PagedResult<T>`; RFC 7807

## 5. Frontend
- [ ] `supplierFinance.endpoints.ts` + `supplierFinanceApi`; `SupplierFinance` tag invalidated on postings
- [ ] `SupplierProfilePage` extended to host supplier tabs (overview uses new KPI cards)
- [ ] Supplier overview: 4 KPIs, business & contact details, payables, banking, inventory connection, latest purchase, contact warning
- [ ] Duplicate `Payment & procurement` card removed or made the sole KPI source (OQ-SD-13)
- [ ] Purchase history: KPIs, category chart, stock-received card, filterable/paginated table, item table with total row
- [ ] Ledger tab: summary cards, filterable table with running balance + footer totals, CSV export
- [ ] Bank tab: masked account, verification card, payments table with UTR and status
- [ ] Statement tab: period selector, document, print, download, outstanding-invoice block
- [ ] `Record purchase` navigates to Flow 03 with the supplier prefilled
- [ ] Routes: `/fpc/suppliers/:supplierId/{purchases,ledger,bank-account,statement}`
- [ ] Period survives refresh, print and download (URL search params)
- [ ] No `useEffect` beyond URL↔form hydration; no new Redux slice

## 6. Shared components
- [ ] `LedgerSummaryCards` (opening / credits / debits / closing + as-of)
- [ ] `LedgerTable` (running balance, credit/debit side, footer totals, statement variant)
- [ ] `PeriodSelector` (start ≤ end validation)
- [ ] `CategorySplitChart` (amount + percentage, total = Σ)
- [ ] `PaymentHistoryTable`
- [ ] `BankVerificationCard`
- [ ] `StatementDocument`
- [ ] `ExportButton`
- [ ] `InlineValidationBanner`
- [ ] Exported through `src/shared/components/index.ts`; component tests

## 7. Validation
- [ ] V-01…V-22 implemented
- [ ] Mobile exactly 10 digits, never equal to the landline
- [ ] IFSC `^[A-Z]{4}0[A-Z0-9]{6}$`; account 9–18 digits
- [ ] GSTIN/PAN/PIN as specified (checksum if OQ-SD-08 approves)
- [ ] Statement end ≥ start; ledger period default applied
- [ ] Running balance and closing recomputed server-side only
- [ ] Invoice/payment idempotency (unique reference + idempotency key)

## 8. Security
- [ ] `supplierFinance:view|export|manage` + `bankAccount:verify` seeded in all four seeding sites
- [ ] Cross-tenant supplier/ledger/payment/statement ⇒ 404
- [ ] `TsfAdmin` read-only: cannot post invoices/payments or verify banks
- [ ] Reveal and export audited with the acting user
- [ ] RLS verified on the three new tables

## 9. Testing
- [ ] FE unit: formatting, percentages, sign convention, period validation, masking
- [ ] FE component: ledger table/summary, period selector, chart, verification card, payments table, statement
- [ ] FE integration (MSW): tab navigation, period change, export, print
- [ ] BE unit: posting direction, running balance, outstanding, statement totals and numbering
- [ ] BE integration: invoice credit + payment debit + reconciliation; unverified beneficiary rejected; bank change preserves snapshots
- [ ] Persistence: additive migration, backfilled `Pending`, unique constraints
- [ ] Duplicate validation: GSTIN/PAN per FPC, invoice number, payment submit
- [ ] Regression: buyers directory/profile/form, supplier CRUD, bank CRUD, documents, reveal
- [ ] Consistency test: overview KPI == ledger credits/debits/closing for the same period
- [ ] `npm run test`, `npm run lint`, `npm run build`, `dotnet build`, `dotnet test tests/Fpc.Tests`

## 10. Deployment verification
- [ ] Migration applied in a non-production environment; existing supplier/bank rows intact
- [ ] Walk all five screens with the reference supplier; verify ₹1,56,564 − ₹1,37,814 = ₹18,750 and 28,750 − 10,000 = 18,750
- [ ] Overview, ledger and statement agree for the same period; bank account is the same everywhere
- [ ] Print/download statement matches the applied period and includes the outstanding invoice
- [ ] No duplicate supplier, address, contact, bank or document tables in the schema diff
- [ ] `00-…` §13 and `01-…` §12 updated with the final decisions
