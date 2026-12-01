import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PartyBankAccountResponseDto {
  @ApiProperty({ description: 'Bank account ID' })
  id: string;

  @ApiProperty({ description: 'The party ID' })
  partyId: string;

  @ApiProperty({ description: 'Account holder name', example: 'Acme Traders' })
  accountName: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2 country of the bank', example: 'IN' })
  countryCode: string;

  @ApiPropertyOptional({ description: 'ISO 4217 currency the account holds', example: 'INR', nullable: true })
  currencyCode: string | null;

  @ApiPropertyOptional({ description: 'Bank account number', example: '50100123456789', nullable: true })
  accountNumber: string | null;

  @ApiPropertyOptional({ description: 'IBAN', example: 'GB82WEST12345698765432', nullable: true })
  iban: string | null;

  @ApiPropertyOptional({
    description: "The bank's national routing key: IFSC (IN), sort code (GB), ABA routing number (US), BSB (AU)",
    example: 'HDFC0001234',
    nullable: true,
  })
  bankCode: string | null;

  @ApiPropertyOptional({ description: 'SWIFT / BIC code', example: 'HDFCINBBXXX', nullable: true })
  swiftCode: string | null;

  @ApiPropertyOptional({ description: 'Bank name', example: 'HDFC Bank', nullable: true })
  bankName: string | null;

  @ApiPropertyOptional({ description: 'Branch name', example: 'Banjara Hills', nullable: true })
  branchName: string | null;

  @ApiPropertyOptional({ description: 'UPI ID', example: 'acme@upi', nullable: true })
  upiId: string | null;

  @ApiProperty({ description: 'Whether this is the primary account for the party' })
  isPrimary: boolean;

  @ApiProperty({ description: 'Whether the account is active' })
  isActive: boolean;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
