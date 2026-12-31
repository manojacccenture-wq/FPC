import type { FetchArgs } from '@reduxjs/toolkit/query';
import type { DemoResult } from './api/demoApiTypes';
import { fail } from './api/demoResponse';
import { parseRequest } from './api/demoRequest';
import { recordUnhandled, resetDemoState } from './api/demoState';
import { resetDemoInventoryState } from './api/demoInventoryState';
import { handleFpc } from './api/demoFpcHandlers';
import { handleInvitations } from './api/demoInvitationHandlers';
import { handleFarmers } from './api/demoFarmerHandlers';
import { handleSurveys } from './api/demoSurveyHandlers';
import { handleShareholders } from './api/demoShareholderHandlers';
import { handleStores } from './api/demoStoreHandlers';
import { handlePartners } from './api/demoPartnerHandlers';
import { handleProcurement } from './api/demoProcurementHandlers';
import { handleSales } from './api/demoSalesHandlers';
import { handleSupplierProcurement } from './api/demoSupplierProcurementHandlers';
import { handleFarmerPurchases } from './api/demoFarmerPurchaseHandlers';
import { handleCatalog } from './api/demoCatalogHandlers';
import { handleIdentity } from './api/demoIdentityHandlers';
import { handleLocations } from './api/demoLocationHandlers';
import { handleInventory } from './api/demoInventoryHandlers';

export type { DemoResult } from './api/demoApiTypes';
export { getDemoState, getUnhandledDemoRequests } from './api/demoState';

export function resetDemoApiBackend(): void {
  resetDemoState();
  resetDemoInventoryState();
}

export function handleDemoApiRequest(args: string | FetchArgs): DemoResult {
  const req = parseRequest(args);
  const result =
    handleFpc(req) ??
    handleInvitations(req) ??
    handleFarmers(req) ??
    handleSurveys(req) ??
    handleShareholders(req) ??
    handleStores(req) ??
    handleInventory(req) ??
    handlePartners(req) ??
    handleProcurement(req) ??
    handleSales(req) ??
    handleSupplierProcurement(req) ??
    handleFarmerPurchases(req) ??
    handleCatalog(req) ??
    handleIdentity(req) ??
    handleLocations(req);
  if (result) return result;
  recordUnhandled(`${req.method} ${req.path}`);
  return fail(404, `No sample demo handler for ${req.method} ${req.path}.`);
}
