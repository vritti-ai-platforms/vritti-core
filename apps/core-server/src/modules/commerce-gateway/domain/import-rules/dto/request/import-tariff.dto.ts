import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import {
  IsDateString,
  IsIn,
  IsISO31661Alpha2,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { type ImportTariffCalculation, ImportTariffCalculationValues } from '../../import-rule-values';

export class UpdateImportTariffDto {
  @ApiPropertyOptional({
    description: 'It covers every commodity code starting with these digits; left out, every code',
    example: '841311',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  @Matches(/^[0-9 .]*$/, { message: 'Digits only' })
  commodityCode?: string | null;

  @ApiPropertyOptional({
    description: 'Only goods from this country (ISO 3166-1 alpha-2); left out, from anywhere',
    example: 'DE',
    nullable: true,
  })
  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;

  @ApiProperty({ enum: Object.values(ImportTariffCalculationValues) })
  @IsIn(Object.values(ImportTariffCalculationValues))
  calculation: ImportTariffCalculation;

  @ApiPropertyOptional({
    description: 'Percentage, unless it is only an amount per unit',
    example: 7.5,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999)
  percent?: number | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Amount for each one of the unit, unless it is only a percentage',
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'The unit the amount is for', format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('7')
  uomId?: string | null;

  @ApiProperty({ description: 'First day it applies (ISO date)', example: '2027-02-01' })
  @IsDateString()
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day it applies; left out, until a later one starts', nullable: true })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}

export class CreateImportTariffDto extends UpdateImportTariffDto {
  @ApiProperty({ description: 'The import charge it is of', format: 'uuid' })
  @IsUUID('7')
  chargeId: string;
}
