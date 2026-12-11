import { ApiProperty } from '@nestjs/swagger';

export class SupplierPoEnrollmentCountsResponseDto {
  @ApiProperty({ description: "The supplier's items" })
  itemCount: number;

  @ApiProperty({ description: "The supplier's prices in the purchasing organization" })
  priceCount: number;

  @ApiProperty({ description: "The supplier's sourcing rules at the purchasing organization's sites" })
  sourcingRuleCount: number;

  @ApiProperty({ description: "The supplier's quotations to the purchasing organization" })
  quotationCount: number;
}
