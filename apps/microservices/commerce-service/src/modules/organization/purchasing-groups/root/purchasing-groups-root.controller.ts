import type { PurchasingGroupDto } from '@domain/purchasing-groups/dto/entity/purchasing-group.dto';
import { CreatePurchasingGroupDto } from '@domain/purchasing-groups/dto/request/create-purchasing-group.dto';
import { SetPurchasingGroupActiveDto } from '@domain/purchasing-groups/dto/request/set-purchasing-group-active.dto';
import { UpdatePurchasingGroupDto } from '@domain/purchasing-groups/dto/request/update-purchasing-group.dto';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PurchasingGroupsRootController {
  private readonly logger = new Logger(PurchasingGroupsRootController.name);

  constructor(private readonly service: PurchasingGroupsDomainService) {}

  // Creates a purchasing group
  @MessagePattern({ cmd: 'org.purchasingGroups.create' })
  create(@Payload() dto: CreatePurchasingGroupDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`purchasingGroups.create — code: ${dto.code}, name: ${dto.name}`);
    return this.service.create(dto);
  }

  // Updates a purchasing group's code, name or contact details
  @MessagePattern({ cmd: 'org.purchasingGroups.update' })
  update(@Payload() dto: UpdatePurchasingGroupDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`purchasingGroups.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  // Activates or deactivates a purchasing group
  @MessagePattern({ cmd: 'org.purchasingGroups.setActive' })
  setActive(@Payload() dto: SetPurchasingGroupActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`purchasingGroups.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  // Returns a purchasing group with what uses it
  @MessagePattern({ cmd: 'org.purchasingGroups.findById' })
  findById(@Payload() data: { id: string }): Promise<PurchasingGroupDto> {
    this.logger.log(`purchasingGroups.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns paginated purchasing groups for the data table
  @MessagePattern({ cmd: 'org.purchasingGroups.table' })
  table(@Payload() state: TableState): Promise<{ result: PurchasingGroupDto[]; count: number }> {
    this.logger.log('purchasingGroups.table');
    return this.service.findForTable(state);
  }

  // Deletes a purchasing group nothing uses yet
  @MessagePattern({ cmd: 'org.purchasingGroups.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`purchasingGroups.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
