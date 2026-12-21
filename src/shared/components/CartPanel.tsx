import { Trash2 } from 'lucide-react';
import { Button } from './Button';
import { QuantityStepper } from './QuantityStepper';
import { formatIndianCurrency } from '../utils/money';

export interface CartPanelLine {
  productId: string;
  name: string;
  packDescription: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstPercentage: number;
  gstConfigured?: boolean;
  gstLabel?: string;
  lineTotalAmount: number;
  availableQuantity: number;
}

export interface CartPanelTotals {
  totalItems: number;
  totalUnits: number;
  subtotalAmount: number;
  totalGstAmount: number;
  grandTotalAmount: number;
}

export interface CartPanelProps {
  lines: ReadonlyArray<CartPanelLine>;
  totals: CartPanelTotals;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onCheckout: () => void;
  ignoreMaxLimit?: boolean;
}

export function CartPanel({
  lines,
  totals,
  onIncrement,
  onDecrement,
  onRemove,
  onClear,
  onCheckout,
  ignoreMaxLimit = false,
}: CartPanelProps) {
  return (
    <aside className="sp-cart-panel" aria-label="Your order cart">
      <div className="sp-cart-panel__header">
        <h2 className="sp-cart-panel__title">Your Order Cart</h2>
        {lines.length > 0 && (
          <button
            type="button"
            className="sp-link-button sp-link-button--muted"
            onClick={onClear}
          >
            Clear all
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <p className="sp-cart-panel__empty">
          Your cart is empty. Add products from the catalogue to create a purchase order.
        </p>
      ) : (
        <>
          <div className="sp-cart-panel__items">
            {lines.map((line) => (
              <div key={line.productId} className="sp-cart-line">
                <div className="sp-cart-line__top">
                  <div className="min-w-0">
                    <p className="sp-cart-line__name">{line.name}</p>
                    <p className="sp-cart-line__meta">
                      {formatIndianCurrency(line.unitPrice, { stripZeroDecimals: true })} /{' '}
                      {line.unit} ·{' '}
                      {line.gstLabel ??
                        (line.gstConfigured === false
                          ? 'GST not configured'
                          : `GST ${line.gstPercentage}%`)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="sp-icon-button"
                    aria-label={`Remove ${line.name} from cart`}
                    onClick={() => onRemove(line.productId)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="sp-cart-line__bottom">
                  <QuantityStepper
                    value={line.quantity}
                    min={0}
                    max={ignoreMaxLimit ? undefined : Math.floor(line.availableQuantity)}
                    ariaLabel={`${line.name} cart quantity`}
                    onChange={(next) => {
                      if (next > line.quantity) onIncrement(line.productId);
                      else if (next < line.quantity) {
                        if (next <= 0) onRemove(line.productId);
                        else onDecrement(line.productId);
                      }
                    }}
                  />
                  <span className="sp-cart-line__total">
                    {formatIndianCurrency(line.lineTotalAmount, { stripZeroDecimals: true })}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="sp-cart-panel__totals">
            <div className="sp-cart-summary-row">
              <span>
                Total items:
                <span className="sp-cart-summary-row__sub">
                  {' '}
                  {totals.totalItems} {totals.totalItems === 1 ? 'line' : 'lines'}
                </span>
              </span>
              <strong className="sp-cart-summary-row__value">
                {totals.totalItems} {totals.totalItems === 1 ? 'line' : 'lines'} ({totals.totalUnits}{' '}
                {totals.totalUnits === 1 ? 'unit' : 'units'})
              </strong>
            </div>
            <div className="sp-cart-summary-row">
              <span>Subtotal:</span>
              <strong className="sp-cart-summary-row__value">
                {formatIndianCurrency(totals.subtotalAmount, { stripZeroDecimals: true })}
              </strong>
            </div>
            <div className="sp-cart-summary-row">
              <span>Applicable GST:</span>
              <strong className="sp-cart-summary-row__value">
                {formatIndianCurrency(totals.totalGstAmount, { stripZeroDecimals: true })}
              </strong>
            </div>
            <div className="sp-cart-panel__grand-row">
              <span>Grand Total:</span>
              <strong>{formatIndianCurrency(totals.grandTotalAmount, { stripZeroDecimals: true })}</strong>
            </div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onCheckout}
              disabled={lines.length === 0}
              className="sp-cart-panel__checkout"
            >
              Proceed to Checkout →
            </Button>
          </div>
        </>
      )}
    </aside>
  );
}
