import type { SupplierBillingCounts } from '../../repositories/supplier-billing.repository';

export class SupplierBillingCountsDto {
  lineCount: number;
  holdCount: number;

  // Shapes how many lines and holds a supplier invoice has, one per tab
  static from(row: SupplierBillingCounts): SupplierBillingCountsDto {
    const dto = new SupplierBillingCountsDto();
    dto.lineCount = row.lineCount;
    dto.holdCount = row.holdCount;
    return dto;
  }
}
