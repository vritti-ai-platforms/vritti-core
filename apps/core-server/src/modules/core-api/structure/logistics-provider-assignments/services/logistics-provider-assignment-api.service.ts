import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { CreateLogisticsProviderAssignmentDto } from '../dto/request/create-logistics-provider-assignment.dto';
import type { UpdateLogisticsProviderAssignmentDto } from '../dto/request/update-logistics-provider-assignment.dto';
import type { LogisticsProviderAssignmentResponseDto } from '../dto/response/logistics-provider-assignment-response.dto';

@Injectable()
export class LogisticsProviderAssignmentService {
  private readonly logger = new Logger(LogisticsProviderAssignmentService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly siteRepository: SiteDomainRepository,
  ) {}

  // Gives the organization, a legal entity or a site its own setting once the level is known to exist here
  async create(
    orgId: string,
    dto: CreateLogisticsProviderAssignmentDto,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentResponseDto>> {
    if (dto.legalEntityId && dto.siteId) {
      throw new BadRequestException({
        label: 'Invalid Level',
        detail:
          'A setting is for the organization, one legal entity or one site. Send a legal entity or a site, not both.',
        errors: [{ field: 'siteId', message: 'Not sent together with a legal entity' }],
      });
    }
    if (dto.legalEntityId) await this.assertLegalEntity(dto.legalEntityId);
    if (dto.siteId) await this.assertSite(dto.siteId);

    this.logger.log(`logistics.assignments.create — org: ${orgId}, provider: ${dto.providerCode}`);
    return this.nats.send('logistics', 'logistics.assignments.create', dto);
  }

  // Changes a level's account or its on/off switch; what is left out keeps its value
  async update(id: string, dto: UpdateLogisticsProviderAssignmentDto): Promise<SuccessResponseDto> {
    this.logger.log(`logistics.assignments.update — id: ${id}`);
    return this.nats.send('logistics', 'logistics.assignments.update', { id, ...dto });
  }

  // Lists every level's own settings in the organization
  async list(): Promise<LogisticsProviderAssignmentResponseDto[]> {
    this.logger.log('logistics.assignments.list');
    return this.nats.send('logistics', 'logistics.assignments.list', {});
  }

  // Removes a level's setting, so it follows the next wider level again
  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`logistics.assignments.delete — id: ${id}`);
    return this.nats.send('logistics', 'logistics.assignments.delete', { id });
  }

  // Rejects a legal entity that is missing, as RLS hides other organizations'
  private async assertLegalEntity(legalEntityId: string): Promise<void> {
    const legalEntity = await this.legalEntityRepository.findById(legalEntityId);
    if (!legalEntity) {
      throw new BadRequestException({
        label: 'Invalid Legal Entity',
        detail: 'The legal entity does not exist in this organization.',
        errors: [{ field: 'legalEntityId', message: 'Unknown legal entity' }],
      });
    }
  }

  // Rejects a site that is missing, as RLS hides other organizations'
  private async assertSite(siteId: string): Promise<void> {
    const site = await this.siteRepository.findById(siteId);
    if (!site) {
      throw new BadRequestException({
        label: 'Invalid Site',
        detail: 'The site does not exist in this organization.',
        errors: [{ field: 'siteId', message: 'Unknown site' }],
      });
    }
  }
}
