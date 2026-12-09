import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SupplierItemPurchasingOrgResponseDto {
  @ApiProperty({ description: 'Supplier item ID' })
  supplierItemId: string;

  @ApiPropertyOptional({
    description: 'Site the values are for; null for every site of the purchasing organization',
    nullable: true,
    type: String,
  })
  siteId: string | null;

  @ApiPropertyOptional({
    description: "The purchasing organization's own lead time; null follows the default",
    nullable: true,
    type: Number,
  })
  leadTimeDays: number | null;

  @ApiPropertyOptional({
    description: "The purchasing organization's own minimum order; null follows the default",
    nullable: true,
    type: Number,
  })
  minOrderQuantity: number | null;

  @ApiProperty({
    description:
      "The lead time that applies when the row sets none: the purchasing organization's for every site at a site, else the organization default",
  })
  defaultLeadTimeDays: number;

  @ApiPropertyOptional({
    description: 'The minimum order that applies when the row sets none, resolved like the lead time',
    nullable: true,
    type: Number,
  })
  defaultMinOrderQuantity: number | null;
}
