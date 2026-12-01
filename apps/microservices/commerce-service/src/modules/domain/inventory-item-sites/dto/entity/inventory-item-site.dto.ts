import type { InventoryItemSite, PurchasingGroupNames, ReplenishmentMethod, SiteItemStatus } from '@/db/schema';

export class InventoryItemSiteDto {
  id: string;
  siteId: string;
  status: SiteItemStatus;
  blockedReason: string | null;
  blockedAt: string | null;
  replenishment: ReplenishmentMethod;
  safetyStock: number | null;
  reorderPoint: number | null;
  maxStock: number | null;
  supplierItemsRequired: boolean;
  purchasingGroupId: string | null;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;

  // Shapes how a site carries an item: whether its purchasing is blocked, how it is replenished, its levels and the
  // purchasing group buying it
  static from(entity: InventoryItemSite & Partial<PurchasingGroupNames>): InventoryItemSiteDto {
    const dto = new InventoryItemSiteDto();
    dto.id = entity.id;
    dto.siteId = entity.siteId;
    dto.status = entity.status;
    dto.blockedReason = entity.blockedReason;
    dto.blockedAt = entity.blockedAt?.toISOString() ?? null;
    dto.replenishment = entity.replenishment;
    dto.safetyStock = entity.safetyStock;
    dto.reorderPoint = entity.reorderPoint;
    dto.maxStock = entity.maxStock;
    dto.supplierItemsRequired = entity.supplierItemsRequired;
    dto.purchasingGroupId = entity.purchasingGroupId;
    dto.purchasingGroupName = entity.purchasingGroupName ?? null;
    dto.purchasingGroupCode = entity.purchasingGroupCode ?? null;
    return dto;
  }
}
