import type { PurchaseSummary } from '@/db/schema';
import type { PurchaseProgressDetailRow } from '../../repositories/purchases.repository';
import { type PurchaseProgressSegments, purchaseProgress } from './purchase-table-row.dto';

export class PurchaseProgressDto {
  itemCount: number;
  segments: PurchaseProgressSegments;
  summary: PurchaseSummary | null;

  // Shapes how far a purchase's items have got and where it stands as a whole
  static from(row: PurchaseProgressDetailRow): PurchaseProgressDto {
    const progress = purchaseProgress(row);
    const dto = new PurchaseProgressDto();
    dto.itemCount = progress.itemCount;
    dto.segments = progress.segments;
    dto.summary = row.summary;
    return dto;
  }
}
