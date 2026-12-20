import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsNumber,
  IsPositive,
  IsUUID,
  ValidateNested,
} from 'class-validator';

// The most materials one bulk add takes
export const PACKAGE_MATERIALS_BULK_LIMIT = 50;

export class AddDeliveryPackageMaterialItemDto {
  @ApiProperty({
    description: 'The packaging material to put in the package: an inventory item of type Packaging',
    format: 'uuid',
  })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: 'How much of it, in the item’s stock unit', example: 1 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;
}

export class AddDeliveryPackageMaterialsDto {
  @ApiProperty({
    type: [AddDeliveryPackageMaterialItemDto],
    description: 'Each picked material with its quantity; every item at most once',
    minItems: 1,
    maxItems: PACKAGE_MATERIALS_BULK_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PACKAGE_MATERIALS_BULK_LIMIT)
  @ArrayUnique((item: AddDeliveryPackageMaterialItemDto) => item?.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => AddDeliveryPackageMaterialItemDto)
  items: AddDeliveryPackageMaterialItemDto[];
}
