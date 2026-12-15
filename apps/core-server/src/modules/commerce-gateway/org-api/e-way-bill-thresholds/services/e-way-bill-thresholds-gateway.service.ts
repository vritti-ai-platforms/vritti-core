import type { CreateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/create-e-way-bill-threshold.dto';
import type { UpdateEWayBillThresholdDto } from '@commerce/e-way-bill-thresholds/dto/request/update-e-way-bill-threshold.dto';
import type {
  CreatedEWayBillThresholdResponseDto,
  EWayBillThresholdDefaultResponseDto,
  EWayBillThresholdResponseDto,
} from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-response.dto';
import type { EWayBillThresholdTableResponseDto } from '@commerce/e-way-bill-thresholds/dto/response/e-way-bill-threshold-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

const TABLE_SLUG = 'commerce-org-e-way-bill-thresholds';

@Injectable()
export class EWayBillThresholdsGatewayService {
  private readonly logger = new Logger(EWayBillThresholdsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Sets a state's own e-way bill threshold
  create(dto: CreateEWayBillThresholdDto): Promise<CreateResponseDto<CreatedEWayBillThresholdResponseDto>> {
    this.logger.log(`org.eWayBillThresholds.create — jurisdictionId: ${dto.jurisdictionId}`);
    return this.nats.send('commerce', 'org.eWayBillThresholds.create', dto);
  }

  // Changes a state's threshold
  update(id: string, dto: UpdateEWayBillThresholdDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.eWayBillThresholds.update — id: ${id}`);
    return this.nats.send('commerce', 'org.eWayBillThresholds.update', { id, ...dto });
  }

  // Returns one page of the states with their own thresholds
  async findForTable(userId: string): Promise<EWayBillThresholdTableResponseDto> {
    this.logger.log('org.eWayBillThresholds.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, TABLE_SLUG);
    const { result, count } = await this.nats.send<{ result: EWayBillThresholdResponseDto[]; count: number }>(
      'commerce',
      'org.eWayBillThresholds.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the threshold a state without its own uses
  findDefault(): Promise<EWayBillThresholdDefaultResponseDto> {
    this.logger.log('org.eWayBillThresholds.findDefault');
    return this.nats.send('commerce', 'org.eWayBillThresholds.findDefault', {});
  }

  // Removes a state's own threshold, so the default applies there again
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.eWayBillThresholds.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.eWayBillThresholds.delete', { id });
  }
}
