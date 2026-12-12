import { Injectable, Logger } from '@nestjs/common';
import type { StructureOwner } from '@/db/schema';
import { StructureReferencesDto } from '../dto/entity/structure-references.dto';
import { StructureReferencesRepository } from '../repositories/structure-references.repository';

@Injectable()
export class StructureReferencesDomainService {
  private readonly logger = new Logger(StructureReferencesDomainService.name);

  constructor(private readonly repository: StructureReferencesRepository) {}

  // What commerce still holds for a site, legal entity or purchasing organization core is about to delete
  async find(owner: StructureOwner, ownerId: string): Promise<StructureReferencesDto> {
    const tables = await this.repository.findReferencingTables(owner, ownerId);
    this.logger.log(`Found ${tables.length} tables holding ${owner} ${ownerId}`);
    return StructureReferencesDto.from(tables);
  }
}
