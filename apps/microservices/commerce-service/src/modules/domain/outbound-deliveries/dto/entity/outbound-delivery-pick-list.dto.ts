import type { DeliveryPackageDto } from '@domain/delivery-packages/dto/entity/delivery-package.dto';

// One free unit of a serial-tracked item
export class OutboundDeliveryPickSerialDto {
  id: string;
  serialNumber: string;
}

// One place a stock item can be picked from: a quant at a location, with its lot where the item is lot-tracked
export class OutboundDeliveryPickLocationDto {
  quantId: string;
  locationName: string;
  // The location's full path, e.g. "Main Store › Rack A › Shelf 2"
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // On hand less what is reserved, in the item's stock unit
  availableQuantity: number;
  // The units free to pick here, for an item tracked by serial number; empty otherwise
  serials: OutboundDeliveryPickSerialDto[];
}

// One stock item a delivery line needs: from an order line's bill of materials, or a PO line's item itself
export class OutboundDeliveryPickComponentDto {
  inventoryItemId: string;
  name: string;
  sku: string;
  // How much the line needs in the item's stock unit; null when the component's unit has no conversion to it
  requiredQuantity: number | null;
  uomSymbol: string | null;
  // The weight of one stock unit in grams; null when the item has none
  weight: number | null;
  // Where to pick it, in the order the item's pick strategy takes stock
  locations: OutboundDeliveryPickLocationDto[];
}

// One pick of a delivery: stock set aside for it at one place. `packedAt` is null while the stock is still on the shelf;
// once packed, the place is where the stock waits to go. `issuedAt` is null until it has left the store
export class OutboundDeliveryPickDto {
  allocationId: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  // In the item's stock unit
  quantity: number;
  uomSymbol: string | null;
  quantId: string;
  locationName: string;
  // The location's full path, e.g. "Main Store › Rack A › Shelf 2"
  locationPath: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // The exact unit to pick, for an item tracked by serial number
  serialId: string | null;
  serialNumber: string | null;
  packedAt: string | null;
  issuedAt: string | null;
  // When whoever packs checked the picked stock against this pick; null until then
  verifiedAt: string | null;
  packedQuantity: number;
  zoneName: string | null;
  zoneSortOrder: number | null;
  locationSortOrder: number;
}

export class OutboundDeliveryPickLineDto {
  itemId: string;
  name: string;
  code: string | null;
  quantity: number;
  // How many of the ordered quantity have stock set aside; fewer than ordered when stock is short
  allocatedQuantity: number;
  // Where to pick the line's stock from: what is set aside for the delivery
  picks: OutboundDeliveryPickDto[];
  // Empty for a line whose variant has no bill of materials — there is nothing to pick
  components: OutboundDeliveryPickComponentDto[];
}

// Packaging material held for the delivery, with the other places its item can be taken from
export class OutboundDeliveryPackagingDto extends OutboundDeliveryPickDto {
  locations: OutboundDeliveryPickLocationDto[];
}

// What to pick for a delivery and where each item is stored
export class OutboundDeliveryPickListDto {
  deliveryId: string;
  lines: OutboundDeliveryPickLineDto[];
  packaging: OutboundDeliveryPackagingDto[];
  packages: DeliveryPackageDto[];
}
