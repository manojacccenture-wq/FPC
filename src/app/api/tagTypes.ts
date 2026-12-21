/**
 * Centralized RTK Query Tag Types for cache invalidation & refetching
 */
export const TAG_TYPES = {
  Auth: 'Auth',
  Tenant: 'Tenant',
  Farmer: 'Farmer',
  FarmerLedger: 'FarmerLedger',
  Withdrawal: 'Withdrawal',
  FarmerSurvey: 'FarmerSurvey',
  Shareholder: 'Shareholder',
  PersonIdentity: 'PersonIdentity',
  BankAccount: 'BankAccount',
  MemberDocument: 'MemberDocument',
  Voucher: 'Voucher',
  Stock: 'Stock',
  Compliance: 'Compliance',
  Audit: 'Audit',
  Sync: 'Sync',
  FpcInvitation: 'FpcInvitation',
  Fpc: 'Fpc',
  Catalog: 'Catalog',
  Store: 'Store',
  BusinessPartner: 'BusinessPartner',
  Buyer: 'Buyer',
  Supplier: 'Supplier',
  SalesOrder: 'SalesOrder',
  SalesProductSku: 'SalesProductSku',
  PurchaseOrder: 'PurchaseOrder',
  PurchaseReceipt: 'PurchaseReceipt',
  FarmerSale: 'FarmerSale',
  UserTour: 'UserTour',
} as const;

export type TagType = (typeof TAG_TYPES)[keyof typeof TAG_TYPES];

export const ALL_TAG_TYPES: TagType[] = Object.values(TAG_TYPES);

