import {
  Users,
  Building2,
  Briefcase,
} from 'lucide-react';
import type { RoleNavigationConfig } from './navigation.types';

export const NAVIGATION_CONFIG: Record<'TsfAdmin' | 'FpcAdmin', RoleNavigationConfig> = {
  TsfAdmin: {
    branding: {
      brandTitle: 'TSF Administration',
      defaultOrganization: 'Tata Steel Foundation',
      brandSubtitleDefault: 'Tata Steel Foundation',
      brandLogoAlt: 'Tata Steel Foundation Seal',
    },
    groups: [
      {
        id: 'workspace',
        label: 'Workspace',
        items: [
          // Dashboard & Monitoring are preserved in configuration for seamless future un-hiding
          /*
          {
            id: 'tsf-dashboard',
            name: 'Dashboard',
            path: '/admin/dashboard',
            icon: LayoutGrid,
          },
          {
            id: 'tsf-monitoring',
            name: 'Monitoring',
            path: '/admin/monitoring',
            icon: ClipboardPen,
          },
          */
          {
            id: 'fpc-management',
            name: 'FPC Management',
            icon: Users,
            defaultOpen: true,
            subItems: [
              { id: 'all-fpcs', name: 'All FPCs', path: '/admin/all-fpcs' },
              { id: 'onboard-fpc', name: 'Onboard New FPC', path: '/admin/onboard' },
              {
                id: 'pending-approvals',
                name: 'Approvals',
                path: '/admin/pending-approvals',
                dynamicBadgeKey: 'pendingApprovals',
              },
              {
                id: 'master-catalog',
                name: 'Master Catalog',
                path: '/admin/catalog',
              },
              {
                id: 'tsf-stores',
                name: 'Stores',
                path: '/admin/stores',
              },
              {
                id: 'tsf-buyers',
                name: 'Buyers',
                path: '/admin/buyers',
              },
              {
                id: 'tsf-suppliers',
                name: 'Suppliers',
                path: '/admin/suppliers',
              },
            ],
          },
        ],
      },
      /*
      {
        id: 'operations',
        label: 'Operations',
        items: [
          { id: 'network-data', name: 'Network Data', path: '/admin/network-data', icon: House },
          { id: 'analytics', name: 'Analytics and MIS', path: '/admin/analytics', icon: NotepadText },
          { id: 'gallery', name: 'Gallery', path: '/admin/gallery', icon: Box },
          { id: 'administration', name: 'Administration', path: '/admin/administration', icon: User },
        ],
      },
      */
    ],
  },
  FpcAdmin: {
    branding: {
      brandTitle: 'FPC Portal',
      defaultOrganization: '',
      brandSubtitleDefault: '',
      brandLogoAlt: 'FPC Enterprise Seal',
    },
    groups: [
      {
        id: 'workspace',
        label: 'Workspace',
        items: [
          {
            id: 'fpc-organization',
            name: 'Organization',
            icon: Building2,
            defaultOpen: true,
            subItems: [
              { id: 'fpc-dashboard', name: 'Profile', path: '/fpc/dashboard' },
              { id: 'fpc-register', name: 'Statutory Registration', path: '/fpc/register' },
            ],
          },
          {
            id: 'fpc-members-community',
            name: 'Members & Community',
            icon: Users,
            defaultOpen: true,
            subItems: [
              { id: 'fpc-farmers', name: 'Farmers', path: '/fpc/farmers' },
              { id: 'fpc-shareholders', name: 'Shareholders', path: '/fpc/shareholders' },
              { id: 'fpc-surveys', name: 'Baseline Surveys', path: '/fpc/surveys' },
            ],
          },
          {
            id: 'fpc-business-operations',
            name: 'Business Operations',
            icon: Briefcase,
            defaultOpen: true,
            subItems: [
              { id: 'fpc-stores', name: 'Store Management', path: '/fpc/stores' },
              { id: 'fpc-buyers', name: 'Buyers', path: '/fpc/buyers' },
              { id: 'fpc-suppliers', name: 'Suppliers', path: '/fpc/suppliers' },
              { id: 'fpc-procurement', name: 'Produce Purchases', path: '/fpc/procurement' },
              { id: 'fpc-buyer-sales', name: 'Buyer Buy Commodity', path: '/fpc/sales/orders/new' },
              {
                id: 'fpc-purchase-orders',
                name: 'Purchase Orders',
                path: '/fpc/procurement/purchase-orders',
                activePaths: ['/fpc/procurement/input-catalogue'],
              },
              {
                id: 'fpc-farmer-orders',
                name: 'Farmer Order Products',
                path: '/fpc/procurement/farmer-orders',
                activePaths: [
                  '/fpc/procurement/farmer-orders/review',
                  '/fpc/procurement/farmer-orders/history',
                  '/fpc/procurement/farmer-orders/manage',
                  '/fpc/procurement/farmer-orders/reversals',
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};

