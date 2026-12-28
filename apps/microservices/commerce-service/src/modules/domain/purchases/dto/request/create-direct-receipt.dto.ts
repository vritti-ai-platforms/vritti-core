import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';

export class DirectReceiptLineDto {
  @IsUUID('7')
  allocationId: string;

  @ValidateIf((line: DirectReceiptLineDto) => line.primaryQty === undefined)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  uomQty?: number;

  @ValidateIf((line: DirectReceiptLineDto) => line.uomQty === undefined)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty?: number;

  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;
  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;
}

export class CreateDirectReceiptDto {
  @IsUUID('7')
  supplierId: string;

  // A purchasing org serving the site or legal entity, whose terms the supplier is bought on
  @IsUUID('7')
  purchasingOrganizationId: string;

  @IsDateString()
  receivedDate: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierDeliveryNoteNumber?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'supplierDeliveryNoteDate must be YYYY-MM-DD' })
  supplierDeliveryNoteDate?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => rate.currencyCode)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((line: DirectReceiptLineDto) => line.allocationId)
  @ValidateNested({ each: true })
  @Type(() => DirectReceiptLineDto)
  lines: DirectReceiptLineDto[];
}
