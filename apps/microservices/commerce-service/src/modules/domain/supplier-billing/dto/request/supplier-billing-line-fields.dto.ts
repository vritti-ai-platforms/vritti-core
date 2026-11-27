import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsIn, IsNumber, IsOptional, IsPositive, IsString, IsUUID, MaxLength, Min, ValidateIf } from 'class-validator';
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

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  invoicedQty?: number;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.ITEM)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  freeQty?: number;

  @ValidateIf((line: SupplierBillingLineFieldsDto) => line.lineType === SupplierBillingLineTypeValues.CHARGE)
  @IsUUID('7')
  costCategoryId?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string | null;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  @IsOptional()
  @IsCurrency()
  discountAmount?: CurrencyAmountDto;

  @IsOptional()
  @IsCurrency()
  taxAmount?: CurrencyAmountDto;
}
