import { describe, expect, it } from 'vitest';
import { farmerRoutes } from './index';
import { FarmerLayout } from '../layout/FarmerLayout';

describe('farmerRoutes', () => {
  it('exposes the farmer base path and FarmerLayout', () => {
    expect(farmerRoutes.path).toBe('farmer');
    expect(farmerRoutes.layout).toBe(FarmerLayout);
  });
});
