import { type LotSizeDto, lotSizeOf } from '@domain/uom-conversions/dto/entity/lot-size.dto';
import type { DisplayUnitRatios } from '@/db/schema';
import type { StockAdjustmentLotDetailRow } from '../../repositories/stock-adjustment-lots.repository';

export class StockAdjustmentLotDetailDto {
  id: string;
  stockAdjustmentId: string;
  lotNumber: string;
  manufacturingDate: string | null;
  expiryDate: string | null;
  resolvedLotId: string | null;
  linesCount: number;
  totalQuantity: number;
  // What the batch was measured at, none for an item whose sizes are all fixed
  size: LotSizeDto | null;
  createdAt: string;
  displayUnitRatios: DisplayUnitRatios;

  static from(row: StockAdjustmentLotDetailRow): StockAdjustmentLotDetailDto {
    const dto = new StockAdjustmentLotDetailDto();
    dto.id = row.id;
    dto.stockAdjustmentId = row.stockAdjustmentId;
    dto.lotNumber = row.lotNumber;
    dto.manufacturingDate = row.manufacturingDate ?? null;
    dto.expiryDate = row.expiryDate ?? null;
    dto.resolvedLotId = row.resolvedLotId ?? null;
    dto.linesCount = row.linesCount;
    dto.totalQuantity = row.totalQuantity;
    dto.size = lotSizeOf(row);
    dto.createdAt = row.createdAt.toISOString();
    dto.displayUnitRatios = row.displayUnitRatios;
    return dto;
  }
}
