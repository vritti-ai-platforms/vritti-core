import type { SupplierCounts } from '../../repositories/suppliers.repository';

export class SupplierCountsDto {
  itemCount: number;
  personCount: number;
  purchasingOrgCount: number;
  legalEntityCount: number;

  // Shapes how many items, party people, purchasing orgs and legal entities a supplier has, one per tab
  static from(row: SupplierCounts): SupplierCountsDto {
    const dto = new SupplierCountsDto();
    dto.itemCount = row.itemCount;
    dto.personCount = row.personCount;
    dto.purchasingOrgCount = row.purchasingOrgCount;
    dto.legalEntityCount = row.legalEntityCount;
    return dto;
  }
}
