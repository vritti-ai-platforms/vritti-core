import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsIn,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  IsUUID,
  MaxLength,
} from 'class-validator';

const TAX_REGISTRATION_SCHEMES = ['REGULAR', 'COMPOSITION', 'SEZ'] as const;
type TaxRegistrationSchemeValue = (typeof TAX_REGISTRATION_SCHEMES)[number];

export class UpdateCompanyRegistrationDto {
  @ApiPropertyOptional({
    description: 'Uppercase ISO 3166-1 alpha-2 country the registration is issued in',
    example: 'IN',
  })
  @IsOptional()
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;

  @ApiPropertyOptional({
    description:
      'Jurisdiction in that country; null makes the registration national, or places it in the region its number names',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  jurisdictionId?: string | null;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Registration number' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  registrationNumber?: string;

  @ApiPropertyOptional({
    description:
      'Tax registration type: a format code of the country (GSTIN, VAT, ABN, TRN, …), or OTHER for a number no format covers yet, kept as typed',
    example: 'GSTIN',
    maxLength: 30,
  })
  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  registrationType?: string;

  @ApiPropertyOptional({
    description: 'How the party is registered — regular, composition scheme or SEZ unit',
    enum: TAX_REGISTRATION_SCHEMES,
    default: 'REGULAR',
  })
  @IsOptional()
  @IsIn(TAX_REGISTRATION_SCHEMES)
  scheme?: TaxRegistrationSchemeValue;

  @ApiPropertyOptional({ description: 'Whether this is the primary registration' })
  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @ApiPropertyOptional({
    description:
      "Invoices under this registration must be registered in the tax authority's e-invoice system before they are valid",
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  eInvoicingRequired?: boolean;
}
