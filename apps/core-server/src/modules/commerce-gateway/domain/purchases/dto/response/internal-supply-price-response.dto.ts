import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class InternalSupplyAmountResponseDto {
  @ApiProperty({
    description:
      "CATALOG for the price in the supplying site's catalog, which releasing sets; COST for what that site values the item at, when no invoice follows",
    enum: ['CATALOG', 'COST'],
  })
  kind: 'CATALOG' | 'COST';

  @ApiProperty({ type: () => CurrencyAmountDto, description: "One of the allocation's units, before tax" })
  unitPrice: CurrencyAmountDto;
}

export class InternalSupplyNoPriceResponseDto {
  @ApiProperty({ description: 'NONE when there is nothing to show', enum: ['NONE'] })
  kind: 'NONE';

  @ApiProperty({ description: 'Why there is no price', example: 'Not on sale in "Internal supply"' })
  reason: string;
}

export type InternalSupplyPriceResponseDto = InternalSupplyAmountResponseDto | InternalSupplyNoPriceResponseDto;
