import { ApiPropertyOptional } from '@nestjs/swagger';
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

export class UpdateCompanyDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Human-readable display name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  displayName?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Registered legal name; it can be changed but not cleared' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  legalName?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Primary email address' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Primary phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @ApiPropertyOptional({ type: CompanyAddressInputDto, description: 'Primary (registered) address' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CompanyAddressInputDto)
  address?: CompanyAddressInputDto;

  @Trim()
  @ApiPropertyOptional({ description: 'Company website URL' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website?: string | null;

  @ApiPropertyOptional({ description: 'Uppercase ISO 3166-1 alpha-2 country the party is based in', example: 'IN' })
  @ValidateIf((_, value) => value !== undefined)
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;
}
