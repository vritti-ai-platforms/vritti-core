import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateOrderItemDto {
  @ApiProperty({ description: "How many, in the item's stock unit", example: 3 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ type: CurrencyAmountDto, description: "Price per stock unit, in the order's currency" })
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'Tax rate in percent; none when left out', example: 5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  taxRate?: number;
}
