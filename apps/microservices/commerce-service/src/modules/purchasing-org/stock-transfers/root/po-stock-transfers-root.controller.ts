import type { StockTransferDto } from '@domain/stock-transfers/dto/entity/stock-transfer.dto';
import type { StockTransferActionsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-actions.dto';
import type { StockTransferCountsDto } from '@domain/stock-transfers/dto/entity/stock-transfer-counts.dto';
import type { StockTransferRowDto } from '@domain/stock-transfers/dto/entity/stock-transfer-row.dto';
import { CancelStockTransferDto } from '@domain/stock-transfers/dto/request/cancel-stock-transfer.dto';
import { RequestStockTransferDto } from '@domain/stock-transfers/dto/request/request-stock-transfer.dto';
import { purchasingOrgWorkspaceOf } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import {
  PoStockTransfersRootService,
  type PurchasingOrgTransferContext,
} from './services/po-stock-transfers-root.service';

@Controller()
export class PoStockTransfersRootController {
  private readonly logger = new Logger(PoStockTransfersRootController.name);

  constructor(private readonly service: PoStockTransfersRootService) {}

  // Requests one of the purchasing organization's draft transfers from its supplying site
  @MessagePattern({ cmd: 'po.stockTransfers.request' })
  request(
    @Payload() dto: RequestStockTransferDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.stockTransfers.request — id: ${dto.id}`);
    return this.service.request(dto, PoStockTransfersRootController.contextOf(headers));
  }

  // Cancels one of the purchasing organization's transfers nothing of which is issued, with a reason
  @MessagePattern({ cmd: 'po.stockTransfers.cancel' })
  cancel(@Payload() dto: CancelStockTransferDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`po.stockTransfers.cancel — id: ${dto.id}`);
    return this.service.cancel(dto, PoStockTransfersRootController.contextOf(headers));
  }

  // Returns one transfer the purchasing organization sees
  @MessagePattern({ cmd: 'po.stockTransfers.findById' })
  findById(@Payload() data: { id: string }): Promise<StockTransferDto> {
    this.logger.log(`po.stockTransfers.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the purchasing organization's transfers in the caller's purchasing groups
  @MessagePattern({ cmd: 'po.stockTransfers.table' })
  table(
    @Payload() state: TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: StockTransferRowDto[]; count: number }> {
    this.logger.log('po.stockTransfers.table');
    return this.service.findForTable(PoStockTransfersRootController.contextOf(headers), state);
  }

  // Returns how many items, issues and receipts a transfer has
  @MessagePattern({ cmd: 'po.stockTransfers.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<StockTransferCountsDto> {
    this.logger.log(`po.stockTransfers.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  // Returns what the purchasing organization may do with a transfer and why the rest is blocked
  @MessagePattern({ cmd: 'po.stockTransfers.findActions' })
  findActions(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<StockTransferActionsDto> {
    this.logger.log(`po.stockTransfers.findActions — id: ${data.id}`);
    return this.service.findActions(data.id, PoStockTransfersRootController.contextOf(headers));
  }

  // Reads the caller's purchasing organization, purchasing groups and user from the request headers
  private static contextOf(headers: NatsHeaders): PurchasingOrgTransferContext {
    return {
      purchasingOrganizationId: purchasingOrgWorkspaceOf(headers).purchasingOrgId,
      purchasingGroupIds: headers.purchasingGroupIds || undefined,
      userId: headers.userId,
    };
  }
}
