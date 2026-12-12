import type { NotPackedRow } from '../../repositories/orders.repository';

export class OrderNotPackedRowDto {
  allocationId: string;
  orderItemId: string;
  lineName: string;
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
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
  static from(row: NotPackedRow): OrderNotPackedRowDto {
    const dto = new OrderNotPackedRowDto();
    dto.allocationId = row.allocationId;
    dto.orderItemId = row.orderItemId;
    dto.lineName = row.lineName;
    dto.inventoryItemId = row.inventoryItemId;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.uomSymbol = row.uomSymbol;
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
