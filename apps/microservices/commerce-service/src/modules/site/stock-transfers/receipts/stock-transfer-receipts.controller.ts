import type { StockTransferReceiptPlanLineDto } from '@domain/stock-transfers/dto/entity/stock-transfer-receipt-plan-line.dto';
import type { StockTransferReceiptRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-receipt-row.dto';
import { CreateStockTransferReceiptDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-receipt.dto';
import { CreateStockTransferWriteOffDto } from '@domain/stock-transfers/dto/request/create-stock-transfer-write-off.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { StockTransferReceiptsService } from './services/stock-transfer-receipts.service';

@Controller()
export class StockTransferReceiptsController {
  private readonly logger = new Logger(StockTransferReceiptsController.name);

  constructor(private readonly service: StockTransferReceiptsService) {}

  // Receives stock in transit into the site's storage locations
  @MessagePattern({ cmd: 'site.stockTransfers.receipts.create' })
  create(
    @Payload() dto: CreateStockTransferReceiptDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; receiptNumber: string }>> {
    this.logger.log(`site.stockTransfers.receipts.create — id: ${dto.id}, lines: ${dto.lines.length}`);
    return this.service.create(dto, headers, leCurrencyCode);
  }

  // Writes off stock in transit that won't arrive
  @MessagePattern({ cmd: 'site.stockTransfers.receipts.writeOff' })
  writeOff(
    @Payload() dto: CreateStockTransferWriteOffDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<CreateResponseDto<{ id: string; receiptNumber: string }>> {
    this.logger.log(`site.stockTransfers.receipts.writeOff — id: ${dto.id}, lines: ${dto.lines.length}`);
    return this.service.writeOff(dto, headers, leCurrencyCode);
  }

  // Returns one page of a transfer's receipts and write-offs
  @MessagePattern({ cmd: 'site.stockTransfers.receipts.table' })
  table(
    @Payload() data: { id: string } & TableState,
  ): Promise<{ result: StockTransferReceiptRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`site.stockTransfers.receipts.table — id: ${id}`);
    return this.service.findForTable(id, state);
  }

  // Returns every issue line still on its way
  @MessagePattern({ cmd: 'site.stockTransfers.receipts.findPlan' })
  findPlan(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<StockTransferReceiptPlanLineDto[]> {
    this.logger.log(`site.stockTransfers.receipts.findPlan — id: ${data.id}`);
    return this.service.findPlan(data.id, headers.siteId);
  }
}
