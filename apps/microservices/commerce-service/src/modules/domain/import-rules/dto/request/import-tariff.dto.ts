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
import { type ImportTariffCalculation, ImportTariffCalculationValues } from '@/db/schema';

export class ImportTariffFieldsDto {
  // The commodity codes it covers: all that start with these digits; none when it covers every code
  @IsOptional()
  @IsString()
  @MaxLength(30)
  @Matches(/^[0-9 .]*$/, { message: 'Digits only' })
  commodityCode?: string | null;

  @IsOptional()
  @IsISO31661Alpha2()
  originCountryCode?: string | null;

  @IsIn(Object.values(ImportTariffCalculationValues))
  calculation: ImportTariffCalculation;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999)
  percent?: number | null;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto | null;

  @IsOptional()
  @IsUUID('7')
  uomId?: string | null;

  @IsDateString()
  validFrom: string;

  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}

export class CreateImportTariffDto extends ImportTariffFieldsDto {
  @IsUUID('7')
  chargeId: string;
}

// A tariff stays with its charge
export class UpdateImportTariffDto extends ImportTariffFieldsDto {
  @IsUUID('7')
  id: string;
}
