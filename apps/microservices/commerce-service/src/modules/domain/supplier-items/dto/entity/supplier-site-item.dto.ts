import type { SupplierSourceListEntry } from '@/db/schema';
import type { SourceListTableRow } from '../../repositories/supplier-items.repository';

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

  // Maps a SupplierSourceListEntry entity to a SupplierSiteItemDto
  static from(entity: SupplierSourceListEntry): SupplierSiteItemDto {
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

export class SupplierSourceListRowDto extends SupplierSiteItemDto {
  inventoryItemName: string;
  uomSymbol: string;
  // In force at the entry's site: the site's own, else the purchasing org's for every site, else the organization default
  leadTimeDays: number;
  minOrderQuantity: number | null;
  supplierItemsRequired: boolean | null;
  siteSupplierItemsRequired: boolean;

  // A source list entry of one of the supplier's items, naming the item and its unit with the terms in force at its site
  static fromRow(row: SourceListTableRow): SupplierSourceListRowDto {
    const dto = Object.assign(new SupplierSourceListRowDto(), SupplierSiteItemDto.from(row));
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.leadTimeDays = row.leadTimeDays;
    dto.minOrderQuantity = row.minOrderQuantity;
    dto.supplierItemsRequired = row.supplierItemsRequired;
    dto.siteSupplierItemsRequired = row.siteSupplierItemsRequired;
    return dto;
  }
}
