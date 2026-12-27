import type { ValuationRunDto } from '@domain/stock-valuation/dto/entity/valuation-run.dto';
import type { ValuationRunItemDto } from '@domain/stock-valuation/dto/entity/valuation-run-item.dto';
import type { ValuationSettingsDto } from '@domain/stock-valuation/dto/entity/valuation-settings.dto';
import { CreateValuationRunDto } from '@domain/stock-valuation/dto/request/create-valuation-run.dto';
import { UpdateValuationSettingsDto } from '@domain/stock-valuation/dto/request/update-valuation-settings.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { LeStockValuationService } from './services/stock-valuation.service';

@Controller()
export class LeStockValuationController {
  private readonly logger = new Logger(LeStockValuationController.name);

  constructor(private readonly service: LeStockValuationService) {}

  // Values the stock one of the legal entity's sites holds now, by the method given
  @MessagePattern({ cmd: 'le.stockValuation.runs.create' })
  createRun(
    @Payload() dto: CreateValuationRunDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`le.stockValuation.runs.create — siteId: ${dto.siteId}, method: ${dto.method}`);
    return this.service.createRun(dto, headers);
  }

  // Saves how the legal entity values its stock
  @MessagePattern({ cmd: 'le.stockValuation.settings.update' })
  updateSettings(
    @Payload() dto: UpdateValuationSettingsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.stockValuation.settings.update — legalEntityId: ${headers.legalEntityId}`);
    return this.service.updateSettings(dto, headers);
  }

  // Returns one run
  @MessagePattern({ cmd: 'le.stockValuation.runs.findById' })
  findRun(@Payload() data: { id: string }): Promise<ValuationRunDto> {
    this.logger.log(`le.stockValuation.runs.findById — id: ${data.id}`);
    return this.service.findRun(data.id);
  }

  // Returns one page of the runs of the legal entity's sites
  @MessagePattern({ cmd: 'le.stockValuation.runs.table' })
  runsTable(@Payload() state: TableState): Promise<{ result: ValuationRunDto[]; count: number }> {
    this.logger.log('le.stockValuation.runs.table');
    return this.service.runsTable(state);
  }

  // Returns one page of what a run valued
  @MessagePattern({ cmd: 'le.stockValuation.runs.itemsTable' })
  runItemsTable(
    @Payload() data: { id: string; state: TableState },
  ): Promise<{ result: ValuationRunItemDto[]; count: number }> {
    this.logger.log(`le.stockValuation.runs.itemsTable — id: ${data.id}`);
    return this.service.runItemsTable(data.id, data.state);
  }

  // Returns how the legal entity values its stock
  @MessagePattern({ cmd: 'le.stockValuation.settings.find' })
  findSettings(@RpcNatsHeaders() headers: NatsHeaders): Promise<ValuationSettingsDto> {
    this.logger.log(`le.stockValuation.settings.find — legalEntityId: ${headers.legalEntityId}`);
    return this.service.findSettings(headers.legalEntityId);
  }
}
