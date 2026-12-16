import {
  type StructureOwner,
  type StructureOwnerRefDto,
  StructureOwnerValues,
} from '@commerce/structure-references/dto/request/find-structure-references.dto';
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
  find(
    orgId: string,
    owner: StructureOwner,
    ownerId: string,
    within?: StructureOwnerRefDto,
  ): Promise<StructureReferencesResponseDto> {
    this.logger.log(
      `org.structureReferences.find — ${owner} ${ownerId}${within ? ` within ${within.owner} ${within.ownerId}` : ''}`,
    );
    return this.nats.send({ orgId }, 'commerce', 'org.structureReferences.find', { owner, ownerId, within });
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

  // Refuses to take a site out of a purchasing organization while commerce holds records of the site there, naming what
  // holds them
  async assertNoSiteRecordsWithin(
    orgId: string,
    site: { id: string; name: string },
    purchasingOrganization: { id: string; name: string },
  ): Promise<void> {
    const { records } = await this.find(orgId, StructureOwnerValues.SITE, site.id, {
      owner: StructureOwnerValues.PURCHASING_ORG,
      ownerId: purchasingOrganization.id,
    });
    if (records.length === 0) return;
    throw new ConflictException({
      label: 'Site In Use',
      detail: `"${site.name}" still has records in "${purchasingOrganization.name}" (${records.join(', ')}), so it stays one of its sites.`,
    });
  }
}
