import Decimal from '@vritti/quantum-ui/decimal';
import { toDisplayQuantity } from '@vritti/quantum-ui/QuantityField';
import type { InventoryItemUnitsData } from '@/schemas/inventory-item-uom-conversions';
import type { AddingQuantity } from './StockLevelBar';

type StockComing = {
  onHand: number;
  onPoPrimaryQty: number;
  requestedPrimaryQty: number;
  incomingTransferPrimaryQty: number;
  committedPrimaryQty: number;
  maxStock: number | null;
};

type ItemUnits = Pick<InventoryItemUnitsData, 'units' | 'primaryUomId' | 'displayUomId' | 'cascadeUnits'>;

// A purchase's own quantity of an item — being added to it, or still requested on it — for the stock gauge to draw after
// what else is on order and what transfers commit: it, where the stock then lands, how far past the maximum that is and how much more reaches the
// maximum, in the item's display unit; nothing without a quantity
export function addingQuantity(
  stock: StockComing,
  primaryQty: number | null | undefined,
  { units, primaryUomId, displayUomId, cascadeUnits }: ItemUnits,
): AddingQuantity | undefined {
  if (primaryQty == null || primaryQty <= 0) return undefined;
  const quantityUnits = units.map((unit) => ({ ...unit, id: unit.uomId }));
  const inDisplay = (qty: number) => toDisplayQuantity(qty, quantityUnits, primaryUomId, displayUomId, cascadeUnits);
  const lands = new Decimal(stock.onHand)
    .plus(stock.onPoPrimaryQty)
    .plus(stock.requestedPrimaryQty)
    .plus(stock.incomingTransferPrimaryQty)
    .minus(stock.committedPrimaryQty)
    .plus(primaryQty)
    .toNumber();
  const over = stock.maxStock === null ? 0 : new Decimal(lands).minus(stock.maxStock).toNumber();
  return {
    primaryQty,
    display: inDisplay(primaryQty),
    lands: inDisplay(lands),
    overMax: over > 0 ? inDisplay(over) : null,
    toMax: stock.maxStock === null ? null : inDisplay(Math.max(-over, 0)),
  };
}
