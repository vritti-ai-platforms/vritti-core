import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { type ImportChargeKind, ImportChargeKindValues } from '../../import-rule-values';

export class UpdateImportChargeDto {
  @Trim()
  @ApiProperty({ example: 'Basic Customs Duty' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: Object.values(ImportChargeKindValues) })
  @IsIn(Object.values(ImportChargeKindValues))
  kind: ImportChargeKind;

  @ApiProperty({ description: "Its place in the order the country's charges are worked out", example: 10 })
  @IsInt()
  @IsPositive()
  @Max(1000)
  sequence: number;

  @ApiProperty({ description: 'Whether it is charged on the customs value of the goods' })
  @IsBoolean()
  onCustomsValue: boolean;

  @ApiProperty({
    type: [String],
    description: 'Charges worked out before it whose amounts it is charged on too',
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  baseChargeIds: string[];

  @ApiProperty({ description: 'Whether goods no tariff of it covers are not known yet, instead of free of it' })
  @IsBoolean()
  appliesToAllGoods: boolean;

  @ApiProperty({
    description: 'Whether it comes back from the tax authority, so it never enters the cost of the goods',
  })
  @IsBoolean()
  isRecoverable: boolean;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The least it comes to on one import', nullable: true })
  @IsOptional()
  @IsCurrency()
  minimumAmount?: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The most it comes to on one import', nullable: true })
  @IsOptional()
  @IsCurrency()
  maximumAmount?: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether imports are still charged it' })
  @IsBoolean()
  isActive: boolean;
}

export class CreateImportChargeDto extends UpdateImportChargeDto {
  @ApiProperty({ description: 'Country charging it (ISO 3166-1 alpha-2)', example: 'IN' })
  @IsISO31661Alpha2()
  countryCode: string;

  @ApiProperty({ description: 'Lowercase letters, numbers and hyphens', example: 'basic-customs-duty' })
  @IsString()
  @MaxLength(50)
  @IsCode()
  code: string;
}
