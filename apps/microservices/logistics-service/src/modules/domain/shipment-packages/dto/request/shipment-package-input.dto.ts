import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

export class ShipmentPackageInputDto {
  // The caller's own id for the package
  @IsUUID()
  packageId: string;

  @IsInt()
  @Min(1)
  sequence: number;

  @IsInt()
  @Min(1)
  weightGrams: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  lengthCm?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  widthCm?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  heightCm?: number | null;

  // The greater of the weighed and the volumetric weight
  @IsInt()
  @Min(1)
  chargedWeightGrams: number;
}
