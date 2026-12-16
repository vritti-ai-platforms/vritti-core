import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, isNull, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type TaxJurisdiction,
  type TransportDocumentRule,
  taxJurisdictions,
  transportDocumentRules,
} from '@/db/schema';

export type TransportDocumentRuleRow = TransportDocumentRule & { jurisdictionName: string | null };

@Injectable()
export class TransportDocumentRulesDomainRepository extends PrimaryBaseRepository<typeof transportDocumentRules> {
  constructor(database: PrimaryDatabaseService) {
    super(database, transportDocumentRules);
  }

  // Returns one page of the rules with their regions' names
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: TransportDocumentRuleRow[]; count: number }> {
    return this.findAllAndCount<TransportDocumentRuleRow>({
      select: { ...getColumns(transportDocumentRules), jurisdictionName: taxJurisdictions.name },
      joins: [{ table: taxJurisdictions, on: eq(taxJurisdictions.id, transportDocumentRules.jurisdictionId) }],
      ...options,
    });
  }

  // Returns the rule of a country, or of one of its regions, if it has one
  async findByPlace(countryCode: string, jurisdictionId: string | null): Promise<TransportDocumentRule | undefined> {
    const [rule] = await this.db
      .select()
      .from(transportDocumentRules)
      .where(
        and(
          eq(transportDocumentRules.countryCode, countryCode),
          jurisdictionId
            ? eq(transportDocumentRules.jurisdictionId, jurisdictionId)
            : isNull(transportDocumentRules.jurisdictionId),
        ),
      )
      .limit(1);
    return rule;
  }

  // Returns the rule for what is sent from a place: its region's own, else its country's
  async findApplicable(countryCode: string, jurisdictionId: string | null): Promise<TransportDocumentRule | undefined> {
    const [rule] = await this.db
      .select()
      .from(transportDocumentRules)
      .where(
        and(
          eq(transportDocumentRules.countryCode, countryCode),
          jurisdictionId
            ? or(
                eq(transportDocumentRules.jurisdictionId, jurisdictionId),
                isNull(transportDocumentRules.jurisdictionId),
              )
            : isNull(transportDocumentRules.jurisdictionId),
        ),
      )
      .orderBy(sql`${transportDocumentRules.jurisdictionId} is null`)
      .limit(1);
    return rule;
  }

  // Returns a tax jurisdiction's country, if it exists
  findJurisdiction(jurisdictionId: string): Promise<Pick<TaxJurisdiction, 'countryCode'> | undefined> {
    return this.db
      .select({ countryCode: taxJurisdictions.countryCode })
      .from(taxJurisdictions)
      .where(eq(taxJurisdictions.id, jurisdictionId))
      .then(([jurisdiction]) => jurisdiction);
  }
}
