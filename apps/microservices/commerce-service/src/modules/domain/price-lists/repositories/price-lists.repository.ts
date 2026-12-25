import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { priceLists } from '@/db/schema';

@Injectable()
export class PriceListsDomainRepository extends PrimaryBaseRepository<typeof priceLists> {
  constructor(database: PrimaryDatabaseService) {
    super(database, priceLists);
  }

  // Reports which of the two unique keys another price list already holds, in one pass
  async findConflicts(
    name: string,
    code: string | undefined,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const other = excludeId ? sql`${priceLists.id} <> ${excludeId}` : sql`true`;
    const nameMatch = sql`lower(${priceLists.name}) = lower(${name})`;
    const codeMatch = code ? sql`${priceLists.code} = ${code}` : sql`false`;

    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(priceLists)
      .where(sql`${other} and (${nameMatch} or ${codeMatch})`);

    return row ?? { nameTaken: false, codeTaken: false };
  }
}
