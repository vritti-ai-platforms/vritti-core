import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil } from 'lucide-react';
import { useInventoryItemStocks, useItemValuation, useSiteItem } from '@/hooks/site/inventory-items';
import {
  type InventoryItemData,
  inventoryItemTypeConfig,
  inventoryPickStrategyConfig,
  inventoryTrackingConfig,
} from '@/schemas/inventory-items';
import { PRICE_CONTROL_LABEL } from '@/schemas/item-valuation';
import { ItemValuationDialog } from '../forms/ItemValuationDialog';

interface OverviewTabProps {
  item: InventoryItemData;
}

export const OverviewTab = ({ item }: OverviewTabProps) => {
  const { data: stocks = [] } = useInventoryItemStocks(item.id);
  const { data: siteItem } = useSiteItem(item.id);
  const { data: valuation } = useItemValuation(item.id, !!siteItem);
  const valuationDialog = useDialog();

  const totalStocked = stocks.reduce((sum, row) => sum + row.stockedQuantity, 0);
  const totalReserved = stocks.reduce((sum, row) => sum + row.reservedQuantity, 0);
  const totalAvailable = stocks.reduce((sum, row) => sum + row.availableQuantity, 0);

  return (
    <Card>
      <CardContent className="flex flex-col gap-8 pt-6">
        <div>
          <h3 className="mb-4 text-sm font-semibold">Details</h3>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <DetailField label="Type" type="string" value={inventoryItemTypeConfig[item.type].label} />
            <DetailField label="Category" type="string" value={item.categoryName} />
            <DetailField label="Unit of Measure" type="string" value={item.uomSymbol} />
            <DetailField label="Tracking" type="string" value={inventoryTrackingConfig[item.tracking].label} />
            <DetailField
              label="Pick Strategy"
              type="string"
              value={inventoryPickStrategyConfig[item.pickStrategy].label}
            />
            <DetailField label="Commodity Code" type="string" value={item.commodityCode} mono />
            <DetailField label="Tax Class" type="string" value={item.taxClassName} />
            <DetailField label="Description" type="string" value={item.description} className="col-span-full" />
          </div>
        </div>

        <div className="border-t pt-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <Typography variant="subtitle2">Purchasing at This Site</Typography>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <DetailField label="Purchasing Group" type="string" value={siteItem?.purchasingGroupName} />
            <DetailField label="Group Code" type="string" value={siteItem?.purchasingGroupCode} mono />
          </div>
        </div>

        {valuation && (
          <div className="border-t pt-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <Typography variant="subtitle2">Valuation at This Site</Typography>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_INVENTORY_ITEMS.valuation.edit}
                startAdornment={<Pencil className="size-4" />}
                onClick={valuationDialog.open}
              >
                Change Valuation
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              <DetailField label="Price Control" type="string" value={PRICE_CONTROL_LABEL[valuation.priceControl]} />
              <DetailField label={`Price Per ${item.uomSymbol}`} type="currency" value={valuation.valuationPrice} />
              <DetailField label="Stock Value" type="currency" value={valuation.stockValue} />
              <DetailField label="Valued Per Batch" type="string" value={valuation.valuedPerBatch ? 'Yes' : 'No'} />
            </div>
            <Dialog
              handle={valuationDialog}
              icon={Pencil}
              title="Change Valuation"
              description={item.name}
              content={(close) => (
                <ItemValuationDialog
                  valuation={valuation}
                  uomSymbol={item.uomSymbol}
                  tracking={item.tracking}
                  onSuccess={close}
                  onCancel={close}
                />
              )}
            />
          </div>
        )}

        <div className="border-t pt-6">
          <h3 className="mb-4 text-sm font-semibold">Stock Summary</h3>
          <div className="grid grid-cols-3 gap-4">
            <DetailField
              label="Total Stocked"
              type="string"
              mono
              value={
                <>
                  {totalStocked} <span className="text-sm font-normal text-muted-foreground">{item.uomSymbol}</span>
                </>
              }
            />
            <DetailField
              label="Total Reserved"
              type="string"
              mono
              value={
                <>
                  {totalReserved} <span className="text-sm font-normal text-muted-foreground">{item.uomSymbol}</span>
                </>
              }
            />
            <DetailField
              label="Total Available"
              type="string"
              mono
              value={
                <span className="text-success-ink">
                  {totalAvailable} <span className="text-sm font-normal">{item.uomSymbol}</span>
                </span>
              }
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
