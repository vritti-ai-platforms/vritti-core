import { ApiProperty } from '@nestjs/swagger';
import { SITE_ITEM_STATUSES, type SiteItemStatus } from '../../constants/stock-status.constants';

export class ItemSiteSourcingRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) inventoryItemId: string;
  @ApiProperty({ description: 'Name of the inventory item' }) inventoryItemName: string;
  @ApiProperty({ description: "Symbol of the item's primary unit" }) uomSymbol: string;
  @ApiProperty({ format: 'uuid' }) siteId: string;
  @ApiProperty({ description: 'Name of the site' }) siteName: string;
  @ApiProperty({ description: 'Code of the site' }) siteCode: string;

  @ApiProperty({ description: 'ACTIVE, or BLOCKED when the site has stopped buying it', enum: SITE_ITEM_STATUSES })
  status: SiteItemStatus;

  @ApiProperty({ description: 'Whether the site buys the item only through its sourcing rules' })
  sourcingRulesRequired: boolean;

  @ApiProperty({ description: 'Whether the site buys every item only through its sourcing rules' })
  siteSourcingRulesRequired: boolean;

  @ApiProperty({
    description: "Entries in the site's sourcing rules for the item that are in force today and not blocked",
  })
  sourceCount: number;

  @ApiProperty({ description: 'The purchasing group buying the item for the site', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({ description: "The purchasing group's name", type: String, nullable: true, example: 'Pharma desk' })
  purchasingGroupName: string | null;

  @ApiProperty({ description: "The purchasing group's code", type: String, nullable: true, example: 'pharma' })
  purchasingGroupCode: string | null;
}
