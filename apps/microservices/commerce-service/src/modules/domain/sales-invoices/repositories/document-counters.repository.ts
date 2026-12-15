import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { documentCounters } from '@/db/schema';

@Injectable()
export class DocumentCountersDomainRepository extends PrimaryBaseRepository<typeof documentCounters> {
  constructor(database: PrimaryDatabaseService) {
    super(database, documentCounters);
  }

  // Takes the next number of a counter, starting at 1; the row stays locked until the caller's transaction ends, so
  // numbers are handed out one at a time and a rolled-back document gives its number back
  async next(counterKey: string): Promise<bigint> {
    const [row] = await this.db
      .insert(documentCounters)
      .values({ counterKey, lastNumber: 1n })
      .onConflictDoUpdate({
        target: [documentCounters.organizationId, documentCounters.counterKey],
        set: { lastNumber: sql`${documentCounters.lastNumber} + 1`, updatedAt: new Date() },
      })
      .returning({ lastNumber: documentCounters.lastNumber });
    return row.lastNumber;
  }
}
