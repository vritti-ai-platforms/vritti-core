import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsIn } from 'class-validator';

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

  @ApiProperty({
    description:
      "Whether stock leaves at each batch's own cost instead of the valuation price. Only for an item tracked by lot or serial number and kept at a moving average, and switched only while the site holds no stock of it.",
    example: false,
  })
  @IsBoolean()
  valuedPerBatch: boolean;

  @ApiProperty({ type: CurrencyAmountDto, description: "What one stock unit is worth, in the legal entity's currency" })
  @IsCurrency()
  valuationPrice: CurrencyAmountDto;
}
