import type { UomDimensionDto } from '@domain/uom-dimensions/dto/entity/uom-dimension.dto';
import { CreateUomDimensionDto } from '@domain/uom-dimensions/dto/request/create-uom-dimension.dto';
import { UpdateUomDimensionDto } from '@domain/uom-dimensions/dto/request/update-uom-dimension.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CreateResponseDto, type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgUomDimensionsService } from './services/org-uom-dimensions.service';

@Controller()
export class UomDimensionsController {
  private readonly logger = new Logger(UomDimensionsController.name);

  constructor(private readonly orgService: OrgUomDimensionsService) {}

  // Creates a new UOM dimension
  @MessagePattern({ cmd: 'org.uom.dimensions.create' })
  async create(@Payload() dto: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionDto>> {
    this.logger.log(`uom.dimensions.create — code: ${dto.code}, name: ${dto.name}`);
    return this.orgService.create(dto);
  }

  // Updates a UOM dimension by ID; marking it physical joins its base units into one
  @MessagePattern({ cmd: 'org.uom.dimensions.update' })
  async update(@Payload() dto: UpdateUomDimensionDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.dimensions.update — id: ${dto.id}`);
    return this.orgService.update(dto);
  }

  // Finds a UOM dimension by ID
  @MessagePattern({ cmd: 'org.uom.dimensions.findById' })
  async findById(@Payload() data: { id: string }): Promise<UomDimensionDto> {
    this.logger.log(`uom.dimensions.findById — id: ${data.id}`);
    return this.orgService.findById(data.id);
  }

  // Returns total UOM dimension count
  @MessagePattern({ cmd: 'org.uom.dimensions.count' })
  async count(): Promise<{ count: number }> {
    this.logger.log('uom.dimensions.count');
    return this.orgService.count();
  }

  // Returns all UOM dimensions, optionally filtered by search
  @MessagePattern({ cmd: 'org.uom.dimensions.list' })
  async list(@Payload() data: { search?: string }): Promise<UomDimensionDto[]> {
    this.logger.log('uom.dimensions.list');
    return this.orgService.list(data.search);
  }

  // Deletes a UOM dimension by ID
  @MessagePattern({ cmd: 'org.uom.dimensions.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`uom.dimensions.delete — id: ${data.id}`);
    return this.orgService.delete(data.id);
  }
}
