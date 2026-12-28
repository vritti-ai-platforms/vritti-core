import Decimal from '@vritti/api-sdk/decimal';
import type { OutboundDeliveryItemRow } from './repositories/outbound-deliveries.repository';

// Returns what a quantity of a purchase order's line on a delivery counts for on the order, in the item's stock unit:
// one sent by the piece counts each piece as the order says whatever it weighs
export function orderStockQuantityOf(
  item: Pick<OutboundDeliveryItemRow, 'packUomId' | 'orderedStockPerUnit'>,
  quantity: Decimal.Value,
): number {
  if (item.packUomId === null || item.orderedStockPerUnit === null) return new Decimal(quantity).toNumber();
  const { uomQty, primaryUomQty } = item.orderedStockPerUnit;
  return new Decimal(quantity)
    .times(primaryUomQty)
    .dividedBy(uomQty)
    .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
    .toNumber();
}
