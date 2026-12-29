import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { PURCHASE_ITEM_PROBLEM_CODES, type PurchaseItemProblemCode } from '../../constants/purchase.constants';
import { PurchaseQuotationItemResponseDto } from './purchase-quotation-response.dto';
import { PurchaseSourcingAllocationResponseDto } from './purchase-sourcing-item-response.dto';

export class PurchaseItemSupplierProgressDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  allocated: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  ordered: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  inTransit: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  received: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  invoiced: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemProgressDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  primaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  allocatedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  orderedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  inTransitPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  receivedPrimaryQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  invoicedPrimaryQty: DisplayUomQuantityResponseDto | null;
}

export class PurchaseItemSupplierProgressResponseDto {
  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: 'Quantity allocated to the supplier, in primary units' })
  allocated: number;

  @ApiProperty({ description: "Quantity on the supplier's live purchase orders" })
  ordered: number;

  @ApiProperty({ description: "Quantity on the supplier's open inbound deliveries, not yet received" })
  inTransit: number;

  @ApiProperty({ description: 'Quantity received from the supplier, net of returns' })
  received: number;

  @ApiProperty({ description: 'Quantity the supplier invoiced' })
  invoiced: number;

  @ApiProperty({
    type: PurchaseItemSupplierProgressDisplayResponseDto,
    description: "The same quantities in the item's display unit",
  })
  display: PurchaseItemSupplierProgressDisplayResponseDto;
}

export class PurchaseItemProblemResponseDto {
  @ApiProperty({ enum: PURCHASE_ITEM_PROBLEM_CODES, description: "What needs a buyer's attention on the item" })
  code: PurchaseItemProblemCode;

  @ApiProperty({ example: 'Purchasing is blocked at this site: Recalled batch' })
  detail: string;
}

export class SupplierOrderByResponseDto {
  @ApiProperty({ description: 'The supplier the item is allocated to' })
  supplierId: string;

  @ApiProperty({ description: "The supplier's name" })
  supplierName: string;

  @ApiPropertyOptional({
    description:
      "Latest day to order from it (YYYY-MM-DD): the item's needed-by date less its lead time; null when the item is needed by no date",
    type: String,
    nullable: true,
  })
  orderBy: string | null;

  @ApiPropertyOptional({
    description: "Its lead time in days at the item's site; null when none is set",
    type: Number,
    nullable: true,
  })
  leadTimeDays: number | null;

  @ApiProperty({ description: 'Whether its allocation is not yet released and ordered after its order-by date' })
  lateToOrder: boolean;
}

export class PurchaseItemTableRowResponseDto {
  @ApiProperty({ description: 'Purchase item ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Site the item is bought for' })
  siteId: string;

  @ApiProperty({ description: 'Purchasing group (desk) the item goes to', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({
    description: "Whether the caller buys for the item's purchasing group and so may act on it; others' are read-only",
  })
  isCallersGroup: boolean;

  @ApiProperty({ description: 'Site name (gateway-enriched)' })
  siteName: string;

  @ApiProperty({ description: 'Site code (gateway-enriched)' })
  siteCode: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Inventory item code' })
  inventoryItemCode: string;

  @ApiProperty({ description: "The item's category" })
  categoryName: string;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: "Quantity needed, in the item's primary unit" })
  primaryQty: number;

  @ApiProperty({
    description:
      "What the item's allocations cover, in the primary unit: what is paid for and the free goods their schemes bring",
  })
  allocatedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on live purchase orders' })
  orderedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on open inbound deliveries, not yet received' })
  inTransitPrimaryQty: number;

  @ApiProperty({ description: 'Quantity received, net of returns' })
  receivedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity invoiced' })
  invoicedPrimaryQty: number;

  @ApiProperty({ description: 'Suppliers with a posted quotation for it, valid today' })
  quotingSupplierCount: number;

  @ApiProperty({
    type: [PurchaseItemSupplierProgressResponseDto],
    description: 'Suppliers it is allocated to, by name, with how far each share has got',
  })
  suppliers: PurchaseItemSupplierProgressResponseDto[];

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

