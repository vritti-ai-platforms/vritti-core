import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SupplierItemResponseDto {
  @ApiProperty({ description: 'Supplier item link ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiPropertyOptional({ description: 'Inventory item name', nullable: true })
  inventoryItemName: string | null;

  @ApiPropertyOptional({ description: 'Supplier-specific item code', nullable: true })
  supplierItemCode: string | null;

  @ApiPropertyOptional({ description: 'What the supplier calls the item', nullable: true })
  supplierItemName: string | null;

  @ApiPropertyOptional({ description: "Country the supplier's item is from (ISO 3166-1 alpha-2)", nullable: true })
  originCountryCode: string | null;

  @ApiProperty({ description: 'UOM ID' })
  uomId: string;

  @ApiProperty({ description: 'UOM symbol' })
  uomSymbol: string;

  @ApiPropertyOptional({ description: "The least the supplier sells per order, in the item's unit", nullable: true })
  minOrderQuantity: number | null;

  @ApiPropertyOptional({
    description: 'The step the supplier sells in: every order is a whole number of these; null means any quantity',
    type: Number,
    nullable: true,
  })
  orderMultiple: number | null;

  @ApiPropertyOptional({
    description:
      'Default whole days from order to delivery, which every purchasing org follows unless it sets its own; null when unknown',
    minimum: 0,
    maximum: 365,
    type: Number,
    nullable: true,
  })
  defaultLeadTimeDays: number | null;

  @ApiProperty({ description: 'Number of sites where this supplier is preferred for the item' })
  preferredSiteCount: number;
}
