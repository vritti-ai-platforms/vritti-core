import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import { CREATE_UOM_DTOS, type CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import { UomListQueryDto } from '@domain/uom/dto/request/uom-list-query.dto';
import { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { DiscriminatedPayload } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgUomService } from './services/org-uom.service';

@Controller()
export class UomController {
  private readonly logger = new Logger(UomController.name);

  constructor(private readonly orgUomService: OrgUomService) {}

  // Adds a unit: one of the standard list, or the organization's own in a measure or among the packing units
  @MessagePattern({ cmd: 'org.uom.create' })
  create(@DiscriminatedPayload('kind', CREATE_UOM_DTOS) dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`org.uom.create — kind: ${dto.kind}`);
    return this.orgUomService.create(dto);
  }

  // Updates a unit by ID
  @MessagePattern({ cmd: 'org.uom.update' })
  update(@Payload() dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.update — id: ${dto.id}`);
    return this.orgUomService.update(dto);
  }

  // Finds a unit by ID
  @MessagePattern({ cmd: 'org.uom.findById' })
  findById(@Payload() data: { id: string }): Promise<UomDto> {
    this.logger.log(`org.uom.findById — id: ${data.id}`);
    return this.orgUomService.findById(data.id);
  }

  // Returns a page of a measure's units for the data table
  @MessagePattern({ cmd: 'org.uom.measureUnitsTable' })
  measureUnitsTable(@Payload() data: { measure: string } & TableState): Promise<{ result: UomDto[]; count: number }> {
    const { measure, ...state } = data;
    this.logger.log(`org.uom.measureUnitsTable — measure: ${measure}`);
    return this.orgUomService.findMeasureUnitsForTable(measure, state);
  }

  // Returns a page of the packing units for the data table
  @MessagePattern({ cmd: 'org.uom.packingUnitsTable' })
  packingUnitsTable(@Payload() state: TableState): Promise<{ result: UomDto[]; count: number }> {
    this.logger.log('org.uom.packingUnitsTable');
    return this.orgUomService.findPackingUnitsForTable(state);
  }

  // Returns a measure's units, or the packing units: those the organization has and those it can add
  @MessagePattern({ cmd: 'org.uom.list' })
  list(@Payload() query: UomListQueryDto): Promise<UomDto[]> {
    this.logger.log(`org.uom.list — measure: ${query.measure}`);
    return this.orgUomService.list(query.measure);
  }

  // Removes a unit by ID
  @MessagePattern({ cmd: 'org.uom.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.delete — id: ${data.id}`);
    return this.orgUomService.delete(data.id);
  }
}
