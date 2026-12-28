import type { NotPackedRow } from '@domain/delivery-allocations/repositories/delivery-allocations.repository';

export class OutboundDeliveryNotPackedRowDto {
  allocationId: string;
  deliveryItemId: string;
  lineName: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  weighedQuantity: number | null;
  weighedUomSymbol: string | null;
  locationName: string;
  locationPath: string | null;
  zoneName: string | null;
  lotNumber: string | null;
  serialId: string | null;
  serialNumber: string | null;
  quantity: number;
  packedQuantity: number;
  leftQuantity: number;

  // Maps a pick that still has units to pack, with where it is stored and how much its packages took, to a DTO
  static from(row: NotPackedRow): OutboundDeliveryNotPackedRowDto {
    const dto = new OutboundDeliveryNotPackedRowDto();
    dto.allocationId = row.allocationId;
    dto.deliveryItemId = row.deliveryItemId;
    dto.lineName = row.lineName;
    dto.inventoryItemId = row.inventoryItemId;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.uomSymbol = row.uomSymbol;
    dto.weighedQuantity = row.weighedQuantity;
    dto.weighedUomSymbol = row.weighedUomSymbol;
    dto.locationName = row.locationName ?? '';
    dto.locationPath = row.locationPath;
    dto.zoneName = row.zoneName;
    dto.lotNumber = row.lotNumber;
    dto.serialId = row.serialId;
    dto.serialNumber = row.serialNumber;
    dto.quantity = row.quantity;
    dto.packedQuantity = row.packedQuantity;
    dto.leftQuantity = row.leftQuantity;
    return dto;
  }
}
