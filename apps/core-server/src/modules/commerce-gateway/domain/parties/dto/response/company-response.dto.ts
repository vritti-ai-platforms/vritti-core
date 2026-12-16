import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';

export class CompanyPrimaryAddressDto {
  @ApiProperty({ description: 'Address ID' })
  id: string;

  @ApiProperty({ type: AddressDto })
  address: AddressDto;
}

export class CompanyResponseDto {
  @ApiProperty({ description: 'Company (party) ID' })
  id: string;

  @ApiProperty({ description: 'Party type', enum: ['PERSON', 'COMPANY'], example: 'COMPANY' })
  partyType: string;

  @ApiProperty({ description: 'Human-readable display name' })
  displayName: string;

  @ApiPropertyOptional({ description: 'Registered legal name', nullable: true })
  legalName: string | null;

  @ApiPropertyOptional({ description: 'Primary email address', nullable: true })
  email: string | null;

  @ApiPropertyOptional({ description: 'Primary phone number', nullable: true })
  phone: string | null;

  @ApiPropertyOptional({ type: CompanyPrimaryAddressDto, description: 'Primary address', nullable: true })
  primaryAddress: CompanyPrimaryAddressDto | null;

  @ApiPropertyOptional({ description: 'Company website URL', nullable: true })
  website: string | null;

  @ApiProperty({ description: 'Uppercase ISO 3166-1 alpha-2 country the company is based in' })
  countryCode: string;

  @ApiProperty({ description: "Whether this is one of the organization's own legal entities" })
  isLegalEntity: boolean;

  @ApiProperty({
    description: "Whether hard-delete is allowed (false when a supplier references it or it is a legal entity's own)",
  })
  canDelete: boolean;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
