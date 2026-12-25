import type { PriceSearchSequenceDto } from '@domain/price-search-sequences/dto/entity/price-search-sequence.dto';
import { CreatePriceSearchSequenceDto } from '@domain/price-search-sequences/dto/request/create-price-search-sequence.dto';
import { UpdatePriceSearchSequenceDto } from '@domain/price-search-sequences/dto/request/update-price-search-sequence.dto';
import { PriceSearchSequencesDomainService } from '@domain/price-search-sequences/services/price-search-sequences.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PriceSearchSequencesController {
  private readonly logger = new Logger(PriceSearchSequencesController.name);

  constructor(private readonly service: PriceSearchSequencesDomainService) {}

  @MessagePattern({ cmd: 'org.pricing.searchSequences.create' })
  async create(@Payload() dto: CreatePriceSearchSequenceDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`priceSearchSequences.create — code: ${dto.code}`);
    return this.service.create(dto);
  }

  @MessagePattern({ cmd: 'org.pricing.searchSequences.update' })
  async update(@Payload() dto: UpdatePriceSearchSequenceDto): Promise<SuccessResponseDto> {
    const { id, ...payload } = dto;
    this.logger.log(`priceSearchSequences.update — id: ${id}`);
    return this.service.update(id, payload);
  }

  @MessagePattern({ cmd: 'org.pricing.searchSequences.findById' })
  async findById(@Payload() data: { id: string }): Promise<PriceSearchSequenceDto> {
    this.logger.log(`priceSearchSequences.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  @MessagePattern({ cmd: 'org.pricing.searchSequences.table' })
  async table(@Payload() state: TableState): Promise<{ result: PriceSearchSequenceDto[]; count: number }> {
    this.logger.log('priceSearchSequences.table');
    return this.service.findForTable(state);
  }

  @MessagePattern({ cmd: 'org.pricing.searchSequences.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`priceSearchSequences.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
