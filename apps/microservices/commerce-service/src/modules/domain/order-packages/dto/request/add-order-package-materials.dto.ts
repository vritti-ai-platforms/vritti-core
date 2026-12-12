import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsUUID,
  Max,
  ValidateNested,
} from 'class-validator';

export const PACKAGE_MATERIALS_BULK_LIMIT = 50;

export class AddOrderPackageMaterialItemDto {
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999_999_999.999)
  quantity: number;
}

export class AddOrderPackageMaterialsDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PACKAGE_MATERIALS_BULK_LIMIT)
  @ArrayUnique((item: AddOrderPackageMaterialItemDto) => item?.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => AddOrderPackageMaterialItemDto)
  items: AddOrderPackageMaterialItemDto[];
}
