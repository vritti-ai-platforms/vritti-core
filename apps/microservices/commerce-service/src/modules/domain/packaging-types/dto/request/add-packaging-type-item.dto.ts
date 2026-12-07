import { IsNumber, IsPositive, IsUUID, Max } from 'class-validator';

export class AddPackagingTypeItemDto {
  @IsUUID('7')
  packagingTypeId: string;

  @IsUUID('7')
  inventoryItemId: string;

  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(999_999_999.999)
  quantity: number;
}
