import type { SiteItemStatus } from '@/db/schema';
import type { ItemSiteSourcingRow } from '../../repositories/inventory-item-sites.repository';

export class ItemSiteSourcingRowDto {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  siteId: string;
  status: SiteItemStatus;
  sourcingRulesRequired: boolean;
  siteSourcingRulesRequired: boolean;
  sourceCount: number;
  purchasingGroupId: string;
  purchasingGroupName: string | null;
  purchasingGroupCode: string | null;

  // Shapes how a site sources an item: whether it needs sourcing rules, its purchasing group and its usable rules
  static from(row: ItemSiteSourcingRow): ItemSiteSourcingRowDto {
    const dto = new ItemSiteSourcingRowDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.inventoryItemName = row.inventoryItemName;
    dto.uomSymbol = row.uomSymbol;
    dto.siteId = row.siteId;
    dto.status = row.status;
    dto.sourcingRulesRequired = row.sourcingRulesRequired;
    dto.siteSourcingRulesRequired = row.siteSourcingRulesRequired;
    dto.sourceCount = row.sourceCount;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.purchasingGroupName = row.purchasingGroupName;
    dto.purchasingGroupCode = row.purchasingGroupCode;
    return dto;
  }
}
