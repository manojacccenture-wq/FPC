import { Alert, Button, ProductCard } from '../../../../shared/components';
import { formatGstComponentSummary } from '../../../../shared/utils/tax';
import {
  INPUT_CATEGORY_LABELS,
} from '../../constants/catalogueCategories';
import type { CatalogueItemDto } from '../../types/supplierProcurement.types';
import { formatGstPercent } from '../../utils/supplierProcurement.utils';

export interface CatalogueGridProps {
  products: ReadonlyArray<CatalogueItemDto>;
  quantities: Readonly<Record<string, number>>;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string | null;
  onRetry: () => void;
  onAdd: (product: CatalogueItemDto) => void;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  readOnly?: boolean;
}

export function CatalogueGrid({
  products,
  quantities,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRetry,
  onAdd,
  onIncrement,
  onDecrement,
  readOnly = false,
}: CatalogueGridProps) {
  if (isError) {
    return (
      <Alert tone="danger" variant="bordered">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>{errorMessage || 'Product catalogue could not be loaded.'}</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }

  if (isLoading || (isFetching && products.length === 0)) {
    return (
      <div className="sp-skeleton-grid" aria-label="Loading products" role="status">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="sp-skeleton-card" />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="sp-empty-state">
        No products match this filter. Adjust the search or choose another category.
      </div>
    );
  }

  return (
    <div className="sp-product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.productId}
          product={product}
          orderWithoutStockCap
          categoryLabel={
            INPUT_CATEGORY_LABELS[product.category] ?? product.category
          }
          gstLabel={formatGstPercent(product.gstPercentage, product.gstConfigured, {
            cgstRatePercent: product.cgstRatePercent,
            sgstRatePercent: product.sgstRatePercent,
            igstRatePercent: product.igstRatePercent,
            supplyType: product.supplyType,
          })}
          gstTitle={formatGstComponentSummary(
            product.cgstRatePercent ?? 0,
            product.sgstRatePercent ?? 0,
            product.igstRatePercent ?? 0,
            product.gstConfigured
          )}
          quantityInCart={quantities[product.productId] ?? 0}
          disabled={readOnly}
          onAdd={() => onAdd(product)}
          onIncrement={() => onIncrement(product.productId)}
          onDecrement={() => onDecrement(product.productId)}
        />
      ))}
    </div>
  );
}
