import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class InvoiceableOrderLineResponseDto {
  @ApiProperty({ description: 'Order line ID' })
  purchaseOrderItemId: string;

  @ApiProperty({ description: 'Purchase order ID' })
  purchaseOrderId: string;

  @ApiProperty({ description: 'Purchase order number' })
  poNumber: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: "Order line's unit" })
  uomId: string;

  @ApiProperty({ description: "Symbol of the order line's unit" })
  uomSymbol: string;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price agreed on the order line, in the PO currency' })
  poUnitPrice: CurrencyAmountDto;

  @ApiProperty({ description: "Ordered and on no live invoice yet, in the item's primary unit" })
  openPrimaryQty: number;

  @ApiProperty({ description: "Ordered and on no live invoice yet, in the order line's unit" })
  openQty: number;
}
