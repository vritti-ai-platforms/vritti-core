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
import { type TaxRegistrationScheme, taxRegistrationSchemeEnum } from '@/db/schema';

export class UpdateCompanyRegistrationDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;

  @IsOptional()
  @IsUUID('7')
  jurisdictionId?: string | null;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  registrationNumber?: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  registrationType?: string;

  @IsOptional()
  @IsIn(taxRegistrationSchemeEnum.enumValues)
  scheme?: TaxRegistrationScheme;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  // The tax authority must register its invoices in its e-invoice system before they are valid
  @IsOptional()
  @IsBoolean()
  eInvoicingRequired?: boolean;
}
