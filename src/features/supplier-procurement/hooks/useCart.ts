import { useMemo } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/store/hooks';
import {
  addCartItem,
  clearCart,
  decrementCartItem,
  incrementCartItem,
  removeCartItem,
  setCartItemQuantity,
} from '../store/cartSlice';
import type { CatalogueItemDto, CartItemState } from '../types/supplierProcurement.types';
import { computeCartTotals } from '../utils/supplierProcurement.utils';

export function useCart() {
  const dispatch = useAppDispatch();
  const items = useAppSelector((state) => state.supplierProcurementCart.items);

  const totals = useMemo(() => computeCartTotals(items), [items]);

  const addProduct = (product: CatalogueItemDto, quantity = 1) => {
    const item: Omit<CartItemState, 'quantity'> & { quantity?: number } = {
      productId: product.productId,
      name: product.name,
      category: product.category,
      packDescription: product.packDescription,
      sku: product.sku,
      unit: product.unit,
      unitPrice: product.unitPrice,
      gstPercentage: product.gstPercentage,
      gstConfigured: product.gstConfigured,
      cgstRatePercent: product.cgstRatePercent,
      sgstRatePercent: product.sgstRatePercent,
      igstRatePercent: product.igstRatePercent,
      supplyType: product.supplyType,
      availableQuantity: product.availableQuantity,
      supplierId: product.supplierId ?? '',
      supplierCode: product.supplierCode,
      supplierName: product.supplierName,
      supplierSku: product.supplierSku,
      quantity,
    };
    dispatch(addCartItem(item));
  };

  return {
    items,
    totals,
    addProduct,
    setQuantity: (productId: string, quantity: number) =>
      dispatch(setCartItemQuantity({ productId, quantity })),
    increment: (productId: string) => dispatch(incrementCartItem(productId)),
    decrement: (productId: string) => dispatch(decrementCartItem(productId)),
    remove: (productId: string) => dispatch(removeCartItem(productId)),
    clear: () => dispatch(clearCart()),
  };
}

export type UseCartResult = ReturnType<typeof useCart>;
