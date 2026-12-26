import {
  Boxes,
  Building2,
  FileCheck2,
  LayoutGrid,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react';
import type { NavigationRole, RoleNavigationConfig } from './navigation.types';

export const NAVIGATION_CONFIG: Record<NavigationRole, RoleNavigationConfig> = {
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
        id: 'fpc-overview',
        label: 'Overview',
        items: [
          {
            id: 'fpc-dashboard',
            name: 'Dashboard & Profile',
            path: '/fpc/dashboard',
            icon: LayoutGrid,
            keywords: ['profile', 'organization', 'home', 'overview', 'company'],
            breadcrumb: {
              eyebrow: 'ENTERPRISE WORKSPACE',
              trail: 'FPC Portal > Dashboard & Profile',
            },
          },
          {
            id: 'fpc-register',
            name: 'Statutory Registration',
            path: '/fpc/register',
            icon: FileCheck2,
            keywords: [
              'registration',
              'onboarding',
              'cin',
              'pan',
              'gst',
              'directors',
              'board',
              'bank',
              'documents',
              'turnover',
            ],
            breadcrumb: {
              eyebrow: 'STATUTORY ONBOARDING',
              trail: 'FPC Portal > Statutory Registration',
            },
          },
        ],
      },
      {
        id: 'fpc-members-community-group',
        label: 'Members & Community',
        items: [
          {
            id: 'fpc-members-community',
            name: 'Members & Surveys',
            icon: Users,
            defaultOpen: true,
            keywords: ['members', 'community', 'farmers', 'shareholders', 'surveys'],
            subItems: [
              {
                id: 'fpc-farmers',
                name: 'Farmers',
                path: '/fpc/farmers',
                allowedRoles: ['FpcAdmin'],
                requiredPermissions: ['farmer:view'],
                keywords: ['farmer registration', 'farmer directory', 'members', 'wallet', 'finance'],
                breadcrumb: {
                  eyebrow: 'MEMBERS & COMMUNITY',
                  trail: 'FPC Portal > Farmers',
                },
              },
              {
                id: 'fpc-shareholders',
                name: 'Shareholders',
                path: '/fpc/shareholders',
                keywords: ['shares', 'equity', 'capital', 'certificate', 'receipt'],
                breadcrumb: {
                  eyebrow: 'MEMBERS & COMMUNITY',
                  trail: 'FPC Portal > Shareholders',
                },
              },
              {
                id: 'fpc-surveys',
                name: 'Baseline Surveys',
                path: '/fpc/surveys',
                allowedRoles: ['FpcAdmin'],
                requiredPermissions: ['survey:view'],
                keywords: ['survey', 'baseline', 'annual', 'crops', 'livestock'],
                breadcrumb: {
                  eyebrow: 'MEMBERS & COMMUNITY',
                  trail: 'FPC Portal > Baseline Surveys',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'fpc-partners-stores',
        label: 'Partners & Stores',
        items: [
          {
            id: 'fpc-stores',
            name: 'Stores',
            path: '/fpc/stores',
            icon: Warehouse,
            allowedRoles: ['FpcAdmin'],
            requiredPermissions: ['store:view'],
            keywords: ['store management', 'warehouse', 'godown', 'inventory', 'stock'],
            breadcrumb: {
              eyebrow: 'PARTNERS & STORES',
              trail: 'FPC Portal > Stores',
            },
          },
          {
            id: 'fpc-buyers',
            name: 'Buyers',
            path: '/fpc/buyers',
            icon: Building2,
            allowedRoles: ['FpcAdmin'],
            requiredPermissions: ['buyer:view'],
            keywords: ['customer', 'wholesaler', 'dealer', 'receivables', 'ledger'],
            breadcrumb: {
              eyebrow: 'PARTNERS & STORES',
              trail: 'FPC Portal > Buyers',
            },
          },
          {
            id: 'fpc-suppliers',
            name: 'Suppliers',
            path: '/fpc/suppliers',
            icon: Truck,
            allowedRoles: ['FpcAdmin'],
            requiredPermissions: ['supplier:view'],
            keywords: ['vendor', 'distributor', 'payables', 'ledger'],
            breadcrumb: {
              eyebrow: 'PARTNERS & STORES',
              trail: 'FPC Portal > Suppliers',
            },
          },
        ],
      },
      {
        id: 'fpc-inventory-group',
        items: [
          {
            id: 'fpc-inventory',
            name: 'Inventory',
            icon: Boxes,
            defaultOpen: true,
            requiredPermissions: ['inventory:view'],
            keywords: ['stock', 'warehouse', 'godown', 'commodity', 'farmer product'],
            subItems: [
              {
                id: 'fpc-inventory-overview',
                name: 'Overview',
                path: '/fpc/inventory',
                matchExact: true,
                requiredPermissions: ['inventory:view'],
                keywords: ['inventory overview', 'stock summary', 'dashboard'],
                breadcrumb: {
                  eyebrow: 'INVENTORY',
                  trail: 'FPC Portal > Inventory > Overview',
                },
              },
              {
                id: 'fpc-inventory-commodity',
                name: 'Commodity',
                path: '/fpc/inventory/commodity',
                requiredPermissions: ['inventory:view'],
                keywords: ['commodity inventory', 'produce stock', 'stock items'],
                breadcrumb: {
                  eyebrow: 'INVENTORY',
                  trail: 'FPC Portal > Inventory > Commodity',
                },
              },
              {
                id: 'fpc-inventory-farmer-products',
                name: 'Farmer Products',
                path: '/fpc/inventory/farmer-products',
                requiredPermissions: ['inventory:view'],
                keywords: ['farmer products inventory', 'input stock', 'seeds', 'fertiliser'],
                breadcrumb: {
                  eyebrow: 'INVENTORY',
                  trail: 'FPC Portal > Inventory > Farmer Products',
                },
              },
              {
                id: 'fpc-inventory-godowns',
                name: 'Godowns',
                path: '/fpc/inventory/godowns',
                requiredPermissions: ['inventory:view'],
                keywords: ['godown management', 'warehouse stock', 'storage locations'],
                breadcrumb: {
                  eyebrow: 'INVENTORY',
                  trail: 'FPC Portal > Inventory > Godowns',
                },
              },
              {
                id: 'fpc-inventory-transfers',
                name: 'Transfers',
                path: '/fpc/inventory/transfers',
                requiredPermissions: ['inventory:view'],
                keywords: ['stock transfer', 'inter-godown', 'movement request', 'quarantine'],
                breadcrumb: {
                  eyebrow: 'INVENTORY',
                  trail: 'FPC Portal > Inventory > Transfers',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'fpc-trading-procurement',
        label: 'Trading & Procurement',
        items: [
          {
            id: 'fpc-buying',
            name: 'Buying',
            icon: ShoppingCart,
            defaultOpen: false,
            keywords: ['buying', 'procurement', 'purchase', 'inward', 'supplier orders'],
            subItems: [
              {
                id: 'fpc-procurement',
                name: 'Produce Purchases',
                path: '/fpc/procurement',
                matchExact: true,
                activePaths: ['/fpc/procurement/new'],
                allowedRoles: ['FpcAdmin'],
                requiredPermissions: ['procurement:view'],
                keywords: ['farmer produce', 'voucher', 'settlement', 'approval', 'inward'],
                breadcrumb: {
                  eyebrow: 'TRADING & PROCUREMENT',
                  trail: 'Buying > Produce Purchases',
                },
              },
              {
                id: 'fpc-purchase-orders',
                name: 'Purchase Orders',
                path: '/fpc/procurement/purchase-orders',
                activePaths: ['/fpc/procurement/input-catalogue'],
                requiredPermissions: ['supplier_procurement:view'],
                keywords: [
                  'order stock from supplier',
                  'supplier po',
                  'input catalogue',
                  'manage input catalogue',
                  'goods receipt',
                  'grn',
                  'gst',
                ],
                breadcrumb: {
                  eyebrow: 'TRADING & PROCUREMENT',
                  trail: 'Buying > Purchase Orders',
                },
              },
            ],
          },
          {
            id: 'fpc-selling',
            name: 'Selling',
            icon: Store,
            defaultOpen: false,
            keywords: ['selling', 'sales', 'orders', 'outward', 'dispatch'],
            subItems: [
              {
                id: 'fpc-buyer-sales',
                name: 'Commodity Sales (Buyers)',
                path: '/fpc/sales/orders/new',
                activePaths: ['/fpc/sales/orders'],
                allowedRoles: ['FpcAdmin'],
                requiredPermissions: ['sales:view'],
                keywords: ['buyer buy commodity', 'sales order', 'sell produce', 'outward sale'],
                breadcrumb: {
                  eyebrow: 'TRADING & PROCUREMENT',
                  trail: 'Selling > Commodity Sales (Buyers)',
                },
              },
              {
                id: 'fpc-farmer-orders',
                name: 'Farmer Input Orders',
                path: '/fpc/procurement/farmer-orders',
                activePaths: [
                  '/fpc/procurement/farmer-orders/review',
                  '/fpc/procurement/farmer-orders/history',
                  '/fpc/procurement/farmer-orders/manage',
                  '/fpc/procurement/farmer-orders/reversals',
                ],
                requiredPermissions: ['farmer_sale:view'],
                keywords: [
                  'farmer order products',
                  'sell inputs to farmers',
                  'pricing',
                  'approvals',
                  'history',
                  'reversal',
                ],
                breadcrumb: {
                  eyebrow: 'TRADING & PROCUREMENT',
                  trail: 'Selling > Farmer Input Orders',
                },
              },
            ],
          },
        ],
      },
    ],
  },
};
