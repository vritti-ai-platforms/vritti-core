import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CompanyAddressInputDto } from './company-address-input.dto';

export class UpdateCompanyFieldsDto {
  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  displayName?: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  legalName?: string;

  @Trim()
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => CompanyAddressInputDto)
  address?: CompanyAddressInputDto;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;
}
