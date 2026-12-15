import type {
  EWayBillThresholdDefaultDto,
  EWayBillThresholdDto,
} from '@domain/e-way-bill-thresholds/dto/entity/e-way-bill-threshold.dto';
import { CreateEWayBillThresholdDto } from '@domain/e-way-bill-thresholds/dto/request/create-e-way-bill-threshold.dto';
import { UpdateEWayBillThresholdDto } from '@domain/e-way-bill-thresholds/dto/request/update-e-way-bill-threshold.dto';
import { EWayBillThresholdsDomainService } from '@domain/e-way-bill-thresholds/services/e-way-bill-thresholds.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class EWayBillThresholdsRootController {
  private readonly logger = new Logger(EWayBillThresholdsRootController.name);

  constructor(private readonly service: EWayBillThresholdsDomainService) {}

  // Sets a state's own e-way bill threshold
  @MessagePattern({ cmd: 'org.eWayBillThresholds.create' })
  create(@Payload() dto: CreateEWayBillThresholdDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.eWayBillThresholds.create — jurisdiction: ${dto.jurisdictionId}`);
    return this.service.create(dto);
  }

  // Changes a state's threshold
  @MessagePattern({ cmd: 'org.eWayBillThresholds.update' })
  update(@Payload() dto: UpdateEWayBillThresholdDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.eWayBillThresholds.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of the states with their own thresholds
  @MessagePattern({ cmd: 'org.eWayBillThresholds.table' })
  table(@Payload() state: TableState): Promise<{ result: EWayBillThresholdDto[]; count: number }> {
    this.logger.log('org.eWayBillThresholds.table');
    return this.service.findForTable(state);
  }

  // Returns the threshold a state without its own uses
  @MessagePattern({ cmd: 'org.eWayBillThresholds.findDefault' })
  findDefault(): EWayBillThresholdDefaultDto {
    this.logger.log('org.eWayBillThresholds.findDefault');
    return this.service.findDefault();
  }

  // Removes a state's own threshold
  @MessagePattern({ cmd: 'org.eWayBillThresholds.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.eWayBillThresholds.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
