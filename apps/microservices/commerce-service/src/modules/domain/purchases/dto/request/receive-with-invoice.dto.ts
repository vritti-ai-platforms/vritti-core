import { BatchSizeDto } from '@domain/uom-conversions/dto/request/batch-size.dto';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency, IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ExchangeRatioDto } from '@/db/schema';

export class ReceiveWithInvoiceLineDto {
  // A released allocation of a direct purchase, ordered on a confirmed PO the invoice drafts at its prices
  @ValidateIf((line: ReceiveWithInvoiceLineDto) => line.purchaseOrderItemId === undefined)
  @IsUUID('7')
  allocationId?: string;

  // A line of a confirmed PO invoiced with the goods
  @ValidateIf((line: ReceiveWithInvoiceLineDto) => line.allocationId === undefined)
  @IsUUID('7')
  purchaseOrderItemId?: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  quantity: number;

  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  freeQty: number;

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

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lotNumber?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'expiryDate must be YYYY-MM-DD' })
  expiryDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'manufacturingDate must be YYYY-MM-DD' })
  manufacturingDate?: string;

  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto;

  @IsOptional()
  @IsUUID('7')
  locationId?: string;

  // What the line's batch was measured at, for an item with a unit whose size varies by batch
  @IsOptional()
  @ValidateNested()
  @Type(() => BatchSizeDto)
  size?: BatchSizeDto;
}

export class ReceiveWithInvoiceDto {
  @IsUUID('7')
  supplierId: string;

  // A purchasing org serving the site or legal entity, whose terms the supplier is bought on
  @IsUUID('7')
  purchasingOrganizationId: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentNumber: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'documentDate must be YYYY-MM-DD' })
  documentDate: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'taxDate must be YYYY-MM-DD' })
  taxDate?: string;

  @IsCurrencyCode()
  currencyCode: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto;

  @IsDateString()
  receivedDate: string;

  @IsUUID('7')
  defaultLocationId: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierDeliveryNoteNumber?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReceiveWithInvoiceLineDto)
  lines: ReceiveWithInvoiceLineDto[];
}
