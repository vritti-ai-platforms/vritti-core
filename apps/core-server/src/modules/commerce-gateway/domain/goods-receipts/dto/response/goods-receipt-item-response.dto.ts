import {
  type ReceiptDeliveryCompletion,
  ReceiptDeliveryCompletionValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class GoodsReceiptItemFlagResponseDto {
  @ApiProperty({ enum: ['OVER_RECEIVED', 'SHORT_EXPIRY', 'REJECTED', 'MRP_DIFFERS'] })
  code: 'OVER_RECEIVED' | 'SHORT_EXPIRY' | 'REJECTED' | 'MRP_DIFFERS';

  @ApiProperty({ description: 'What the flag found, in words', example: '2 strips rejected on receipt.' })
  detail: string;
}

export class GoodsReceiptItemResponseDto {
  @ApiProperty({ description: 'Goods receipt item ID' })
  id: string;

  @ApiProperty({ description: 'Goods receipt ID' })
  goodsReceiptId: string;

  @ApiProperty({ description: 'Purchase order line the goods are counted against' })
  purchaseOrderItemId: string;

  @ApiProperty({ description: 'Inbound delivery line the goods arrived on' })
  inboundDeliveryLineId: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ enum: ['QUANTITY', 'LOT', 'LOT_SERIAL', 'SERIAL'] })
  inventoryItemTracking: 'QUANTITY' | 'LOT' | 'LOT_SERIAL' | 'SERIAL';

  @ApiProperty({ description: 'Unit the goods are counted in — the PO line unit' })
  uomId: string;

  @ApiProperty({ description: 'Symbol of the unit the goods are counted in' })
  uomSymbol: string;

  @ApiProperty({ description: 'Whether that unit allows decimal quantities' })
  uomDecimals: number;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: 'Quantity received — paid and free together' })
  receivedQty: number;

  @ApiProperty({ description: 'Part of the received quantity rejected on arrival' })
  rejectedQuantity: number;

  @ApiProperty({ description: "Quantity received, in the item's primary unit" })
  receivedPrimaryQty: number;

  @ApiProperty({ description: "Quantity rejected, in the item's primary unit" })
  rejectedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity lost or damaged on its way from another of our sites, written off on posting' })
  writtenOffQuantity: number;

  @ApiProperty({ description: "Quantity written off, in the item's primary unit" })
  writtenOffPrimaryQty: number;

  @ApiProperty({ description: 'Received less rejected — what goes into stock' })
  acceptedQty: number;

  @ApiProperty({ description: 'Accepted quantity distributed to lines so far; the item is balanced when it is all' })
  distributedQty: number;

  @ApiProperty({ description: 'Quantity ordered on the PO line' })
  orderedQty: number;

  @ApiProperty({
    description: 'Free quantity the PO line scheme gives on the whole ordered quantity, from its primary counter',
  })
  expectedFreeQty: number;

  @ApiProperty({ description: "Accepted on the PO line's posted goods receipts, from its primary counter" })
  alreadyReceivedQty: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price agreed on the PO line, in the PO currency' })
  poUnitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({
    description: 'How much content the goods hold, for a price of the content',
    type: Number,
    nullable: true,
  })
  contentQty: number | null;

  @ApiPropertyOptional({
    description: "The MRP the PO line ordered the item at, per primary unit like a lot's MRP; null when it named none",
    type: () => CurrencyAmountDto,
    nullable: true,
  })
  orderedMrp: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Number of lots on the item' })
  lotsCount: number;

  @ApiProperty({ description: 'Number of lines the item is distributed to' })
  linesCount: number;

  @ApiProperty({ description: 'Number of lines still waiting for serials' })
  unbalancedLinesCount: number;

  @ApiProperty({
    description: "What the receipt says of the order line's delivery",
    enum: ReceiptDeliveryCompletionValues,
  })
  deliveryCompletion: ReceiptDeliveryCompletion;

  @ApiProperty({ description: "Whether the receipt completes the order line's delivery as it stands" })
  completesDelivery: boolean;

  @ApiProperty({
    type: [GoodsReceiptItemFlagResponseDto],
    description: 'Over-receipt, short shelf life and rejection flags — they never block posting',
  })
  flags: GoodsReceiptItemFlagResponseDto[];

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
