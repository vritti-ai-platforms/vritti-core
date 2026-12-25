import type { PriceListDto } from '@domain/price-lists/dto/entity/price-list.dto';
import { CreatePriceListDto } from '@domain/price-lists/dto/request/create-price-list.dto';
import { SetPriceListActiveDto } from '@domain/price-lists/dto/request/set-price-list-active.dto';
import { UpdatePriceListDto } from '@domain/price-lists/dto/request/update-price-list.dto';
import { PriceListsDomainService } from '@domain/price-lists/services/price-lists.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PriceListsController {
  private readonly logger = new Logger(PriceListsController.name);

  constructor(private readonly service: PriceListsDomainService) {}

  @MessagePattern({ cmd: 'org.pricing.priceLists.create' })
  async create(@Payload() dto: CreatePriceListDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`priceLists.create — code: ${dto.code}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'org.pricing.priceLists.update' })
  async update(@Payload() dto: UpdatePriceListDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`priceLists.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  @MessagePattern({ cmd: 'org.pricing.priceLists.setActive' })
  async setActive(@Payload() dto: SetPriceListActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`priceLists.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  @MessagePattern({ cmd: 'org.pricing.priceLists.findById' })
  async findById(@Payload() data: { id: string }): Promise<PriceListDto> {
    this.logger.log(`priceLists.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'org.pricing.priceLists.table' })
  async table(@Payload() state: TableState): Promise<{ result: PriceListDto[]; count: number }> {
    this.logger.log('priceLists.table');
    return this.service.findForTable(state);
  }

  @MessagePattern({ cmd: 'org.pricing.priceLists.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`priceLists.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
