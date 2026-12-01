import type { SupplierQuotationCounts } from '../../repositories/supplier-quotations.repository';

export class SupplierQuotationCountsDto {
  itemCount: number;

  // Shapes how many lines a supplier quotation has
  static from(row: SupplierQuotationCounts): SupplierQuotationCountsDto {
    const dto = new SupplierQuotationCountsDto();
    dto.itemCount = row.itemCount;
    return dto;
  }
}
