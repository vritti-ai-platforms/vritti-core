import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsIn } from 'class-validator';

export const PRICE_CONTROLS = ['STANDARD', 'MOVING_AVERAGE'] as const;
export type PriceControl = (typeof PRICE_CONTROLS)[number];

export class SetValuationDto {
  @ApiProperty({
    enum: PRICE_CONTROLS,
    description:
      'MOVING_AVERAGE: every receipt is averaged into the price. STANDARD: the price stays and receipts report the difference.',
  })
  @IsIn(PRICE_CONTROLS)
  priceControl: PriceControl;

  @ApiProperty({ type: CurrencyAmountDto, description: "What one stock unit is worth, in the legal entity's currency" })
  @IsCurrency()
  valuationPrice: CurrencyAmountDto;
}
