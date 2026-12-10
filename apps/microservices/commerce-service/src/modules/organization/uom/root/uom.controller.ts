import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgUomService } from './services/org-uom.service';

@Controller()
export class UomController {
  private readonly logger = new Logger(UomController.name);

  constructor(private readonly orgUomService: OrgUomService) {}

  // Creates a new UOM
  @MessagePattern({ cmd: 'org.uom.create' })
  async create(@Payload() dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`uom.create — name: ${dto.name}, symbol: ${dto.symbol}`);
    return this.orgUomService.create(dto);
  }

  // Updates a UOM by ID
  @MessagePattern({ cmd: 'org.uom.update' })
  async update(@Payload() dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.update — id: ${dto.id}`);
    return this.orgUomService.update(dto);
  }

  // Finds a UOM by ID
  @MessagePattern({ cmd: 'org.uom.findById' })
  async findById(@Payload() data: { id: string }): Promise<UomDto> {
    this.logger.log(`uom.findById — id: ${data.id}`);
    return this.orgUomService.findById(data.id);
  }

  // Returns paginated UOMs for the data table (scoped to a dimension)
  @MessagePattern({ cmd: 'org.uom.table' })
  async table(@Payload() state: TableState & { dimensionId: string }): Promise<{ result: UomDto[]; count: number }> {
    this.logger.log(`uom.table — dimensionId: ${state.dimensionId}`);
    return this.orgUomService.findForTable(state);
  }

  // Returns a keyset/cursor Relay connection of a dimension's units for the mobile infinite feed
  @MessagePattern({ cmd: 'org.uom.feed' })
  async feed(@Payload() data: { dimensionId: string; limit?: number; cursor?: string }): Promise<{
    edges: { cursor: string; node: UomDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`uom.feed — dimensionId: ${data.dimensionId}`);
    return this.orgUomService.findForFeed(data);
  }

  // Returns base units, optionally filtered by search
  @MessagePattern({ cmd: 'org.uom.base' })
  async base(@Payload() data: { search?: string }): Promise<UomDto[]> {
    this.logger.log('uom.base');
    return this.orgUomService.findBaseUnits(data.search);
  }

  // Returns derived units for a given base unit
  @MessagePattern({ cmd: 'org.uom.derived' })
  async derived(@Payload() data: { baseUnitId: string }): Promise<UomDto[]> {
    this.logger.log(`uom.derived — baseUnitId: ${data.baseUnitId}`);
    return this.orgUomService.findDerivedUnits(data.baseUnitId);
  }

  // Deletes a UOM by ID
  @MessagePattern({ cmd: 'org.uom.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`uom.delete — id: ${data.id}`);
    return this.orgUomService.delete(data.id);
  }
}
