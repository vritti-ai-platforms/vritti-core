import { ApiProperty } from '@nestjs/swagger';

export class SupplierCountsResponseDto {
  @ApiProperty({ description: 'Inventory items the supplier sells, one row per item and unit', example: 24 })
  itemCount: number;

  @ApiProperty({ description: "People linked to the supplier's party (company suppliers only)", example: 2 })
  personCount: number;

  @ApiProperty({ description: 'Purchasing organizations the supplier is enrolled in', example: 3 })
  purchasingOrgCount: number;

  @ApiProperty({ description: 'Legal entities the supplier is enrolled in', example: 2 })
  legalEntityCount: number;
}
