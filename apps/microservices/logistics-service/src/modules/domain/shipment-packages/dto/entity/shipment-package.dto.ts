import type { ShipmentPackage, ShipmentStatus } from '@/db/schema';

export class ShipmentPackageDto {
  id: string;
  packageId: string;
  sequence: number;
  awbNumber: string | null;
  status: ShipmentStatus;
  statusAt: Date | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;

  static from(entity: ShipmentPackage): ShipmentPackageDto {
    const dto = new ShipmentPackageDto();
    dto.id = entity.id;
    dto.packageId = entity.packageId;
    dto.sequence = entity.sequence;
    dto.awbNumber = entity.awbNumber ?? null;
    dto.status = entity.status;
    dto.statusAt = entity.statusAt ?? null;
    dto.weightGrams = entity.weightGrams;
    dto.lengthCm = entity.lengthCm ?? null;
    dto.widthCm = entity.widthCm ?? null;
    dto.heightCm = entity.heightCm ?? null;
    dto.chargedWeightGrams = entity.chargedWeightGrams;
    return dto;
  }
}
