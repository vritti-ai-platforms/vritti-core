import Decimal from '@vritti/api-sdk/decimal';
import type { StockTransferProgressRow } from '../../repositories/stock-transfers.repository';

export class StockTransferProgressDto {
  requestedQty: number;
  issuedQty: number;
  inTransitQty: number;
  receivedQty: number;
  writtenOffQty: number;
  cancelledQty: number;

  // Shapes a transfer's summed quantities, in transit being what is issued and neither received nor written off
  static from(row: StockTransferProgressRow): StockTransferProgressDto {
    const dto = new StockTransferProgressDto();
    dto.requestedQty = row.requestedQty;
    dto.issuedQty = row.issuedQty;
    dto.inTransitQty = new Decimal(row.issuedQty).minus(row.receivedQty).minus(row.writtenOffQty).toNumber();
    dto.receivedQty = row.receivedQty;
    dto.writtenOffQty = row.writtenOffQty;
    dto.cancelledQty = row.cancelledQty;
    return dto;
  }
}
