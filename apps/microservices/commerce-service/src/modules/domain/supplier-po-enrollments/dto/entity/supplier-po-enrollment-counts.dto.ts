import type { SupplierPoEnrollmentCounts } from '../../repositories/supplier-po-enrollments.repository';

export class SupplierPoEnrollmentCountsDto {
  itemCount: number;
  priceCount: number;
  sourcingRuleCount: number;
  quotationCount: number;

  // Shapes how many items, prices, sourcing rules and quotations a supplier has in the purchasing org, one per tab
  static from(row: SupplierPoEnrollmentCounts): SupplierPoEnrollmentCountsDto {
    const dto = new SupplierPoEnrollmentCountsDto();
    dto.itemCount = row.itemCount;
    dto.priceCount = row.priceCount;
    dto.sourcingRuleCount = row.sourcingRuleCount;
    dto.quotationCount = row.quotationCount;
    return dto;
  }
}
