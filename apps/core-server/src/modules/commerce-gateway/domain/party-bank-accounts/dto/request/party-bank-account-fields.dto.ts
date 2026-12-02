import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ description: 'Account holder name, as the bank holds it', example: 'Acme Foods Pvt Ltd' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  accountName: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2 country of the bank', example: 'IN' })
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @ApiProperty({ description: 'ISO 4217 currency the account holds', example: 'INR' })
  @IsCurrencyCode()
  currencyCode: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: "Bank account number, in the bank country's format", example: '50100123456789' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  accountNumber: string;

  @Trim()
  @ApiPropertyOptional({
    description: 'IBAN — from the bank country, required in IBAN countries',
    example: 'GB82WEST12345698765432',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(42)
  iban?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: "The bank's national routing key: IFSC (IN), sort code (GB), ABA routing number (US), BSB (AU)",
    example: 'HDFC0001234',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  bankCode?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description:
      'SWIFT / BIC code of a bank in the bank country — required where no IBAN or national bank code routes payments',
    example: 'HDFCINBBXXX',
    nullable: true,
  })
  @IsOptional()
  @IsBIC()
  swiftCode?: string | null;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Bank name', example: 'HDFC Bank' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  bankName: string;

  @Trim()
  @ApiPropertyOptional({
    description: 'Branch name — required where the bank code names a branch (IN, GB, AU, CA)',
    example: 'Banjara Hills',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  branchName?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'UPI ID', example: 'acme@hdfcbank', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  upiId?: string | null;

  @ApiPropertyOptional({ description: 'Whether this is the primary account for the party' })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @ApiPropertyOptional({ description: 'Whether the account is active', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
