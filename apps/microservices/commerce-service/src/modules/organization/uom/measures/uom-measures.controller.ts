import type { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgUomMeasuresService } from './services/org-uom-measures.service';

@Controller()
export class UomMeasuresController {
  private readonly logger = new Logger(UomMeasuresController.name);

  constructor(private readonly orgUomMeasuresService: OrgUomMeasuresService) {}

  // Creates a measure of the organization's own, with its main unit
  @MessagePattern({ cmd: 'org.uom.measures.create' })
  create(@Payload() dto: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureDto>> {
    this.logger.log(`org.uom.measures.create — name: ${dto.name}`);
    return this.orgUomMeasuresService.create(dto);
  }

  // Renames a measure of the organization's own
  @MessagePattern({ cmd: 'org.uom.measures.update' })
  update(@Payload() dto: UpdateUomMeasureDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.measures.update — id: ${dto.id}`);
    return this.orgUomMeasuresService.update(dto);
  }

  // Returns a measure by its key
  @MessagePattern({ cmd: 'org.uom.measures.findByKey' })
  findByKey(@Payload() data: { key: string }): Promise<UomMeasureDto> {
    this.logger.log(`org.uom.measures.findByKey — key: ${data.key}`);
    return this.orgUomMeasuresService.findByKey(data.key);
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  @MessagePattern({ cmd: 'org.uom.measures.list' })
  list(@Payload() data: { search?: string }): Promise<UomMeasureDto[]> {
    this.logger.log('org.uom.measures.list');
    return this.orgUomMeasuresService.list(data.search);
  }

  // Deletes a measure of the organization's own
  @MessagePattern({ cmd: 'org.uom.measures.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.uom.measures.delete — id: ${data.id}`);
    return this.orgUomMeasuresService.delete(data.id);
  }
}
