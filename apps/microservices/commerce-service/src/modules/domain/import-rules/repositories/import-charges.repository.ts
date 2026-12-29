import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import { type ImportCharge, importChargeBases, importCharges, importTariffs } from '@/db/schema';

export type ImportChargeRow = ImportCharge & {
  baseCharges: { id: string; name: string }[];
  tariffCount: number;
};

const baseCharges = alias(importCharges, 'base_charges');

@Injectable()
export class ImportChargesDomainRepository extends PrimaryBaseRepository<typeof importCharges> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importCharges);
  }

  // Sets the charges a charge is based on: the given ones and no other
  async replaceBases(chargeId: string, baseChargeIds: string[]): Promise<void> {
    await this.db.delete(importChargeBases).where(eq(importChargeBases.chargeId, chargeId));
    if (baseChargeIds.length === 0) return;
    await this.db.insert(importChargeBases).values(baseChargeIds.map((baseChargeId) => ({ chargeId, baseChargeId })));
  }

  // Returns one page of charges with the charges each is based on and how many tariffs it has
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ImportChargeRow[]; count: number }> {
    const bases = this.db
      .select({
        rows: sql`jsonb_agg(jsonb_build_object('id', ${baseCharges.id}, 'name', ${baseCharges.name}) order by ${baseCharges.sequence})`,
      })
      .from(importChargeBases)
      .innerJoin(baseCharges, eq(baseCharges.id, importChargeBases.baseChargeId))
      .where(eq(importChargeBases.chargeId, importCharges.id));
    return this.findAllAndCount<ImportChargeRow>({
      select: {
        ...getColumns(importCharges),
        baseCharges: sql<{ id: string; name: string }[]>`coalesce((${bases}), '[]'::jsonb)`,
        tariffCount: this.db.$count(importTariffs, eq(importTariffs.chargeId, importCharges.id)),
      },
      ...options,
    });
  }

  // Returns the country's charge with the code or the place in the sequence, if another one has it
  async findConflict(
    countryCode: string,
    taken: { code: string } | { sequence: number },
    exceptId?: string,
  ): Promise<ImportCharge | undefined> {
    const [charge] = await this.db
      .select()
      .from(importCharges)
      .where(
        and(
          eq(importCharges.countryCode, countryCode),
          'code' in taken ? eq(importCharges.code, taken.code) : eq(importCharges.sequence, taken.sequence),
          exceptId ? ne(importCharges.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    return charge;
  }

  // Returns the charges with the given ids
  findByIds(ids: string[]): Promise<ImportCharge[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db.select().from(importCharges).where(inArray(importCharges.id, ids));
  }

  // Returns the charges based on a charge, in sequence
  findBasedOn(chargeId: string): Promise<ImportCharge[]> {
    return this.db
      .select(getColumns(importCharges))
      .from(importCharges)
      .innerJoin(importChargeBases, eq(importChargeBases.chargeId, importCharges.id))
      .where(eq(importChargeBases.baseChargeId, chargeId))
      .orderBy(asc(importCharges.sequence));
  }
}
