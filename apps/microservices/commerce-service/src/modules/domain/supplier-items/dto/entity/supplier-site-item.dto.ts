import type { SupplierSiteItem } from '@/db/schema';

export class SupplierSiteItemDto {
  id: string;
  supplierItemId: string;
  legalEntityId: string;
  siteId: string;
  purchasingOrganizationId: string;
  inventoryItemId: string;
  isPreferred: boolean;
  isBlocked: boolean;
  validFrom: string | null;
  validTo: string | null;
  createdAt: string;
  updatedAt: string;

  // Maps a SupplierSiteItem entity to a SupplierSiteItemDto
  static from(entity: SupplierSiteItem): SupplierSiteItemDto {
    const dto = new SupplierSiteItemDto();
    dto.id = entity.id;
    dto.supplierItemId = entity.supplierItemId;
    dto.legalEntityId = entity.legalEntityId;
    dto.siteId = entity.siteId;
    dto.purchasingOrganizationId = entity.purchasingOrganizationId;
    dto.inventoryItemId = entity.inventoryItemId;
    dto.isPreferred = entity.isPreferred;
    dto.isBlocked = entity.isBlocked;
    dto.validFrom = entity.validFrom ?? null;
    dto.validTo = entity.validTo ?? null;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}
