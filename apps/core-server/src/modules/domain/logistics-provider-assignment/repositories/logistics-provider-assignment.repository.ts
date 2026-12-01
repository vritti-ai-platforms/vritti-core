import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type LogisticsProviderAssignment, logisticsProviderAssignments } from '@/db/schema';

export interface LogisticsProviderLevel {
  legalEntityId: string | null;
  siteId: string | null;
}

@Injectable()
export class LogisticsProviderAssignmentDomainRepository extends PrimaryBaseRepository<
  typeof logisticsProviderAssignments
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, logisticsProviderAssignments);
  }

  // Returns every row RLS lets the caller see — the organization's, its legal entities' and its sites' — oldest first
  async findAll(): Promise<LogisticsProviderAssignment[]> {
    return this.model.findMany({ orderBy: { createdAt: 'asc' } });
  }

  // Reports whether the level already has a row for the provider
  async findConflicts(level: LogisticsProviderLevel, providerCode: string): Promise<{ levelTaken: boolean }> {
    const levelTaken = await this.exists(
      and(
        nullable(logisticsProviderAssignments.legalEntityId, level.legalEntityId),
        nullable(logisticsProviderAssignments.siteId, level.siteId),
        eq(logisticsProviderAssignments.providerCode, providerCode),
      ) as SQL,
    );
    return { levelTaken };
  }
}

// Matches a column equal to the value, or NULL when the value is NULL
function nullable(column: Parameters<typeof eq>[0], value: string | null): SQL {
  return value === null ? isNull(column) : eq(column, value);
}
