import type { StockTransferStatus } from '@/db/schema';
import type { StockTransferTableRow } from '../../repositories/stock-transfers.repository';
import { StockTransferProgressDto } from './stock-transfer-progress.dto';

export class StockTransferRowDto {
  id: string;
  transferNumber: string;
  status: StockTransferStatus;
  supplier: { id: string; name: string };
  supplyingSiteId: string;
  receivingSiteId: string;
  purchasingOrganizationId: string;
  itemCount: number;
  requestedAt: Date | null;
  progress: StockTransferProgressDto;
  createdAt: Date;

  // Shapes one transfer for the table; the gateway names its two sites
  static from(row: StockTransferTableRow): StockTransferRowDto {
    const dto = new StockTransferRowDto();
    dto.id = row.id;
    dto.transferNumber = row.transferNumber;
    dto.status = row.status;
    dto.supplier = { id: row.supplierId, name: row.supplierName };
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.receivingSiteId = row.siteId;
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.itemCount = row.itemCount;
    dto.requestedAt = row.requestedAt;
    dto.progress = StockTransferProgressDto.from(row.progress);
    dto.createdAt = row.createdAt;
    return dto;
  }
}
