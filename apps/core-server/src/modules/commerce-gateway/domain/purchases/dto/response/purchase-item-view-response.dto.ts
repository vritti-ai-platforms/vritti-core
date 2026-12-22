import { ItemSiteStockResponseDto } from '@commerce/inventory-items/dto/response/site-item-row-response.dto';
import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PURCHASE_ITEM_DOCUMENT_TYPES, type PurchaseItemDocumentType } from '../../constants/purchase.constants';
import { PurchaseItemResponseDto } from './purchase-item-response.dto';
import {
  PurchaseItemProblemResponseDto,
  PurchaseItemProgressDisplayResponseDto,
  PurchaseItemQuoteResponseDto,
  PurchaseItemSupplierProgressResponseDto,
  SupplierOrderByResponseDto,
} from './purchase-item-table-response.dto';
import { PurchaseSourcingAllocationResponseDto } from './purchase-sourcing-item-response.dto';

export class PurchaseItemViewDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  primaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  allocatedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  releasedPrimaryQty: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemViewResponseDto extends PurchaseItemResponseDto {
  @ApiProperty({ description: 'Site name (gateway-enriched)' })
  siteName: string;

  @ApiProperty({ description: 'Site code (gateway-enriched)' })
  siteCode: string;

  @ApiProperty({ description: "The item's category" })
  categoryName: string;

  @ApiProperty({ description: "The item's tax class" })
  taxClassName: string;

  @ApiProperty({ description: "Whether the item's primary unit can be counted in fractions" })
  primaryUomAllowDecimal: boolean;

  @ApiProperty({
    type: [PurchaseItemProblemResponseDto],
    description:
      "What needs a buyer's attention on the item: its site having blocked buying it, or being past its order-by date",
  })
  problems: PurchaseItemProblemResponseDto[];

  @ApiProperty({
    description: "Whether the item needs a sourcing rule at its site, by the item's or the site's own rule",
  })
  sourcingRulesRequired: boolean;

  @ApiPropertyOptional({
    description: 'The supplier the item is preferred from at its site on its needed-by date (today when it has none)',
    type: String,
    nullable: true,
  })
  preferredSupplierId: string | null;

  @ApiPropertyOptional({
    description:
      "The earliest of its suppliers' order-by dates (YYYY-MM-DD); null until it is allocated or when it is needed by no date",
    type: String,
    nullable: true,
  })
  orderBy: string | null;

  @ApiProperty({ description: 'Its order date, else today at its site (YYYY-MM-DD)' })
  orderDay: string;

  @ApiProperty({ description: 'Today at its site (YYYY-MM-DD)' })
  today: string;

  @ApiPropertyOptional({
    description: 'The lead time in days of the supplier its order-by date comes from; null when none is known',
    type: Number,
    nullable: true,
  })
  leadTimeDays: number | null;

  @ApiPropertyOptional({
    description: 'The earliest delivery (YYYY-MM-DD) its live purchase orders expect; null while none is on one',
    type: String,
    nullable: true,
  })
  expectedDeliveryDate: string | null;

  @ApiProperty({
    type: [SupplierOrderByResponseDto],
    description:
      'Each supplier the item is allocated to with its own order-by date and lead time; empty until allocated',
  })
  supplierOrderBys: SupplierOrderByResponseDto[];

  @ApiProperty({ description: 'How much of it has been received, in primary units' })
  receivedPrimaryQty: number;

  @ApiProperty({
    type: PurchaseItemViewDisplayResponseDto,
    description: "The needed and allocated quantities in the item's display unit",
  })
  display: PurchaseItemViewDisplayResponseDto;
}

export class PurchaseItemCountsResponseDto {
  @ApiProperty({ description: "The item's allocations, across suppliers" })
  allocationCount: number;

  @ApiProperty({ description: "Quotation lines of the purchase's quotations that quote the item" })
  quoteCount: number;

  @ApiProperty({ description: 'Document lines that move the item: PO lines, deliveries, receipts and invoices' })
  documentCount: number;
}

export class PurchaseItemProgressResponseDto {
  @ApiProperty({ description: 'Quantity needed, in the primary unit' })
  primaryQty: number;

  @ApiProperty({
    description:
      "What the item's allocations cover, in the primary unit: what is paid for and the free goods their schemes bring",
  })
  allocatedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on live purchase orders, free goods included' })
  orderedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on open inbound deliveries not yet received' })
  inTransitPrimaryQty: number;

