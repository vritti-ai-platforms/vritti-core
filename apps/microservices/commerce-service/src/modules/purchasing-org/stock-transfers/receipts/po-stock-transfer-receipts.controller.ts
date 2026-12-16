import type { StockTransferReceiptRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-receipt-row.dto';
import { StockTransferReceiptsDomainService } from '@domain/stock-transfers/services/stock-transfer-receipts.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class PoStockTransferReceiptsController {
  private readonly logger = new Logger(PoStockTransferReceiptsController.name);

  constructor(private readonly receiptsService: StockTransferReceiptsDomainService) {}

  // Returns one page of a transfer's receipts and write-offs
  @MessagePattern({ cmd: 'po.stockTransfers.receipts.table' })
  table(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: StockTransferReceiptRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`po.stockTransfers.receipts.table — id: ${id}`);
    return this.receiptsService.findForTable(id, state);
  }
}
