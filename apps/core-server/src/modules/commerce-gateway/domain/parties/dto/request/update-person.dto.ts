import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsEmail,
  IsISO31661Alpha2,
  IsOptional,
  IsString,
  IsUppercase,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class UpdatePersonDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'First name' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  firstName?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Last name' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string | null;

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

  @ApiPropertyOptional({ description: 'Uppercase ISO 3166-1 alpha-2 country the party is based in', example: 'IN' })
  @ValidateIf((_, value) => value !== undefined)
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode?: string;

  @ApiPropertyOptional({ description: 'Whether the person is selectable' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
