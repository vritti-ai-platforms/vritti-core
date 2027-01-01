import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import {
  CreatePackingUomDto,
  CreateUomFromListDto,
  CreateUomInMeasureDto,
} from '@domain/uom/dto/request/create-uom.dto';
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

  // Adds a unit of the standard list
  @MessagePattern({ cmd: 'org.uom.createFromList' })
  createFromList(@Payload() dto: CreateUomFromListDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`org.uom.createFromList — unCode: ${dto.unCode}`);
    return this.orgUomService.createFromList(dto);
  }

  // Adds a unit of the organization's own to a measure
  @MessagePattern({ cmd: 'org.uom.createInMeasure' })
  createInMeasure(@Payload() dto: CreateUomInMeasureDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`org.uom.createInMeasure — measure: ${dto.measure}, name: ${dto.name}`);
    return this.orgUomService.createInMeasure(dto);
  }

  // Adds a packing unit of the organization's own
  @MessagePattern({ cmd: 'org.uom.createPackingUnit' })
  createPackingUnit(@Payload() dto: CreatePackingUomDto): Promise<CreateResponseDto<UomDto>> {
    this.logger.log(`org.uom.createPackingUnit — name: ${dto.name}`);
    return this.orgUomService.createPackingUnit(dto);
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

  // Returns a measure's units: those the organization has and those it can add
  @MessagePattern({ cmd: 'org.uom.listMeasureUnits' })
  listMeasureUnits(@Payload() data: { measure: string }): Promise<UomDto[]> {
    this.logger.log(`org.uom.listMeasureUnits — measure: ${data.measure}`);
    return this.orgUomService.listMeasureUnits(data.measure);
  }

  // Returns the packing units: those the organization has and those it can add
  @MessagePattern({ cmd: 'org.uom.listPackingUnits' })
  listPackingUnits(): Promise<UomDto[]> {
    this.logger.log('org.uom.listPackingUnits');
    return this.orgUomService.listPackingUnits();
  }

  // Removes a unit by ID
  @MessagePattern({ cmd: 'org.uom.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.delete — id: ${data.id}`);
    return this.orgUomService.delete(data.id);
  }
}
