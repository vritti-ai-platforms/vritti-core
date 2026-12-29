import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency, IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { type CustomsDutyPayer, CustomsDutyPayerValues } from '../../import-consignment-values';

export class CustomsRateDto extends ExchangeRatioDto {
  @ApiProperty({ description: 'Currency converted from (ISO 4217)', example: 'USD' })
  @IsCurrencyCode()
  currencyCode: string;
}

export class CustomsDeclarationDto {
  @Trim()
  @ApiProperty({ description: "Customs' number of it: a bill of entry, an entry number", example: '7654321' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  declarationNumber: string;

  @ApiProperty({ description: 'Its date (ISO), whose tariffs and rates apply', example: '2027-01-16' })
  @IsDateString()
  declarationDate: string;

  @ApiProperty({
    type: [CustomsRateDto],
    description:
      "What customs took each currency to be worth in the consignment's; the purchasing rate on the date for one left out",
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomsRateDto)
  rates: CustomsRateDto[];

  @ApiProperty({
    enum: Object.values(CustomsDutyPayerValues),
    description: 'IMPORTER when we pay customs ourselves, AGENT when a customs agent pays it and bills it to us',
  })
  @IsIn(Object.values(CustomsDutyPayerValues))
  paidBy: CustomsDutyPayer;

  @ApiPropertyOptional({ description: 'The customs agent, when it pays', format: 'uuid', nullable: true })
  @ValidateIf((declaration: CustomsDeclarationDto) => declaration.paidBy === CustomsDutyPayerValues.AGENT)
  @IsUUID('7')
  agentSupplierId?: string | null;

  @Trim()
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class SetDeclaredValueDto {
  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'The customs value customs took; left out, it follows the calculation',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  customsValue?: CurrencyAmountDto | null;
}

export class SetAssessedChargeDto {
  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'What customs charged; left out, it follows the calculation',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  assessedAmount?: CurrencyAmountDto | null;
}

export class RecordDutyPaymentDto {
  @ApiProperty({ description: 'The day customs was paid (ISO date)', example: '2027-01-17' })
  @IsDateString()
  paidOn: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Reference of the payment', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  paymentReference?: string | null;
}
