import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsISO4217CurrencyCode,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { type CustomsDutyPayer, CustomsDutyPayerValues, ExchangeRatioDto } from '@/db/schema';

// What customs took a currency to be worth in the consignment's
export class CustomsRateDto extends ExchangeRatioDto {
  @IsISO4217CurrencyCode()
  currencyCode: string;
}

export class CustomsDeclarationFieldsDto {
  @IsUUID('7')
  consignmentId: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  declarationNumber: string;

  @IsDateString()
  declarationDate: string;

  // The customs rate on the declaration's date is taken for a currency left out
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomsRateDto)
  rates: CustomsRateDto[];

  @IsIn(Object.values(CustomsDutyPayerValues))
  paidBy: CustomsDutyPayer;

  @ValidateIf((declaration: CustomsDeclarationFieldsDto) => declaration.paidBy === CustomsDutyPayerValues.AGENT)
  @IsUUID('7')
  agentSupplierId?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateCustomsDeclarationDto extends CustomsDeclarationFieldsDto {
  @IsUUID('7')
  id: string;
}

export class CustomsDeclarationRefDto {
  @IsUUID('7')
  consignmentId: string;

  @IsUUID('7')
  id: string;
}

export class SetDeclaredValueDto extends CustomsDeclarationRefDto {
  @IsUUID('7')
  lineId: string;

  // Left out, the value follows the calculation
  @IsOptional()
  @IsCurrency()
  customsValue?: CurrencyAmountDto | null;
}

export class SetAssessedChargeDto extends CustomsDeclarationRefDto {
  @IsUUID('7')
  chargeId: string;

  // Left out, the amount follows the calculation
  @IsOptional()
  @IsCurrency()
  assessedAmount?: CurrencyAmountDto | null;
}

export class RecordDutyPaymentDto extends CustomsDeclarationRefDto {
  @IsDateString()
  paidOn: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  paymentReference?: string | null;
}
