import React from 'react';
import { Button, Modal, Table, type TableColumn } from '../../../../shared/components';
import {
  useGetInventoryCommoditiesQuery,
  useGetInventoryFarmerProductsQuery,
} from '../../api/inventoryApi';
import type {
  InventoryCommodityRowDto,
  InventoryFarmerProductRowDto,
  InventoryGodownCardDto,
} from '../../types/inventory.types';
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
                <Table
                  ariaLabel="Godown commodity stock"
                  data={commodityRows}
                  getRowKey={(row) => row.commodityId}
                  containerClassName="inventory-table-card"
                  className="inventory-table"
                  columns={[
                    { id: 'code', header: 'Code', tone: 'secondary', cell: (row) => row.code },
                    { id: 'name', header: 'Commodity', tone: 'strong', cell: (row) => row.name },
                    { id: 'onHand', header: 'On hand', cell: (row) => `${formatInventoryQuantity(row.onHandQuantity)} kg` },
                    { id: 'reserved', header: 'Reserved', cell: (row) => `${formatInventoryQuantity(row.reservedQuantity)} kg` },
                    { id: 'available', header: 'Available', tone: 'strong', cell: (row) => `${formatInventoryQuantity(row.availableQuantity)} kg` },
                  ] satisfies TableColumn<InventoryCommodityRowDto>[]}
                />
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
                <Table
                  ariaLabel="Godown farmer product stock"
                  data={farmerProductRows}
                  getRowKey={(row) => row.inputProductId}
                  containerClassName="inventory-table-card"
                  className="inventory-table"
                  columns={[
                    { id: 'sku', header: 'SKU', tone: 'secondary', cell: (row) => row.sku },
                    { id: 'name', header: 'Product', tone: 'strong', cell: (row) => row.name },
                    { id: 'category', header: 'Category', cell: (row) => farmerProductCategoryLabel(row.category) },
                    {
                      id: 'available',
                      header: 'Available',
                      tone: 'strong',
                      cell: (row) => `${formatInventoryQuantity(row.availableQuantity)} ${formatUnitDisplay(row.unit, row.availableQuantity)}`,
                    },
                    {
                      id: 'reserved',
                      header: 'Reserved',
                      cell: (row) => `${formatInventoryQuantity(row.reservedQuantity)} ${formatUnitDisplay(row.unit, row.reservedQuantity)}`,
                    },
                    {
                      id: 'status',
                      header: 'Status',
                      cell: (row) => (
                        <span
                          className={`inventory-status ${farmerProductStatusClass(row.stockStatus)}`}
                        >
                          {farmerProductStatusLabel(row.stockStatus)}
                        </span>
                      ),
                    },
                  ] satisfies TableColumn<InventoryFarmerProductRowDto>[]}
                />
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
};
