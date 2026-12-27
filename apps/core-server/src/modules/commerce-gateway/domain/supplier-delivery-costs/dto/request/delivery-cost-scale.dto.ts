import { ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsPositive, Max } from 'class-validator';

export class DeliveryCostScaleDto {
  @ApiPropertyOptional({
    description:
      "The quantity of the cost's unit the break starts at; for a cost charged per quantity, weight or volume",
    example: 500,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  fromQuantity?: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'The goods value the break starts at; for a fixed amount or a percentage',
  })
  @IsOptional()
  @IsCurrency()
  fromValue?: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'The amount charged from the break up; for a fixed amount or an amount per quantity, weight or volume',
  })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'The percentage charged from the break up; for a percentage', example: 2.5 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;
}
