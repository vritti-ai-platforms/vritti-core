import { IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

export class DeleteDeliveryPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  // The storage location the package's material goes back to; null when it was wasted
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  restockLocationId: string | null;
}
