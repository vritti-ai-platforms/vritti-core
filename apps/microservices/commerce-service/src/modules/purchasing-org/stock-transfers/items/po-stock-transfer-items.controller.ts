import type { StockTransferItemRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-item-row.dto';
import { StockTransferItemsDomainService } from '@domain/stock-transfers/services/stock-transfer-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class PoStockTransferItemsController {
  private readonly logger = new Logger(PoStockTransferItemsController.name);

  constructor(private readonly itemsService: StockTransferItemsDomainService) {}

  // Returns one page of a transfer's items with how far each has got
  @MessagePattern({ cmd: 'po.stockTransfers.items.table' })
  table(@Payload() data: { id: string } & TableState): Promise<{ result: StockTransferItemRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`po.stockTransfers.items.table — id: ${id}`);
    return this.itemsService.findForTable(id, state);
  }
}
