import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LegalEntityBankAccountResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() legalEntityId: string;
  @ApiProperty({ example: 'Acme Retail Pvt Ltd' }) accountName: string;
  @ApiProperty({ example: 'IN' }) countryCode: string;
  @ApiProperty({ example: 'INR' }) currencyCode: string;
  @ApiProperty({ example: '123456789012' }) accountNumber: string;
  @ApiPropertyOptional({ nullable: true }) iban: string | null;
  @ApiPropertyOptional({ description: 'IFSC (IN), sort code (GB), routing number (US)', nullable: true })
  bankCode: string | null;
  @ApiPropertyOptional({ nullable: true }) swiftCode: string | null;
  @ApiProperty({ example: 'HDFC Bank' }) bankName: string;
  @ApiPropertyOptional({ nullable: true }) branchName: string | null;
  @ApiPropertyOptional({ nullable: true }) upiId: string | null;
  @ApiProperty() isPrimary: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
