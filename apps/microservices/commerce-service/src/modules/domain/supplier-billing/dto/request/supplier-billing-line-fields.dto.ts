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

export class SupplierBillingLineFieldsDto {
  @IsIn(Object.values(SupplierBillingLineTypeValues))
  lineType: SupplierBillingLineType;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsUUID('7')
  purchaseOrderItemId?: string;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsUUID('7')
  goodsReceiptItemId?: string;

  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string | null;

  // What a goods receipt took of a delivery cost, which a line settling it names
  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.DELIVERY_COST)
  @IsUUID('7')
  deliveryCostReceiptId?: string;

  // An item line's quantity in its order line's unit; a delivery cost line's in the item's stock unit
  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType !== SupplierBillingLineTypeValues.CHARGE)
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
