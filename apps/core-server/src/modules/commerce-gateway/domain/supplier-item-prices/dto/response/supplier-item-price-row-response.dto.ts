import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SupplierItemPriceResponseDto } from './supplier-item-price-response.dto';

export class SupplierItemPriceRowResponseDto extends SupplierItemPriceResponseDto {
  @ApiProperty({ description: 'Inventory item the price is for' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Name of the inventory item the price is for' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Unit the supplier item is sold in' })
  uomId: string;

  @ApiProperty({ description: 'Symbol of the unit the supplier item is sold in' })
  uomSymbol: string;

  @ApiPropertyOptional({
    description: 'Name of the site the price is for; null for every site',
    type: String,
    nullable: true,
  })
  siteName: string | null;

  @ApiPropertyOptional({
    description: 'Code of the site the price is for; null for every site',
    type: String,
    nullable: true,
  })
  siteCode: string | null;
}
