import type { OrderPackageRow } from '../../repositories/order-packages.repository';

export class OrderShippingPackageDto {
  id: string;
  sequence: number;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;

  // Maps a sealed package to what a courier takes: its weight in grams and its sizes rounded up to whole centimetres
  static from(row: OrderPackageRow): OrderShippingPackageDto {
    const dto = new OrderShippingPackageDto();
    dto.id = row.id;
    dto.sequence = row.sequence;
    dto.weightGrams = row.weightGrams ?? 0;
    dto.lengthCm = wholeCmOf(row.length);
    dto.widthCm = wholeCmOf(row.width);
    dto.heightCm = wholeCmOf(row.height);
    return dto;
  }
}

export class OrderShippingPackingDto {
  sealed: OrderShippingPackageDto[];
  unsealedCount: number;

  // Splits the order's packages, given in sequence, into the sealed ones and a count of those still open
  static from(rows: OrderPackageRow[]): OrderShippingPackingDto {
    const dto = new OrderShippingPackingDto();
    dto.sealed = rows.filter((row) => row.sealedAt !== null).map(OrderShippingPackageDto.from);
    dto.unsealedCount = rows.length - dto.sealed.length;
    return dto;
  }
}

// Rounds a size up to whole centimetres, which is what couriers take; null when it is not set
function wholeCmOf(value: number | null): number | null {
  return value === null ? null : Math.ceil(value);
}
