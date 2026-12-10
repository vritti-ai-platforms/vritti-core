import type { SiteItemStatus } from '@/db/schema';
import type { ItemSiteSourcingRow } from '../../repositories/inventory-item-sites.repository';

export class ItemSiteSourcingRowDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  siteId: string;
  status: SiteItemStatus;
  supplierItemsRequired: boolean;
  siteSupplierItemsRequired: boolean;
  sourceCount: number;
  purchasingGroupId: string;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;

  // Shapes how a site sources an item: whether it buys it only from its source list, the purchasing group buying it and
  // how many usable entries its source list holds for it
  static from(row: ItemSiteSourcingRow): ItemSiteSourcingRowDto {
    const dto = new ItemSiteSourcingRowDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.siteId = row.siteId;
    dto.status = row.status;
    dto.supplierItemsRequired = row.supplierItemsRequired;
    dto.siteSupplierItemsRequired = row.siteSupplierItemsRequired;
    dto.sourceCount = row.sourceCount;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.purchasingGroupName = row.purchasingGroupName;
    dto.purchasingGroupCode = row.purchasingGroupCode;
    return dto;
  }
}
