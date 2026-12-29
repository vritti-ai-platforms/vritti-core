import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
} from 'class-validator';
import { type ImportChargeKind, ImportChargeKindValues } from '@/db/schema';

export class ImportChargeFieldsDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsIn(Object.values(ImportChargeKindValues))
  kind: ImportChargeKind;

  // Its place in the order the country works its charges out in
  @IsInt()
  @IsPositive()
  @Max(1000)
  sequence: number;

  @IsBoolean()
  onCustomsValue: boolean;

  // The charges worked out before it whose amounts it is charged on too
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  baseChargeIds: string[];

  // Goods no tariff of it covers are then not known, instead of free of it
  @IsBoolean()
  appliesToAllGoods: boolean;

  @IsBoolean()
  isRecoverable: boolean;

  @IsOptional()
  @IsCurrency()
  minimumAmount?: CurrencyAmountDto | null;

  @IsOptional()
  @IsCurrency()
  maximumAmount?: CurrencyAmountDto | null;

  @IsBoolean()
  isActive: boolean;
}

export class CreateImportChargeDto extends ImportChargeFieldsDto {
  @IsISO31661Alpha2()
  countryCode: string;

  @IsString()
  @MaxLength(50)
  @IsCode()
  code: string;
}

// A charge's country and code stay
export class UpdateImportChargeDto extends ImportChargeFieldsDto {
  @IsUUID('7')
  id: string;
}
