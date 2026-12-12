import type { PackageMaterialCandidateRow } from '../../repositories/inventory-items.repository';

export class PackageMaterialCandidateRowDto {
  inventoryItemId: string;
  name: string;
  sku: string | null;
  uomSymbol: string | null;
  allowDecimal: boolean;
  freeStock: number;
  inPackage: number;

  // Maps a packaging item with its free stock at the site and what the package holds of it to a DTO
  static from(row: PackageMaterialCandidateRow): PackageMaterialCandidateRowDto {
    const dto = new PackageMaterialCandidateRowDto();
    dto.inventoryItemId = row.inventoryItemId;
    dto.name = row.name;
    dto.sku = row.sku;
    dto.uomSymbol = row.uomSymbol;
    dto.allowDecimal = row.allowDecimal ?? false;
    dto.freeStock = row.freeStock;
    dto.inPackage = row.inPackage;
    return dto;
  }
}