  @ApiProperty({ description: 'Quantity received, net of returns' })
  receivedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity invoiced' })
  invoicedPrimaryQty: number;

  @ApiProperty({
    type: [PurchaseItemSupplierProgressResponseDto],
    description: 'The same, per supplier the item is allocated to',
  })
  suppliers: PurchaseItemSupplierProgressResponseDto[];

  @ApiProperty({
    type: PurchaseItemProgressDisplayResponseDto,
    description: "Each primary-unit quantity in the item's display unit",
  })
  display: PurchaseItemProgressDisplayResponseDto;
}

export class PurchaseItemAllocationRowDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  primaryUomQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  orderedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  receivedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  invoicedPrimaryQty: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemAllocationRowResponseDto extends PurchaseSourcingAllocationResponseDto {
  @ApiPropertyOptional({
    description:
      "Latest day to order so it arrives by the item's needed-by date (YYYY-MM-DD): that date less its supplier's lead time in its unit at the item's site; null when the item is needed by no date",
    type: String,
    nullable: true,
  })
  orderBy: string | null;

  @ApiProperty({
    description: 'Whether it is not yet released and its order date, else today at the site, is past its order-by date',
  })
  lateToOrder: boolean;

  @ApiProperty({ description: "Its order date, else today at the item's site (YYYY-MM-DD)" })
  orderDay: string;

  @ApiProperty({ description: 'Today at its site (YYYY-MM-DD)' })
  today: string;

  @ApiPropertyOptional({
    description: "Its supplier's lead time in days in its unit at the item's site; null when none is known",
    type: Number,
    nullable: true,
  })
  leadTimeDays: number | null;

  @ApiPropertyOptional({
    description: 'The earliest delivery (YYYY-MM-DD) its live purchase orders expect; null while it is on none',
    type: String,
    nullable: true,
  })
  expectedDeliveryDate: string | null;

  @ApiProperty({
    type: PurchaseItemAllocationRowDisplayResponseDto,
    description: "Its allocated, ordered, received and invoiced primary-unit quantities in the item's display unit",
  })
  display: PurchaseItemAllocationRowDisplayResponseDto;
}

export class PurchaseItemAllocationTableResponseDto extends TableResponseDto<PurchaseItemAllocationRowResponseDto> {
  @ApiProperty({ type: [PurchaseItemAllocationRowResponseDto] })
  declare result: PurchaseItemAllocationRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class PurchaseItemQuoteRowResponseDto extends PurchaseItemQuoteResponseDto {
  @ApiProperty({
    description: 'Cheapest per primary unit in its currency among the posted quotes valid today',
  })
  isLowest: boolean;
}

export class PurchaseItemQuoteTableResponseDto extends TableResponseDto<PurchaseItemQuoteRowResponseDto> {
  @ApiProperty({ type: [PurchaseItemQuoteRowResponseDto] })
  declare result: PurchaseItemQuoteRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class PurchaseItemDocumentDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  primaryQty: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemDocumentResponseDto {
  @ApiProperty({ description: 'Document line ID' })
  lineId: string;

  @ApiProperty({ enum: PURCHASE_ITEM_DOCUMENT_TYPES })
  type: PurchaseItemDocumentType;

  @ApiProperty({ description: 'Document ID' })
  documentId: string;

  @ApiProperty({ example: 'PO-202611-0031' })
  documentNumber: string;

  @ApiProperty({ description: "The document's status", example: 'CONFIRMED' })
  status: string;

  @ApiProperty({ description: 'Ordered, expected, received or invoiced on (YYYY-MM-DD)' })
  date: string;

  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  supplierName: string;

  @ApiProperty({ description: 'Quantity on the line, in the primary unit' })
  primaryQty: number;

  @ApiProperty({ type: PurchaseItemDocumentDisplayResponseDto, description: "The quantity in the item's display unit" })
  display: PurchaseItemDocumentDisplayResponseDto;
}

export class PurchaseItemDocumentTableResponseDto extends TableResponseDto<PurchaseItemDocumentResponseDto> {
  @ApiProperty({ type: [PurchaseItemDocumentResponseDto] })
  declare result: PurchaseItemDocumentResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class PurchaseItemSiteStockResponseDto extends OmitType(ItemSiteStockResponseDto, ['matchesFilter'] as const) {
  @ApiProperty({
    description:
      "What this purchase still has requested of the item at the site, in primary units — its quantity not yet on a PO. requestedPrimaryQty and the display's requested and withOrders are other purchases' alone",
    example: 4,
  })
  thisPurchasePrimaryQty: number;
}
