import Decimal from '@vritti/api-sdk/decimal';
import type { PurchaseItemSource } from '@/db/schema';
import type { PurchaseItemRow } from '../../repositories/purchase-items.repository';

export class PurchaseItemDto {
  id: string;
  inventoryItemId: string;
  siteId: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  inventoryItemName: string;
  inventoryItemCode: string;
  primaryUomSymbol: string;
  primaryQty: number;
  allocatedPrimaryQty: number;
  // What its released allocations cover; releasedAt is set once they cover it all and none is left to release
  releasedPrimaryQty: number;
  source: PurchaseItemSource;
  sourceId: string | null;
  neededBy: string | null;
  defaultOrderDate: string | null;
  notes: string | null;
  releasedAt: string | null;
  releasedBy: string | null;

  static from(row: PurchaseItemRow): PurchaseItemDto {
    const dto = new PurchaseItemDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.siteId = row.siteId;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.isCallersGroup = row.isCallersGroup;
    dto.inventoryItemName = row.inventoryItemName;
    dto.inventoryItemCode = row.inventoryItemCode;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.primaryQty = row.primaryQty;
    dto.allocatedPrimaryQty = new Decimal(row.allocatedPrimaryQty).toNumber();
    dto.releasedPrimaryQty = row.releasedPrimaryQty;
    dto.source = row.source;
    dto.sourceId = row.sourceId;
    dto.neededBy = row.neededBy;
    dto.defaultOrderDate = row.defaultOrderDate;
    dto.notes = row.notes;
    dto.releasedAt = row.releasedAt?.toISOString() ?? null;
    dto.releasedBy = row.releasedBy;
    return dto;
  }
}
