import type {
  PickItemRow,
  PickQuantRow,
} from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import Decimal from '@vritti/api-sdk/decimal';
import {
  type InventoryPickStrategy,
  InventoryPickStrategyValues,
  type InventoryTracking,
  InventoryTrackingValues,
  type OrderItem,
} from '@/db/schema';

// One component of an order line as copied when the order was placed, with the factor that turns its unit into the
// item's stock unit
export interface StockPlanComponent {
  orderItemId: string;
  inventoryItemId: string;
  quantity: number;
  // Undefined when the component's unit has no conversion to the item's stock unit
  factor: Decimal | undefined;
}

// Stock to take from one quant for one order line, in the item's stock unit
export interface StockTake {
  inventoryItemId: string;
  quantId: string;
  quantity: number;
}

// One quant offered for a stock transfer, with what it holds free and how much of it the plan takes
export interface StockPick {
  quant: PickQuantRow;
  available: Decimal;
  take: Decimal;
}

export interface StockPlanLine {
  itemId: string;
  // How many of the ordered quantity the stock at the site covers
  sendableQuantity: number;
  takes: StockTake[];
}

// True for an item each unit of which carries its own serial number
export function isSerialTracked(tracking: InventoryTracking | undefined): boolean {
  return tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL;
}

// The quants in the order the item's stock is taken: earliest expiry first for FEFO, oldest first otherwise (they
// arrive oldest first)
export function inPickOrder(quants: PickQuantRow[], strategy: InventoryPickStrategy): PickQuantRow[] {
  if (strategy !== InventoryPickStrategyValues.FEFO) return quants;
  return [...quants].sort((a, b) => {
    if (a.expiryDate === b.expiryDate) return 0;
    if (a.expiryDate === null) return 1;
    if (b.expiryDate === null) return -1;
    return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
  });
}

// What a quant holds beyond what is reserved, never below nothing
export function freeQuantity(quant: Pick<PickQuantRow, 'quantity' | 'reservedQuantity'>): Decimal {
  return Decimal.max(0, new Decimal(quant.quantity).minus(quant.reservedQuantity));
}

// Takes the item's free stock earliest expiry first until the quantity is met, offering every quant with stock free; the
// quantity may be more than the stock holds, the plan then taking all of it. `taken` holds what earlier plans took of
// each quant: it is kept off what this one offers and grows by what this one takes, so plans made in turn never offer
// the same stock twice
export function planFefoPicks(quants: PickQuantRow[], quantity: Decimal, taken: Map<string, Decimal>): StockPick[] {
  let left = quantity;
  return inPickOrder(quants, InventoryPickStrategyValues.FEFO).flatMap((quant) => {
    const takenBefore = taken.get(quant.quantId) ?? new Decimal(0);
    const available = Decimal.max(0, freeQuantity(quant).minus(takenBefore));
    if (available.lessThanOrEqualTo(0)) return [];
    const take = Decimal.max(0, Decimal.min(left, available));
    left = left.minus(take);
    taken.set(quant.quantId, takenBefore.plus(take));
    return [{ quant, available, take }];
  });
}

// Works out, line by line, how many of each ordered quantity the site's stock covers and which quants give it. A line
// is sent whole units at a time: as many as its scarcest component allows. Earlier lines take stock first. A component
// is left out — the line is not held back by it and nothing is taken — when its unit has no conversion, or when its
// item is tracked by serial number and the line needs a part of a unit, and a line with nothing left to check is sent
// in full. A serial-tracked item is taken a whole unit at a time; the caller passes its quants with as much on hand
// as they have units free
export function planOrderStock(
  items: OrderItem[],
  components: StockPlanComponent[],
  pickItems: Map<string, PickItemRow>,
  quants: PickQuantRow[],
): StockPlanLine[] {
  const quantsByItem = new Map<string, { quantId: string; available: Decimal }[]>();
  for (const [inventoryItemId, pickItem] of pickItems) {
    const own = quants.filter((quant) => quant.inventoryItemId === inventoryItemId);
    quantsByItem.set(
      inventoryItemId,
      inPickOrder(own, pickItem.pickStrategy).map((quant) => ({
        quantId: quant.quantId,
        available: freeQuantity(quant),
      })),
    );
  }
  const availableOf = (inventoryItemId: string) =>
    (quantsByItem.get(inventoryItemId) ?? []).reduce((sum, quant) => sum.plus(quant.available), new Decimal(0));

  return items.map((item) => {
    const needs = components
      .filter((component) => component.orderItemId === item.id)
      .flatMap((component) => {
        if (component.factor === undefined) return [];
        const perUnit = new Decimal(component.quantity).times(component.factor);
        const isSerial = isSerialTracked(pickItems.get(component.inventoryItemId)?.tracking);
        if (isSerial && !perUnit.isInteger()) return [];
        return perUnit.greaterThan(0) ? [{ inventoryItemId: component.inventoryItemId, perUnit }] : [];
      });

    const sendableQuantity = needs.reduce(
      (units, need) => Math.min(units, availableOf(need.inventoryItemId).dividedBy(need.perUnit).floor().toNumber()),
      item.quantity,
    );

    const takes: StockTake[] = [];
    for (const need of needs) {
      let left = need.perUnit.times(sendableQuantity).toDecimalPlaces(3);
      for (const quant of quantsByItem.get(need.inventoryItemId) ?? []) {
        if (left.lessThanOrEqualTo(0)) break;
        const taken = Decimal.min(left, quant.available);
        if (taken.lessThanOrEqualTo(0)) continue;
        quant.available = quant.available.minus(taken);
        left = left.minus(taken);
        takes.push({ inventoryItemId: need.inventoryItemId, quantId: quant.quantId, quantity: taken.toNumber() });
      }
    }
    return { itemId: item.id, sendableQuantity, takes };
  });
}
