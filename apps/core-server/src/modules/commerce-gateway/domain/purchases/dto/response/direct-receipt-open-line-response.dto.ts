import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class DirectReceiptOpenLineResponseDto {
  @ApiProperty({ description: 'Released allocation a direct receipt may still receive' })
  allocationId: string;

  @ApiProperty({ description: 'Purchase the allocation belongs to' })
  purchaseId: string;

  @ApiProperty({ description: 'Number of that purchase', example: 'PUR-202611-0001' })
  purchaseNumber: string;

  @ApiProperty({ description: 'Purchase item the allocation sources' })
  purchaseItemId: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Whether a batch number and expiry are required' })
  isLotTracked: boolean;

  @ApiProperty({ description: "The allocation's unit" })
  uomId: string;

  @ApiProperty({ description: 'Symbol of that unit' })
  uomSymbol: string;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: "Quantity allocated, in the allocation's unit" })
  allocatedQty: number;

  @ApiProperty({ description: "Quantity still open to receive, in the allocation's unit" })
  openQty: number;

  @ApiProperty({ description: "Quantity still open to receive, in the item's primary unit" })
  openPrimaryQty: number;

  @ApiPropertyOptional({ description: 'Date the item is needed by (YYYY-MM-DD)', type: String, nullable: true })
  neededBy: string | null;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: "The allocation's price per unit; zero when unpriced and the receipt line must set it",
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
    description: 'Why it cannot be received: the site has blocked buying the item; null when it can',
    type: String,
    nullable: true,
    example: 'Recalled batch',
  })
  receiveBlockedReason: string | null;
}
