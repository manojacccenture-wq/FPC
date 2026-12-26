export type StoreType = 'Retail' | 'Warehouse' | 'CollectionCentre';
export type StoreStatus = 'Active' | 'Inactive';

export interface StoreListItemDto {
  id: string;
  fpcId: string;
  fpcName: string;
  storeCode: string;
  storeName: string;
  storeType: StoreType;
  addressLine: string;
  stateCode?: number | null;
  districtCode?: number | null;
  state: string;
  district: string;
  pinCode: string;
  managerName: string;
  contactNumber: string;
  email: string;
  openingDate: string;
  capacityValue?: number | null;
  capacityUnit?: string | null;
  premisesType?: string | null;
  status: StoreStatus;
  isQuarantineLocation?: boolean;
  totalSales: number;
  inventoryItems: number;
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
}

import type { PaginationParams } from '../../../shared/types/pagination.types';

export interface StoreFilterParams extends Partial<PaginationParams> {
  search?: string;
  status?: StoreStatus | '';
  districtCode?: number;
  district?: string;
  storeType?: StoreType | '';
  yearMonth?: string;
  fpcId?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface StoreDistrictFilterOptionDto {
  districtCode?: number | null;
  districtName: string;
}

export interface StoreMonthlySaleItemDto {
  storeId: string;
  storeName: string;
  storeCode: string;
  totalSalesAmount: number;
}

export interface StoreLowStockAlertDto {
  storeId: string;
  storeName: string;
  district: string;
  lowStockCount: number;
  summary?: string | null;
}

export interface StoreDistrictAvailabilityDto {
  district: string;
  availabilityPercent: number;
}

export interface StoreActivityDto {
  id: string;
  description: string;
  action: string;
  timestampUtc: string;
}

export interface StoreDashboardDto {
  totalStores: number;
  activeStores: number;
  inactiveStores: number;
  distinctDistrictsCount: number;
  activePercentage: number;
  totalMonthlySales: number;
  yearMonth: string;
  districtOptions: StoreDistrictFilterOptionDto[];
  storeWiseSales: StoreMonthlySaleItemDto[];
  lowStockCount: number;
  lowStockAlerts: StoreLowStockAlertDto[];
  districtInventoryAvailability: StoreDistrictAvailabilityDto[];
  recentActivities: StoreActivityDto[];
}

export interface StoreBankKycSummaryDto {
  accountHolder: string;
  bankName: string;
  maskedAccountNumber: string;
  ifscCode: string;
  maskedIdentityNumber: string;
  kycStatus: string;
}

export interface StoreDetailsDto {
  id: string;
  fpcId: string;
  fpcName: string;
  fpcCode: string;
  storeName: string;
  storeCode: string;
  storeType: StoreType;
  addressLine: string;
  stateCode?: number | null;
  districtCode?: number | null;
  state: string;
  district: string;
  pinCode: string;
  managerName: string;
  contactNumber: string;
  email: string;
  openingDate: string;
  capacityValue?: number | null;
  capacityUnit?: string | null;
  premisesType?: string | null;
  status: StoreStatus;
  isQuarantineLocation?: boolean;
  totalSales: number;
  inventoryItems: number;
  bankAndKyc: StoreBankKycSummaryDto;
  createdAtUtc: string;
  lastModifiedAtUtc?: string | null;
}

export interface CreateStoreRequest {
  storeName: string;
  storeType: StoreType;
  addressLine: string;
  stateCode: number;
  districtCode: number;
  state?: string;
  district?: string;
  pinCode: string;
  managerName: string;
  contactNumber: string;
  email: string;
  openingDate: string;
  capacityValue?: number | null;
  capacityUnit?: string | null;
  premisesType?: string | null;
  status: StoreStatus;
}

export interface UpdateStoreRequest {
  storeName: string;
  storeType: StoreType;
  addressLine: string;
  stateCode: number;
  districtCode: number;
  state?: string;
  district?: string;
  pinCode: string;
  managerName: string;
  contactNumber: string;
  email: string;
  openingDate: string;
  capacityValue?: number | null;
  capacityUnit?: string | null;
  premisesType?: string | null;
  status: StoreStatus;
}
