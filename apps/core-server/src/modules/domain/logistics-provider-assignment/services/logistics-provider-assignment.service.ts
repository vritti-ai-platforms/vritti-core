import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { LogisticsProviderAssignment } from '@/db/schema';
import { LogisticsProviderAssignmentDto } from '../dto/entity/logistics-provider-assignment.dto';
import {
  LogisticsProviderAssignmentDomainRepository,
  type LogisticsProviderLevel,
} from '../repositories/logistics-provider-assignment.repository';

export interface LogisticsProviderAssignmentValue {
  logisticsProviderAccountId: string | null;
  isEnabled: boolean;
}

@Injectable()
export class LogisticsProviderAssignmentDomainService {
  private readonly logger = new Logger(LogisticsProviderAssignmentDomainService.name);

  constructor(private readonly assignmentRepository: LogisticsProviderAssignmentDomainRepository) {}

  // Lists every level's rows in the organization, oldest first
  async list(): Promise<LogisticsProviderAssignmentDto[]> {
    const rows = await this.assignmentRepository.findAll();
    return rows.map((row) => LogisticsProviderAssignmentDto.from(row));
  }

  // The setting a site ships with for each provider: its own row, else its legal entity's, else the organization's.
  // Only the providers switched on there with an account picked
  async effectiveForSite(siteId: string, legalEntityId: string | null): Promise<LogisticsProviderAssignment[]> {
    const rows = await this.assignmentRepository.findAll();
    const byProvider = new Map<string, LogisticsProviderAssignment>();
    // Narrowest level first, so the first row found for a provider is the one that applies
    const levels = [
      (row: LogisticsProviderAssignment) => row.siteId === siteId,
      (row: LogisticsProviderAssignment) =>
        legalEntityId !== null && row.legalEntityId === legalEntityId && row.siteId === null,
      (row: LogisticsProviderAssignment) => row.legalEntityId === null && row.siteId === null,
    ];
    for (const atLevel of levels) {
      for (const row of rows.filter(atLevel)) {
        if (!byProvider.has(row.providerCode)) byProvider.set(row.providerCode, row);
      }
    }
    return [...byProvider.values()].filter((row) => row.isEnabled && row.logisticsProviderAccountId !== null);
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<LogisticsProviderAssignment> {
    const row = await this.assignmentRepository.findById(id);
    if (!row) throw new NotFoundException('Logistics provider setting not found.');
    return row;
  }

  // Gives a level its own setting for a provider, in place of the one it followed
  async create(
    orgId: string,
    level: LogisticsProviderLevel,
    providerCode: string,
    value: LogisticsProviderAssignmentValue,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
    const { levelTaken } = await this.assignmentRepository.findConflicts(level, providerCode);
    if (levelTaken) {
      throw new ConflictException({
        label: 'Setting Exists',
        detail: `This level already has its own ${providerCode} setting. Change that one instead.`,
        errors: [{ field: 'providerCode', message: 'Already set at this level' }],
      });
    }

    const row = await this.assignmentRepository.create({ organizationId: orgId, ...level, providerCode, ...value });

    this.logger.log(`Created logistics provider assignment ${row.id} (${providerCode})`);
    return {
      success: true,
      message: `${providerCode} set successfully.`,
      data: LogisticsProviderAssignmentDto.from(row),
    };
  }

  // Changes the guarded row's account or switches the provider on or off there
  async update(
    existing: LogisticsProviderAssignment,
    value: LogisticsProviderAssignmentValue,
  ): Promise<SuccessResponseDto> {
    await this.assignmentRepository.update(existing.id, value);

    this.logger.log(`Updated logistics provider assignment ${existing.id}`);
    return { success: true, message: `${existing.providerCode} updated successfully.` };
  }

  // Removes the guarded row; the level follows the next wider one again
  async delete(existing: LogisticsProviderAssignment): Promise<SuccessResponseDto> {
    await this.assignmentRepository.delete(existing.id);

    this.logger.log(`Deleted logistics provider assignment ${existing.id}`);
    return { success: true, message: `${existing.providerCode} setting removed successfully.` };
  }
}
