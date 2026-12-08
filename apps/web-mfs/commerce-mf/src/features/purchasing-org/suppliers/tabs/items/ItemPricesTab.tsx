import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { CalendarClock, Plus } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { PriceHistory } from '@/components/suppliers/PriceHistory';
import { PricesTable } from '@/components/suppliers/PricesTable';
import { SupplierItemSelector } from '@/selectors/supplier-item';
import { pricesBinding } from '../../binding';
import { AddPriceDialog } from '../../forms/AddPriceDialog';
import { PurchasingDataTab } from './purchasing-data/PurchasingDataTab';
import { SiteItemsTab } from './site-items/SiteItemsTab';

interface ItemPricesTabProps {
  supplierId: string;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
}

interface PickedItem {
  id: string;
  inventoryItemId: string;
  uomId: string;
  uomSymbol: string;
}

// One of the supplier's items at a time: the purchasing organization's prices for it, their history, its own lead time
// and minimum order, and the sites whose source list carries it
export const ItemPricesTab: React.FC<ItemPricesTabProps> = ({ supplierId, currencyCode, currencyCodes }) => {
  const [item, setItem] = useState<PickedItem>();
  const addDialog = useDialog();

  const addPrice = item && (
    <Button
      size="sm"
      permission={PO_SUPPLIERS.prices.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Price
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="max-w-md">
        <SupplierItemSelector
          name="supplierItemId"
          label="Item"
          placeholder="Pick one of the supplier's items"
          supplierId={supplierId}
          value={item?.id}
          onOptionSelect={(option) =>
            setItem(
              option
                ? {
                    id: String(option.value),
                    inventoryItemId: option.additionals.inventoryItemId,
                    uomId: option.additionals.uomId,
                    uomSymbol: option.additionals.symbol,
                  }
                : undefined,
            )
          }
        />
      </div>

      {item ? (
        <Tabs
          tabs={[
            {
              value: 'prices',
              label: 'Prices',
              permission: PO_SUPPLIERS.prices.view,
              content: (
                <PricesTable
                  prices={pricesBinding}
                  supplierId={supplierId}
                  itemId={item.id}
                  inventoryItemId={item.inventoryItemId}
                  uomId={item.uomId}
                  currencyCodes={currencyCodes}
                  addAction={addPrice}
                />
              ),
            },
            {
              value: 'price-history',
              label: 'Price History',
              permission: PO_SUPPLIERS.prices.view,
              content: (
                <PriceHistory
                  prices={pricesBinding}
                  supplierId={supplierId}
                  itemId={item.id}
                  currencyCode={currencyCode}
                />
              ),
            },
            {
              value: 'purchasing-data',
              label: 'Purchasing Data',
              permission: PO_SUPPLIERS.items.view,
              content: <PurchasingDataTab supplierId={supplierId} itemId={item.id} uomSymbol={item.uomSymbol} />,
            },
            {
              value: 'site-items',
              label: 'Source List',
              permission: PO_SUPPLIERS.siteItems.view,
              content: <SiteItemsTab supplierId={supplierId} itemId={item.id} />,
            },
          ]}
        />
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          <CalendarClock className="size-4" />
          Pick an item to see its prices, purchasing data and source list.
        </div>
      )}

      {item && (
        <Dialog
          handle={addDialog}
          icon={CalendarClock}
          title="Add Price"
          description="A price of the purchasing organization: one every site of it pays, or one site's own, which it pays instead."
          className="max-w-3xl"
          content={(close) => (
            <AddPriceDialog
              supplierId={supplierId}
              itemId={item.id}
              inventoryItemId={item.inventoryItemId}
              uomId={item.uomId}
              currencyCode={currencyCode}
              currencyCodes={currencyCodes}
              onSuccess={close}
              onCancel={close}
            />
          )}
        />
      )}
    </div>
  );
};
