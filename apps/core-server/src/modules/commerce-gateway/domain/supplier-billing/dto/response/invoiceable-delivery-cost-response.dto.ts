import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class InvoiceableDeliveryCostResponseDto {
  @ApiProperty({ description: 'ID of what the goods receipt took of the delivery cost; an invoice line names it' })
  deliveryCostReceiptId: string;

  @ApiProperty({ enum: Object.values(DeliveryCostCategoryValues) })
  category: DeliveryCostCategory;

  @ApiProperty()
  purchaseOrderId: string;

  @ApiProperty()
  poNumber: string;

  @ApiProperty()
  grNumber: string;

  @ApiProperty({ description: 'The item received' })
  inventoryItemName: string;

  @ApiProperty({ description: "The item's stock unit, which the quantities are in" })
  primaryUomSymbol: string;

  @ApiProperty({ description: 'The quantity the receipt took the cost for' })
  quantity: number;

  @ApiProperty({ description: 'The part of it no posted invoice has settled' })
  openQuantity: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the receipt took, owed to the supplier' })
  value: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'The part of it still to settle' })
  openValue: CurrencyAmountDto;
}
