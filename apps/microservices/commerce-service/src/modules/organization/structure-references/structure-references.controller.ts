import type { StructureReferencesDto } from '@domain/structure-references/dto/entity/structure-references.dto';
import { FindStructureReferencesDto } from '@domain/structure-references/dto/request/find-structure-references.dto';
import { StructureReferencesDomainService } from '@domain/structure-references/services/structure-references.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';

@Controller()
export class StructureReferencesController {
  private readonly logger = new Logger(StructureReferencesController.name);

  constructor(private readonly service: StructureReferencesDomainService) {}

  // What commerce still holds for a site, legal entity or purchasing organization, asked before core deletes one or a
  // site leaves a purchasing organization
  @MessagePattern({ cmd: 'org.structureReferences.find' })
  find(@Payload() dto: FindStructureReferencesDto): Promise<StructureReferencesDto> {
    this.logger.log(`structureReferences.find — ${dto.owner} ${dto.ownerId}`);
    return this.service.find(dto.owner, dto.ownerId, dto.within);
  }
}
