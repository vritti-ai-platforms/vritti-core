import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { SUPPLIER_BILLING_LINE_TYPES, type SupplierBillingLineType } from '../response/supplier-billing-response.dto';

export class SupplierBillingLineDto {
  @ApiProperty({
    description:
      'ITEM invoices a received lot (or receipt item without lots); CHARGE is a cost the order did not plan; DELIVERY_COST settles freight, insurance or customs a goods receipt took from its order; IMPORT_COST settles a cost of an import consignment in full; DUTY_REIMBURSEMENT asks back duty the supplier paid customs for us',
    enum: SUPPLIER_BILLING_LINE_TYPES,
  })
  @IsIn(SUPPLIER_BILLING_LINE_TYPES)
  lineType: SupplierBillingLineType;

  @ApiPropertyOptional({ description: 'Order line invoiced; required for an ITEM line' })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'ITEM')
  @IsUUID('7')
  purchaseOrderItemId?: string;

  @ApiPropertyOptional({
    description:
      'Posted receipt item of that order line invoiced; none for goods billed before they are received. What a line bills beyond the receipt is kept on a line of its own, waiting for the goods',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  goodsReceiptItemId?: string | null;

  @ApiPropertyOptional({
    description: 'Receipt lot invoiced; required when the receipt item has lots',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  @ApiPropertyOptional({
    description: 'What a goods receipt took of a delivery cost; required for a DELIVERY_COST line',
    format: 'uuid',
  })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'DELIVERY_COST')
  @IsUUID('7')
  deliveryCostReceiptId?: string;

  @ApiPropertyOptional({
    description: 'Cost of an import consignment settled; required for an IMPORT_COST line',
    format: 'uuid',
  })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'IMPORT_COST')
  @IsUUID('7')
  importConsignmentCostId?: string;

  @ApiPropertyOptional({
    description: 'Customs declaration whose duty is asked back; required for a DUTY_REIMBURSEMENT line',
    format: 'uuid',
  })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'DUTY_REIMBURSEMENT')
  @IsUUID('7')
  customsDeclarationId?: string;

  @ApiPropertyOptional({
    description:
      "Quantity invoiced, in the order line's unit on an ITEM line; the quantity settled, in the item's stock unit, on a DELIVERY_COST line; required for both",
    example: 20,
  })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'ITEM' || line.lineType === 'DELIVERY_COST')
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  invoicedQty?: number;

  @ApiPropertyOptional({
    description: "Quantity supplied free, in the order line's unit; required for an ITEM line",
    example: 2,
  })
  @ValidateIf((line: SupplierBillingLineDto) => line.lineType === 'ITEM')
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  freeQty?: number;

  @Trim()
  @ApiPropertyOptional({ description: 'Line description', nullable: true, example: 'Freight' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: 'Invoiced price per unit on an ITEM line, the amount on any other line; in the invoice currency',
  })
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      'Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves; only for an item with a unit measuring its content',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Discount on the line' })
  @IsOptional()
  @IsCurrency()
  discountAmount?: CurrencyAmountDto;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Tax on the line' })
  @IsOptional()
  @IsCurrency()
  taxAmount?: CurrencyAmountDto;
}
