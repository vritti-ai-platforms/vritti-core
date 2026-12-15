import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { type LocationRole, LocationRoleValues } from '@/db/schema';

export const MANUAL_LOCATION_ROLES = Object.values(LocationRoleValues).filter(
  (role) => role !== LocationRoleValues.TRANSIT,
);

export class CreateLocationDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;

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

  // The transit location is the system's own, made the first time stock is issued to the site
  @IsIn(MANUAL_LOCATION_ROLES)
  locationRole: LocationRole;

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
