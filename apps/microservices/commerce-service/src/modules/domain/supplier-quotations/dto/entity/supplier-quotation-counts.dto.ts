import type { SupplierQuotationCounts } from '../../repositories/supplier-quotations.repository';

export class SupplierQuotationCountsDto {
  itemCount: number;
  postingChangeCount: number;

  // Shapes how many lines a supplier quotation has and how many changes its posting made
  static from(row: SupplierQuotationCounts): SupplierQuotationCountsDto {
    return Object.assign(new SupplierQuotationCountsDto(), row);
  }
}
