import { CurrencyAmountDto, IsCurrency, IsCurrencyCode } from '@vritti/api-sdk/money';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { type PurchaseType, PurchaseTypeValues } from '@/db/schema';

export class SupplierPoEnrollmentFieldsDto {
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsCurrencyCode({ each: true })
  currencyCodes?: string[];

  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('7')
  paymentTermId?: string | null;

  @IsIn(Object.values(PurchaseTypeValues))
  purchaseType: PurchaseType;

  @IsBoolean()
  approvalEnabled: boolean;

  @IsArray()
  @IsUUID('7', { each: true })
  approverUserIds: string[];

  @ValidateIf((_, value) => value !== null)
  @IsCurrency()
  approvalThreshold: CurrencyAmountDto | null;

  @IsBoolean()
  qualityCheckEnabled: boolean;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  priceTolerancePct: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  estimatedPriceTolerancePct?: number | null;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  qtyTolerancePct: number;

  @IsOptional()
  @IsCurrency()
  amountTolerance?: CurrencyAmountDto;

  @IsOptional()
  @IsUUID('7')
  orderPersonId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderEmailCommunicationId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderPhoneCommunicationId?: string | null;

  @IsOptional()
  @IsUUID('7')
  orderAddressId?: string | null;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  incoterms?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  incotermsPlace?: string | null;

  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsCurrency()
  minOrderValue?: CurrencyAmountDto | null;

  @IsBoolean()
  confirmationRequired: boolean;

  @IsOptional()
  @IsCurrencyCode()
  supplyingCurrencyCode?: string;
}
