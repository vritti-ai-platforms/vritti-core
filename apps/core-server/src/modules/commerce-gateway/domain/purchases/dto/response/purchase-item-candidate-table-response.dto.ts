import { SiteStockDisplayResponseDto } from '@commerce/inventory-item-sites/dto/response/site-stock-display-response.dto';
import { SiteStockTableRowDto } from '@commerce/inventory-item-sites/dto/response/site-stock-table-response.dto';
import { InventoryItemUnitResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-units-response.dto';
import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class PurchaseItemCandidateDisplayResponseDto extends SiteStockDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  onPo: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  requested: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  onOrder: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  upToMax: DisplayUomQuantityResponseDto | null;
}

// An item the purchase's site carries that the purchase does not hold yet, with what is on order and how much reaches its
// maximum
export class PurchaseItemCandidateRowDto extends SiteStockTableRowDto {
  @ApiProperty({
    type: PurchaseItemCandidateDisplayResponseDto,
    description: "On hand, the levels, what is on order and up to the maximum in the item's display unit",
  })
  declare display: PurchaseItemCandidateDisplayResponseDto;

  @ApiProperty({ description: 'Open on POs at the site and not yet received, in the primary unit' })
  onPoPrimaryQty: number;

  @ApiProperty({ description: "Still to be ordered on the site's other Open purchases, in the primary unit" })
  requestedPrimaryQty: number;

  @ApiProperty({ description: 'On PO plus requested, in the primary unit' })
  onOrderPrimaryQty: number;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Maximum stock less on hand and on order, never below 0; null without stock levels',
  })
  upToMaxPrimaryQty: number | null;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'What Fill to Max adds: up to the maximum in whole display units, at least one; null when none is needed',
  })
  fillPrimaryQty: number | null;

  @ApiProperty({ type: [InventoryItemUnitResponseDto], description: 'The units a quantity can be entered in' })
  units: InventoryItemUnitResponseDto[];
}

export class PurchaseItemCandidateTableResponseDto extends TableResponseDto<PurchaseItemCandidateRowDto> {
  @ApiProperty({ type: [PurchaseItemCandidateRowDto] })
  declare result: PurchaseItemCandidateRowDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
