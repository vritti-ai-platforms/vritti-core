import { IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

export class RemoveDeliveryPackageMaterialDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  materialId: string;

  // The storage location the removed material goes back to; null when it was wasted
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  restockLocationId: string | null;
}
