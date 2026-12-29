import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { type ImportValueRule, importValueRules } from '@/db/schema';

@Injectable()
export class ImportValueRulesDomainRepository extends PrimaryBaseRepository<typeof importValueRules> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importValueRules);
  }

  // Returns one page of the countries' customs value rules
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ImportValueRule[]; count: number }> {
    return this.findAllAndCount<ImportValueRule>(options);
  }

  // Whether a country already has its rule
  hasCountry(countryCode: string): Promise<boolean> {
    return this.exists(eq(importValueRules.countryCode, countryCode));
  }
}
