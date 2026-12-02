import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsEmail,
  IsISO31661Alpha2,
  IsOptional,
  IsString,
  IsUppercase,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdatePersonDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  firstName?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string | null;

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

  @ValidateIf((_, value) => value !== undefined)
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
