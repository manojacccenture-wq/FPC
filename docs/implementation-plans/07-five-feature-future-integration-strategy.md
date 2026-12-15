# 07 — Five-Feature Future Integration Strategy (Solo-Developer Roadmap)

**Status:** Strategy & Planning Only — **No source code, API, schema, migration, or database was modified.**  
**Goal:** Enable a single developer to build **Produce Purchase** first so that **Order Stock from Supplier**, **Farmer Order Products**, **Supplier Details**, and **Buyer Buy Commodity** plug into the same shared foundations without rework or duplication.

---

## 1. Core Architectural Principle for Solo Development

- **Share engines, keep workflows independent:** Put cross-feature mechanics (stock posting, party ledger, sequence numbering, GST lookup, money/unit conversion) into small, single-purpose services (`IStockPostingService`, `IPartyLedgerService`, `FpcDocumentSequence`). Keep each feature's voucher/order state machine (`PurchaseVoucher`, `SupplierPurchaseOrder`, `BuyerSaleOrder`, `FarmerProductOrder`) in its own feature folder.
- **No premature framework:** Do not build a generic "universal order engine" across all 5 features. Each feature has distinct approval, delivery, and settlement rules (e.g., Produce Purchase has no GRN per `OQ-04`; Order Stock has PO → GRN).

---

## 2. Shared Foundations Built During Produce Purchase (Reused by Features 2–5)

| Foundation | Built in Produce Purchase | Reused by Future Features |
|---|---|---|
| `inventory_stock_balances` & `inventory_stock_ledger` (`stock_domain`: `Produce` / `Input`, `on_hand_quantity >= 0`) | Inward `Produce` posting on voucher approval (`kg` normalized) | **Buyer Buy Commodity** (-`Produce`), **Order Stock** (+`Input`), **Farmer Order** (-`Input`) |
| `party_ledger_entries` (`party_type`: `Farmer` / `Supplier` / `Buyer`) | Farmer wallet credits & settlements | **Supplier Details** (read ledger), **Order Stock** (Supplier payable), **Buyer Buy Commodity** (Buyer receivable) |
| `fpc_document_sequences` | `PUR-RCP-<FY>-<seq>` | `PO-<FY>-<seq>`, `GRN-<FY>-<seq>`, `SAL-<FY>-<seq>`, `ORD-<FY>-<seq>` |
| `commodity_tax_configs` | Commodity GST % lookup + snapshot on line (`0%` flagged fallback per `OQ-05`) | All 4 remaining features |
| Frontend shared UI (`MoneyValue`, `StatusBadge`, `DynamicRowTable`, `QuantityUnitField`, `EntitySelect`, `DocumentPreviewModal`) | Built once in `src/shared/components/` | Reused across all 4 remaining features |

---

## 3. Feature-by-Feature Compatibility Contract

1. **Order Stock from Supplier (Feature 2):** Reuses `Supplier` (`BusinessPartner`), `Store`, `IStockPostingService` (`Input`), `IPartyLedgerService` (`Supplier`), and `FpcDocumentSequence`. Deferred during Produce Purchase: PO/GRN tables and SKU/batch fields.
2. **Farmer Order Products (Feature 3):** Reuses `Farmer` eligibility (`Approved` + `IsActive`), `IStockPostingService` (`Input`, enforcing `on_hand_quantity >= 0` per `OQ-18`), and `IFarmerFinanceService` (optional wallet hold/debit). Deferred: order cart/fulfillment UI.
3. **Supplier Details (Feature 4):** Reuses existing `SuppliersController` / `BusinessPartnerService` (`SupplierProfileDto`), `IPartyLedgerService` (`Supplier`), and `PartnerProfileLayout`. Deferred: supplier ledger tab until `party_ledger_entries` has supplier postings.
4. **Buyer Buy Commodity (Feature 5):** Reuses `Buyer` (`BusinessPartner`), `Store(Warehouse)`, `IStockPostingService` (`Produce`, enforcing `on_hand_quantity >= 0`), and `IPartyLedgerService` (`Buyer`). Deferred: sales invoice/receivables ageing.

---

## 4. Recommended Phased Sequence

1. **Phase 0:** Verify existing `Store(Warehouse)`, `Farmer`, `Commodity`, and `BusinessPartner` masters.
2. **Phase 1 (Shared Foundations):** Add `FpcDocumentSequence`, `InventoryStockLedger`/`Balance` (`on_hand_quantity >= 0`), `PartyLedgerEntry`, `commodity_tax_configs` (if not present), and shared frontend components.
3. **Phase 2 (Produce Purchase Backend):** `PurchaseVoucher` + `PurchaseVoucherLine`, `PurchaseSettlement` (Cash/Bank Transfer), `FarmerWalletHold` + `WithdrawalRequest`, `ProcurementController` + `FarmerFinanceController`, RLS policies, and unit/concurrency tests.
4. **Phase 3 (Produce Purchase Frontend):** 3-stage workflow (`1. Enter Produce → 2. Review → 3. Receipt`), Approval Queue (`FpcAdmin` only), Settlement Progress (`Settle now` + proof upload), Farmer Transactions (`New Purchase` shortcut), Ledger, and Withdrawals inside `AppLayout`.
5. **Phase 4 (Subsequent Features — Dependency-Driven Sequence):** After Produce Purchase is verified, proceed in dependency order: **Supplier Details** (read/profile view over existing `Supplier` + `IPartyLedgerService`) → **Order Stock from Supplier** (posts inward `Input` stock) → **Buyer Buy Commodity** (consumes inward `Produce` stock from Produce Purchase under `OQ-18` non-negative balance) → **Farmer Order Products** (consumes inward `Input` stock from Order Stock under `OQ-18`).
