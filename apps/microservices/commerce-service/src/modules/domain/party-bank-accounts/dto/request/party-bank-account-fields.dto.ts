import { Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import {
  IsBIC,
  IsBoolean,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  MaxLength,
} from 'class-validator';

export class PartyBankAccountFieldsDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  accountName: string;

  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @IsCurrencyCode()
  currencyCode: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  accountNumber: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(42)
  iban?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  bankCode?: string | null;

  @Trim()
  @IsOptional()
  @IsBIC()
  swiftCode?: string | null;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  bankName: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  branchName?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  upiId?: string | null;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
