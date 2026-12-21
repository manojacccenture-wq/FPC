import type { TourDefinition } from '../../types/tour.types';

/**
 * 14-step Flow 03 (Order Stock from Supplier) interactive Safe Demo tour definition.
 * Every step spotlights and points an arrow at a real `data-tour="demo-..."` control inside `Flow03DemoWorkspace`.
 */
export const FLOW03_SUPPLIER_PROCUREMENT_DEMO_TOUR: TourDefinition = {
  id: 'flow03-supplier-procurement-demo',
  kind: 'workflow',
  moduleId: 'supplier-procurement',
  moduleLabel: 'Order Stock from Supplier (Demo)',
  summary: 'Interactive sample sandbox: Catalogue → Cart → GST → PO → GRN & Batches',
  demoId: 'flow03-supplier-procurement',
  version: 1,
  title: 'Order Stock from Supplier (Safe Demo)',
  role: 'FpcAdmin',
  allowedRoles: ['FpcAdmin', 'TsfAdmin'],
  anyPermissions: ['supplier_procurement:view'],
  defaultRoute: '/fpc/procurement/purchase-orders',
  steps: [
    {
      id: 'f03-manage-catalogue',
      module: 'Flow 03 Demo',
      groupLabel: 'Manage Catalogue',
      title: 'Manage Input Catalogue',
      description:
        'Start here to configure FPC-specific input products linked to Global Commodities. SKUs are auto-generated and batch numbers are NOT entered here.',
      tip: 'DEMO MODE: Sample products live only in memory — nothing is saved to PostgreSQL.',
      targetSelector: '[data-tour="demo-tab-manage"]',
      placement: 'bottom',
    },
    {
      id: 'f03-link-supplier',
      module: 'Flow 03 Demo',
      groupLabel: 'Manage Catalogue',
      title: 'Add Product & Link Sample Supplier',
      description:
        'Use Add Sample Product or Link Supplier inside the table to assign supplier-specific unit price and preferred vendor status.',
      targetSelector: '[data-tour="demo-add-product"]',
      placement: 'bottom',
      optional: true,
    },
    {
      id: 'f03-browse-catalogue',
      module: 'Flow 03 Demo',
      groupLabel: 'Product Catalogue',
      title: 'Browse Product Catalogue & Filter',
      description:
        'Switch between Intra-State (CGST+SGST) and Inter-State (IGST) sample suppliers here to see how GST updates dynamically.',
      targetSelector: '[data-tour="demo-supplier-select"]',
      placement: 'bottom',
    },
    {
      id: 'f03-add-cart',
      module: 'Flow 03 Demo',
      groupLabel: 'Product Catalogue',
      title: 'Sample Order Cart',
      description:
        'Click "+ Add" on sample products to add them here and adjust quantities. Your real procurement cart is untouched.',
      targetSelector: '[data-tour="demo-cart-panel"]',
      placement: 'left',
    },
    {
      id: 'f03-select-supplier-store',
      module: 'Flow 03 Demo',
      groupLabel: 'Checkout',
      title: 'Select Sample Supplier & Store',
      description:
        'On PO Checkout, review the selected supplier, destination warehouse, and supply type determining CGST+SGST vs IGST.',
      targetSelector: '[data-tour="demo-tab-checkout"]',
      placement: 'bottom',
    },
    {
      id: 'f03-review-qty-price',
      module: 'Flow 03 Demo',
      groupLabel: 'Checkout',
      title: 'Review Quantities & Sample Pricing',
      description:
        'Add at least one sample item to inspect line quantities, unit rates, and taxable subtotals in the real ReadOnlyLineTable.',
      targetSelector: '[data-tour="demo-checkout-table"]',
      placement: 'top',
      fallbackMessage: 'Add a sample product to the cart first to inspect the checkout line table.',
    },
    {
      id: 'f03-gst-calculation',
      module: 'Flow 03 Demo',
      groupLabel: 'Checkout',
      title: 'Centralized GST Totals Card',
      description:
        'Shows subtotal, separate GST breakdown, and grand total using the shared tax helper. Unconfigured products apply 0% with a warning.',
      targetSelector: '[data-tour="demo-totals-card"]',
      placement: 'left',
      fallbackMessage: 'Add a sample product to the cart to preview simulated GST totals.',
    },
    {
      id: 'f03-preview-po',
      module: 'Flow 03 Demo',
      groupLabel: 'Checkout',
      title: 'Simulate Submit Purchase Order',
      description:
        'Click this button to simulate creating a PO in Pending Delivery status without calling any real backend mutation API.',
      targetSelector: '[data-tour="demo-submit-po"]',
      placement: 'top',
      isSafeMutationBoundary: true,
      fallbackMessage: 'Add a sample product to the cart to enable Simulate Submit Purchase Order.',
    },
    {
      id: 'f03-po-list',
      module: 'Flow 03 Demo',
      groupLabel: 'Purchase Orders',
      title: 'Purchase Order Summary Cards',
      description:
        'Track counts across Total, Pending Delivery, Partially Received, Received, and total sample procurement value.',
      targetSelector: '[data-tour="demo-orders-summary"]',
      placement: 'bottom',
    },
    {
      id: 'f03-open-grn-modal',
      module: 'Flow 03 Demo',
      groupLabel: 'Purchase Orders',
      title: 'Open Simulated Receive Goods Modal',
      description:
        'Click "Receive" on DEMO-PO-2026-0001 (or your simulated PO) to open the Goods Receipt & Quality Inspection modal.',
      targetSelector: '[data-tour="demo-orders-table"]',
      placement: 'top',
    },
    {
      id: 'f03-quality-split',
      module: 'Flow 03 Demo',
      groupLabel: 'Goods Receipt',
      title: 'Accepted, Rejected & Damaged Split',
      description:
        'Inside Receive Goods, enter received, accepted, rejected, and damaged quantities. Only accepted quantities would post to real warehouse stock.',
      targetSelector: '[data-tour="demo-tab-orders"]',
      placement: 'bottom',
    },
    {
      id: 'f03-batch-capture',
      module: 'Flow 03 Demo',
      groupLabel: 'Goods Receipt',
      title: 'Batch No., Mfg Date & Expiry Date',
      description:
        'Batch numbers and date fields appear conditionally based on each product’s tracking flags (IsBatchTracked, IsManufacturingDateTracked, IsExpiryTracked).',
      targetSelector: '[data-tour="demo-tab-orders"]',
      placement: 'bottom',
    },
    {
      id: 'f03-grn-preview',
      module: 'Flow 03 Demo',
      groupLabel: 'Document Preview',
      title: 'Simulated PO & GRN Preview',
      description:
        'Review the printable PO and GRN preview stamped SAMPLE · DEMO ONLY · NOT POSTED, using fictional letterhead and batch details.',
      targetSelector: '[data-tour="demo-tab-document"]',
      placement: 'bottom',
    },
    {
      id: 'f03-summary',
      module: 'Flow 03 Demo',
      groupLabel: 'Complete',
      title: 'Final Demo Summary',
      description:
        'Review your simulated actions here. Restart Demo restores the original sample dataset; Finish Tour closes and resets memory cleanly.',
      targetSelector: '[data-tour="demo-tab-summary"]',
      placement: 'bottom',
    },
  ],
};
