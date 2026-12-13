import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNumber,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const ORDER_ITEMS_BULK_LIMIT = 100;

export class AddOrderItemLineDto {
  @ApiProperty({ description: 'An inventory item the site carries', format: 'uuid' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: "How many, in the item's stock unit", example: 2 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ type: CurrencyAmountDto, description: "Price per stock unit, in the order's currency" })
  @Type(() => CurrencyAmountDto)
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  @ApiProperty({ description: 'Tax rate in percent, 0 for none', example: 5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  taxRate: number;
}

export class AddOrderItemsDto {
  @ApiProperty({
    type: [AddOrderItemLineDto],
    description: 'Each picked item with its quantity, price and tax rate; every item at most once',
    minItems: 1,
    maxItems: ORDER_ITEMS_BULK_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(ORDER_ITEMS_BULK_LIMIT)
  @ArrayUnique((item: AddOrderItemLineDto) => item?.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => AddOrderItemLineDto)
  items: AddOrderItemLineDto[];
}
