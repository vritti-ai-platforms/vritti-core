import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CreatePurchaseSupplierBillingDto {
  @ApiProperty({
    description:
      "A purchasing organization serving the site; the invoice is on the supplier's terms there and covers its orders only",
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiProperty({
    description: 'Supplier invoicing what its purchase orders invoiced on their own received at the site',
  })
  @IsUUID('7')
  supplierId: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: "The supplier's invoice number, unique per supplier", example: 'SBD/INV/2611/0042' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentNumber: string;

  @ApiProperty({ description: 'Date on the invoice (YYYY-MM-DD); the due date follows from it', example: '2026-11-11' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'documentDate must be YYYY-MM-DD' })
  documentDate: string;

  @ApiPropertyOptional({
    description: 'Date tax is determined on (YYYY-MM-DD); the invoice date when omitted',
    example: '2026-11-11',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'taxDate must be YYYY-MM-DD' })
  taxDate?: string;

  @ApiProperty({ description: "Invoice currency (ISO 4217), one of the supplier's currencies", example: 'INR' })
  @IsCurrencyCode()
  currencyCode: string;

  @ApiPropertyOptional({
    description: "1 unit of the invoice currency in the legal entity's currency; required in another currency",
    type: () => ExchangeRatioDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate?: ExchangeRatioDto;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Purchases to invoice; every purchase order of the supplier at the site with receipts to invoice when omitted',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  purchaseIds?: string[];
}
