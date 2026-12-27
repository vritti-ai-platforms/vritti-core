import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNumber, IsPositive } from 'class-validator';

export class PriceScaleDto {
  @ApiProperty({
    description:
      "The quantity the break starts at, in the supplier item's unit; ordering at least this much gets its price",
    example: 100,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  fromQty: number;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: "The unit price from that quantity up, in the price's currency",
  })
  @IsCurrency()
  unitPrice: CurrencyAmountDto;
}
