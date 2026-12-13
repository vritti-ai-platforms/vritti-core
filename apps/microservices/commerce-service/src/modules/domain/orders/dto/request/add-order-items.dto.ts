import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export const ORDER_ITEMS_BULK_LIMIT = 100;

export class AddOrderItemLineDto {
  @IsUUID('7')
  @IsNotEmpty()
  inventoryItemId: string;

  // In the item's stock unit
  @IsInt()
  @Min(1)
  quantity: number;

  @Type(() => CurrencyAmountDto)
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  // Percent
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  taxRate: number;
}

export class AddOrderItemsDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(ORDER_ITEMS_BULK_LIMIT)
  @ArrayUnique((item: AddOrderItemLineDto) => item?.inventoryItemId)
  @ValidateNested({ each: true })
  @Type(() => AddOrderItemLineDto)
  items: AddOrderItemLineDto[];
}
