import type { PriceElementDto } from '@domain/price-elements/dto/entity/price-element.dto';
import { CreatePriceElementDto } from '@domain/price-elements/dto/request/create-price-element.dto';
import { SetPriceElementActiveDto } from '@domain/price-elements/dto/request/set-price-element-active.dto';
import { UpdatePriceElementDto } from '@domain/price-elements/dto/request/update-price-element.dto';
import { PriceElementsDomainService } from '@domain/price-elements/services/price-elements.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PriceElementsController {
  private readonly logger = new Logger(PriceElementsController.name);

  constructor(private readonly service: PriceElementsDomainService) {}

  @MessagePattern({ cmd: 'org.pricing.elements.create' })
  async create(@Payload() dto: CreatePriceElementDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`priceElements.create — code: ${dto.code}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'org.pricing.elements.update' })
  async update(@Payload() dto: UpdatePriceElementDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`priceElements.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  @MessagePattern({ cmd: 'org.pricing.elements.setActive' })
  async setActive(@Payload() dto: SetPriceElementActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`priceElements.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  @MessagePattern({ cmd: 'org.pricing.elements.findById' })
  async findById(@Payload() data: { id: string }): Promise<PriceElementDto> {
    this.logger.log(`priceElements.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'org.pricing.elements.table' })
  async table(@Payload() state: TableState): Promise<{ result: PriceElementDto[]; count: number }> {
    this.logger.log('priceElements.table');
    return this.service.findForTable(state);
  }

  @MessagePattern({ cmd: 'org.pricing.elements.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`priceElements.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
