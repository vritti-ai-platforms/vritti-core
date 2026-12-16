import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AddCompanyIdentifierDto {
  @ApiProperty({
    description:
      'Identifier type: a format code that identifies the party in its country (PAN, AADHAAR, EIN, LEI, …), or PASSPORT, DRIVING_LICENSE, NATIONAL_ID or OTHER, kept as typed',
    example: 'PAN',
    maxLength: 30,
  })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  idType: string;

  @Trim({ nullify: false })
  @ApiProperty({
    description: 'Identifier value; stored without separators, upper-cased, when its type has a format',
    example: 'AAAAA0000A',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idValue: string;

  @ApiPropertyOptional({ description: 'Whether this is the primary identifier' })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
