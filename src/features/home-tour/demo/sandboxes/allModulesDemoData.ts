import type { TourDemoId } from '../../types/tour.types';

/**
 * Strictly fictional SAMPLE DATA definitions for ALL module interactive sandboxes
 * (outside Flow 03, which has its own dedicated `demoData.ts` + `Flow03DemoWorkspace.tsx`).
 *
 * ZERO real FPC names, farmer records, GSTINs, PANs, CINs, bank accounts, phone numbers, or PII.
 */

export interface SandboxField {
  id: string;
  label: string;
  value: string;
  required?: boolean;
  hint?: string;
  kind?: 'text' | 'select' | 'date' | 'checkbox' | 'readonly';
  options?: string[];
  validationHint?: string;
}

export interface SandboxTableRow {
  id: string;
  cells: string[];
  status?: string;
  statusVariant?: 'success' | 'warning' | 'info' | 'danger' | 'neutral';
}

export interface SandboxTabConfig {
  key: string;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  /** Optional interactive KPI strip for this tab */
  metrics?: Array<{ label: string; value: string; hint?: string }>;
  /** Optional interactive form fields (in-memory only!) */
  fields?: SandboxField[];
  /** Optional filterable table */
  table?: {
    searchPlaceholder: string;
    filterLabel?: string;
    filterOptions?: string[];
    columns: string[];
    rows: SandboxTableRow[];
  };
  /** Optional simulated modal trigger button */
  primaryAction?: {
    tourId: string;
    label: string;
    modalTitle: string;
    modalDescription: string;
    modalFields: SandboxField[];
    simulatedResult: string;
    requiresPermission?: string;
  };
  /** Optional informational callout */
  callout?: string;
}

export interface ModuleSandboxConfig {
  demoId: Exclude<TourDemoId, 'flow03-supplier-procurement'>;
  eyebrow: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  tabs: SandboxTabConfig[];
}

export const MODULE_SANDBOX_CONFIGS: Readonly<
  Record<Exclude<TourDemoId, 'flow03-supplier-procurement'>, ModuleSandboxConfig>
