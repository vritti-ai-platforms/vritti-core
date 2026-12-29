import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
} from 'class-validator';

// The most either side of a rate holds
const MAX_EXCHANGE_UNITS = 2_147_483_647;

export class UpdateExchangeRateTypeDto {
  @Trim()
  @ApiProperty({ description: 'Name of the rate type', example: 'Standard' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description:
      'Whether one entry for a pair of currencies serves both directions; otherwise each direction is entered and may differ',
  })
  @IsBoolean()
  twoWay: boolean;

  @ApiPropertyOptional({
    description: 'A currency every rate of the type is entered against; any other pair is then worked out through it',
    example: 'USD',
    nullable: true,
  })
  @IsOptional()
  @IsCurrencyCode()
  referenceCurrencyCode?: string | null;
}

export class CreateExchangeRateTypeDto extends UpdateExchangeRateTypeDto {
  @ApiProperty({ description: 'Code of the rate type (lowercase letters, numbers and hyphens)', example: 'standard' })
  @IsString()
  @MaxLength(50)
  @IsCode()
  code: string;
}

export class UpdateExchangeRateDto {
  @ApiProperty({ description: 'Whole units of the currency converted from', example: 100 })
  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  fromUnits: number;

  @ApiProperty({ description: 'Whole units of the currency converted into that they are worth', example: 8325 })
  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  toUnits: number;
}

export class CreateExchangeRateDto extends UpdateExchangeRateDto {
  @ApiProperty({ description: 'Rate type the rate belongs to', format: 'uuid' })
  @IsUUID('7')
  rateTypeId: string;

  @ApiProperty({ description: 'Currency converted from (ISO 4217)', example: 'USD' })
  @IsCurrencyCode()
  fromCurrencyCode: string;

  @ApiProperty({ description: 'Currency converted into (ISO 4217)', example: 'INR' })
  @IsCurrencyCode()
  toCurrencyCode: string;

  @ApiProperty({
    description: 'First day the rate applies (ISO date); it holds until a later one starts',
    example: '2027-01-01',
  })
  @IsDateString()
  validFrom: string;
}

export class UpdateExchangeRateSettingsDto {
  @ApiProperty({ description: 'Rate type purchase documents convert at', format: 'uuid' })
  @IsUUID('7')
  purchasingRateTypeId: string;

  @ApiProperty({ description: 'Rate type sales documents convert at', format: 'uuid' })
  @IsUUID('7')
  salesRateTypeId: string;

  @ApiProperty({ description: 'Rate type invoices convert at', format: 'uuid' })
  @IsUUID('7')
  invoiceRateTypeId: string;

  @ApiProperty({ description: 'Rate type import duty is worked out at', format: 'uuid' })
  @IsUUID('7')
  customsRateTypeId: string;
}
