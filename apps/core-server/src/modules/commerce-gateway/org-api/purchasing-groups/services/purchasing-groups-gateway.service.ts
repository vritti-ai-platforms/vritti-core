import type { CreatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/create-purchasing-group.dto';
import type { PurchasingGroupsSelectQueryDto } from '@commerce/purchasing-groups/dto/request/purchasing-groups-select-query.dto';
import type { UpdatePurchasingGroupDto } from '@commerce/purchasing-groups/dto/request/update-purchasing-group.dto';
import type { CreatedPurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/created-purchasing-group-response.dto';
import type { PurchasingGroupResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-response.dto';
import type { PurchasingGroupTableResponseDto } from '@commerce/purchasing-groups/dto/response/purchasing-group-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { SelectQueryResult } from '@vritti/api-sdk/select';

@Injectable()
export class PurchasingGroupsGatewayService {
  private readonly logger = new Logger(PurchasingGroupsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates a purchasing group
  create(dto: CreatePurchasingGroupDto): Promise<CreateResponseDto<CreatedPurchasingGroupResponseDto>> {
    this.logger.log(`org.purchasingGroups.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.purchasingGroups.create', dto);
  }

  // Updates a purchasing group's code, name or contact details
  update(id: string, dto: UpdatePurchasingGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.purchasingGroups.update — id: ${id}`);
    return this.nats.send('commerce', 'org.purchasingGroups.update', { id, ...dto });
  }

  // Activates or deactivates a purchasing group
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.purchasingGroups.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.purchasingGroups.setActive', { id, isActive });
  }

  // Finds a purchasing group by ID with what uses it
  findById(id: string): Promise<PurchasingGroupResponseDto> {
    this.logger.log(`org.purchasingGroups.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.purchasingGroups.findById', { id });
  }

  // Returns paginated, filtered and sorted purchasing groups for the data table
  async findForTable(userId: string): Promise<PurchasingGroupTableResponseDto> {
    this.logger.log('org.purchasingGroups.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-org-purchasing-groups',
    );
    const { result, count } = await this.nats.send<{ result: PurchasingGroupResponseDto[]; count: number }>(
      'commerce',
      'org.purchasingGroups.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns purchasing group options, only the active ones unless includeInactive asks for every group
  findForSelect(query: PurchasingGroupsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.purchasingGroups — includeInactive: ${query.includeInactive ?? false}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.purchasingGroups', query);
  }

  // Deletes a purchasing group nothing uses yet
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.purchasingGroups.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.purchasingGroups.delete', { id });
  }
}
