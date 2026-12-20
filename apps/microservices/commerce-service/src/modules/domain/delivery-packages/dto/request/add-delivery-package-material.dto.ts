import { IsNotEmpty, IsNumber, IsPositive, IsUUID, Max } from 'class-validator';

export class AddDeliveryPackageMaterialDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999_999_999.999)
  quantity: number;
}
