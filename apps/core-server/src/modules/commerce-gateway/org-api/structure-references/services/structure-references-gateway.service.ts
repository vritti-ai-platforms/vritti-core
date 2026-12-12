import type { StructureOwner } from '@commerce/structure-references/dto/request/find-structure-references.dto';
import type { StructureReferencesResponseDto } from '@commerce/structure-references/dto/response/structure-references-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';

@Injectable()
export class StructureReferencesGatewayService {
  private readonly logger = new Logger(StructureReferencesGatewayService.name);

  constructor(private readonly nats: ScopedNatsClientService) {}

  // What commerce still holds for a site, legal entity or purchasing organization of the organization, asked before
  // core deletes it
  find(orgId: string, owner: StructureOwner, ownerId: string): Promise<StructureReferencesResponseDto> {
    this.logger.log(`org.structureReferences.find — ${owner} ${ownerId}`);
    return this.nats.send({ orgId }, 'commerce', 'org.structureReferences.find', { owner, ownerId });
  }

  // Refuses to delete a site, legal entity or purchasing organization while commerce still holds records of it, naming
  // what holds them; deactivating it keeps the records and stops new use
  async assertNoRecords(orgId: string, owner: StructureOwner, ownerId: string, name: string): Promise<void> {
    const { records } = await this.find(orgId, owner, ownerId);
    if (records.length === 0) return;
    throw new ConflictException({
      label: 'Cannot Delete',
      detail: `"${name}" still has commerce records (${records.join(', ')}). Deactivate it instead.`,
    });
  }
}
