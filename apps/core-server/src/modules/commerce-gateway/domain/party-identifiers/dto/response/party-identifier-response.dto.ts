import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PartyIdentifierResponseDto {
  @ApiProperty({ description: 'Identifier ID' })
  id: string;

  @ApiProperty({ description: 'The party ID the identifier belongs to' })
  partyId: string;

  @ApiProperty({
    description:
      'Identifier type: a format code that identifies the party in its country (PAN, AADHAAR, EIN, LEI, …), or PASSPORT, DRIVING_LICENSE, NATIONAL_ID or OTHER, kept as typed',
    example: 'PAN',
  })
  idType: string;

  @ApiProperty({ description: 'Identifier value' })
  idValue: string;

  @ApiProperty({ description: 'Whether this is the primary identifier' })
  isPrimary: boolean;

  @ApiProperty({ description: 'Whether the identifier is active' })
  isActive: boolean;

  @ApiPropertyOptional({ description: 'ISO timestamp of verification', nullable: true })
  verifiedAt: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
