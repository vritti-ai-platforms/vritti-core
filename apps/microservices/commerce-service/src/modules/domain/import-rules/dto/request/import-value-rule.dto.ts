import { IsBoolean, IsISO31661Alpha2, IsNumber, IsOptional, IsPositive, IsUUID, Max } from 'class-validator';

export class ImportValueRuleFieldsDto {
  @IsBoolean()
  includesFreight: boolean;

  @IsBoolean()
  includesInsurance: boolean;

  // What of the goods' value customs takes for a cost that is not known
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  assumedFreightPercent?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  assumedInsurancePercent?: number | null;
}

export class CreateImportValueRuleDto extends ImportValueRuleFieldsDto {
  @IsISO31661Alpha2()
  countryCode: string;
}

export class UpdateImportValueRuleDto extends ImportValueRuleFieldsDto {
  @IsUUID('7')
  id: string;
}
