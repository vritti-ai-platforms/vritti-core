import { LegalEntityDomainRepository } from '@domain/legal-entity/repositories/legal-entity.repository';
import {
  LogisticsProviderAccountStatusValues,
  logisticsProviderAccountStatus,
} from '@domain/logistics-provider-account/logistics-provider-account-status';
import { LogisticsProviderAccountDomainRepository } from '@domain/logistics-provider-account/repositories/logistics-provider-account.repository';
import type { LogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/entity/logistics-provider-assignment.dto';
import type { CreateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/create-logistics-provider-assignment.dto';
import type { UpdateLogisticsProviderAssignmentDto } from '@domain/logistics-provider-assignment/dto/request/update-logistics-provider-assignment.dto';
import {
  LogisticsProviderAssignmentDomainService,
  type LogisticsProviderAssignmentValue,
} from '@domain/logistics-provider-assignment/services/logistics-provider-assignment.service';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class LogisticsProviderAssignmentService {
  constructor(
    private readonly assignmentService: LogisticsProviderAssignmentDomainService,
    private readonly accountRepository: LogisticsProviderAccountDomainRepository,
    private readonly legalEntityRepository: LegalEntityDomainRepository,
    private readonly siteRepository: SiteDomainRepository,
  ) {}

  // Lists every level's own settings in the organization
  async list(): Promise<LogisticsProviderAssignmentDto[]> {
    return this.assignmentService.list();
  }

  // Gives the organization, a legal entity or a site its own setting after checking the level and the account
  async create(
    orgId: string,
    dto: CreateLogisticsProviderAssignmentDto,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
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

    const value = await this.resolveValue(dto.providerCode, {
      logisticsProviderAccountId: dto.logisticsProviderAccountId ?? null,
      isEnabled: dto.isEnabled ?? true,
    });
    return this.assignmentService.create(
      orgId,
      { legalEntityId: dto.legalEntityId ?? null, siteId: dto.siteId ?? null },
      dto.providerCode,
      value,
    );
  }

  // Changes a level's account or its on/off switch; what is left out keeps its value
  async update(id: string, dto: UpdateLogisticsProviderAssignmentDto): Promise<SuccessResponseDto> {
    const existing = await this.assignmentService.requireById(id);
    const value = await this.resolveValue(existing.providerCode, {
      logisticsProviderAccountId:
        dto.logisticsProviderAccountId !== undefined
          ? dto.logisticsProviderAccountId
          : existing.logisticsProviderAccountId,
      isEnabled: dto.isEnabled ?? existing.isEnabled,
    });
    return this.assignmentService.update(existing, value);
  }

  // Removes a level's setting after the one guard read
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.assignmentService.requireById(id);
    return this.assignmentService.delete(existing);
  }

  // Checks the value fits the provider: an account of that provider when one is named, active when switched on, and
  // one named when switched on
  private async resolveValue(
    providerCode: string,
    value: LogisticsProviderAssignmentValue,
  ): Promise<LogisticsProviderAssignmentValue> {
    if (value.logisticsProviderAccountId) {
      const account = await this.accountRepository.findDetailById(value.logisticsProviderAccountId);
      if (!account || account.providerCode !== providerCode) {
        throw new BadRequestException({
          label: 'Invalid Account',
          detail: `Pick one of this organization's ${providerCode} accounts.`,
          errors: [{ field: 'logisticsProviderAccountId', message: 'Not an account of this provider' }],
        });
      }
      // An account whose credentials the provider has not accepted cannot book a shipment
      if (value.isEnabled && logisticsProviderAccountStatus(account) !== LogisticsProviderAccountStatusValues.ACTIVE) {
        throw new BadRequestException({
          label: 'Account Not Active',
          detail: `${account.label} cannot ship yet. Test its connection on the organization's Logistics Accounts tab first.`,
          errors: [{ field: 'logisticsProviderAccountId', message: 'Credentials not verified' }],
        });
      }
    } else if (value.isEnabled) {
      throw new BadRequestException({
        label: 'Account Required',
        detail: 'Pick the account to ship with, or switch the provider off at this level.',
        errors: [{ field: 'logisticsProviderAccountId', message: 'Required while the provider is on' }],
      });
    }
    return value;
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
