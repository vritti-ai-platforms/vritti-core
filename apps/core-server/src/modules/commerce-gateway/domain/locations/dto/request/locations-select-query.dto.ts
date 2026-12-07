import { LocationRoleValues } from '@commerce/locations/constants/location-role.constants';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';

const LOCATION_ROLE_VALUES = Object.values(LocationRoleValues);
const LOCATION_ROLES_CSV_REGEX = new RegExp(
  `^(${LOCATION_ROLE_VALUES.join('|')})(,(${LOCATION_ROLE_VALUES.join('|')}))*$`,
);

export class LocationsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: 'Comma-separated location roles to filter options by',
    example: 'STORAGE,RESERVED_STORAGE',
  })
  @IsOptional()
  @IsString()
  @Matches(LOCATION_ROLES_CSV_REGEX, {
    message: `locationRoles must be a comma-separated subset of: ${LOCATION_ROLE_VALUES.join(', ')}`,
  })
  locationRoles?: string;

  @ApiPropertyOptional({
    description: 'Optional inventory item context (passed through; reserved for future per-item filtering).',
    example: 'b3f9a8c4-1234-4567-89ab-cdef01234567',
  })
  @IsOptional()
  @IsUUID('7')
  inventoryItemId?: string;

  @ApiPropertyOptional({
    description: 'Hide locations already used by lines on this goods receipt item (scoped by goodsReceiptLotId).',
    example: 'b3f9a8c4-1234-4567-89ab-cdef01234567',
  })
  @IsOptional()
  @IsUUID('7')
  excludeUsedOnGoodsReceiptItemId?: string;

  @ApiPropertyOptional({
    description: 'Lot scope for excludeUsedOnGoodsReceiptItemId; omit for non-lot-tracked items.',
    example: 'b3f9a8c4-1234-4567-89ab-cdef01234567',
  })
  @IsOptional()
  @IsUUID('7')
  goodsReceiptLotId?: string;

  @ApiPropertyOptional({
    description:
      "Only the locations of this one of the workspace's sites (the legal entity's, or those the purchasing organization buys for)",
  })
  @IsOptional()
  @IsUUID('7')
  @IsWorkspaceSite()
  atSiteId?: string;
}
