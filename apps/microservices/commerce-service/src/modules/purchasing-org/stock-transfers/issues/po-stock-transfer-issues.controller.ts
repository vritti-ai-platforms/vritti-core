import type { StockTransferIssueRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-issue-row.dto';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class PoStockTransferIssuesController {
  private readonly logger = new Logger(PoStockTransferIssuesController.name);

  constructor(private readonly issuesService: StockTransferIssuesDomainService) {}

  // Returns one page of a transfer's issues
  @MessagePattern({ cmd: 'po.stockTransfers.issues.table' })
  table(@Payload() data: { id: string } & TableState): Promise<{ result: StockTransferIssueRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`po.stockTransfers.issues.table — id: ${id}`);
    return this.issuesService.findForTable(id, state);
  }
}
