import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import type { LocationRole } from '@/db/schema';
import { MANUAL_LOCATION_ROLES } from './create-location.dto';

export class UpdateLocationDto {
  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code?: string;

  @IsOptional()
  @IsUUID('7')
  parentId?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  sortOrder?: number;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  area?: string | null;

  @IsOptional()
  @IsUUID('7')
  managerId?: string;

  @IsOptional()
  @IsIn(MANUAL_LOCATION_ROLES)
  locationRole?: LocationRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsUUID('7')
  storageTypeId?: string | null;

  @IsOptional()
  @IsBoolean()
  inheritStorageType?: boolean;
}
