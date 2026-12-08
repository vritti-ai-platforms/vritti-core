import Decimal from '@vritti/api-sdk/decimal';
import type { OrderPackageItem } from '@/db/schema';
import type { OrderPackageMaterialRow, OrderPackageRow } from '../../repositories/order-packages.repository';

export interface PackedStockSource {
  inventoryItemName: string;
  inventoryItemSku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  uomSymbol: string | null;
}

export interface MaterialSource {
  locationId: string;
  locationName: string | null;
}

export class OrderPackageItemDto {
  id: string;
  allocationId: string;
  orderItemId: string;
  name: string;
  sku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  quantity: number;
  uomSymbol: string | null;

  // Maps a packed row and the pick it came from to a DTO
  static from(item: OrderPackageItem, pick: PackedStockSource | undefined): OrderPackageItemDto {
    const dto = new OrderPackageItemDto();
    dto.id = item.id;
    dto.allocationId = item.allocationId;
    dto.orderItemId = item.orderItemId;
    dto.name = pick?.inventoryItemName ?? '';
    dto.sku = pick?.inventoryItemSku ?? null;
    dto.lotNumber = pick?.lotNumber ?? null;
    dto.serialNumber = pick?.serialNumber ?? null;
    dto.quantity = item.quantity;
    dto.uomSymbol = pick?.uomSymbol ?? null;
    return dto;
  }
}

export class OrderPackageMaterialDto {
  id: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  quantity: number;
  uomSymbol: string | null;
  allowDecimal: boolean;
  fromType: boolean;
  sourceLocationId: string | null;
  sourceLocationName: string | null;

  // Maps a package material row and the location most of it was taken from to a DTO
  static from(row: OrderPackageMaterialRow, source: MaterialSource | undefined): OrderPackageMaterialDto {
    const dto = new OrderPackageMaterialDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.quantity = row.quantity;
    dto.uomSymbol = row.uomSymbol;
    dto.allowDecimal = row.allowDecimal ?? false;
    dto.fromType = row.fromType;
    dto.sourceLocationId = source?.locationId ?? null;
    dto.sourceLocationName = source?.locationName ?? null;
    return dto;
  }
}

export class OrderPackageDto {
  id: string;
  sequence: number;
  label: string;
  packagingTypeId: string | null;
  packagingTypeName: string | null;
  length: number | null;
  width: number | null;
  height: number | null;
  weightGrams: number | null;
  volumetricWeightGrams: number | null;
  chargedWeightGrams: number | null;
  sealedAt: string | null;
  shippingLocationId: string | null;
  shippingLocationName: string | null;
  items: OrderPackageItemDto[];
  materials: OrderPackageMaterialDto[];

  // Maps a package to a DTO, charging it on the greater of its weight and its volume over 5 (1 kg per 5000 cm³)
  static from(
    row: OrderPackageRow,
    orderNumber: string,
    items: OrderPackageItemDto[],
    materials: OrderPackageMaterialDto[],
  ): OrderPackageDto {
    const volumetricWeightGrams =
      row.length !== null && row.width !== null && row.height !== null
        ? new Decimal(row.length).times(row.width).times(row.height).dividedBy(5).ceil().toNumber()
        : null;
    const dto = new OrderPackageDto();
    dto.id = row.id;
    dto.sequence = row.sequence;
    dto.label = orderPackageLabel(orderNumber, row.sequence);
    dto.packagingTypeId = row.packagingTypeId;
    dto.packagingTypeName = row.packagingTypeName;
    dto.length = row.length;
    dto.width = row.width;
    dto.height = row.height;
    dto.weightGrams = row.weightGrams;
    dto.volumetricWeightGrams = volumetricWeightGrams;
    dto.chargedWeightGrams =
      row.weightGrams === null ? null : Math.max(row.weightGrams, volumetricWeightGrams ?? row.weightGrams);
    dto.sealedAt = row.sealedAt?.toISOString() ?? null;
    dto.shippingLocationId = row.shippingLocationId;
    dto.shippingLocationName = row.shippingLocationName;
    dto.items = items;
    dto.materials = materials;
    return dto;
  }
}

// Names a package by its order number and sequence, e.g. "ORD-00066-2"
export function orderPackageLabel(orderNumber: string, sequence: number): string {
  return `${orderNumber}-${sequence}`;
}
