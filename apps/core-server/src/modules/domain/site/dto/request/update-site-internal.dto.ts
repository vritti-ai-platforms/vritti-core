import { ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { SiteTypeValues } from '@/db/schema';

export class UpdateSiteInternalDto {
  @ApiPropertyOptional({ example: 'Mysore Outlet' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: 'mysore' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    enum: ['OUTLET', 'WAREHOUSE', 'PRODUCTION'],
  })
  @IsOptional()
  @IsEnum(SiteTypeValues)
  type?: string;

  @ApiPropertyOptional({
    description: 'Site group ID; null detaches the site from its group',
    example: 'uuid-here',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((o) => o.groupId !== null)
  @IsUUID('7')
  groupId?: string | null;

  @ApiPropertyOptional({ description: 'Site description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  timezone?: string;

  @ApiPropertyOptional({ description: 'Owning legal entity ID — can change but never clear', example: 'uuid-here' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('7')
  legalEntityId?: string;

  @ApiPropertyOptional({
    description: "Tax registration ID (must belong to the site's legal entity)",
    example: 'uuid-here',
  })
  @IsOptional()
  @IsUUID('7')
  registrationId?: string;

  @ApiPropertyOptional({ type: AddressDto, description: "Where the site is, in its legal entity's country" })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  address?: AddressDto;

  @ApiPropertyOptional({
    description: 'Site metadata: its phone, latitude and longitude',
    example: { phone: '+919812345678' },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Sort order in the org-structure graph (lower sorts first)', example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
