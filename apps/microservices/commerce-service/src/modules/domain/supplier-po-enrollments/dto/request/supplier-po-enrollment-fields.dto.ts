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
import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from '@/db/schema';

export class SupplierPoEnrollmentFieldsDto {
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsCurrencyCode({ each: true })
  currencyCodes?: string[];

  @IsUUID('7')
  paymentTermId: string;

  // The three controls are given for an outside supplier and left out for one of our own sites
  @IsOptional()
  @IsIn(Object.values(PurchaseConfirmationValues))
  confirmation?: PurchaseConfirmation;

  @IsOptional()
  @IsIn(Object.values(PurchaseInvoicingValues))
  invoicing?: PurchaseInvoicing;

  @IsOptional()
  @IsIn(Object.values(PurchaseOrderingValues))
  ordering?: PurchaseOrdering;

  // What each order line starts with: what its invoice is matched to and how far its delivery may stray from what is
  // ordered, in percent
  @IsOptional()
  @IsIn(Object.values(PurchaseInvoiceMatchingValues))
  invoiceMatching?: PurchaseInvoiceMatching;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number;

  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;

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

  @IsOptional()
  @IsCurrencyCode()
  supplyingCurrencyCode?: string;
}
