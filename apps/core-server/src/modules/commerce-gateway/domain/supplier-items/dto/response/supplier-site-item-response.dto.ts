import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SupplierSiteItemResponseDto {
  @ApiProperty({ description: 'Supplier site item ID' })
  id: string;

  @ApiProperty({ description: 'Supplier item ID' })
  supplierItemId: string;

  @ApiProperty({ description: 'Legal entity that owns the row' })
  legalEntityId: string;

  @ApiProperty({ description: 'Site that carries the item' })
  siteId: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Whether this is the preferred (fixed) source for the item at the site' })
  isPreferred: boolean;

  @ApiProperty({ description: 'Site name (gateway-enriched, not sortable)' })
  siteName: string;

  @ApiProperty({ description: 'Site code (gateway-enriched, not sortable)' })
  siteCode: string;

  @ApiProperty({ description: 'Purchasing organization whose source list the entry belongs to' })
  purchasingOrganizationId: string;

  @ApiProperty({ description: 'Whether buying the item from this supplier at the site is blocked' })
  isBlocked: boolean;

  @ApiPropertyOptional({ description: 'First day the source is valid (ISO date)', type: String, nullable: true })
  validFrom: string | null;

  @ApiPropertyOptional({ description: 'Last day the source is valid (ISO date)', type: String, nullable: true })
  validTo: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
