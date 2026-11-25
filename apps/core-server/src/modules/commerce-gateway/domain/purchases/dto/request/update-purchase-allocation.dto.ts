import { ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsPositive, IsUUID, Min } from 'class-validator';

export class UpdatePurchaseAllocationDto {
  @ApiPropertyOptional({ description: 'Unit the quantity is bought in' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({
    description: "Quantity in the item's primary unit; the unit it is bought in must take it exactly",
    example: 150,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty?: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Price per unit; null clears it for the direct purchase types',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto | null;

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
}
