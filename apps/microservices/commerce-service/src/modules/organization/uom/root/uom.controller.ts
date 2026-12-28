import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import { StandardUnitDto } from '@domain/uom/dto/request/standard-unit.dto';
import { UomListQueryDto } from '@domain/uom/dto/request/uom-list-query.dto';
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

  // Creates a unit of the organization's own
  @MessagePattern({ cmd: 'org.uom.create' })
  create(@Payload() dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`org.uom.create — name: ${dto.name}, symbol: ${dto.symbol}`);
    return this.orgUomService.create(dto);
  }

  // Updates a unit by ID
  @MessagePattern({ cmd: 'org.uom.update' })
  update(@Payload() dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.update — id: ${dto.id}`);
    return this.orgUomService.update(dto);
  }

  // Turns a unit of the standard list on
  @MessagePattern({ cmd: 'org.uom.turnOn' })
  turnOn(@Payload() dto: StandardUnitDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.turnOn — unCode: ${dto.unCode}`);
    return this.orgUomService.turnOn(dto.unCode);
  }

  // Turns a unit of the standard list off
  @MessagePattern({ cmd: 'org.uom.turnOff' })
  turnOff(@Payload() dto: StandardUnitDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.turnOff — unCode: ${dto.unCode}`);
    return this.orgUomService.turnOff(dto.unCode);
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

  // Returns a measure's units, or the packing units: those the organization has and those it can turn on
  @MessagePattern({ cmd: 'org.uom.list' })
  list(@Payload() query: UomListQueryDto): Promise<UomDto[]> {
    this.logger.log(`org.uom.list — measure: ${query.measure}`);
    return this.orgUomService.list(query.measure);
  }

  // Deletes a unit of the organization's own by ID
  @MessagePattern({ cmd: 'org.uom.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.delete — id: ${data.id}`);
    return this.orgUomService.delete(data.id);
  }
}
