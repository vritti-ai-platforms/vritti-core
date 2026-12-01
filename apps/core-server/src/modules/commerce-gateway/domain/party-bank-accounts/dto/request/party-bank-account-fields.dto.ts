import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ description: 'Account holder name, as the bank holds it', example: 'Acme Foods Pvt Ltd' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  accountName: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2 country of the bank', example: 'IN' })
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @ApiPropertyOptional({ description: 'ISO 4217 currency the account holds', example: 'INR', nullable: true })
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: 'Bank account number — required unless an IBAN is given',
    example: '50100123456789',
    nullable: true,
  })
  @ValidateIf((dto: PartyBankAccountFieldsDto) => !dto.iban)
  @IsString()
  @IsNotEmpty({ message: 'Enter an account number or an IBAN' })
  @MaxLength(50)
  accountNumber?: string | null;

  @Trim()
  @ApiPropertyOptional({
    description: 'IBAN — its country must be the bank country',
    example: 'GB82WEST12345698765432',
    nullable: true,
  })
  @IsOptional()
  @IsIBAN()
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
  @ApiPropertyOptional({ description: 'SWIFT / BIC code', example: 'HDFCINBBXXX', nullable: true })
  @IsOptional()
  @IsBIC()
  swiftCode?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Bank name', example: 'HDFC Bank', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  bankName?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Branch name', example: 'Banjara Hills', nullable: true })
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
