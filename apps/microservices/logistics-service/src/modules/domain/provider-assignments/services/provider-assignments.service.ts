import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { ProviderAssignment } from '@/db/schema';
import { LogisticsProviderAssignmentDto } from '../dto/entity/logistics-provider-assignment.dto';
import {
  type ProviderAssignmentLevel,
  ProviderAssignmentsDomainRepository,
} from '../repositories/provider-assignments.repository';

export interface ProviderAssignmentValue {
  logisticsProviderAccountId: string | null;
  isEnabled: boolean;
}

@Injectable()
export class ProviderAssignmentsDomainService {
  private readonly logger = new Logger(ProviderAssignmentsDomainService.name);

  constructor(private readonly repository: ProviderAssignmentsDomainRepository) {}

  // Gives a level its own setting for a provider, in place of the one it followed
  async create(
    level: ProviderAssignmentLevel,
    providerCode: string,
    value: ProviderAssignmentValue,
  ): Promise<CreateResponseDto<LogisticsProviderAssignmentDto>> {
    const { levelTaken } = await this.repository.findConflicts(level, providerCode);
    if (levelTaken) {
      throw new ConflictException({
        label: 'Setting Exists',
        detail: `This level already has its own ${providerCode} setting. Change that one instead.`,
        errors: [{ field: 'providerCode', message: 'Already set at this level' }],
      });
    }

    const row = await this.repository.create({ ...level, providerCode, ...value });

    this.logger.log(`Created logistics provider assignment ${row.id} (${providerCode})`);
    return {
      success: true,
      message: `${providerCode} set successfully.`,
      data: LogisticsProviderAssignmentDto.from(row),
    };
  }

  // Changes the guarded row's account or switches the provider on or off there
  async update(existing: ProviderAssignment, value: ProviderAssignmentValue): Promise<SuccessResponseDto> {
    await this.repository.update(existing.id, value);

    this.logger.log(`Updated logistics provider assignment ${existing.id}`);
    return { success: true, message: `${existing.providerCode} updated successfully.` };
  }

  // Loads the one row a write guards on; RLS hides other organizations' rows, so a miss is a 404
  async requireById(id: string): Promise<ProviderAssignment> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('Logistics provider setting not found.');
    return row;
  }

  // Lists every level's rows in the organization, oldest first
  async list(): Promise<LogisticsProviderAssignmentDto[]> {
    const rows = await this.repository.findAll();
    return rows.map((row) => LogisticsProviderAssignmentDto.from(row));
  }

  // Returns the row a site ships with per provider (its own, else its legal entity's, else the organization's), on ones only
  async effectiveForSite(siteId: string, legalEntityId: string | null): Promise<ProviderAssignment[]> {
    const rows = await this.repository.findAll();
    const byProvider = new Map<string, ProviderAssignment>();
    // Walks the narrowest level first, so the first row found for a provider is the one that applies
    const levels = [
      (row: ProviderAssignment) => row.siteId === siteId,
      (row: ProviderAssignment) => legalEntityId !== null && row.legalEntityId === legalEntityId && row.siteId === null,
      (row: ProviderAssignment) => row.legalEntityId === null && row.siteId === null,
    ];
    for (const atLevel of levels) {
      for (const row of rows.filter(atLevel)) {
        if (!byProvider.has(row.providerCode)) byProvider.set(row.providerCode, row);
      }
    }
    return [...byProvider.values()].filter((row) => row.isEnabled && row.logisticsProviderAccountId !== null);
  }

  // Removes the guarded row; the level follows the next wider one again
  async delete(existing: ProviderAssignment): Promise<SuccessResponseDto> {
    await this.repository.delete(existing.id);

    this.logger.log(`Deleted logistics provider assignment ${existing.id}`);
    return { success: true, message: `${existing.providerCode} setting removed successfully.` };
  }
}
