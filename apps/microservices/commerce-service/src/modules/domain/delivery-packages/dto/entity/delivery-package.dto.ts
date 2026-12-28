import Decimal from '@vritti/api-sdk/decimal';
import type { DeliveryPackageItem } from '@/db/schema';
import type { DeliveryPackageMaterialRow, DeliveryPackageRow } from '../../repositories/delivery-packages.repository';

export interface PackedStockSource {
  inventoryItemName: string;
  inventoryItemSku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  uomSymbol: string | null;
  quantity: number;
  packQty: number | null;
  packUomSymbol: string | null;
}

export interface MaterialSource {
  locationId: string;
  locationName: string | null;
}

export class DeliveryPackageItemDto {
  id: string;
  allocationId: string;
  deliveryItemId: string;
  name: string;
  sku: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  quantity: number;
  uomSymbol: string | null;
  weighedQuantity: number | null;
  weighedUomSymbol: string | null;

  // Maps a packed row and the pick it came from to a DTO
  static from(item: DeliveryPackageItem, pick: PackedStockSource | undefined): DeliveryPackageItemDto {
    const dto = new DeliveryPackageItemDto();
    dto.id = item.id;
    dto.allocationId = item.deliveryAllocationId;
    dto.deliveryItemId = item.outboundDeliveryItemId;
    dto.name = pick?.inventoryItemName ?? '';
    dto.sku = pick?.inventoryItemSku ?? null;
    dto.lotNumber = pick?.lotNumber ?? null;
    dto.serialNumber = pick?.serialNumber ?? null;
    dto.quantity = item.quantity;
    dto.uomSymbol = pick?.packUomSymbol ?? pick?.uomSymbol ?? null;
    // A pick of several pieces may sit in several packages, each holding its share of what they weigh
    dto.weighedQuantity = pick?.packQty
      ? new Decimal(pick.quantity).times(item.quantity).dividedBy(pick.packQty).toDecimalPlaces(3).toNumber()
      : null;
    dto.weighedUomSymbol = pick?.packQty ? pick.uomSymbol : null;
    return dto;
  }
}

export class DeliveryPackageMaterialDto {
  id: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  quantity: number;
  uomSymbol: string | null;
  decimals: number;
  fromType: boolean;
  sourceLocationId: string | null;
  sourceLocationName: string | null;

  // Maps a package material row and the location most of it was taken from to a DTO
  static from(row: DeliveryPackageMaterialRow, source: MaterialSource | undefined): DeliveryPackageMaterialDto {
    const dto = new DeliveryPackageMaterialDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.quantity = row.quantity;
    dto.uomSymbol = row.uomSymbol;
    dto.decimals = row.decimals ?? 0;
    dto.fromType = row.fromType;
    dto.sourceLocationId = source?.locationId ?? null;
    dto.sourceLocationName = source?.locationName ?? null;
    return dto;
  }
}

export class DeliveryPackageDto {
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
  items: DeliveryPackageItemDto[];
  materials: DeliveryPackageMaterialDto[];

  // Maps a package to a DTO, charging it on the greater of its weight and its volume over 5 (1 kg per 5000 cm³)
  static from(
    row: DeliveryPackageRow,
    deliveryNumber: string,
    items: DeliveryPackageItemDto[],
    materials: DeliveryPackageMaterialDto[],
  ): DeliveryPackageDto {
    const volumetricWeightGrams =
      row.length !== null && row.width !== null && row.height !== null
        ? new Decimal(row.length).times(row.width).times(row.height).dividedBy(5).ceil().toNumber()
        : null;
    const dto = new DeliveryPackageDto();
    dto.id = row.id;
    dto.sequence = row.sequence;
    dto.label = deliveryPackageLabel(deliveryNumber, row.sequence);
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

// Names a package by its delivery number and sequence, e.g. "DLV-00066-2"
export function deliveryPackageLabel(deliveryNumber: string, sequence: number): string {
  return `${deliveryNumber}-${sequence}`;
}
