import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  catalogPriceRecordScales,
  catalogPriceRecords,
  type PriceElement,
  priceElements,
  priceSearchSequences,
  pricingSchemeSteps,
} from '@/db/schema';

export type PriceElementRow = PriceElement & {
  priceSearchSequenceName: string | null;
  schemeCount: number;
};

@Injectable()
export class PriceElementsDomainRepository extends PrimaryBaseRepository<typeof priceElements> {
  constructor(database: PrimaryDatabaseService) {
    super(database, priceElements);
  }

  async findDetailById(id: string): Promise<PriceElementRow | undefined> {
    return this.findById<PriceElementRow>(id, { select: this.selection(), joins: this.joins() });
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PriceElementRow[]; count: number }> {
    return this.findAllAndCount<PriceElementRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Whether a search sequence of this organization exists, read here rather than through its own module
  async searchSequenceExists(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: priceSearchSequences.id })
      .from(priceSearchSequences)
      .where(eq(priceSearchSequences.id, id))
      .limit(1);
    return row !== undefined;
  }

  // Whether any price record of this element holds scales, read here rather than through the catalogs module
  async hasScaledRecords(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: catalogPriceRecordScales.id })
      .from(catalogPriceRecordScales)
      .innerJoin(catalogPriceRecords, eq(catalogPriceRecords.id, catalogPriceRecordScales.priceRecordId))
      .where(eq(catalogPriceRecords.priceElementId, id))
      .limit(1);
    return row !== undefined;
  }

  // Reports which of the two unique keys another price element already holds, in one pass
  async findConflicts(
    name: string,
    code: string | undefined,
    excludeId?: string,
  ): Promise<{ nameTaken: boolean; codeTaken: boolean }> {
    const other = excludeId ? sql`${priceElements.id} <> ${excludeId}` : sql`true`;
    const nameMatch = sql`lower(${priceElements.name}) = lower(${name})`;
    const codeMatch = code ? sql`${priceElements.code} = ${code}` : sql`false`;

    const [row] = await this.db
      .select({
        nameTaken: sql<boolean>`coalesce(bool_or(${nameMatch}), false)`,
        codeTaken: sql<boolean>`coalesce(bool_or(${codeMatch}), false)`,
      })
      .from(priceElements)
      .where(sql`${other} and (${nameMatch} or ${codeMatch})`);

    return row ?? { nameTaken: false, codeTaken: false };
  }

  private selection() {
    return {
      ...getColumns(priceElements),
      priceSearchSequenceName: priceSearchSequences.name,
      schemeCount: this.db.$count(pricingSchemeSteps, eq(pricingSchemeSteps.priceElementId, priceElements.id)),
    };
  }

  private joins() {
    return [
      {
        table: priceSearchSequences,
        on: eq(priceSearchSequences.id, priceElements.priceSearchSequenceId),
        type: 'left' as const,
      },
    ];
  }
}
