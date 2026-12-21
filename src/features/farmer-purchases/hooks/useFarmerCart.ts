import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks';
import {
  addFarmerCartItem,
  clearFarmerCart,
  decrementFarmerCartItem,
  incrementFarmerCartItem,
  removeFarmerCartItem,
} from '../store/farmerPurchaseCartSlice';
import type { FarmerCatalogueItemDto } from '../types/farmerPurchase.types';
import { computeInclusiveCartTotals } from '../utils/farmerPurchase.utils';

export function useFarmerCart() {
  const dispatch = useAppDispatch();
  const items = useAppSelector((state) => state.farmerPurchaseCart.items);
  const totals = useMemo(() => computeInclusiveCartTotals(items), [items]);

  return {
    items,
    totals,
    addProduct: (product: FarmerCatalogueItemDto) => {
      if (product.requiresStoreSelection || product.unitPrice === null) {
        return;
      }
      dispatch(
        addFarmerCartItem({
          productId: product.productId,
          name: product.name,
          sku: product.sku,
          category: product.category,
          packDescription: product.packDescription,
          unit: product.unit,
          unitPrice: product.unitPrice,
          gstPercentage: product.gstPercentage,
          gstConfigured: product.gstConfigured,
          cgstRatePercent: product.cgstRatePercent,
          sgstRatePercent: product.sgstRatePercent,
          igstRatePercent: product.igstRatePercent,
          supplyType: product.supplyType,
          availableQuantity: product.availableQuantity,
          batchNumber: product.batchNumber,
          expiryDate: product.expiryDate,
        })
      );
    },
    increment: (productId: string) => dispatch(incrementFarmerCartItem(productId)),
    decrement: (productId: string) => dispatch(decrementFarmerCartItem(productId)),
    remove: (productId: string) => dispatch(removeFarmerCartItem(productId)),
    clear: () => dispatch(clearFarmerCart()),
  };
}
