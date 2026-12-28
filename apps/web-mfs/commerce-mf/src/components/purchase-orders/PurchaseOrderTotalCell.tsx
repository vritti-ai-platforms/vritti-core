import { CurrencyCell } from '@vritti/quantum-ui/DataTable';
import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import type React from 'react';
import { type PurchaseOrderRow, PurchaseOrderSupplyCostKindValues } from '@/schemas/purchase-orders';
import { rateOfRatio } from '@/utils/exchangeRatio';

interface PurchaseOrderTotalCellProps {
  purchaseOrder: PurchaseOrderRow;
}

// What an order comes to in a list: its own total, or where no invoice follows between two sites of ours the supplying
// site's cost, marked so
export const PurchaseOrderTotalCell: React.FC<PurchaseOrderTotalCellProps> = ({ purchaseOrder }) => {
  const { supplyTotal, totalAmount, exchangeRate } = purchaseOrder;
  if (supplyTotal.kind === PurchaseOrderSupplyCostKindValues.PRICED) {
    return <CurrencyCell value={totalAmount} exchangeRate={rateOfRatio(exchangeRate)} />;
  }
  if (supplyTotal.kind === PurchaseOrderSupplyCostKindValues.NOT_SHOWN) {
    return <span className="text-xs text-muted-foreground">No invoice</span>;
  }
  if (!supplyTotal.totalCost) return <span className="text-xs text-muted-foreground">No cost price yet</span>;
  return (
    <Tooltip content="What the supplying site values it at today. The goods move at its cost on the day they ship.">
      <span className="flex w-fit flex-col">
        <CurrencyCell value={supplyTotal.totalCost} />
        <span className="text-xs text-muted-foreground">Cost price, no invoice</span>
      </span>
    </Tooltip>
  );
};
