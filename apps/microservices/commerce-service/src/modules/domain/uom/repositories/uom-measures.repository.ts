import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNotNull, isNull, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { rowIsReferenced, type UomMeasure, uom, uomMeasures } from '@/db/schema';

export type MeasureUse = Pick<UomMeasure, 'id' | 'standardCode' | 'name'> & {
  mainUnitSymbol: string | null;
  unitsOn: number;
  isUsed: boolean;
};

@Injectable()
export class UomMeasuresDomainRepository extends PrimaryBaseRepository<typeof uomMeasures> {
  constructor(database: PrimaryDatabaseService) {
    super(database, uomMeasures);
  }

  // Returns the id and name of the measure of a name, whatever its capitals
  findByName(name: string): Promise<Pick<UomMeasure, 'id' | 'name'> | undefined> {
    return this.query.findFirst({
      columns: { id: true, name: true },
      where: { RAW: (measure) => sql`lower(${measure.name}) = lower(${name})` },
    });
  }

  // Returns the measures the organization has, or the one a key names, each with its main unit, how many units it holds and
  // whether properties use it
  findWithUse(which: { id?: string; standardCode?: string } = {}): Promise<MeasureUse[]> {
    return this.db
      .select({
        id: uomMeasures.id,
        standardCode: uomMeasures.standardCode,
        name: uomMeasures.name,
        mainUnitSymbol: sql<string | null>`(${this.db
          .select({ symbol: uom.symbol })
          .from(uom)
          .where(and(eq(uom.measureId, uomMeasures.id), isNull(uom.baseUnitId)))
          .limit(1)})`,
        unitsOn: this.db.$count(uom, eq(uom.measureId, uomMeasures.id)),
        isUsed: sql<boolean>`${rowIsReferenced(uomMeasures, uomMeasures.id, [uom])}`,
      })
      .from(uomMeasures)
      .where(
        and(
          which.id === undefined ? undefined : eq(uomMeasures.id, which.id),
          which.standardCode === undefined ? undefined : eq(uomMeasures.standardCode, which.standardCode),
        ),
      )
      .orderBy(uomMeasures.name);
  }

  // Removes the organization's row of a standard measure once no unit or property points at it
  async deleteStandardIfEmpty(id: string): Promise<void> {
    await this.deleteMany(
      and(
        eq(uomMeasures.id, id),
        isNotNull(uomMeasures.standardCode),
        not(sql`${rowIsReferenced(uomMeasures, uomMeasures.id)}`),
      ) as SQL,
    );
  }
}
