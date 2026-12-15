import type { StockTransferItemRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-item-row.dto';
import { AddStockTransferItemDto } from '@domain/stock-transfers/dto/request/add-stock-transfer-item.dto';
import { CancelStockTransferItemDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer-item.dto';
import { StockTransferItemRefDto } from '@domain/stock-transfers/dto/request/stock-transfer-item-ref.dto';
import { UpdateStockTransferItemDto } from '@domain/stock-transfers/dto/request/update-stock-transfer-item.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { StockTransferItemsService } from './services/stock-transfer-items.service';

@Controller()
export class StockTransferItemsController {
  private readonly logger = new Logger(StockTransferItemsController.name);

  constructor(private readonly service: StockTransferItemsService) {}

  // Adds an item to a draft transfer
  @MessagePattern({ cmd: 'site.stockTransfers.items.add' })
  add(
    @Payload() dto: AddStockTransferItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`site.stockTransfers.items.add — id: ${dto.id}, item: ${dto.inventoryItemId}`);
    return this.service.add(dto, headers.siteId);
  }

  // Changes a draft transfer item's unit, quantity or needed-by date
  @MessagePattern({ cmd: 'site.stockTransfers.items.update' })
  update(
    @Payload() dto: UpdateStockTransferItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.update — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.update(dto, headers.siteId);
  }

  // Cancels what is left to issue of a requested transfer's item
  @MessagePattern({ cmd: 'site.stockTransfers.items.cancel' })
  cancel(
    @Payload() dto: CancelStockTransferItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.cancel — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.cancel(dto, headers);
  }

  // Returns one page of the transfer's items
  @MessagePattern({ cmd: 'site.stockTransfers.items.table' })
  table(@Payload() data: { id: string } & TableState): Promise<{ result: StockTransferItemRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`site.stockTransfers.items.table — id: ${id}`);
    return this.service.findForTable(id, state);
  }

  // Removes an item from a draft transfer
  @MessagePattern({ cmd: 'site.stockTransfers.items.delete' })
  delete(@Payload() dto: StockTransferItemRefDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.stockTransfers.items.delete — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.delete(dto, headers.siteId);
  }
}
