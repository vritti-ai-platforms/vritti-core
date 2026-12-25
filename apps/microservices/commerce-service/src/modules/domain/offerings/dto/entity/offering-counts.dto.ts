import type { OfferingCounts } from '../../repositories/offerings.repository';

export class OfferingCountsDto {
  variantOptionCount: number;
  variantCount: number;

  // Shapes how many variant options and variants an offering has, one per tab
  static from(row: OfferingCounts): OfferingCountsDto {
    const dto = new OfferingCountsDto();
    dto.variantOptionCount = row.variantOptionCount;
    dto.variantCount = row.variantCount;
    return dto;
  }
}
