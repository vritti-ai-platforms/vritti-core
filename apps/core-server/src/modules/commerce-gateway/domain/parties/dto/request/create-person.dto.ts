import {
  PARTY_IDENTIFIER_TYPES,
  type PartyIdentifierTypeValue,
} from '@commerce/party-identifiers/dto/request/add-person-identifier.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PersonAddressInputDto } from './person-address-input.dto';

export class CreatePersonDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'First name', example: 'John' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  firstName: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Last name', example: 'Smith' })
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

  @ApiProperty({ description: 'Uppercase ISO 3166-1 alpha-2 country the party is based in', example: 'IN' })
  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @ApiPropertyOptional({ description: 'Initial identifier type', enum: PARTY_IDENTIFIER_TYPES })
  @IsOptional()
  @IsEnum(PARTY_IDENTIFIER_TYPES)
  identifierType?: PartyIdentifierTypeValue;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Initial identifier value' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  identifierValue?: string;

  @ApiProperty({ description: 'Whether the person is selectable' })
  @IsBoolean()
  isActive: boolean;

  @ApiPropertyOptional({ type: PersonAddressInputDto, description: 'Optional initial address' })
  @IsOptional()
  @ValidateNested()
  @Type(() => PersonAddressInputDto)
  address?: PersonAddressInputDto;
}
