import type { CreatedPropertyDto } from '@domain/properties/dto/entity/created-property.dto';
import type { PropertyDto } from '@domain/properties/dto/entity/property.dto';
import { CreatePropertyDto } from '@domain/properties/dto/request/create-property.dto';
import { SetPropertyActiveDto } from '@domain/properties/dto/request/set-property-active.dto';
import { SetPropertyAllowedNumbersDto } from '@domain/properties/dto/request/set-property-allowed-numbers.dto';
import { UpdatePropertyDto } from '@domain/properties/dto/request/update-property.dto';
import { UpsertPropertyValuesDto } from '@domain/properties/dto/request/upsert-property-values.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgPropertiesService } from './services/org-properties.service';

@Controller()
export class OrgPropertiesController {
  private readonly logger = new Logger(OrgPropertiesController.name);

  constructor(private readonly service: OrgPropertiesService) {}

  // Creates a property of the organization
  @MessagePattern({ cmd: 'org.properties.create' })
  create(@Payload() dto: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyDto>> {
    this.logger.log(`properties.create — code: ${dto.code}, type: ${dto.type}`);
    return this.service.create(dto);
  }

  // Updates a property's name, description, decimal places, multi-value switch or boolean labels
  @MessagePattern({ cmd: 'org.properties.update' })
  update(@Payload() dto: UpdatePropertyDto): Promise<SuccessResponseDto> {
    this.logger.log(`properties.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Replaces a value list property's values
  @MessagePattern({ cmd: 'org.properties.values.upsert' })
  upsertValues(@Payload() dto: UpsertPropertyValuesDto): Promise<SuccessResponseDto> {
    this.logger.log(`properties.values.upsert — propertyId: ${dto.propertyId}, count: ${dto.values.length}`);
    return this.service.upsertValues(dto);
  }

  // Replaces the numbers a number property offers to pick from
  @MessagePattern({ cmd: 'org.properties.allowedNumbers.set' })
  setAllowedNumbers(@Payload() dto: SetPropertyAllowedNumbersDto): Promise<SuccessResponseDto> {
    this.logger.log(`properties.allowedNumbers.set — propertyId: ${dto.propertyId}, count: ${dto.numbers.length}`);
    return this.service.setAllowedNumbers(dto);
  }

  // Switches a property on or off
  @MessagePattern({ cmd: 'org.properties.setActive' })
  setActive(@Payload() dto: SetPropertyActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`properties.setActive — id: ${dto.id}, isActive: ${dto.isActive}`);
    return this.service.setActive(dto.id, dto.isActive);
  }

  // Returns a property with its values
  @MessagePattern({ cmd: 'org.properties.findById' })
  findById(@Payload() data: { id: string }): Promise<PropertyDto> {
    this.logger.log(`properties.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns paginated properties for the data table
  @MessagePattern({ cmd: 'org.properties.table' })
  table(@Payload() state: TableState): Promise<{ result: PropertyDto[]; count: number }> {
    this.logger.log('properties.table');
    return this.service.findForTable(state);
  }

  // Deletes a property nothing uses
  @MessagePattern({ cmd: 'org.properties.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`properties.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
