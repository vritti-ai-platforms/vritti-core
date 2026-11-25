import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { useMemo } from 'react';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import { addingQuantity } from '@/components/inventory-items/stock-level-bar/addingQuantity';
import { useInventoryItemUnits } from '@/hooks/organization/inventory-items';
import type { PurchaseDetail, PurchaseItemView } from '@/schemas/purchases';
import { ReplenishmentMethodValues, replenishmentConfig } from '@/schemas/site-items';
import type { PurchasesBinding } from '../bindings';

interface PurchaseItemSiteStockCardProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
  item: PurchaseItemView;
}

// The item's stock at the purchase's site: on hand by location and what is on order there against the site's levels —
// what this purchase still has requested of it drawn apart from other purchases — how the site replenishes it and,
// under a reorder point, how much more reaches the maximum once everything on order arrives
export const PurchaseItemSiteStockCard: React.FC<PurchaseItemSiteStockCardProps> = ({ binding, purchase, item }) => {
  const fmt = useFormatters();
  const { data: stock, isLoading } = binding.usePurchaseItemSiteStock(purchase.id, item.id);
  const { data: units } = useInventoryItemUnits(item.inventoryItemId);
  const thisPurchase = useMemo(
    () => (stock && units ? addingQuantity(stock, stock.thisPurchasePrimaryQty, units) : undefined),
    [stock, units],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>{`At ${purchase.siteName}`}</CardTitle>
        <CardDescription>Stock on hand, what is on order and the site's levels</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : stock ? (
          <>
            <SiteStockCell stock={stock} uomSymbol={item.primaryUomSymbol} adding={thisPurchase} onOtherPurchases />
            <div className="grid grid-cols-2 gap-4">
              <DetailField
                label="Replenishment"
                type="string"
                value={stock.replenishment && replenishmentConfig[stock.replenishment].label}
              />
              {stock.replenishment === ReplenishmentMethodValues.REORDER_POINT && (
                <DetailField
                  label="Up to Maximum"
                  type="string"
                  value={fmt.quantity(thisPurchase ? thisPurchase.toMax : stock.display.upToMax).primary}
                />
              )}
            </div>
          </>
        ) : (
          <Typography variant="body2" intent="muted">
            The site does not carry this item yet.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};
