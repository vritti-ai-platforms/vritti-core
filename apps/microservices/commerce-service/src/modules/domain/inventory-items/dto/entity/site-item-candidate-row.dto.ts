import type { InventoryItemType } from '@/db/schema';
import type { SiteItemCandidateRow } from '../../repositories/inventory-items.repository';

export class SiteItemCandidateRowDto {
  id: string;
  name: string;
  sku: string;
  type: InventoryItemType;
  categoryName: string;
  uomSymbol: string;
  uomAllowDecimal: boolean;

  // Maps an item the site does not carry yet, with its category and primary unit, to a DTO
  static from(row: SiteItemCandidateRow): SiteItemCandidateRowDto {
    const dto = new SiteItemCandidateRowDto();
    dto.id = row.id;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.type = row.type;
    dto.categoryName = row.categoryName;
    dto.uomSymbol = row.uomSymbol;
    dto.uomAllowDecimal = row.uomAllowDecimal;
    return dto;
  }
}
