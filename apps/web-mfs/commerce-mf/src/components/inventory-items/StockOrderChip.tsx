import { Badge } from '@vritti/quantum-ui/Badge';
import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { ArrowUp, Plus, Truck } from 'lucide-react';
import type React from 'react';
import type { SiteStockData } from '@/schemas/inventory-items';
import { ReplenishmentMethodValues } from '@/schemas/site-items';
import type { AddingQuantity } from './stock-level-bar/StockLevelBar';

// Whether the quantity being added to a purchase takes the stock past the maximum; else whether the item needs a purchase,
// as SAP's reorder point planning reads it — on hand and everything on order at or below the reorder point and short of
// the maximum — or whether what is on order covers it or will take it past the maximum; nothing for an item without
// levels or with nothing to say
export const StockOrderChip: React.FC<{
  stock: SiteStockData;
  // The purchase's own quantity of the item, counted with what is on order
  adding?: AddingQuantity;
  // Whether what is on purchases is on other ones than the purchase being looked at
  onOtherPurchases?: boolean;
}> = ({ stock, adding, onOtherPurchases = false }) => {
  const fmt = useFormatters();
  const { replenishment, reorderPoint, maxStock, onHand, display } = stock;
  if (replenishment !== ReplenishmentMethodValues.REORDER_POINT || reorderPoint === null || maxStock === null) {
    return null;
  }
  const thisPurchase = adding?.primaryQty ?? 0;
  const onOrder = new Decimal(stock.onPoPrimaryQty)
    .plus(stock.requestedPrimaryQty)
    .plus(stock.incomingTransferPrimaryQty)
    .plus(thisPurchase)
    .toNumber();
  // What is coming, named by where it sits: on POs, on open purchases not on a PO yet, on stock transfers, on this
  // purchase, or several
  const sources = [
    stock.onPoPrimaryQty > 0 && 'POs',
    stock.requestedPrimaryQty > 0 && (onOtherPurchases ? 'other purchases' : 'purchases'),
    stock.incomingTransferPrimaryQty > 0 && 'transfers',
    thisPurchase > 0 && 'this purchase',
  ]
    .filter(Boolean)
    .join(' & ');
  // Where the stock lands once all of it arrives and what other sites' transfers commit has left
  const lands = new Decimal(onHand).plus(onOrder).minus(stock.committedPrimaryQty).toNumber();
  const committed =
    stock.committedPrimaryQty > 0 && display.committed
      ? `, less ${fmt.quantity(display.committed).primary} committed to transfers`
      : '';
  const landsAt = fmt.quantity(adding ? adding.lands : display.withOrders).primary;
  const toMax = fmt.quantity(adding ? adding.toMax : display.upToMax).primary;

  // The quantity being added to a purchase taking the stock past the maximum warns first, whatever else is true
  if (adding?.overMax) {
    return (
      <Badge
        variant="excess"
        appearance="outline"
        title={`With this purchase the stock lands at ${fmt.quantity(adding.lands).primary}, ${fmt.quantity(adding.overMax).primary} past the maximum`}
      >
        <ArrowUp />
        Over max with this purchase
        <span className="font-mono opacity-80">{`+${fmt.quantity(adding.overMax).primary}`}</span>
      </Badge>
    );
  }
  if (lands <= reorderPoint && lands < maxStock) {
    return (
      <Badge
        variant="notice"
        title={`On hand${sources ? `, ${sources}` : ''}${committed} come to ${landsAt}, at or below the reorder point; ${toMax} more reaches the maximum`}
      >
        <Plus />
        Needs Purchase
        <span className="font-mono opacity-80">{toMax}</span>
      </Badge>
    );
  }
  // Only while the stock is still within the maximum: past it, the status already says so
  if (onOrder > 0 && lands > maxStock && onHand <= maxStock) {
    return (
      <Badge
        variant="excess"
        appearance="outline"
        title={`Lands at ${landsAt} once ${sources} arrive${committed}, past the maximum`}
      >
        <ArrowUp />
        {`Over max with ${sources}`}
      </Badge>
    );
  }
  if (onOrder > 0 && onHand <= reorderPoint) {
    return (
      <Badge
        variant="notice"
        appearance="outline"
        title={`Lifted to ${landsAt} by ${sources}${committed}, above the reorder point`}
      >
        <Truck />
        {`Covered by ${sources}`}
      </Badge>
    );
  }
  return null;
};
