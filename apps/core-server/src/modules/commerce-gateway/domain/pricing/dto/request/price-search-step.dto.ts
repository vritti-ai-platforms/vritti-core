import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const PRICE_SEARCH_WHO = ['CUSTOMER', 'SITE', 'PRICE_LIST', 'EVERYONE'] as const;
export const PRICE_SEARCH_WHAT = ['ITEM', 'CATEGORY', 'EVERYTHING'] as const;

export class PriceSearchStepDto {
  @ApiProperty({ enum: PRICE_SEARCH_WHO, description: 'Whose records this step looks at' })
  @IsIn(PRICE_SEARCH_WHO)
  who: (typeof PRICE_SEARCH_WHO)[number];

  @ApiProperty({ enum: PRICE_SEARCH_WHAT, description: 'What the records are for' })
  @IsIn(PRICE_SEARCH_WHAT)
  what: (typeof PRICE_SEARCH_WHAT)[number];
}
