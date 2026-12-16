import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import type { SiteStockData } from '@/schemas/inventory-items';
import { StockOrderChip } from './StockOrderChip';
import { StockStatusBadge } from './StockStatusBadge';
import { type AddingQuantity, StockLevelBar } from './stock-level-bar/StockLevelBar';

interface SiteStockCellProps {
  stock: SiteStockData;
  uomSymbol: string;
  // Leaves out the stock value and the level labels, for narrow places such as a picker option
  compact?: boolean;
  // The purchase's own quantity of the item: being added on Add Items, or still requested on the purchase's item page
  adding?: AddingQuantity;
  // Shown while building a purchase that holds none of the item, so what is on purchases is on other ones
  onOtherPurchases?: boolean;
}

// An item's stock at one site in one cell: its status and whether it needs ordering, the quantity on hand in the item's
// display unit and what it is worth, and the gauge of its stock and what is on order against its levels; an empty
// outline while the site does not carry it
export const SiteStockCell: React.FC<SiteStockCellProps> = ({
  stock,
  uomSymbol,
  compact = false,
  adding,
  onOtherPurchases,
}) => {
  const fmt = useFormatters();
  const carried = stock.replenishment !== null;
  return (
    <div className={cn('flex flex-col gap-2 py-1', compact ? 'min-w-0' : 'min-w-72')}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StockStatusBadge status={stock.stockStatus} />
          {carried && <StockOrderChip stock={stock} adding={adding} onOtherPurchases={onOtherPurchases} />}
        </div>
        <Typography variant="body2" className="flex items-baseline gap-2 whitespace-nowrap">
          {carried ? (
            <>
              <span className="font-mono font-semibold">{fmt.quantity(stock.display.onHand).primary}</span>
              {!compact && (
                <span className="border-l pl-2 font-mono text-xs text-muted-foreground">
                  {fmt.currency(stock.stockValue).primary}
                </span>
              )}
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </Typography>
      </div>
      <StockLevelBar
        onHand={stock.onHand}
        replenishment={stock.replenishment}
        safetyStock={stock.safetyStock}
        reorderPoint={stock.reorderPoint}
        maxStock={stock.maxStock}
        status={stock.stockStatus ?? undefined}
        uomSymbol={uomSymbol}
        locations={stock.locations}
        display={stock.display}
        onPo={stock.onPoPrimaryQty}
        requested={stock.requestedPrimaryQty}
        incomingTransfer={stock.incomingTransferPrimaryQty}
        inTransit={stock.inTransit}
        committed={stock.committedPrimaryQty}
        adding={adding}
        onOtherPurchases={onOtherPurchases}
        compact={compact}
      />
    </div>
  );
};
