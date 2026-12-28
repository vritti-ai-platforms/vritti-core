import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class ReceiveWithInvoiceOpenLineResponseDto {
  @ApiPropertyOptional({
    description: 'Released direct purchase allocation still open to receive and invoice; null for an order line',
    type: String,
    nullable: true,
  })
  allocationId: string | null;

  @ApiPropertyOptional({
    description: 'Confirmed PO line invoiced with the goods still open; null for an allocation',
    type: String,
    nullable: true,
  })
  purchaseOrderItemId: string | null;

  @ApiPropertyOptional({ description: 'Purchase order of that line', type: String, nullable: true })
  purchaseOrderId: string | null;

  @ApiPropertyOptional({ description: 'Number of that purchase order', type: String, nullable: true })
  poNumber: string | null;

  @ApiPropertyOptional({
    description: 'Purchase the allocation belongs to; null for an order line',
    type: String,
    nullable: true,
  })
  purchaseId: string | null;

  @ApiPropertyOptional({
    description: 'Number of that purchase',
    type: String,
    nullable: true,
    example: 'PUR-202611-0001',
  })
  purchaseNumber: string | null;

  @ApiProperty({ description: 'Whether the goods arrive with no order: the line comes from a released allocation' })
  receivedWithoutOrder: boolean;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Whether a batch number and expiry are required' })
  isLotTracked: boolean;

  @ApiProperty({ description: "The allocation's or order line's unit" })
  uomId: string;

  @ApiProperty({ description: 'Symbol of that unit' })
  uomSymbol: string;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: 'Quantity allocated or due on the order line, in that unit' })
  orderedQty: number;

  @ApiProperty({ description: 'Quantity already received, in that unit' })
  receivedQty: number;

  @ApiProperty({ description: 'Quantity still open, in that unit' })
  openQty: number;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'Price per unit; zero when an allocation is unpriced and the invoice sets it',
  })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiProperty({ description: 'Whether it has a price' })
  isPriced: boolean;

  @ApiPropertyOptional({
    description:
      'Why it cannot be received: it is not on a purchase order yet and the site has blocked buying the item; null when it can',
    type: String,
    nullable: true,
    example: 'Recalled batch',
  })
  orderBlockedReason: string | null;
}
