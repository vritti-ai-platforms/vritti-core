import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  REPLENISHMENT_METHODS,
  type ReplenishmentMethod,
  SITE_ITEM_STATUSES,
  type SiteItemStatus,
  STOCK_STATUSES,
  type StockStatus,
} from '../../../inventory-item-sites/constants/stock-status.constants';
import { SiteStockDisplayResponseDto } from '../../../inventory-item-sites/dto/response/site-stock-display-response.dto';
import { SiteStockLocationResponseDto } from '../../../inventory-item-sites/dto/response/site-stock-location-response.dto';

export class SiteItemRowResponseDto {
  @ApiProperty() siteId: string;
  @ApiProperty({ example: 'Mysore Outlet' }) siteName: string;
  @ApiProperty({ example: 'mysore' }) siteCode: string;
  @ApiProperty({ description: 'Whether the site carries the item' }) atSite: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The site item record; null when the site does not carry it',
  })
  siteItemId: string | null;

  @ApiPropertyOptional({
    enum: SITE_ITEM_STATUSES,
    nullable: true,
    description: 'Null when the site does not carry it',
  })
  siteItemStatus: SiteItemStatus | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Why the site has blocked purchasing it' })
  blockedReason: string | null;

  @ApiPropertyOptional({
    enum: REPLENISHMENT_METHODS,
    nullable: true,
    description: 'Null when the site does not carry it',
  })
  replenishment: ReplenishmentMethod | null;

  @ApiProperty({ type: Number, nullable: true, description: "Reorder point, in the item's primary unit" })
  reorderPoint: number | null;

  @ApiProperty({ type: Number, nullable: true, description: "Safety stock, in the item's primary unit" })
  safetyStock: number | null;

  @ApiProperty({ type: Number, nullable: true, description: "Maximum stock, in the item's primary unit" })
  maxStock: number | null;

  @ApiProperty({ description: "Buying the item here needs the supplier's item set up here; false when not carried" })
  sourcingRulesRequired: boolean;

  @ApiProperty({ description: "On-hand quantity at the site, in the item's primary unit; 0 when none" })
  onHand: number;

  @ApiProperty({
    description: "Value of the stock on hand, in the legal entity's currency",
    type: () => CurrencyAmountDto,
  })
  stockValue: CurrencyAmountDto;

  @ApiProperty({
    nullable: true,
    enum: STOCK_STATUSES,
    description: 'Where the on-hand quantity sits; null when the site does not carry the item',
  })
  stockStatus: StockStatus | null;

  @ApiProperty({ type: [SiteStockLocationResponseDto], description: 'The locations holding the stock, largest first' })
  locations: SiteStockLocationResponseDto[];

  @ApiProperty({ description: 'In transit to the site on stock transfers already issued, in the primary unit' })
  inTransit: number;

  @ApiProperty({ description: 'Open on purchase orders at the site and not yet received, in the primary unit' })
  onPoPrimaryQty: number;

  @ApiProperty({ description: "Still only requested on the site's open purchases, in the primary unit" })
  requestedPrimaryQty: number;

  @ApiProperty({
    description:
      'Still coming to the site on draft and requested stock transfers, in transit included, in the primary unit',
  })
  incomingTransferPrimaryQty: number;

  @ApiProperty({
    description: 'Still to issue on requested stock transfers the site supplies, in the primary unit',
  })
  committedPrimaryQty: number;

  @ApiProperty({
    description: 'The purchasing group buying the item for the site; null when the site does not carry it',
    type: String,
    nullable: true,
  })
  purchasingGroupId: string | null;

  @ApiProperty({ description: "The purchasing group's name", type: String, nullable: true, example: 'Pharma desk' })
  purchasingGroupName: string | null;

  @ApiProperty({ description: "The purchasing group's code", type: String, nullable: true, example: 'pharma' })
  purchasingGroupCode: string | null;

  @ApiProperty({
    type: SiteStockDisplayResponseDto,
    description: "On hand and the levels in the item's display unit; each null when not set or not carried",
  })
  display: SiteStockDisplayResponseDto;
}

export class ItemSiteStockResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() siteId: string;
  @ApiProperty({ enum: SITE_ITEM_STATUSES }) status: SiteItemStatus;
  @ApiPropertyOptional({ type: String, nullable: true }) blockedReason: string | null;
  @ApiProperty({ enum: REPLENISHMENT_METHODS }) replenishment: ReplenishmentMethod;
  @ApiProperty({ type: Number, nullable: true }) reorderPoint: number | null;
  @ApiProperty({ type: Number, nullable: true }) safetyStock: number | null;
  @ApiProperty({ type: Number, nullable: true }) maxStock: number | null;
  @ApiProperty({ description: "Buying the item here needs the supplier's item set up here" })
  sourcingRulesRequired: boolean;
  @ApiProperty() onHand: number;
  @ApiProperty({ type: () => CurrencyAmountDto }) stockValue: CurrencyAmountDto;
  @ApiProperty({ enum: STOCK_STATUSES }) stockStatus: StockStatus;
  @ApiProperty({ type: [SiteStockLocationResponseDto] }) locations: SiteStockLocationResponseDto[];
  @ApiProperty({ description: 'In transit to the site on issued stock transfers, in the primary unit' })
  inTransit: number;
  @ApiProperty({ description: 'Open on purchase orders, in the primary unit' }) onPoPrimaryQty: number;
  @ApiProperty({ description: 'Still only requested on open purchases, in the primary unit' })
  requestedPrimaryQty: number;
  @ApiProperty({ description: 'Still coming on draft and requested stock transfers, in the primary unit' })
  incomingTransferPrimaryQty: number;
  @ApiProperty({ description: 'Still to issue on requested stock transfers the site supplies, in the primary unit' })
  committedPrimaryQty: number;
  @ApiProperty({ type: String, nullable: true }) purchasingGroupId: string | null;
  @ApiProperty({ type: String, nullable: true }) purchasingGroupName: string | null;
  @ApiProperty({ type: String, nullable: true }) purchasingGroupCode: string | null;
  @ApiProperty({ type: SiteStockDisplayResponseDto }) display: SiteStockDisplayResponseDto;
  @ApiProperty() matchesFilter: boolean;
}

export class ItemStockBySiteResponseDto {
  @ApiProperty({ type: [ItemSiteStockResponseDto] }) rows: ItemSiteStockResponseDto[];
  @ApiProperty() sitesNotCarryingMatch: boolean;
}

export class SiteItemTableResponseDto extends TableResponseDto<SiteItemRowResponseDto> {
  @ApiProperty({ type: [SiteItemRowResponseDto] })
  declare result: SiteItemRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
