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
import { type SupplierBillingLineType, SupplierBillingLineTypeValues } from '@/db/schema';

const QUANTITY_LINE_TYPES: SupplierBillingLineType[] = [
  SupplierBillingLineTypeValues.ITEM,
  SupplierBillingLineTypeValues.DELIVERY_COST,
];

export class SupplierBillingLineFieldsDto {
  @IsIn(Object.values(SupplierBillingLineTypeValues))
  lineType: SupplierBillingLineType;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsUUID('7')
  purchaseOrderItemId?: string;

  // The receipt an item line invoices; none for goods billed before they are received
  @IsOptional()
  @IsUUID('7')
  goodsReceiptItemId?: string | null;

  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  // What a goods receipt took of a delivery cost, which a line settling it names
  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.DELIVERY_COST)
  @IsUUID('7')
  deliveryCostReceiptId?: string;

  // The cost of an import consignment a line settles in full
  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.IMPORT_COST)
  @IsUUID('7')
  importConsignmentCostId?: string;

  // The customs declaration whose duty the invoice's supplier paid for us
  @ValidateIf(
    (line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.DUTY_REIMBURSEMENT,
  )
  @IsUUID('7')
  customsDeclarationId?: string;

  // An item line's quantity in its order line's unit; a delivery cost line's in the item's stock unit
  @ValidateIf((line: SupplierBillingLineFieldsDto) => QUANTITY_LINE_TYPES.includes(line.lineType))
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  invoicedQty?: number;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  freeQty?: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsCurrency()
  discountAmount?: CurrencyAmountDto;

  @IsOptional()
  @IsCurrency()
  taxAmount?: CurrencyAmountDto;
}
