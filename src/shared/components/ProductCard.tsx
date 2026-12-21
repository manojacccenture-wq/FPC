import { Badge } from './Badge';
import { Button } from './Button';
import { QuantityStepper } from './QuantityStepper';
import { StockAvailabilityLabel } from './StockAvailabilityLabel';
import { formatIndianCurrency } from '../utils/money';

export interface ProductCardProduct {
  productId: string;
  name: string;
  category: string;
  packDescription: string;
  unit: string;
  unitPrice: number | null;
  requiresStoreSelection?: boolean;
  gstPercentage: number;
  gstConfigured: boolean;
  availableQuantity: number;
  supplierName?: string;
  batchNumber?: string | null;
  expiryDate?: string | null;
  isBatchTracked?: boolean;
  isExpiryTracked?: boolean;
  isManufacturingDateTracked?: boolean;
  storeOnHandQuantity?: number;
}

export interface ProductCardProps {
  product: ProductCardProduct;
  categoryLabel: string;
  gstLabel: string;
  gstTitle?: string;
  quantityInCart: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  showSupplier?: boolean;
  orderWithoutStockCap?: boolean;
}

export function ProductCard({
  product,
  categoryLabel,
  gstLabel,
  gstTitle,
  quantityInCart,
  onAdd,
  onIncrement,
  onDecrement,
  disabled = false,
  showSupplier = true,
  orderWithoutStockCap = false,
}: ProductCardProps) {
  const isStoreSelectionRequired = Boolean(product.requiresStoreSelection || product.unitPrice === null);
  const isOutOfStock = orderWithoutStockCap ? false : product.availableQuantity <= 0;
  const isActionDisabled = disabled || isOutOfStock || isStoreSelectionRequired;
  const maxQuantity = orderWithoutStockCap ? undefined : Math.floor(product.availableQuantity);
  const displayBatch = product.batchNumber ? `Batch: ${product.batchNumber}` : 'Batch: N/A';
  const displayExpiry = product.expiryDate
    ? `Exp: ${new Date(product.expiryDate).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`
    : 'Exp: N/A';

  return (
    <article className="sp-product-card">
      <div className="sp-product-card__top">
        <Badge variant="brand" size="sm" className="sp-category-chip">
          {categoryLabel.toUpperCase()}
        </Badge>
        {orderWithoutStockCap ? (
          <Badge variant="neutral" size="sm">
            {(product.isBatchTracked ?? true) ? 'Batch on receipt' : 'Non-batch'}
          </Badge>
        ) : (
          <StockAvailabilityLabel
            availableQuantity={product.availableQuantity}
            unit={product.unit}
          />
        )}
      </div>

      <div className="sp-product-card__body">
        <h3 className="sp-product-card__name">{product.name}</h3>
        <p className="sp-product-card__meta">
          {product.packDescription}
          {showSupplier && product.supplierName ? ` · ${product.supplierName}` : ''}
        </p>
        {!orderWithoutStockCap ? (
          <p className="sp-product-card__meta">
            {displayBatch} · {displayExpiry}
          </p>
        ) : typeof product.storeOnHandQuantity === 'number' && product.storeOnHandQuantity > 0 ? (
          <p className="sp-product-card__meta">
            In FPC store: {product.storeOnHandQuantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {product.unit}
          </p>
        ) : null}
      </div>

      <div className="sp-product-card__divider" />

      <div className="sp-product-card__price-row">
        <p className="sp-product-card__price">
          {isStoreSelectionRequired || product.unitPrice === null ? (
            <span className="text-sm font-medium text-amber-700">Select store for price</span>
          ) : (
            <>
              {formatIndianCurrency(product.unitPrice, { stripZeroDecimals: true })}{' '}
              <span className="sp-product-card__unit">/ {product.unit}</span>
            </>
          )}
        </p>
        <Badge
          variant={product.gstConfigured ? 'neutral' : 'warning'}
          size="sm"
          className="sp-gst-chip"
          title={gstTitle}
        >
          {gstLabel}
        </Badge>
      </div>

      <div className="sp-product-card__actions">
        <QuantityStepper
          value={quantityInCart}
          max={maxQuantity}
          disabled={isActionDisabled}
          ariaLabel={`${product.name} quantity`}
          onChange={(next) => {
            if (isActionDisabled) return;
            if (quantityInCart === 0 && next > 0) {
              onAdd();
              return;
            }
            if (next > quantityInCart) onIncrement();
            else if (next < quantityInCart) onDecrement();
          }}
        />
        {quantityInCart > 0 ? (
          <span className="sp-product-card__in-cart">
            {quantityInCart} in cart
          </span>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAdd}
            disabled={isActionDisabled}
            className="sp-add-button"
          >
            {isStoreSelectionRequired ? 'Select store' : '+ Add'}
          </Button>
        )}
      </div>
    </article>
  );
}
