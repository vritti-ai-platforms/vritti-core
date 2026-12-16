import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { SiteTypeValues } from '@/db/schema';

export class CreateSiteInternalDto {
  @ApiProperty({ description: 'Site name', example: 'Mysore Outlet' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Site code (unique per organization)', example: 'mysore' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    description: 'Site type',
    enum: ['OUTLET', 'WAREHOUSE', 'PRODUCTION'],
    example: 'OUTLET',
  })
  @IsEnum(SiteTypeValues)
  type: string;

  @ApiPropertyOptional({ description: 'Site group ID', example: 'uuid-here' })
  @IsOptional()
  @IsUUID('7')
  groupId?: string;

  @ApiPropertyOptional({ description: 'Site description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Site timezone', example: 'Asia/Kolkata' })
  @IsString()
  @IsNotEmpty()
  timezone: string;

  @ApiProperty({ description: 'Owning legal entity ID — the site currency derives from it', example: 'uuid-here' })
  @IsUUID('7')
  legalEntityId: string;

  @ApiPropertyOptional({
    description:
      "One of the legal entity's active tax registrations; required while the legal entity holds any, refused while it holds none",
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  registrationId?: string;

  @ApiProperty({ type: AddressDto, description: "Where the site is, in its legal entity's country" })
  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;

  @ApiPropertyOptional({
    description: 'Site metadata: its phone, latitude and longitude',
    example: { phone: '+919812345678' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Sort order in the org-structure graph (lower sorts first)', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