> = {
  'sandbox-organization': {
    demoId: 'sandbox-organization',
    eyebrow: 'ORGANIZATION & STATUTORY REGISTRATION',
    title: 'Sample Producer Company Ltd (DEMO)',
    subtitle: 'Practice all 8 registration & profile sections with fictional sample values.',
    badgeText: 'SAMPLE ENTERPRISE',
    tabs: [
      {
        key: 'basic',
        label: '1. Basic Details',
        eyebrow: 'STEP 1 OF 8',
        title: 'Company Profile & Basic Details',
        description: 'Core legal identity shown on dashboards, invoices, receipts, and certificates.',
        fields: [
          { id: 'org-name', label: 'Legal Company Name', value: 'Sample Producer Company Ltd', required: true, hint: 'As printed on Certificate of Incorporation' },
          { id: 'org-cin', label: 'CIN', value: 'U00000DEMO2026PTC000001', required: true, hint: '21-character MCA Corporate Identity Number', validationHint: 'Must match 21-char CIN format' },
          { id: 'org-inc-date', label: 'Date of Incorporation', value: '2024-06-15', required: true, kind: 'date' },
          { id: 'org-mobile', label: 'Primary Contact Mobile', value: '0000000001', required: true, hint: '10-digit official company mobile' },
        ],
      },
      {
        key: 'legal',
        label: '2. Legal & Tax',
        eyebrow: 'STEP 2 OF 8',
        title: 'Statutory & Tax Identifiers',
        description: 'Tax identifiers determine CGST+SGST vs IGST calculation across procurement and sales.',
        fields: [
          { id: 'org-pan', label: 'Company PAN', value: 'DEMO00000A', required: true, hint: '10-character alphanumeric PAN' },
          { id: 'org-gstin', label: 'GSTIN', value: '21DEMOF0000Z1Z0', required: false, hint: '15-character GSTIN (first 2 digits = State code)' },
          { id: 'org-tan', label: 'TAN / License Reference', value: 'DEMO-TAN-001', hint: 'Optional statutory reference' },
        ],
        callout: 'Missing GSTIN will NOT block onboarding drafts, but tax invoices display sample state defaults.',
      },
      {
        key: 'bank',
        label: '3. Bank & Capital',
        eyebrow: 'STEP 3 OF 8',
        title: 'Bank Accounts & Share Capital',
        description: 'FPC bank account with IFSC lookup plus authorized and paid-up equity share capital.',
        fields: [
          { id: 'org-ifsc', label: 'IFSC Code (Sample Lookup)', value: 'DEMO0001234', required: true, hint: 'Enter IFSC to auto-fill bank name & branch' },
          { id: 'org-bank', label: 'Bank Name (Auto-filled)', value: 'Sample National Bank', kind: 'readonly' },
          { id: 'org-acc', label: 'Account Number (Masked)', value: '••••••••4321', required: true },
          { id: 'org-auth-cap', label: 'Authorized Share Capital (₹)', value: '1000000', required: true },
          { id: 'org-paid-cap', label: 'Paid-Up Equity Shares', value: '2500', hint: 'Linked to shareholder subscriptions' },
        ],
      },
      {
        key: 'directors',
        label: '4. Board of Directors',
        eyebrow: 'STEP 4 OF 8',
        title: 'Board of Directors & Identity Documents',
        description: 'Maintain directors, DOB, designations, shareholding, and KYC identity uploads.',
        table: {
          searchPlaceholder: 'Search sample director...',
          columns: ['DIRECTOR NAME', 'DESIGNATION', 'DOB', 'SHAREHOLDING', 'KYC'],
          rows: [
            { id: 'dir-1', cells: ['Sample Director A', 'Chairperson', '1980-04-12', '100 shares', 'Verified (Sample)'], status: 'Active', statusVariant: 'success' },
            { id: 'dir-2', cells: ['Sample Director B', 'Director', '1985-09-20', '50 shares', 'Uploaded (Sample)'], status: 'Active', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-add-director',
          label: '+ Add Sample Director',
          modalTitle: 'Add Sample Director (DEMO ONLY)',
          modalDescription: 'Simulated director entry with DOB and identity metadata — not saved to DB.',
          modalFields: [
            { id: 'dir-name', label: 'Full Name', value: 'Sample Director C', required: true },
            { id: 'dir-role', label: 'Designation', value: 'Director', kind: 'select', options: ['Chairperson', 'Director', 'Nominee Director'] },
            { id: 'dir-dob', label: 'Date of Birth', value: '1988-02-10', kind: 'date', required: true },
            { id: 'dir-shares', label: 'Initial Shareholding', value: '25' },
          ],
          simulatedResult: 'Simulated: Sample Director C added to in-memory board preview.',
        },
      },
      {
        key: 'documents',
        label: '5. Logo & Docs',
        eyebrow: 'STEP 5 OF 8',
        title: 'Statutory Documents & Version History',
        description: 'Upload ROC, MOA, AOA, PAN, and certificates. Replacing a file preserves version history.',
        table: {
          searchPlaceholder: 'Search statutory document...',
          columns: ['DOCUMENT TYPE', 'FILE (SAMPLE)', 'VERSION', 'STATUS'],
          rows: [
            { id: 'doc-1', cells: ['Certificate of Incorporation (ROC)', 'sample-roc-v2.pdf', 'v2 (Current)', 'Uploaded'], status: 'Current', statusVariant: 'success' },
            { id: 'doc-2', cells: ['Memorandum of Association (MOA)', 'sample-moa-v1.pdf', 'v1 (Current)', 'Uploaded'], status: 'Current', statusVariant: 'success' },
            { id: 'doc-3', cells: ['Articles of Association (AOA)', 'sample-aoa-v1.pdf', 'v1 (Current)', 'Uploaded'], status: 'Current', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-doc-history',
          label: 'Preview Version History',
          modalTitle: 'Document Version History (DEMO ONLY)',
          modalDescription: 'Shows how older statutory files remain retained for audit when a new version is uploaded.',
          modalFields: [
            { id: 'doc-v2', label: 'v2 (Effective)', value: 'sample-roc-v2.pdf · Uploaded 2026-11-10', kind: 'readonly' },
            { id: 'doc-v1', label: 'v1 (Archived)', value: 'sample-roc-v1.pdf · Uploaded 2024-06-15', kind: 'readonly' },
          ],
          simulatedResult: 'Simulated: Version history inspected safely without downloading or altering real files.',
        },
      },
      {
        key: 'address',
        label: '6. Address & GPS',
        eyebrow: 'STEP 6 OF 8',
        title: 'Registered Address & GPS Coordinates',
        description: 'Captures LGD State/District mapping, postal address, and optional map coordinates.',
        fields: [
          { id: 'addr-state', label: 'State (LGD)', value: 'Odisha', kind: 'select', options: ['Odisha', 'Jharkhand', 'Maharashtra'], required: true },
          { id: 'addr-dist', label: 'District (Cascading LGD)', value: 'Sample District', required: true, hint: 'Updates automatically when State changes' },
          { id: 'addr-line', label: 'Registered Office Address', value: 'Plot 00, Sample Industrial Area', required: true },
          { id: 'addr-gps', label: 'GPS Latitude / Longitude', value: '20.2961, 85.8245 (Sample)', hint: 'Optional geo-tag for office location' },
        ],
      },
      {
        key: 'activities',
        label: '7. Business Activities',
        eyebrow: 'STEP 7 OF 8',
        title: 'Business Activities & Produce',
        description: 'Maps the FPC to TSF Master Catalog activities and commodities.',
        fields: [
          { id: 'act-primary', label: 'Primary Activity', value: 'Grain & Paddy Aggregation (Sample)', kind: 'select', options: ['Grain & Paddy Aggregation (Sample)', 'Input Retail & Supply (Sample)', 'Horticulture Processing (Sample)'] },
          { id: 'act-comm', label: 'Mapped Commodities', value: 'Paddy, Maize, DAP Fertiliser, Neem Pesticide', kind: 'readonly' },
        ],
      },
      {
        key: 'review',
        label: '8. Review & Submit',
        eyebrow: 'STEP 8 OF 8',
        title: 'Final Review, Validation & Submission',
        description: 'Checks mandatory fields across Steps 1–7 via ValidationErrorSummary before submission to TSF.',
        metrics: [
          { label: 'COMPLETED STEPS', value: '7 / 7', hint: 'Sample checklist ready' },
          { label: 'STATUTORY DOCS', value: '3 / 3', hint: 'ROC, MOA, AOA uploaded' },
          { label: 'STATUS', value: 'Draft Ready', hint: 'Awaiting user submit' },
        ],
        callout: 'DEMO BOUNDARY: Real submission transitions the dossier to Pending Review for TSF Admin. This sandbox never submits real records.',
      },
    ],
  },

  'sandbox-farmers': {
    demoId: 'sandbox-farmers',
    eyebrow: 'MEMBERS & COMMUNITY · FARMERS',
    title: 'Farmers Directory, Wizard & Finance (DEMO)',
    subtitle: 'Practice registering farmers, inline Bank/KYC capture, and the 5-tab Farmer Financial Profile.',
    tabs: [
      {
        key: 'directory',
        label: '1. Farmers Directory',
        eyebrow: 'LISTING',
        title: 'Sample Farmers Directory',
        description: 'Search by name/code, filter by status or village, paginate, and click a row to open Farmer Finance.',
        table: {
          searchPlaceholder: 'Search sample farmer...',
          filterLabel: 'Status',
          filterOptions: ['All', 'Approved', 'Draft'],
          columns: ['CODE', 'FARMER NAME', 'VILLAGE (SAMPLE)', 'STATUS'],
          rows: [
            { id: 'f-1', cells: ['DEMO-FRM-001', 'Sample Farmer 001', 'Sample Village East', 'Approved'], status: 'Approved', statusVariant: 'success' },
            { id: 'f-2', cells: ['DEMO-FRM-002', 'Sample Farmer 002', 'Sample Village West', 'Draft'], status: 'Draft', statusVariant: 'warning' },
          ],
        },
      },
      {
        key: 'step1',
        label: '2. Wizard Step 1 (Profile & KYC)',
        eyebrow: 'REGISTRATION STEP 1',
        title: 'Profile, Contact & Inline Bank/KYC',
        description: 'In this application, Bank & KYC fields live INSIDE Step 1 (not as a separate step).',
        fields: [
          { id: 'frm-name', label: 'Farmer Full Name', value: 'Sample Farmer 003', required: true },
          { id: 'frm-mobile', label: 'Mobile Number', value: '0000000010', required: true, validationHint: '10-digit mobile number' },
          { id: 'frm-aadhaar', label: 'Identity Ref (Masked)', value: 'XXXX-XXXX-0001', hint: 'Protected PII; requires pii:reveal permission' },
          { id: 'frm-ifsc', label: 'Bank IFSC (Sample)', value: 'DEMO0001234', required: true },
          { id: 'frm-bank-acc', label: 'Bank Account (Sample)', value: '••••••9876', required: true },
        ],
      },
      {
        key: 'finance',
        label: '3. Farmer Finance (5 Tabs)',
        eyebrow: 'INDIVIDUAL OVERVIEW',
        title: 'Farmer Account & Withdrawal Profile',
        description: 'Mirrors the 5 live tabs on `/fpc/farmers/:farmerId/finance`: Profile, Transactions, Account Ledger, Withdrawals, Bank Accounts.',
        metrics: [
          { label: 'AVAILABLE BALANCE', value: '₹12,450', hint: 'Sample ledger balance' },
          { label: 'PENDING WITHDRAWAL', value: '₹2,000', hint: 'Awaiting payout UTR' },
          { label: 'VERIFIED BANK', value: '1 Active', hint: 'Required before payout' },
        ],
        primaryAction: {
          tourId: 'sb-farmer-withdrawal',
          label: '+ Simulate Withdrawal Request',
          modalTitle: 'New Withdrawal Request (DEMO ONLY)',
          modalDescription: 'Simulates requesting a payout from farmer wallet balance to a verified bank account.',
          modalFields: [
            { id: 'wd-bank', label: 'Verified Bank Account', value: 'Sample Bank · ••••9876', kind: 'readonly' },
            { id: 'wd-amt', label: 'Withdrawal Amount (₹)', value: '2000', required: true },
          ],
          simulatedResult: 'Simulated: ₹2,000 withdrawal request previewed (no real ledger hold created).',
        },
      },
    ],
  },

  'sandbox-surveys': {
    demoId: 'sandbox-surveys',
    eyebrow: 'MEMBERS & COMMUNITY · BASELINE SURVEYS',
    title: '9-Section Baseline Survey Walkthrough (DEMO)',
    subtitle: 'Covers the exact `SURVEY_SECTIONS` (`sec-1` to `sec-9`) reused inside Farmer Step 2 and `/fpc/surveys`.',
    tabs: [
      {
        key: 'sec-1-3',
        label: 'Sec 01–03 (Geo, Land, Crops)',
        eyebrow: 'SECTIONS 01–03',
        title: 'Profile & Geography · Land & Irrigation · Crop Cultivation',
        description: 'Uses cascading LGD State/District/Village dropdowns, land area totals, and season-wise crop yields.',
        fields: [
          { id: 'sv-state', label: 'Sec 01 · State & District (LGD)', value: 'Odisha / Sample District', required: true },
          { id: 'sv-land', label: 'Sec 02 · Total Cultivable Land (Acres)', value: '3.5', required: true },
          { id: 'sv-irrigated', label: 'Sec 02 · Irrigated Area (Acres)', value: '2.0', hint: 'Cannot exceed total cultivable land' },
          { id: 'sv-crop', label: 'Sec 03 · Primary Kharif Crop', value: 'Paddy (Sample)', kind: 'select', options: ['Paddy (Sample)', 'Maize (Sample)', 'Pulses (Sample)'] },
        ],
      },
      {
        key: 'sec-4-6',
        label: 'Sec 04–06 (Livestock, Orchard, Pond)',
        eyebrow: 'SECTIONS 04–06',
        title: 'Livestock & Poultry · Plantation & Horticulture · Pond & Fish Farming',
        description: 'Captures animal counts, orchard species & drip irrigation, and aquaculture pond yields.',
        fields: [
          { id: 'sv-livestock', label: 'Sec 04 · Cattle / Goats / Poultry', value: '2 Cows, 4 Goats (Sample)' },
          { id: 'sv-orchard', label: 'Sec 05 · Orchard Area & Drip', value: '0.5 Acre Mango · Drip: Yes' },
          { id: 'sv-pond', label: 'Sec 06 · Fish Pond Area (Sq Ft)', value: '1200 (Sample)' },
        ],
      },
      {
        key: 'sec-7-9',
        label: 'Sec 07–09 (Allied, NTFP, Dairy)',
        eyebrow: 'SECTIONS 07–09',
        title: 'Allied Activities · Agroforestry & NTFP · Dairy & Milk Production',
        description: 'Captures mushroom/apiculture income, forest produce collection, and daily milk output before sign-off.',
        fields: [
          { id: 'sv-allied', label: 'Sec 07 · Allied Activity', value: 'Mushroom Cultivation (Sample)' },
          { id: 'sv-ntfp', label: 'Sec 08 · NTFP / Tree Species', value: 'Mahua, Tendu (Sample)' },
          { id: 'sv-dairy', label: 'Sec 09 · Daily Milk Yield (Litres)', value: '6.5 L/day (Sample)' },
        ],
      },
    ],
  },

  'sandbox-shareholders': {
    demoId: 'sandbox-shareholders',
    eyebrow: 'MEMBERS & COMMUNITY · SHAREHOLDERS',
    title: 'Shareholders & Equity Management (DEMO)',
    subtitle: 'Practice share policy rules, shareholder wizard, nominee capture, payment verification & certificates.',
    tabs: [
      {
        key: 'policy',
        label: 'Share Policy & Directory',
        eyebrow: 'EQUITY OVERVIEW',
        title: 'Share Policy & Registered Shareholders',
        description: 'Define face value and maximum shares per member before issuing equity certificates.',
        metrics: [
          { label: 'FACE VALUE', value: '₹100 / share', hint: 'Sample policy' },
          { label: 'MAX SHARES', value: '100 / member', hint: 'Enforced in wizard' },
          { label: 'TOTAL ALLOTTED', value: '25 shares', hint: 'Sample count' },
        ],
        table: {
          searchPlaceholder: 'Search sample shareholder...',
          filterLabel: 'Status',
          filterOptions: ['All', 'Approved', 'Pending Verification'],
          columns: ['FOLIO', 'NAME', 'SHARES', 'AMOUNT', 'STATUS'],
          rows: [
            { id: 'sh-1', cells: ['DEMO-SH-001', 'Sample Shareholder 001', '15', '₹1,500', 'Approved'], status: 'Approved', statusVariant: 'success' },
            { id: 'sh-2', cells: ['DEMO-SH-002', 'Sample Shareholder 002', '10', '₹1,000', 'Pending Verification'], status: 'Pending', statusVariant: 'warning' },
          ],
        },
      },
      {
        key: 'wizard',
        label: 'Enrollment & Nominee',
        eyebrow: 'SHAREHOLDER WIZARD',
        title: 'Personal · Address · Bank · Capital · Nominee',
        description: 'Captures equity subscription, payment proof, and nominee details before receipt & certificate generation.',
        fields: [
          { id: 'sh-name', label: 'Applicant Name', value: 'Sample Farmer 001', required: true },
          { id: 'sh-qty', label: 'Number of Shares', value: '10', required: true, hint: 'Auto-multiplies by ₹100 face value = ₹1,000' },
          { id: 'sh-nominee', label: 'Nominee Name & Relation', value: 'Sample Nominee (Spouse)', required: true },
          { id: 'sh-pay', label: 'Payment Reference', value: 'DEMO-UPI-00012', hint: 'Verified by FPC Admin only (TSF is read-only)' },
        ],
      },
    ],
  },

  'sandbox-stores': {
    demoId: 'sandbox-stores',
    eyebrow: 'BUSINESS OPERATIONS · STORES',
    title: 'Store & Warehouse Management (DEMO)',
    subtitle: 'Manage godowns linked to Produce Purchases, Sales Orders, POs, and Farmer Order Products.',
    tabs: [
      {
        key: 'list',
        label: 'Stores & KPIs',
        eyebrow: 'DIRECTORY',
        title: 'Sample Stores & Warehouses',
        description: 'Filter by district, status, or store type; export CSV reports; open store details for acknowledgement sheets.',
        metrics: [
          { label: 'TOTAL STORES', value: '2', hint: 'Sample count' },
          { label: 'ACTIVE GODOWNS', value: '2', hint: 'Available for dispatch' },
        ],
        table: {
          searchPlaceholder: 'Search sample store...',
          filterLabel: 'Type',
          filterOptions: ['All', 'Warehouse', 'Retail Outlet'],
          columns: ['CODE', 'STORE NAME', 'DISTRICT', 'TYPE', 'STATUS'],
          rows: [
            { id: 'st-1', cells: ['DEMO-STR-01', 'Sample Central Godown', 'Sample District', 'Warehouse', 'Active'], status: 'Active', statusVariant: 'success' },
            { id: 'st-2', cells: ['DEMO-STR-02', 'Sample Block Input Centre', 'Sample District', 'Retail Outlet', 'Active'], status: 'Active', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-create-store',
          label: '+ Simulate Create Store',
          modalTitle: 'Create Sample Store (DEMO ONLY)',
          modalDescription: 'No real store or warehouse is created in PostgreSQL.',
          modalFields: [
            { id: 'st-name', label: 'Store Name', value: 'Sample Village Collection Point', required: true },
            { id: 'st-type', label: 'Store Type', value: 'Warehouse', kind: 'select', options: ['Warehouse', 'Retail Outlet'] },
          ],
          simulatedResult: 'Simulated: Store preview added to session summary only.',
        },
      },
    ],
  },

  'sandbox-buyers': {
    demoId: 'sandbox-buyers',
    eyebrow: 'BUSINESS OPERATIONS · BUYERS',
    title: 'Buyers Master & 5-Tab Account Profile (DEMO)',
    subtitle: 'Covers buyer credit limits, payment terms, Transactions, Account Ledger, Outstanding Dues, and Statement.',
    tabs: [
      {
        key: 'overview',
        label: '1. Overview & Credit',
        eyebrow: 'BUYER PROFILE',
        title: 'Sample Buyer 001 (DEMO-BUY-01)',
        description: 'Tracks open receivable balance, credit limit, utilisation %, and payment terms.',
        metrics: [
          { label: 'OPEN BALANCE', value: '₹18,500', hint: 'Outstanding receivable' },
          { label: 'CREDIT LIMIT', value: '₹50,000', hint: 'Approved facility' },
          { label: 'UTILISATION', value: '37.0%', hint: 'Warning triggers over 100%' },
          { label: 'PAYMENT TERMS', value: '30 days', hint: 'From invoice date' },
        ],
        primaryAction: {
          tourId: 'sb-buyer-payment',
          label: 'Simulate Record Payment',
          modalTitle: 'Record Buyer Payment (DEMO ONLY)',
          modalDescription: 'Simulates allocating a buyer receipt against open sales invoices.',
          modalFields: [
            { id: 'bp-amt', label: 'Payment Amount (₹)', value: '10000', required: true },
            { id: 'bp-mode', label: 'Mode', value: 'NEFT', kind: 'select', options: ['NEFT', 'RTGS', 'UPI', 'Cash'] },
            { id: 'bp-ref', label: 'Reference / UTR', value: 'DEMO-UTR-00088' },
          ],
          simulatedResult: 'Simulated: ₹10,000 payment previewed (no real ledger entry posted).',
        },
      },
      {
        key: 'ledger',
        label: '2. Ledger & Dues',
        eyebrow: 'ACCOUNT LEDGER',
        title: 'Transactions · Ledger · Outstanding Dues · Statement',
        description: 'Shows running receivable balances derived from the shared Party Ledger.',
        table: {
          searchPlaceholder: 'Search reference or activity...',
          columns: ['DATE', 'REFERENCE', 'ACTIVITY', 'DEBIT', 'CREDIT', 'BALANCE'],
          rows: [
            { id: 'bl-1', cells: ['2026-12-05', 'DEMO-SO-2026-0001', 'Sales Invoice (Sample)', '₹25,000', '—', '₹25,000 Dr'] },
            { id: 'bl-2', cells: ['2026-12-12', 'DEMO-PAY-0001', 'NEFT Receipt (Sample)', '—', '₹6,500', '₹18,500 Dr'] },
          ],
        },
      },
    ],
  },

  'sandbox-suppliers': {
    demoId: 'sandbox-suppliers',
    eyebrow: 'BUSINESS OPERATIONS · SUPPLIERS',
    title: 'Suppliers Master & Overview Profile (DEMO)',
    subtitle: 'Covers currently implemented Supplier Directory, Quick View, and Overview tab only.',
    badgeText: 'OVERVIEW ONLY',
    tabs: [
      {
        key: 'overview',
        label: 'Supplier Overview',
        eyebrow: 'IMPLEMENTED SCOPE',
        title: 'Sample Agro Seeds Co. (DEMO-SUP-01)',
        description: 'Displays GSTIN, category, contact person, masked bank summary, payment terms, and latest purchase overview.',
        metrics: [
          { label: 'OPEN PAYABLE', value: '₹0', hint: 'Sample value' },
          { label: 'PAYMENT TERMS', value: '15 days', hint: 'From invoice date' },
          { label: 'CATEGORY', value: 'Seeds', hint: 'Linked to Flow 03 POs' },
        ],
        callout: 'Note: Extended Supplier Ledger / Transactions / Statement tabs are still in planning (Flow 05) and excluded from active walkthroughs until built.',
      },
    ],
  },

  'sandbox-procurement': {
    demoId: 'sandbox-procurement',
    eyebrow: 'FLOW 01 · PRODUCE PURCHASE',
    title: 'Farmer Produce Purchase & Settlement (DEMO)',
    subtitle: 'Practice entering vouchers, approval queue, reject/settle actions, and receipt preview.',
    tabs: [
      {
        key: 'entry',
        label: '1. Entry & Review',
        eyebrow: 'VOUCHER ENTRY',
        title: 'Sample Produce Voucher (DEMO-PUR-2026-0001)',
        description: 'Select farmer, store, and commodity lines with unit rate (4-decimal precision) before submitting for approval.',
        fields: [
          { id: 'pr-farmer', label: 'Farmer (Sample)', value: 'Sample Farmer 001 (DEMO-FRM-001)', required: true },
          { id: 'pr-store', label: 'Receiving Store', value: 'Sample Central Godown', required: true },
          { id: 'pr-item', label: 'Commodity Line', value: 'Paddy · 200 kg @ ₹22.5000 = ₹4,500.00', kind: 'readonly' },
        ],
      },
      {
        key: 'queue',
        label: '2. Approval & Settlement',
        eyebrow: 'APPROVAL QUEUE',
        title: 'Approve, Reject or Settle to Farmer Ledger',
        description: 'Approving posts stock inward & credits the farmer’s Party Ledger balance.',
        table: {
          searchPlaceholder: 'Search voucher # or farmer...',
          filterLabel: 'Status',
          filterOptions: ['All', 'Submitted', 'Approved', 'Rejected'],
          columns: ['VOUCHER #', 'FARMER', 'AMOUNT', 'STATUS'],
          rows: [
            { id: 'pv-1', cells: ['DEMO-PUR-2026-0001', 'Sample Farmer 001', '₹4,500', 'Submitted'], status: 'Submitted', statusVariant: 'info' },
            { id: 'pv-2', cells: ['DEMO-PUR-2026-0000', 'Sample Farmer 002', '₹8,200', 'Approved'], status: 'Approved', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-proc-settle',
          label: 'Simulate Settle Voucher',
          modalTitle: 'Settle Produce Voucher (DEMO ONLY)',
          modalDescription: 'No real payment, ledger entry, or stock mutation occurs.',
          modalFields: [
            { id: 'st-mode', label: 'Settlement Mode', value: 'Bank Transfer', kind: 'select', options: ['Bank Transfer', 'Farmer Wallet Credit'] },
            { id: 'st-ref', label: 'Reference / UTR', value: 'DEMO-UTR-SET-01' },
          ],
          simulatedResult: 'Simulated: Settlement preview generated (NOT POSTED).',
        },
      },
    ],
  },

  'sandbox-sales': {
    demoId: 'sandbox-sales',
    eyebrow: 'FLOW 02 · BUYER BUY COMMODITY',
    title: 'Outward Produce Sales Order (DEMO)',
    subtitle: 'Demonstrates auto-generated BOR/SO numbers, GST, credit limit warning & stock reservation.',
    tabs: [
      {
        key: 'order',
        label: 'Order Entry & Warnings',
        eyebrow: 'SALES ORDER',
        title: 'Sample Sales Order (DEMO-SO-2026-0001)',
        description: 'Buyer Order Reference (BOR) is generated automatically by the backend — users never type it manually.',
        metrics: [
          { label: 'AUTO BOR REF', value: 'DEMO-BOR-2026-0001', hint: 'System generated' },
          { label: 'ON-HAND STOCK', value: '120 kg', hint: 'Sample godown' },
          { label: 'RESERVED QTY', value: '20 kg', hint: 'Held until delivery' },
        ],
        fields: [
          { id: 'so-buyer', label: 'Buyer (Sample)', value: 'Sample Buyer 001 (Credit Limit ₹50,000)', required: true },
          { id: 'so-store', label: 'Dispatch Godown', value: 'Sample Central Godown', required: true },
          { id: 'so-line', label: 'Sample Line', value: 'Paddy · 20 kg @ ₹28 = ₹560 + GST', kind: 'readonly' },
        ],
        callout: 'Credit limit warnings advise users when receivable exposure exceeds limit, without silently altering ledger balances.',
      },
    ],
  },

  'sandbox-farmer-orders': {
    demoId: 'sandbox-farmer-orders',
    eyebrow: 'FLOW 04 · FARMER ORDER PRODUCTS',
    title: 'Farmer Input Orders, Pricing, Approvals & Batches (DEMO)',
    subtitle: 'Interactive sandbox mirroring `/fpc/procurement/farmer-orders/manage` with sample data.',
    tabs: [
      {
        key: 'pricing',
        label: 'Store-wise Selling Prices',
        eyebrow: 'TAB 1',
        title: 'Store-wise GST-Inclusive Selling Prices',
        description: 'Configure FPC default or store-specific prices used when farmers buy agricultural inputs.',
        table: {
          searchPlaceholder: 'Product name or SKU...',
          filterLabel: 'Price Scope',
          filterOptions: ['All scopes', 'FPC Default', 'Sample Central Godown'],
          columns: ['PRODUCT', 'SKU', 'SCOPE', 'SELLING PRICE (INCL. GST)', 'STATUS'],
          rows: [
            { id: 'fp-1', cells: ['Sample DAP Fertiliser', 'DEMO-INP-0002', 'FPC Default', '₹1,450 / bag', 'Active'], status: 'Active', statusVariant: 'success' },
            { id: 'fp-2', cells: ['Sample Neem Pesticide', 'DEMO-INP-0003', 'Sample Central Godown', '₹510 / litre', 'Active'], status: 'Active', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-fo-price',
          label: '+ Simulate Configure Selling Price',
          modalTitle: 'Configure Selling Price (DEMO ONLY)',
          modalDescription: 'In-memory preview — never modifies live farmer selling prices.',
          modalFields: [
            { id: 'fop-prod', label: 'Sample Product', value: 'Sample DAP Fertiliser', kind: 'select', options: ['Sample DAP Fertiliser', 'Sample Neem Pesticide'] },
            { id: 'fop-scope', label: 'Price Scope', value: 'FPC Default', kind: 'select', options: ['FPC Default', 'Sample Central Godown'] },
            { id: 'fop-price', label: 'GST-Inclusive Price (₹)', value: '1460', required: true },
          ],
          simulatedResult: 'Simulated: Selling price preview updated (NOT POSTED).',
        },
      },
      {
        key: 'approvals',
        label: 'Product Approvals',
        eyebrow: 'TAB 2',
        title: 'Product Visibility & Approval Queue',
        description: 'Controls whether input products are Approved, Pending, Rejected, or Revoked for farmer orders.',
        table: {
          searchPlaceholder: 'Search product or commodity...',
          filterLabel: 'Approval Status',
          filterOptions: ['All', 'Approved', 'Pending', 'Rejected', 'Revoked'],
          columns: ['PRODUCT', 'SUPPLIER LINK', 'STORE STOCK', 'APPROVAL STATUS'],
          rows: [
            { id: 'fa-1', cells: ['Sample DAP Fertiliser', 'Linked', '15 bag', 'Approved'], status: 'Approved', statusVariant: 'success' },
            { id: 'fa-2', cells: ['Sample Hand Sprayer', 'Linked', '5 unit', 'Pending'], status: 'Pending', statusVariant: 'warning' },
          ],
        },
      },
      {
        key: 'batches',
        label: 'Store Input Batches',
        eyebrow: 'TAB 3',
        title: 'Batch Stock & Expiry Monitoring',
        description: 'Tracks received, issued, saleable returned, and remaining batch quantities inside each store.',
        table: {
          searchPlaceholder: 'Search batch or product...',
          columns: ['STORE', 'PRODUCT / BATCH', 'EXPIRY', 'REMAINING', 'STATUS'],
          rows: [
            { id: 'fb-1', cells: ['Sample Central Godown', 'Sample DAP · DEMO-B1', '2027-11-01', '15 bag', 'Active'], status: 'Active', statusVariant: 'success' },
            { id: 'fb-2', cells: ['Sample Central Godown', 'Sample Neem · DEMO-B2', '2026-01-10', '0 litre', 'Expired'], status: 'Expired', statusVariant: 'danger' },
          ],
        },
      },
    ],
  },

  'sandbox-tsf-management': {
    demoId: 'sandbox-tsf-management',
    eyebrow: 'TSF ADMIN · FPC MANAGEMENT',
    title: 'TSF Onboarding & Pending Approvals (DEMO)',
    subtitle: 'Practice inviting FPC Admins, tracking invitation states, and reviewing submitted dossiers.',
    tabs: [
      {
        key: 'all-fpcs',
        label: 'All FPCs & Invites',
        eyebrow: 'NETWORK DIRECTORY',
        title: 'Sample FPC Network',
        description: 'Search by company or district, filter by state, and track onboarding status.',
        table: {
          searchPlaceholder: 'Search sample FPC...',
          filterLabel: 'State',
          filterOptions: ['All', 'Odisha', 'Jharkhand'],
          columns: ['FPC NAME', 'STATE', 'PROGRESS', 'STATUS'],
          rows: [
            { id: 'tf-1', cells: ['Sample Producer Co A', 'Odisha', '100% (8/8)', 'Active'], status: 'Active', statusVariant: 'success' },
            { id: 'tf-2', cells: ['Sample Producer Co B', 'Jharkhand', '100% (8/8)', 'Pending Review'], status: 'Pending Review', statusVariant: 'warning' },
          ],
        },
        primaryAction: {
          tourId: 'sb-tsf-invite',
          label: '+ Simulate Invite FPC Admin',
          modalTitle: 'Invite New FPC (DEMO ONLY)',
          modalDescription: 'No real email invitation or FPC record is sent/created.',
          modalFields: [
            { id: 'inv-name', label: 'FPC Name', value: 'Sample Producer Co C', required: true },
            { id: 'inv-email', label: 'Admin Email', value: 'demo-admin@example.invalid', required: true },
          ],
          simulatedResult: 'Simulated: Invitation preview generated (no email sent).',
        },
      },
    ],
  },

  'sandbox-tsf-catalog': {
    demoId: 'sandbox-tsf-catalog',
    eyebrow: 'TSF ADMIN · MASTER CATALOG & GST',
    title: 'Global Commodities, Activities & GST Rates (DEMO)',
    subtitle: 'Practice configuring separate CGST, SGST, and IGST effective-dated tax rules.',
    tabs: [
      {
        key: 'commodities',
        label: 'Commodities',
        eyebrow: 'GLOBAL MASTER',
        title: 'Global Commodities (Sample)',
        description: 'Single source of truth referenced by all FPC input products and transactions.',
        table: {
          searchPlaceholder: 'Search commodity code or alias...',
          columns: ['CODE', 'OFFICIAL NAME', 'ITEM KIND', 'STATUS'],
          rows: [
            { id: 'tc-1', cells: ['DEMO-DAP', 'DAP Fertiliser (Sample)', 'INPUT_SUPPLY', 'Active'], status: 'Active', statusVariant: 'success' },
            { id: 'tc-2', cells: ['DEMO-PADDY', 'Paddy Grain (Sample)', 'PRODUCE', 'Active'], status: 'Active', statusVariant: 'success' },
          ],
        },
      },
      {
        key: 'tax',
        label: 'GST / Tax Rates',
        eyebrow: 'CENTRALIZED TAX ENGINE',
        title: 'Separate CGST, SGST & IGST Configurations',
        description: 'Prevents overlapping active date ranges per commodity and drives Flow 02 & Flow 03 tax calculations.',
        table: {
          searchPlaceholder: 'Search commodity GST...',
          columns: ['COMMODITY', 'CGST', 'SGST', 'IGST', 'EFFECTIVE FROM'],
          rows: [
            { id: 'tx-1', cells: ['DAP Fertiliser (Sample)', '2.5%', '2.5%', '5.0%', '2026-04-01'], status: 'Active', statusVariant: 'success' },
            { id: 'tx-2', cells: ['Neem Pesticide (Sample)', '9.0%', '9.0%', '18.0%', '2026-04-01'], status: 'Active', statusVariant: 'success' },
          ],
        },
        primaryAction: {
          tourId: 'sb-tsf-tax',
          label: '+ Simulate Add GST Rate',
          modalTitle: 'Add Sample GST Rate (DEMO ONLY)',
          modalDescription: 'Demonstrates separate CGST/SGST/IGST validation without changing real tax rates.',
          modalFields: [
            { id: 'tx-comm', label: 'Commodity', value: 'DAP Fertiliser (Sample)', kind: 'readonly' },
            { id: 'tx-cgst', label: 'CGST (%)', value: '2.5', required: true },
            { id: 'tx-sgst', label: 'SGST (%)', value: '2.5', required: true },
            { id: 'tx-igst', label: 'IGST (%)', value: '5.0', required: true },
          ],
          simulatedResult: 'Simulated: GST rule preview validated (NOT POSTED).',
        },
      },
    ],
  },
};
