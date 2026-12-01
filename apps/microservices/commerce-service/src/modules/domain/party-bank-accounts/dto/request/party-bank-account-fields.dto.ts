import { Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import {
  IsBIC,
  IsBoolean,
  IsIBAN,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  MaxLength,
  ValidateIf,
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

  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string | null;

  @Trim()
  @ValidateIf((dto: PartyBankAccountFieldsDto) => !dto.iban)
  @IsString()
  @IsNotEmpty({ message: 'Enter an account number or an IBAN' })
  @MaxLength(50)
  accountNumber?: string | null;

  @Trim()
  @IsOptional()
  @IsIBAN()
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

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  bankName?: string | null;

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
