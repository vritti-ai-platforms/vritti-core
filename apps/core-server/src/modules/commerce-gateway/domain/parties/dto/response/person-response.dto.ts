import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';

export class PersonPrimaryAddressDto {
  @ApiProperty({ description: 'Address ID' })
  id: string;

  @ApiProperty({ type: AddressDto })
  address: AddressDto;
}

export class PersonResponseDto {
  @ApiProperty({ description: 'Person (party) ID' })
  id: string;

  @ApiProperty({ description: 'Party type', enum: ['PERSON', 'COMPANY'], example: 'PERSON' })
  partyType: string;

  @ApiProperty({ description: 'Derived display name (first + last)' })
  displayName: string;

  @ApiPropertyOptional({ description: 'First name', nullable: true })
  firstName: string | null;

  @ApiPropertyOptional({ description: 'Last name', nullable: true })
  lastName: string | null;

  @ApiProperty({ description: 'Uppercase ISO 3166-1 alpha-2 country the person is based in' })
  countryCode: string;

  @ApiPropertyOptional({ description: 'Primary email address', nullable: true })
  email: string | null;

  @ApiPropertyOptional({ description: 'Primary phone number', nullable: true })
  phone: string | null;

  @ApiPropertyOptional({ type: PersonPrimaryAddressDto, description: 'Primary address', nullable: true })
  primaryAddress: PersonPrimaryAddressDto | null;

  @ApiProperty({ description: 'Whether hard-delete is allowed' })
  canDelete: boolean;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
