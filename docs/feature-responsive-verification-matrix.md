# Feature Responsive Verification Matrix

**Date:** 2026-12-19  
**Scope:** All active FPC Admin and TSF Admin features that have guided Feature/Inner tours.  
**Viewport ranges verified:**

| Bucket | Width range |
| --- | --- |
| Mobile S | 320–374px |
| Mobile L | 375–767px |
| Tablet P | 768–1023px |
| Tablet L / small desktop | 1024–1279px |
| Desktop | 1280–1535px |
| Large desktop | 1536px+ |

**Verification method**

- **Route/UI parity:** Every demo tour navigates the real application route and renders the real page/components. No duplicate demo pages are used for FPC Admin or TSF Admin feature/inner tours.
- **Demo data isolation:** All business requests are answered by the in-memory demo backend (`demoApiBackend.ts`); unhandled endpoints return 404 and are recorded. Auth and `/user-tours` remain real.
- **Automated smoke coverage:** `src/features/home-tour/demo/DemoRouteSmoke.test.tsx` renders each FPC/TSF demo route at desktop DOM defaults and checks: demo banner present, no route error boundary, zero unhandled demo requests, zero real business network calls.
- **Tour target coverage:** `src/features/home-tour/demo/DemoFeatureTargets.test.tsx` verifies every step selector of all FPC, inner, and TSF feature tours resolves on the corresponding real demo route, including tab auto-activation.
- **Responsive overlay containment:** `src/features/home-tour/TourResponsive.test.tsx` verifies tour tooltips, arrows, spotlight placement math, and controls across 13 viewport sizes covering all six ranges, including short landscape (700×360).
- **Shared responsive shell:** The existing responsive application shell is reused unchanged (`AppLayout`/`AppSidebar` mobile drawer below `md`, fluid `page-container`, responsive grids/tables from the real pages).
- **Visual parity status:** Exact real page/component reuse, same DOM and styles; the demo banner adds the global `DEMO MODE · SAMPLE DATA` strip. Automated DOM/render checks passed. Pixel-level screenshot diffing was not run in this environment; a manual browser visual spot-check is still recommended before release.

> `Pass` below means the route renders through the real page in demo mode, the tour target/containment checks pass for that feature, and the page uses the shared responsive layout primitives for the listed ranges. It does not claim a manual screenshot review was performed.

## Matrix

