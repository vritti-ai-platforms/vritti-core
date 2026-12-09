import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SupplierSiteItemResponseDto } from './supplier-site-item-response.dto';

export class SupplierSourceListRowResponseDto extends SupplierSiteItemResponseDto {
  @ApiProperty({ description: 'Name of the inventory item' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Symbol of the unit the supplier item is sold in' })
  uomSymbol: string;

  @ApiProperty({
    description:
      "Lead time in force at the site: the site's own, else the purchasing organization's for every site, else the default",
  })
  leadTimeDays: number;

  @ApiPropertyOptional({
    description: 'Minimum order in force at the site, resolved like the lead time',
    nullable: true,
    type: Number,
  })
  minOrderQuantity: number | null;
}
