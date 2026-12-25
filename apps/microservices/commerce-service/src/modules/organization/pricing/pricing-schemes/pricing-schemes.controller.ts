import type { PricingSchemeDto } from '@domain/pricing-schemes/dto/entity/pricing-scheme.dto';
import { CreatePricingSchemeDto } from '@domain/pricing-schemes/dto/request/create-pricing-scheme.dto';
import { SetPricingSchemeActiveDto } from '@domain/pricing-schemes/dto/request/set-pricing-scheme-active.dto';
import { UpdatePricingSchemeDto } from '@domain/pricing-schemes/dto/request/update-pricing-scheme.dto';
import { PricingSchemesDomainService } from '@domain/pricing-schemes/services/pricing-schemes.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PricingSchemesController {
  private readonly logger = new Logger(PricingSchemesController.name);

  constructor(private readonly service: PricingSchemesDomainService) {}

  @MessagePattern({ cmd: 'org.pricing.schemes.create' })
  async create(@Payload() dto: CreatePricingSchemeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`pricingSchemes.create — code: ${dto.code}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'org.pricing.schemes.update' })
  async update(@Payload() dto: UpdatePricingSchemeDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`pricingSchemes.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  @MessagePattern({ cmd: 'org.pricing.schemes.setActive' })
  async setActive(@Payload() dto: SetPricingSchemeActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`pricingSchemes.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  @MessagePattern({ cmd: 'org.pricing.schemes.findById' })
  async findById(@Payload() data: { id: string }): Promise<PricingSchemeDto> {
    this.logger.log(`pricingSchemes.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'org.pricing.schemes.table' })
  async table(@Payload() state: TableState): Promise<{ result: PricingSchemeDto[]; count: number }> {
    this.logger.log('pricingSchemes.table');
    return this.service.findForTable(state);
  }

  @MessagePattern({ cmd: 'org.pricing.schemes.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`pricingSchemes.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
