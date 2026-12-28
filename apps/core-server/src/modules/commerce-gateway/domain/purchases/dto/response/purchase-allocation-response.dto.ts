import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { SupplyingSiteResponseDto } from '../../../suppliers/dto/response/supplying-site-response.dto';
import { PURCHASE_ALLOCATION_STATES, type PurchaseAllocationState } from '../../constants/purchase.constants';

export class PurchaseAllocationResponseDto {
  @ApiProperty({ description: 'Allocation ID' })
  id: string;

  @ApiProperty({ description: 'Item the allocation sources' })
  purchaseItemId: string;

  @ApiProperty({ description: 'Supplier the allocation is with' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({
    description: 'The site an internal supplier is (one of ours, supplying by stock transfer); null for an outside one',
    nullable: true,
  })
  supplyingSiteId: string | null;

  @ApiProperty({
    type: () => SupplyingSiteResponseDto,
    description: 'The site an internal supplier is, named; null for an outside supplier',
    nullable: true,
  })
  supplyingSite: SupplyingSiteResponseDto | null;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiPropertyOptional({ description: 'Quotation line the allocation came from', type: String, nullable: true })
  supplierQuotationItemId: string | null;

  @ApiPropertyOptional({ description: 'Number of that quotation', type: String, nullable: true })
  quotationNumber: string | null;

  @ApiProperty({ type: [String], description: 'Units its supplier sells the item in, as set up on its supplier items' })
  soldUomIds: string[];

  @ApiProperty({ description: 'Unit the quantity is bought in' })
  uomId: string;

  @ApiProperty({ description: 'Symbol of that unit' })
  uomSymbol: string;

  @ApiProperty({ description: 'Quantity in that unit' })
  uomQty: number;

  @ApiProperty({ description: "Quantity in the item's primary unit" })
  primaryUomQty: number;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'Price per unit; zero when unpriced, which only goods received with no order allow',
  })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiProperty({ description: 'Whether the allocation has a price' })
  isPriced: boolean;

  @ApiPropertyOptional({
    enum: ['PRICE_LIST', 'LAST_ORDER', 'QUOTATION', 'MANUAL', 'CATALOG'],
    nullable: true,
    description:
      "Where the price came from: the supplier's price in force, what the site last ordered the item at, a quotation line, or entered by hand; null while unpriced",
  })
  priceSource: string | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme buy qty', type: Number, nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty', type: Number, nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({ description: 'Whether a free-goods scheme applies' })
  hasScheme: boolean;

  @ApiProperty({ description: "Free quantity the scheme gives, in the item's primary unit" })
  freePrimaryQty: number;

  @ApiPropertyOptional({
    description:
      "Day the supplier was ordered (YYYY-MM-DD); prices and sourcing rules are read on it, else on the item's needed-by date, else today, and on release it orders on a draft PO of its own dated that day",
    type: String,
    nullable: true,
  })
  orderDate: string | null;

  @ApiPropertyOptional({
    description: 'When the allocation was released for ordering; null while it is not',
    type: String,
    nullable: true,
  })
  releasedAt: string | null;

  @ApiProperty({
    description:
      'Earliest stage the allocation still has quantity in: NOT_RELEASED, READY (released, to put on a PO), ON_DRAFT, PENDING_APPROVAL, ORDERED (not received), RECEIVED (not invoiced), INVOICED',
    enum: PURCHASE_ALLOCATION_STATES,
  })
  state: PurchaseAllocationState;

  @ApiProperty({ type: [String], description: 'Numbers of the live purchase orders scheduling it, drafts included' })
  poNumbers: string[];

  @ApiProperty({ type: [String], description: 'Numbers of the live stock transfers it is on, drafts included' })
  transferNumbers: string[];

  @ApiProperty({ description: "Released quantity still to put on a PO, in the item's primary unit; 0 once closed" })
  openToOrderPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on draft POs or POs waiting for approval, in the primary unit' })
  onDraftPrimaryQty: number;

  @ApiProperty({ description: 'Quantity ordered on sent POs, in the primary unit' })
  orderedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity received, net of returns, in the primary unit' })
  receivedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity invoiced, in the primary unit' })
  invoicedPrimaryQty: number;
}