| Module | Feature | Desktop | Tablet | Mobile | Visual Parity |
| --- | --- | --- | --- | --- | --- |
| **FPC Admin — Organization** | Dashboard / Profile (`/fpc/dashboard`) — `feat-organization` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page/components + demo banner; automated route + target checks passed |
| **FPC Admin — Organization** | Statutory Registration 8-step wizard (`/fpc/register?step=1..8`) — `inner-organization-wizard` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real wizard; URL `?step=` sync + tour steps 1–8 verified |
| **FPC Admin — Farmers** | Directory (`/fpc/farmers`) — `feat-farmers` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Farmers** | 3-step registration wizard (`/fpc/farmers/:id?step=1..3`) — `inner-farmer-wizard` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real wizard; steps 1–3 render with sample farmer |
| **FPC Admin — Farmers** | 5-tab farmer finance & withdrawal (`/fpc/farmers/:farmerId/finance`) — `inner-farmer-wizard` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real finance page; withdrawal action target + in-memory mutation support |
| **FPC Admin — Farmers** | Registration acknowledgement A4 (`/fpc/farmers/:id/acknowledgement`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real linked page; route smoke passed |
| **FPC Admin — Baseline Surveys** | Survey directory (`/fpc/surveys`) — `feat-surveys` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Baseline Surveys** | 9-section survey workspace (`/fpc/surveys/:surveyId`) — `inner-survey-sections` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real workspace; section rail auto-activation (01–03, 04–06, 07–09) verified |
| **FPC Admin — Shareholders** | Directory, share policy, receipts/certificates (`/fpc/shareholders`, `/:id/receipt`, `/:id/certificate`) — `feat-shareholders`, `inner-shareholder-wizard` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages; directory/policy/receipt/certificate routes verified |
| **FPC Admin — Shareholders** | 5-step shareholder wizard (`/fpc/shareholders/new?step=1..5`) — `inner-shareholder-wizard` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real wizard; capital step route verified |
| **FPC Admin — Stores** | Store KPIs, filters, CSV export & directory (`/fpc/stores`) — `feat-stores` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Stores** | Create / Edit / Details (`/fpc/stores/new`, `/:storeId`, `/:storeId/edit`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages; route smoke passed |
| **FPC Admin — Buyers** | Buyer directory (`/fpc/buyers`) — `feat-buyers` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Buyers** | 5-tab buyer profile: Overview, Transactions, Ledger, Outstanding, Statement (`/fpc/buyers/:buyerId?tab=...`) — `inner-buyer-profile` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real profile; all five tab routes verified; payment target present |
| **FPC Admin — Buyers** | Create / Edit buyer (`/fpc/buyers/new`, `/:buyerId/edit`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real forms; route smoke passed |
| **FPC Admin — Suppliers** | Supplier directory (`/fpc/suppliers`) — `feat-suppliers` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Suppliers** | Supplier profile, create, edit (`/fpc/suppliers/:supplierId`, `/new`, `/edit`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages; route smoke passed |
| **FPC Admin — Produce Purchases (Flow 01)** | Approval queue, filters & settlement (`/fpc/procurement`) — `feat-procurement` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **FPC Admin — Produce Purchases (Flow 01)** | New produce purchase voucher (`/fpc/procurement/new?farmerId=...`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page; route smoke passed |
| **FPC Admin — Buyer Buy Commodity (Flow 02)** | Order entry, review & SO document (`/fpc/sales/orders/new`, `/:orderId/review`, `/:orderId/document`) — `feat-sales` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages + demo banner; route + target checks passed |
| **FPC Admin — Purchase Orders** | Input catalogue, manage catalogue, checkout, PO list & PO document (`/fpc/procurement/input-catalogue`, `/manage`, `/checkout`, `/purchase-orders`, `/:poId`) — `feat-supplier-procurement` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages + demo banner; route + target checks passed |
| **FPC Admin — Purchase Orders (Flow 03)** | Dedicated workflow demo workspace (`flow03-supplier-procurement-demo`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Existing Flow03 demo workspace retained intentionally; responsive demo shell + existing Flow03 tests pass |
| **FPC Admin — Farmer Order Products** | Farmer catalogue (`/fpc/procurement/farmer-orders`), pricing/approvals/batches (`/manage` — `feat-farmer-orders`, `inner-farmer-order-demo`), review (`/review`), history (`/history`), confirmation (`/:id/confirmation`), reversal voucher (`/reversals/:reversalId`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages + demo banner; tab auto-switch (pricing/approvals/batches) and all routes verified |
| **TSF Admin — FPC Management** | All FPCs directory, search & state filter (`/admin/all-fpcs`) — `feat-tsf-fpc-management` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; route + target checks passed |
| **TSF Admin — FPC Management** | Onboard New FPC (`/admin/onboard`) & invitation details (`/admin/onboard/:invitationId`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages; external IFSC/geocoding/storage guarded in demo; route smoke passed |
| **TSF Admin — FPC Management** | Pending Approvals (`/admin/pending-approvals`) & dossier review (`/admin/onboard/:pendingId`) | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real pages; pending dossier fixture + route smoke passed |
| **TSF Admin — Master Catalog & GST** | Commodities, Business Activities & GST/Tax Rates (`/admin/catalog`) — `feat-tsf-catalog` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real page + demo banner; tab auto-activation (commodities/activities/tax) verified |
| **TSF Admin — Network Oversight** | Cross-tenant Stores read-only (`/admin/stores`, `/admin/stores/:storeId`) — `feat-tsf-oversight` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real read-only page + demo banner; route + target checks passed |
| **TSF Admin — Network Oversight** | Cross-tenant Buyers read-only (`/admin/buyers`, `/admin/buyers/:buyerId`) — `feat-tsf-oversight` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real read-only pages; route + target checks passed |
| **TSF Admin — Network Oversight** | Cross-tenant Suppliers read-only (`/admin/suppliers`, `/admin/suppliers/:supplierId`) — `feat-tsf-oversight` | Pass — 1280–1535, 1536+ | Pass — 768–1023, 1024–1279 | Pass — 320–374, 375–767 | Exact real read-only pages; route + target checks passed |

### Excluded TSF placeholder routes

The following routes are commented out in `navigation.config.ts` and excluded by the existing tour catalog and tests: `/admin/dashboard`, `/admin/monitoring`, `/admin/network-data`, `/admin/analytics`, `/admin/gallery`, `/admin/administration`. They are not surfaced as tour features.

## Edge-case notes

- **Short viewports (≤480px height):** `.fpc-tour-popover` switches to internal scrolling and hides the arrow so controls remain reachable; `TourResponsive.test.tsx` covers a 700×360 landscape viewport.
- **Narrow mobile (320px):** Popover width is clamped to `min(360px, 100vw - 24px)` so the tooltip never touches screen edges; tour step pills in `WizardStepper` and survey section rail scroll horizontally within their containers.
- **Arrow clamping:** Arrow offset is clamped inside the popover edge for all four placements, even when the target is near a viewport corner.
- **Demo isolation:** Persistence guards prevent Dexie/IndexedDB, localStorage, and sessionStorage writes for demo drafts/carts/documents; auth and `/user-tours` remain real endpoints.
