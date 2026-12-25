import { ApiProperty } from '@nestjs/swagger';

export class OfferingCountsResponseDto {
  @ApiProperty({ description: 'Properties the offering makes its variants from', example: 2 })
  variantOptionCount: number;

  @ApiProperty({ description: 'Variants of the offering, active and inactive', example: 12 })
  variantCount: number;
}
