import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateTaxRegistrationDto {
  @ApiProperty({ description: 'Uppercase ISO 3166-1 alpha-2 country the registration is issued in', example: 'IN' })
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @ApiPropertyOptional({
    description:
      'Jurisdiction in that country the registration is issued in. A number whose format names its region (a GSTIN its state) is placed there, so it may be omitted; omit it for a national registration',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  jurisdictionId?: string | null;

  @ApiProperty({ example: '36ABCDE1234F1Z5' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  registrationNumber: string;

  @ApiProperty({
    description:
      'Tax registration type: a format code of the country (GSTIN, VAT, ABN, TRN, …), or OTHER for a number no format covers yet, kept as typed',
    example: 'GSTIN',
    maxLength: 30,
  })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  registrationType: string;

  @ApiPropertyOptional({ description: 'At most one per legal entity; setting this clears the others' })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
