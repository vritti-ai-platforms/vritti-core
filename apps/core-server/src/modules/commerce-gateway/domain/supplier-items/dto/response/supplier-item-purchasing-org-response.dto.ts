import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SupplierItemPurchasingOrgResponseDto {
  @ApiProperty({ description: 'Supplier item ID' })
  supplierItemId: string;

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

  @ApiProperty({ description: "The organization's default lead time in whole days" })
  defaultLeadTimeDays: number;

  @ApiPropertyOptional({ description: "The organization's default minimum order", nullable: true, type: Number })
  defaultMinOrderQuantity: number | null;
}
