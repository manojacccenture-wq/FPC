import type { TourDefinition } from '../types/tour.types';

/**
 * Interactive Home Tour for TSF Administrators.
 * Strictly includes ONLY active routes defined in `navigation.config.ts`.
 */
export const TSF_ADMIN_HOME_TOUR: TourDefinition = {
  id: 'tsf-admin-home',
  version: 1,
  title: 'TSF Administration Guided Tour',
  role: 'TsfAdmin',
  defaultRoute: '/admin/all-fpcs',
  steps: [
    {
      id: 'tsf-welcome',
      module: 'Welcome',
      title: 'Welcome to TSF Administration',
      description:
        'This walkthrough introduces the active platform modules for onboarding, reviewing, and overseeing Farmer Producer Companies across the network.',
      tip: 'You can skip anytime or replay this tour later from Help → Home Tour in the header.',
      route: '/admin/all-fpcs',
      placement: 'center',
    },
    {
      id: 'tsf-sidebar-search',
      module: 'Navigation',
      title: 'Search admin modules',
      description:
        'Quickly locate any administration page using the sidebar search bar.',
      targetSelector: '[data-tour="sidebar-search"]',
      route: '/admin/all-fpcs',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-all-fpcs',
      module: 'FPC Management',
      title: 'All FPCs Directory',
      description:
        'Browse all registered and active FPCs, monitor registration progress, and open an enterprise workspace for oversight.',
      targetSelector: '[data-tour="nav-all-fpcs"]',
      route: '/admin/all-fpcs',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-onboard-fpc',
      module: 'FPC Management',
      title: 'Onboard New FPC',
      description:
        'Create a new FPC entity and send the administrator invitation so their team can begin statutory registration.',
      targetSelector: '[data-tour="nav-onboard-fpc"]',
      route: '/admin/onboard',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-pending-approvals',
      module: 'FPC Management',
      title: 'Pending Approvals',
      description:
        'Review submitted FPC registrations awaiting verification. The badge shows the live count of applications pending review.',
      targetSelector: '[data-tour="nav-pending-approvals"]',
      route: '/admin/pending-approvals',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-master-catalog',
      module: 'FPC Management',
      title: 'Master Catalog & GST Configuration',
      description:
        'Maintain global commodities, business activities, aliases, and centralized CGST/SGST/IGST tax configurations used across all FPCs.',
      targetSelector: '[data-tour="nav-master-catalog"]',
      route: '/admin/catalog',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-stores',
      module: 'FPC Management',
      title: 'Network Stores',
      description:
        'View stores and warehouses across FPCs for central monitoring and operational oversight.',
      targetSelector: '[data-tour="nav-tsf-stores"]',
      route: '/admin/stores',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-buyers',
      module: 'FPC Management',
      title: 'Network Buyers',
      description:
        'Review buyer records maintained across FPC workspaces.',
      targetSelector: '[data-tour="nav-tsf-buyers"]',
      route: '/admin/buyers',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-suppliers',
      module: 'FPC Management',
      title: 'Network Suppliers',
      description:
        'Review supplier records maintained across FPC workspaces.',
      targetSelector: '[data-tour="nav-tsf-suppliers"]',
      route: '/admin/suppliers',
      placement: 'right',
      requiresExpandedSidebar: true,
    },
    {
      id: 'tsf-header-help',
      module: 'Support',
      title: 'Help & Replay Home Tour',
      description:
        'Open Help anytime to reach the Support Desk or replay this guided walkthrough whenever needed.',
      targetSelector: '[data-tour="header-help"]',
      placement: 'bottom',
    },
    {
      id: 'tsf-finish',
      module: 'All Set',
      title: 'You are ready to administer the network',
      description:
        'Select Finish Tour to begin working. You can replay this tour anytime from Help → Home Tour.',
      route: '/admin/all-fpcs',
      placement: 'center',
    },
  ],
};
