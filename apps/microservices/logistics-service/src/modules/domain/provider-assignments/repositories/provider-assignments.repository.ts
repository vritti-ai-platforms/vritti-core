import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type ProviderAssignment, providerAssignments } from '@/db/schema';

export interface ProviderAssignmentLevel {
  legalEntityId: string | null;
  siteId: string | null;
}

@Injectable()
export class ProviderAssignmentsDomainRepository extends PrimaryBaseRepository<typeof providerAssignments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, providerAssignments);
  }

  // Returns every row RLS lets the caller see — the organization's, its legal entities' and its sites' — oldest first
  async findAll(): Promise<ProviderAssignment[]> {
    return this.model.findMany({ orderBy: { createdAt: 'asc' } });
  }

  // Reports whether the level already has a row for the provider
  async findConflicts(level: ProviderAssignmentLevel, providerCode: string): Promise<{ levelTaken: boolean }> {
    const levelTaken = await this.exists(
      and(
        nullable(providerAssignments.legalEntityId, level.legalEntityId),
        nullable(providerAssignments.siteId, level.siteId),
        eq(providerAssignments.providerCode, providerCode),
      ) as SQL,
    );
    return { levelTaken };
  }
}

// Matches a column equal to the value, or NULL when the value is NULL
function nullable(column: Parameters<typeof eq>[0], value: string | null): SQL {
  return value === null ? isNull(column) : eq(column, value);
}
