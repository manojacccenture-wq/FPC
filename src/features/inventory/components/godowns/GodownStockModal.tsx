import React from 'react';
import { Button, Modal } from '../../../../shared/components';
import {
  useGetInventoryCommoditiesQuery,
  useGetInventoryFarmerProductsQuery,
} from '../../api/inventoryApi';
import type { InventoryGodownCardDto } from '../../types/inventory.types';
import {
  farmerProductCategoryLabel,
  farmerProductStatusClass,
  farmerProductStatusLabel,
  formatUnitDisplay,
} from '../../utils/farmerProductFormat';
import { formatInventoryQuantity } from '../../utils/inventoryFormat';

interface GodownStockModalProps {
  godown: InventoryGodownCardDto | null;
  onClose: () => void;
}

export const GodownStockModal: React.FC<GodownStockModalProps> = ({ godown, onClose }) => {
  const storeId = godown?.storeId ?? '';

  const commoditiesQuery = useGetInventoryCommoditiesQuery(
    { storeId, pageNumber: 1, pageSize: 50 },
    { skip: !godown }
  );

  const farmerProductsQuery = useGetInventoryFarmerProductsQuery(
    { storeId, pageNumber: 1, pageSize: 50 },
    { skip: !godown }
  );

  const commodityRows = (commoditiesQuery.data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );
  const farmerProductRows = (farmerProductsQuery.data?.items ?? []).filter(
    (row) => row.onHandQuantity > 0 || row.reservedQuantity > 0
  );

  const isLoading = commoditiesQuery.isLoading || farmerProductsQuery.isLoading;
  const isError = commoditiesQuery.isError || farmerProductsQuery.isError;
  const retryStock = () => {
    void commoditiesQuery.refetch();
    void farmerProductsQuery.refetch();
  };

  return (
    <Modal
      isOpen={Boolean(godown)}
      onClose={onClose}
      title={godown ? `${godown.storeName} — Stock` : 'Godown Stock'}
      description={
        godown
          ? `${godown.storeCode} · Read-only snapshot. Commodity kg and farmer product units remain separate.`
          : undefined
      }
      size="2xl"
      showCloseButton
      footer={
        <Button type="button" variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="inventory-fp-detail">
        {isLoading ? (
          <p className="inventory-empty-state">Loading godown stock...</p>
        ) : isError ? (
          <div className="inventory-table-card inventory-godown-empty">
            <p className="inventory-empty-state">
              Unable to load stock for this godown right now.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={retryStock}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <section>
              <h3 className="inventory-fp-detail__heading">
                Commodity stock ({commodityRows.length})
              </h3>
              {commodityRows.length === 0 ? (
                <p className="inventory-empty-state">No commodity stock in this godown.</p>
              ) : (
                <div className="inventory-table-card">
                  <div className="inventory-table-scroll">
                    <table className="inventory-table" aria-label="Godown commodity stock">
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Commodity</th>
                          <th>On hand</th>
                          <th>Reserved</th>
                          <th>Available</th>
                        </tr>
                      </thead>
                      <tbody>
                        {commodityRows.map((row) => (
                          <tr key={row.commodityId}>
                            <td className="is-muted">{row.code}</td>
                            <td className="is-strong">{row.name}</td>
                            <td>{formatInventoryQuantity(row.onHandQuantity)} kg</td>
                            <td>{formatInventoryQuantity(row.reservedQuantity)} kg</td>
                            <td className="is-strong">
                              {formatInventoryQuantity(row.availableQuantity)} kg
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            <section>
              <h3 className="inventory-fp-detail__heading">
                Farmer products ({farmerProductRows.length})
              </h3>
              {farmerProductRows.length === 0 ? (
                <p className="inventory-empty-state">
                  No farmer product stock in this godown.
                </p>
              ) : (
                <div className="inventory-table-card">
                  <div className="inventory-table-scroll">
                    <table className="inventory-table" aria-label="Godown farmer product stock">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Product</th>
                          <th>Category</th>
                          <th>Available</th>
                          <th>Reserved</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {farmerProductRows.map((row) => (
                          <tr key={row.inputProductId}>
                            <td className="is-muted">{row.sku}</td>
                            <td className="is-strong">{row.name}</td>
                            <td>{farmerProductCategoryLabel(row.category)}</td>
                            <td className="is-strong">
                              {formatInventoryQuantity(row.availableQuantity)}{' '}
                              {formatUnitDisplay(row.unit, row.availableQuantity)}
                            </td>
                            <td>
                              {formatInventoryQuantity(row.reservedQuantity)}{' '}
                              {formatUnitDisplay(row.unit, row.reservedQuantity)}
                            </td>
                            <td>
                              <span
                                className={`inventory-status ${farmerProductStatusClass(row.stockStatus)}`}
                              >
                                {farmerProductStatusLabel(row.stockStatus)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
};
