import { type InventoryTracking, InventoryTrackingValues } from '@/db/schema';

// The tracking a transfer moves an item's stock by, lot by lot or by quantity: serial-tracked items are refused when
// they are added to a transfer
export function transferTracking(
  tracking: InventoryTracking,
): typeof InventoryTrackingValues.QUANTITY | typeof InventoryTrackingValues.LOT {
  return tracking === InventoryTrackingValues.LOT ? InventoryTrackingValues.LOT : InventoryTrackingValues.QUANTITY;
}
