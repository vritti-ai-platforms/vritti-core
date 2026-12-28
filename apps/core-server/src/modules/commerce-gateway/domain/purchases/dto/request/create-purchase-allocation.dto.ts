import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches, Min } from 'class-validator';

export class CreatePurchaseAllocationDto {
  @ApiProperty({ description: 'Item the allocation sources' })
  @IsUUID('7')
  purchaseItemId: string;

  @ApiProperty({ description: 'Enrolled supplier the quantity is sourced from' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({ description: 'Unit the quantity is bought in' })
  @IsUUID('7')
  uomId: string;

  @ApiProperty({
    description: "Quantity in the item's primary unit; the unit it is bought in must take it exactly",
    example: 150,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "Price per unit; left out, the supplier's list price on the allocation's order day is taken (unpriced when it has none, which only goods received with no order allow)",
  })
  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      'Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves; only for an item with a unit measuring its content',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @ApiPropertyOptional({ description: 'Free-goods scheme buy qty (e.g. 9 in "9+1")' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty (e.g. 1 in "9+1")' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number;

  @ApiPropertyOptional({
    description:
      "Day the supplier was ordered (YYYY-MM-DD), not after today at the site; else the item's default order date. Prices and sourcing rules are read on it (else the item's needed-by date, else today) and on release it orders on a draft PO of its own dated that day",
    example: '2026-12-10',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'orderDate must be YYYY-MM-DD' })
  orderDate?: string;
}
