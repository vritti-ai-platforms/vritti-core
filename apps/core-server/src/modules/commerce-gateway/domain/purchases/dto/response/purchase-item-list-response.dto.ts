import {
  REPLENISHMENT_METHODS,
  type ReplenishmentMethod,
  STOCK_STATUSES,
  type StockStatus,
} from '@commerce/inventory-item-sites/constants/stock-status.constants';
import { SiteStockDisplayResponseDto } from '@commerce/inventory-item-sites/dto/response/site-stock-display-response.dto';
import { SiteStockLocationResponseDto } from '@commerce/inventory-item-sites/dto/response/site-stock-location-response.dto';
import { PurchaseWayResponseDto } from '@commerce/purchases/dto/response/purchase-way-response.dto';
import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PURCHASE_ITEM_LIST_STATES, type PurchaseItemListState } from '../../constants/purchase.constants';

export class PurchaseItemListDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  itemPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  allocatedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  openToOrderPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  onDraftPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  orderedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  inTransitPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  receivedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  invoicedPrimaryQty: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemListStockResponseDto {
  @ApiPropertyOptional({ enum: STOCK_STATUSES, nullable: true, description: 'Null when the site does not carry it' })
  stockStatus: StockStatus | null;

  @ApiPropertyOptional({
    enum: REPLENISHMENT_METHODS,
    nullable: true,
    description: 'Null when the site does not carry it',
  })
  replenishment: ReplenishmentMethod | null;

  @ApiProperty({ description: "Quantity on hand at the purchase's site, in the primary unit" })
  onHand: number;

  @ApiProperty({ description: "Value of that stock, in the legal entity's currency", type: () => CurrencyAmountDto })
  stockValue: CurrencyAmountDto;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Reorder point, in the primary unit' })
  reorderPoint: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Safety stock, in the primary unit' })
  safetyStock: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Maximum stock, in the primary unit' })
  maxStock: number | null;

  @ApiProperty({ type: [SiteStockLocationResponseDto], description: 'The locations holding it, largest first' })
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

  @ApiProperty({ type: SiteStockDisplayResponseDto, description: "On hand and the levels in the item's display unit" })
  display: SiteStockDisplayResponseDto;
}

export class PurchaseItemListRowResponseDto {
  @ApiProperty({ description: 'Row key: the allocation ID, else the purchase item ID' })
  id: string;

  @ApiProperty({ description: 'Purchase item ID' })
  purchaseItemId: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Allocation ID; null while the item has none' })
  allocationId: string | null;

  @ApiProperty({ description: 'Purchase ID' })
  purchaseId: string;

  @ApiProperty({ example: 'PUR-202611-0001' })
  purchaseNumber: string;

  @ApiProperty({ description: 'Site the item is bought for' })
  siteId: string;

  @ApiProperty({ description: "The item's site name (gateway-enriched)" })
  siteName: string;

  @ApiProperty({ description: "The item's site code (gateway-enriched)" })
  siteCode: string;

  @ApiProperty({ description: 'Purchasing group (desk) the item goes to', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({
    description: "Whether the caller buys for the item's purchasing group and so may act on it; others' are read-only",
  })
  isCallersGroup: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'When the item is needed (YYYY-MM-DD)' })
  neededBy: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: "The item's default order date (YYYY-MM-DD); its new allocations take it",
  })
  defaultOrderDate: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: "The allocation's order date (YYYY-MM-DD); null on a row without an allocation or with no date",
  })
  orderDate: string | null;

  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiProperty()
  inventoryItemCode: string;

  @ApiProperty()
  categoryName: string;

  @ApiProperty({ description: "The item's primary unit symbol" })
  uomSymbol: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  supplierId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  supplierName: string | null;

  @ApiPropertyOptional({
    type: () => PurchaseWayResponseDto,
    nullable: true,
    description: 'How the supplier is bought from; null without a supplier or its buying terms',
  })
  purchaseWay: PurchaseWayResponseDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: "The allocation's currency (ISO 4217)" })
  currencyCode: string | null;

  @ApiProperty({ enum: PURCHASE_ITEM_LIST_STATES, description: 'Where the allocation stands' })
  state: PurchaseItemListState;

  @ApiProperty({ type: [String], description: 'The POs not cancelled its schedule lines are on' })
  poNumbers: string[];

  @ApiProperty({ type: [String], description: 'The stock transfers not cancelled its lines are on, drafts included' })
  transferNumbers: string[];

  @ApiProperty({ description: 'Whether the item is released for ordering' })
  released: boolean;

  @ApiProperty({ description: "Whether the item's allocations cover all it requests" })
  fullyAllocated: boolean;

  @ApiProperty({ description: 'What the item requests, in the primary unit' })
  itemPrimaryQty: number;

  @ApiProperty({ description: 'What the allocation holds, in the primary unit; 0 without one' })
  allocatedPrimaryQty: number;

  @ApiProperty({ description: 'What is still to put on a PO, in the primary unit' })
  openToOrderPrimaryQty: number;

  @ApiProperty({ description: 'On a draft PO or one waiting for approval, in the primary unit' })
  onDraftPrimaryQty: number;

  @ApiProperty({ description: 'Ordered on sent POs, in the primary unit' })
  orderedPrimaryQty: number;

  @ApiProperty({ description: 'On its way, in the primary unit' })
  inTransitPrimaryQty: number;

  @ApiProperty({ description: 'Received net of returns, in the primary unit' })
  receivedPrimaryQty: number;

  @ApiProperty({ description: 'Invoiced, in the primary unit' })
  invoicedPrimaryQty: number;

  @ApiProperty({ type: PurchaseItemListDisplayResponseDto, description: "The quantities in the item's display unit" })
  display: PurchaseItemListDisplayResponseDto;

  @ApiProperty({ type: PurchaseItemListStockResponseDto, description: "The item's stock at the purchase's site" })
  stock: PurchaseItemListStockResponseDto;
}

export class PurchaseItemListTableResponseDto extends TableResponseDto<PurchaseItemListRowResponseDto> {
  @ApiProperty({ type: [PurchaseItemListRowResponseDto] })
  declare result: PurchaseItemListRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty()
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
