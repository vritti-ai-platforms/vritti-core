import type { StockTransferDto } from '@domain/stock-transfers/dto/entity/stock-transfer.dto';
import type { StockTransferActionsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-actions.dto';
import type { StockTransferCountsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-counts.dto';
import type { StockTransferRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-row.dto';
import { CancelStockTransferDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer.dto';
import { ChangeStockTransferNotesDto } from '@domain/stock-transfers/dto/request/change-stock-transfer-notes.dto';
import { CreateStockTransferDto } from '@domain/stock-transfers/dto/request/create-stock-transfer.dto';
import { RequestStockTransferDto } from '@domain/stock-transfers/dto/request/request-stock-transfer.dto';
import type { StockTransferView } from '@domain/stock-transfers/dto/request/stock-transfers-table-query.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { StockTransfersRootService } from './services/stock-transfers-root.service';

@Controller()
export class StockTransfersRootController {
  private readonly logger = new Logger(StockTransfersRootController.name);

  constructor(private readonly service: StockTransfersRootService) {}

  // Raises a draft transfer at the site from another site of its legal entity
  @MessagePattern({ cmd: 'site.stockTransfers.create' })
  create(
    @Payload() dto: CreateStockTransferDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string; transferNumber: string }>> {
    this.logger.log(`site.stockTransfers.create — supplier: ${dto.supplierId}`);
    return this.service.create(dto, headers);
  }

  // Changes a draft transfer's notes
  @MessagePattern({ cmd: 'site.stockTransfers.changeNotes' })
  changeNotes(
    @Payload() dto: ChangeStockTransferNotesDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.changeNotes — id: ${dto.id}`);
    return this.service.changeNotes(dto, headers.siteId);
  }

  // Requests a draft transfer from its supplying site
  @MessagePattern({ cmd: 'site.stockTransfers.request' })
  request(
    @Payload() dto: RequestStockTransferDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.request — id: ${dto.id}`);
    return this.service.request(dto, headers);
  }

  // Cancels a whole transfer nothing of which is issued, with a reason
  @MessagePattern({ cmd: 'site.stockTransfers.cancel' })
  cancel(@Payload() dto: CancelStockTransferDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.cancel — id: ${dto.id}`);
    return this.service.cancel(dto, headers);
  }

  // Returns one transfer either of its sites sees
  @MessagePattern({ cmd: 'site.stockTransfers.findById' })
  findById(@Payload() data: { id: string }): Promise<StockTransferDto> {
    this.logger.log(`site.stockTransfers.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the transfers to the site, or of those it supplies
  @MessagePattern({ cmd: 'site.stockTransfers.table' })
  table(
    @Payload() data: { view: StockTransferView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`site.stockTransfers.table — view: ${view}`);
    return this.service.findForTable(headers.siteId, view, state);
  }

  // Returns how many items, issues and receipts a transfer has
  @MessagePattern({ cmd: 'site.stockTransfers.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<StockTransferCountsDto> {
    this.logger.log(`site.stockTransfers.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Returns what the site may do with a transfer and why the rest is blocked
  @MessagePattern({ cmd: 'site.stockTransfers.findActions' })
  findActions(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<StockTransferActionsDto> {
    this.logger.log(`site.stockTransfers.findActions — id: ${data.id}`);
    return this.service.findActions(data.id, headers.siteId);
  }

  // Deletes a draft transfer
  @MessagePattern({ cmd: 'site.stockTransfers.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.delete — id: ${data.id}`);
    return this.service.delete(data.id, headers.siteId);
  }
}
