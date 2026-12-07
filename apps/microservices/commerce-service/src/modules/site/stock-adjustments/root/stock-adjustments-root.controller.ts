import type { StockAdjustmentCountsDto } from '@domain/stock-adjustments/dto/entity/stock-adjustment-counts.dto';
import { CreateStockAdjustmentDto } from '@domain/stock-adjustments/dto/request/create-stock-adjustment.dto';
import { UpdateStockAdjustmentDto } from '@domain/stock-adjustments/dto/request/update-stock-adjustment.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import type { StockAdjustmentWithDisplayDto } from './dto/entity/stock-adjustment-with-display.dto';
import { StockAdjustmentsService } from './services/stock-adjustments-root.service';

@Controller()
export class StockAdjustmentsRootController {
  private readonly logger = new Logger(StockAdjustmentsRootController.name);

  constructor(private readonly service: StockAdjustmentsService) {}

  @MessagePattern({ cmd: 'site.stockAdjustments.create' })
  create(@Payload() dto: CreateStockAdjustmentDto): Promise<CreateResponseDto<StockAdjustmentWithDisplayDto>> {
    this.logger.log(`stockAdjustments.create — item: ${dto.inventoryItemId}, type: ${dto.type}`);
    return this.service.create({
      inventoryItemId: dto.inventoryItemId,
      type: dto.type,
      reason: dto.reason,
      unitCost: dto.unitCost !== undefined ? BigInt(dto.unitCost) : undefined,
    });
  }

  @MessagePattern({ cmd: 'site.stockAdjustments.update' })
  update(
    @Payload() dto: UpdateStockAdjustmentDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<StockAdjustmentWithDisplayDto> {
    this.logger.log(`stockAdjustments.update — id: ${dto.id}`);
    return this.service.update(
      dto.id,
      {
        reason: dto.reason ?? undefined,
        unitCost: dto.unitCost !== undefined ? BigInt(dto.unitCost) : undefined,
      },
      leCurrencyCode,
    );
  }

  @MessagePattern({ cmd: 'site.stockAdjustments.publish' })
  publish(
    @Payload() data: { id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<StockAdjustmentWithDisplayDto> {
    this.logger.log(`stockAdjustments.publish — id: ${data.id}, site currency: ${leCurrencyCode}`);
    return this.service.publish(data.id, leCurrencyCode);
  }

  @MessagePattern({ cmd: 'site.stockAdjustments.findById' })
  findById(
    @Payload() data: { id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<StockAdjustmentWithDisplayDto> {
    this.logger.log(`stockAdjustments.findById — id: ${data.id}`);
    return this.service.findById(data.id, leCurrencyCode);
  }

  @MessagePattern({ cmd: 'site.stockAdjustments.table' })
  table(
    @Payload() state: TableState,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<{ result: StockAdjustmentWithDisplayDto[]; count: number }> {
    this.logger.log('stockAdjustments.table');
    return this.service.table(state, leCurrencyCode);
  }

  // Counts an adjustment's lines and draft lots, for its Breakdown tab
  @MessagePattern({ cmd: 'site.stockAdjustments.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<StockAdjustmentCountsDto> {
    this.logger.log(`stockAdjustments.findCounts — id: ${data.id}`);
    return this.service.findCounts(data.id);
  }

  @MessagePattern({ cmd: 'site.stockAdjustments.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`stockAdjustments.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
