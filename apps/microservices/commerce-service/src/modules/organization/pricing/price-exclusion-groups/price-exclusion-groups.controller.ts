import type { PriceExclusionGroupDto } from '@domain/price-exclusion-groups/dto/entity/price-exclusion-group.dto';
import { CreatePriceExclusionGroupDto } from '@domain/price-exclusion-groups/dto/request/create-price-exclusion-group.dto';
import { UpdatePriceExclusionGroupDto } from '@domain/price-exclusion-groups/dto/request/update-price-exclusion-group.dto';
import { PriceExclusionGroupsDomainService } from '@domain/price-exclusion-groups/services/price-exclusion-groups.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PriceExclusionGroupsController {
  private readonly logger = new Logger(PriceExclusionGroupsController.name);

  constructor(private readonly service: PriceExclusionGroupsDomainService) {}

  @MessagePattern({ cmd: 'org.pricing.exclusionGroups.create' })
  async create(@Payload() dto: CreatePriceExclusionGroupDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`exclusionGroups.create — code: ${dto.code}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'org.pricing.exclusionGroups.update' })
  async update(@Payload() dto: UpdatePriceExclusionGroupDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`exclusionGroups.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  @MessagePattern({ cmd: 'org.pricing.exclusionGroups.findById' })
  async findById(@Payload() data: { id: string }): Promise<PriceExclusionGroupDto> {
    this.logger.log(`exclusionGroups.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'org.pricing.exclusionGroups.table' })
  async table(@Payload() state: TableState): Promise<{ result: PriceExclusionGroupDto[]; count: number }> {
    this.logger.log('exclusionGroups.table');
    return this.service.findForTable(state);
  }

  @MessagePattern({ cmd: 'org.pricing.exclusionGroups.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`exclusionGroups.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
