import {
  LogisticsProviderAccountStatusValues,
  logisticsProviderAccountStatus,
} from '@domain/provider-accounts/provider-account-status';
import { ProviderAccountsDomainRepository } from '@domain/provider-accounts/repositories/provider-accounts.repository';
import type { LogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/entity/logistics-provider-assignment.dto';
import type { CreateLogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/request/create-logistics-provider-assignment.dto';
import type { UpdateLogisticsProviderAssignmentDto } from '@domain/provider-assignments/dto/request/update-logistics-provider-assignment.dto';
import {
  ProviderAssignmentsDomainService,
  type ProviderAssignmentValue,
} from '@domain/provider-assignments/services/provider-assignments.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class AssignmentsRootService {
  constructor(
    private readonly assignments: ProviderAssignmentsDomainService,
    private readonly accountRepository: ProviderAccountsDomainRepository,
  ) {}

  // Gives the organization, a legal entity or a site its own setting after checking the level and the account; core
  // has already checked that the legal entity or site exists
  async create(dto: CreateLogisticsProviderAssignmentDto): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
    if (dto.legalEntityId && dto.siteId) {
      throw new BadRequestException({
        label: 'Invalid Level',
        detail:
          'A setting is for the organization, one legal entity or one site. Send a legal entity or a site, not both.',
        errors: [{ field: 'siteId', message: 'Not sent together with a legal entity' }],
      });
    }

    const value = await this.resolveValue(dto.providerCode, {
      logisticsProviderAccountId: dto.logisticsProviderAccountId ?? null,
      isEnabled: dto.isEnabled ?? true,
    });
    return this.assignments.create(
      { legalEntityId: dto.legalEntityId ?? null, siteId: dto.siteId ?? null },
      dto.providerCode,
      value,
    );
  }

  // Changes a level's account or its on/off switch; what is left out keeps its value
  async update(id: string, dto: Omit<UpdateLogisticsProviderAssignmentDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.assignments.requireById(id);
    const value = await this.resolveValue(existing.providerCode, {
      logisticsProviderAccountId:
        dto.logisticsProviderAccountId !== undefined
          ? dto.logisticsProviderAccountId
          : existing.logisticsProviderAccountId,
      isEnabled: dto.isEnabled ?? existing.isEnabled,
    });
    return this.assignments.update(existing, value);
  }

  // Lists every level's own settings in the organization
  async list(): Promise<LogisticsProviderAssignmentDto[]> {
    return this.assignments.list();
  }

  // Removes a level's setting after the one guard read
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.assignments.requireById(id);
    return this.assignments.delete(existing);
  }

  // Checks the value fits the provider: one of its accounts when named, active when on, and one named when on
  private async resolveValue(providerCode: string, value: ProviderAssignmentValue): Promise<ProviderAssignmentValue> {
    if (value.logisticsProviderAccountId) {
      const account = await this.accountRepository.findById(value.logisticsProviderAccountId);
      if (!account || account.providerCode !== providerCode) {
        throw new BadRequestException({
          label: 'Invalid Account',
          detail: `Pick one of this organization's ${providerCode} accounts.`,
          errors: [{ field: 'logisticsProviderAccountId', message: 'Not an account of this provider' }],
        });
      }
      // Refuses an account whose credentials the provider has not accepted, as it cannot book a shipment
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
}
