import type { TourDefinition } from '../types/tour.types';

/**
 * Interactive Home Tour for FPC Administrators.
 * Every route and selector corresponds directly to active entries in `navigation.config.ts`.
 */
export const FPC_ADMIN_HOME_TOUR: TourDefinition = {
  id: 'fpc-admin-home',
  version: 1,
  title: 'FPC Portal Guided Tour',
  role: 'FpcAdmin',
  defaultRoute: '/fpc/dashboard',
  steps: [
    {
      id: 'fpc-welcome',
      module: 'Welcome',
      title: 'Welcome to your FPC Portal',
      description:
        'Take a quick guided tour through your organization workspace, member records, and daily business operations so you know where everything lives.',
      tip: 'You can skip anytime or replay this tour later from Help → Home Tour in the header.',
      route: '/fpc/dashboard',
      placement: 'center',
    },
    {
      id: 'fpc-sidebar-search',
      module: 'Navigation',
      title: 'Quickly find any page',
      description:
        'Use the sidebar search box to filter pages across Organization, Members & Community, and Business Operations without hunting through menus.',
      targetSelector: '[data-tour="sidebar-search"]',
      route: '/fpc/dashboard',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-dashboard-profile',
      module: 'Organization',
      title: 'Organization Profile & Overview',
      description:
        'View your active enterprise status, key counts (farmers, documents, bank account), company statutory summary, and onboarding checklist.',
      targetSelector: '[data-tour="nav-fpc-dashboard"]',
      route: '/fpc/dashboard',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-statutory-registration',
      module: 'Organization',
      title: 'Statutory Registration',
      description:
        'Review or complete your 8-step FPC registration details including CIN, PAN, bank accounts, board of directors, documents, and business activities.',
      targetSelector: '[data-tour="nav-fpc-register"]',
      route: '/fpc/register',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-farmers',
      module: 'Members & Community',
      title: 'Farmers Directory',
      description:
        'Register farmers, maintain personal and geography details, manage bank accounts, documents, and open individual farmer financial profiles.',
      targetSelector: '[data-tour="nav-fpc-farmers"]',
      route: '/fpc/farmers',
      placement: 'right',
      anyPermissions: ['farmer:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-shareholders',
      module: 'Members & Community',
      title: 'Shareholders & Equity',
      description:
        'Track shareholder enrollments, nominees, share capital subscriptions, and verified shareholder payments.',
      targetSelector: '[data-tour="nav-fpc-shareholders"]',
      route: '/fpc/shareholders',
      placement: 'right',
      anyPermissions: ['shareholder:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-surveys',
      module: 'Members & Community',
      title: 'Baseline Surveys',
      description:
        'Capture and review farmer baseline surveys including land & irrigation, crops, livestock, equipment, and produce details.',
      targetSelector: '[data-tour="nav-fpc-surveys"]',
      route: '/fpc/surveys',
      placement: 'right',
      anyPermissions: ['survey:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-stores',
      module: 'Business Operations',
      title: 'Store Management',
      description:
        'Manage your FPC stores and warehouses where purchased produce and ordered agricultural inputs are stocked and tracked.',
      targetSelector: '[data-tour="nav-fpc-stores"]',
      route: '/fpc/stores',
      placement: 'right',
      anyPermissions: ['store:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-buyers',
      module: 'Business Operations',
      title: 'Buyers Directory',
      description:
        'Maintain registered institutional and wholesale buyers, credit limits, payment terms, statements, and receivable balances.',
      targetSelector: '[data-tour="nav-fpc-buyers"]',
      route: '/fpc/buyers',
      placement: 'right',
      anyPermissions: ['buyer:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-suppliers',
      module: 'Business Operations',
      title: 'Suppliers Directory',
      description:
        'Maintain input suppliers, GSTIN and contact details, bank accounts, purchase history, and payable balances.',
      targetSelector: '[data-tour="nav-fpc-suppliers"]',
      route: '/fpc/suppliers',
      placement: 'right',
      anyPermissions: ['supplier:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-procurement',
      module: 'Business Operations',
      title: 'Produce Purchases (from Farmers)',
      description:
        'Record produce purchases from registered farmers, review approval queues, generate receipts, and settle payments to farmer ledgers.',
      targetSelector: '[data-tour="nav-fpc-procurement"]',
      route: '/fpc/procurement',
      placement: 'right',
      anyPermissions: ['procurement:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-buyer-sales',
      module: 'Business Operations',
      title: 'Buyer Buy Commodity (Sales Orders)',
      description:
        'Create outward produce sales orders for buyers with automatic reference generation, GST breakdown, credit limit checks, and stock reservation.',
      targetSelector: '[data-tour="nav-fpc-buyer-sales"]',
      route: '/fpc/sales/orders/new',
      placement: 'right',
      anyPermissions: ['sales:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-purchase-orders',
      module: 'Business Operations',
      title: 'Purchase Orders (from Suppliers)',
      description:
        'Manage your input catalogue, raise supplier purchase orders with centralized GST rates, and record goods receipts with batch details.',
      targetSelector: '[data-tour="nav-fpc-purchase-orders"]',
      route: '/fpc/procurement/purchase-orders',
      placement: 'right',
      anyPermissions: ['supplier_procurement:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-farmer-orders',
      module: 'Business Operations',
      title: 'Farmer Order Products',
      description:
        'Sell agricultural inputs to farmers from store batches, configure farmer pricing and product approvals, and handle reversals when required.',
      targetSelector: '[data-tour="nav-fpc-farmer-orders"]',
      route: '/fpc/procurement/farmer-orders',
      placement: 'right',
      anyPermissions: ['farmer_sale:view'],
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-account-footer',
      module: 'Account',
      title: 'Profile & Sign Out',
      description:
        'Check your active role and account details here, or securely sign out when finishing your session.',
      targetSelector: '[data-tour="sidebar-footer"]',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'fpc-header-help',
      module: 'Support',
      title: 'Help & Replay Home Tour',
      description:
        'Click Help anytime to contact the Support Desk or replay this guided walkthrough whenever you need a refresher.',
      targetSelector: '[data-tour="header-help"]',
      placement: 'bottom',
    },
    {
      id: 'fpc-finish',
      module: 'All Set',
      title: 'You are ready to manage your FPC',
      description:
        'Everything is set up for your daily workflow. Select Finish Tour to start working — you can always revisit this guide from Help → Home Tour.',
      route: '/fpc/dashboard',
      placement: 'center',
    },
  ],
};