  @ApiPropertyOptional({ description: 'Date the item is needed by (YYYY-MM-DD)', type: String, nullable: true })
  neededBy: string | null;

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

  @ApiPropertyOptional({
    description: "Day the supplier is ordered (YYYY-MM-DD); the item's new allocations take it",
    type: String,
    nullable: true,
  })
  defaultOrderDate: string | null;

  @ApiPropertyOptional({ description: 'Notes', type: String, nullable: true })
  notes: string | null;

  @ApiProperty({
    description:
      "What the item's released allocations cover, in the item's primary unit; releasedAt is set once they cover it all and none is left to release",
  })
  releasedPrimaryQty: number;

  @ApiPropertyOptional({
    description:
      'When the item was released in full (its last allocation released, all of it covered); null while any of it is not',
    type: String,
    nullable: true,
  })
  releasedAt: string | null;

  @ApiPropertyOptional({ description: 'User who released its last allocation', type: String, nullable: true })
  releasedBy: string | null;

  @ApiProperty({
    type: PurchaseItemProgressDisplayResponseDto,
    description: "Each primary-unit quantity in the item's display unit",
  })
  display: PurchaseItemProgressDisplayResponseDto;
}

export class PurchaseItemTableResponseDto extends TableResponseDto<PurchaseItemTableRowResponseDto> {
  @ApiProperty({ type: [PurchaseItemTableRowResponseDto] })
  declare result: PurchaseItemTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class PurchaseItemFacetsResponseDto {
  @ApiProperty({ description: 'Every item' })
  ALL: number;

  @ApiProperty({ description: 'Items with quantity still to allocate' })
  NOT_ALLOCATED: number;

  @ApiProperty({ description: 'Items still to allocate that lack the required quotations' })
  NEEDS_QUOTATIONS: number;

  @ApiProperty({ description: 'Items allocated but not released' })
  ALLOCATED: number;

  @ApiProperty({ description: 'Released items with quantity still to put on a PO' })
  READY: number;

  @ApiProperty({ description: 'Items on a PO not sent yet: a draft or one waiting for approval' })
  ON_DRAFT: number;

  @ApiProperty({ description: 'Items ordered but not on their way' })
  ORDERED: number;

  @ApiProperty({ description: 'Items on their way' })
  IN_TRANSIT: number;

  @ApiProperty({ description: 'Items received but not invoiced' })
  RECEIVED: number;

  @ApiProperty({ description: 'Items fully invoiced' })
  INVOICED: number;
}

export class PurchaseItemQuoteResponseDto {
  @ApiProperty({ description: 'Supplier quotation ID' })
  quotationId: string;

  @ApiProperty({ description: 'Quotation number' })
  quotationNumber: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: "Whether it is posted to the purchase's site or its whole legal entity" })
  isPosted: boolean;

  @ApiProperty({
    description:
      "Whether the item's site may buy it from the supplier by its sourcing rules; otherwise only to compare",
  })
  isAllowed: boolean;

  @ApiProperty({ description: 'First day the prices hold (YYYY-MM-DD)' })
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day the prices hold (YYYY-MM-DD)', type: String, nullable: true })
  validTo: string | null;

  @ApiProperty({ type: () => PurchaseQuotationItemResponseDto, description: 'The line that quotes the item' })
  line: PurchaseQuotationItemResponseDto;
}

export class PurchaseItemComparisonResponseDto {
  @ApiProperty({ type: () => PurchaseItemTableRowResponseDto })
  item: PurchaseItemTableRowResponseDto;

  @ApiProperty({
    type: [PurchaseItemQuoteResponseDto],
    description: 'Quotation lines quoting the item, cheapest per primary unit first within each currency',
  })
  quotes: PurchaseItemQuoteResponseDto[];

  @ApiProperty({
    type: [PurchaseSourcingAllocationResponseDto],
    description: "The item's allocations, across suppliers",
  })
  allocations: PurchaseSourcingAllocationResponseDto[];
}

export class PurchaseItemComparisonTableResponseDto extends TableResponseDto<PurchaseItemComparisonResponseDto> {
  @ApiProperty({ type: [PurchaseItemComparisonResponseDto] })
  declare result: PurchaseItemComparisonResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
