import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CompanyRegistrationResponseDto {
  @ApiProperty({ description: 'Tax registration ID' })
  id: string;

  @ApiProperty({ description: 'The company (party) ID' })
  partyId: string;

  @ApiProperty({ description: 'Uppercase ISO 3166-1 alpha-2 country', example: 'IN' })
  countryCode: string;

  @ApiPropertyOptional({ description: 'Tax jurisdiction ID; null for a national registration', nullable: true })
  jurisdictionId: string | null;

  @ApiPropertyOptional({ description: 'Tax jurisdiction name', nullable: true })
  jurisdictionName: string | null;

  @ApiProperty({ description: 'Registration number', example: '22AAAAA0000A1Z5' })
  registrationNumber: string;

  @ApiProperty({
    description:
      'Tax registration type: a format code of the country (GSTIN, VAT, ABN, TRN, …), or OTHER for a number no format covers yet, kept as typed',
    example: 'GSTIN',
  })
  registrationType: string;

  @ApiProperty({ description: 'Registration scheme', enum: ['REGULAR', 'COMPOSITION', 'SEZ'] })
  scheme: string;

  @ApiProperty({ description: 'Whether this is the primary registration' })
  isPrimary: boolean;

  @ApiProperty({ description: 'Whether the registration is active' })
  isActive: boolean;

  @ApiProperty({ description: "Its invoices must be registered in the tax authority's e-invoice system" })
  eInvoicingRequired: boolean;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
