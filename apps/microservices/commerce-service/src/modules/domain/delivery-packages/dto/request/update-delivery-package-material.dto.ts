import { IsNotEmpty, IsNumber, IsPositive, IsUUID, Max, ValidateIf } from 'class-validator';

export class UpdateDeliveryPackageMaterialDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  materialId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999_999_999.999)
  quantity: number;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID('7')
  restockLocationId?: string | null;
}
