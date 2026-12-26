import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';

export const PRICE_EXCLUSION_PROCEDURES = [
  'BEST_WITHIN_ELEMENT',
  'LEAST_WITHIN_ELEMENT',
  'BEST_BETWEEN_ELEMENTS',
  'LEAST_BETWEEN_ELEMENTS',
  'BEST_BETWEEN_GROUPS',
  'LEAST_BETWEEN_GROUPS',
  'EXCLUSIVE',
] as const;

export class PricingSchemeExclusionDto {
  @ApiProperty({
    enum: PRICE_EXCLUSION_PROCEDURES,
    description:
      'BEST/LEAST_WITHIN_ELEMENT keep one record of each price element of the group when a line finds several; BEST/LEAST_BETWEEN_ELEMENTS keep one price element of the group, the best or the least favourable for the buyer; BEST/LEAST_BETWEEN_GROUPS keep one of two groups by their totals; EXCLUSIVE drops the second group whenever the first applies',
  })
  @IsIn(PRICE_EXCLUSION_PROCEDURES)
  procedure: (typeof PRICE_EXCLUSION_PROCEDURES)[number];

  @ApiProperty()
  @IsUUID('7')
  priceExclusionGroupId: string;

  @ApiPropertyOptional({ description: 'Required for a procedure that sets two groups against each other' })
  @IsOptional()
  @IsUUID('7')
  secondPriceExclusionGroupId?: string;
}
