import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNotNull, isNull, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { findStandardMeasure, rowIsReferenced, type Uom, type UomMeasure, uom, uomMeasures } from '@/db/schema';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  // Returns the organization's row of a measure by its key: a standard measure's code, or a row's id
  findByKey(key: string): Promise<UomMeasure | undefined> {
    return this.query.findFirst({ where: UUID.test(key) ? { id: key } : { standardCode: key } });
  }

  // Returns a measure by its key with its main unit, for adding a unit to it. A standard measure the organization has not
  // added is also found by its name, as its own measure of that name becomes the standard one
  async findWithMainUnit(key: string): Promise<{ measure: UomMeasure | undefined; mainUnit: Uom | undefined }> {
    const standard = findStandardMeasure(key);
    const sameName = standard && {
      RAW: (row: typeof uomMeasures) => sql`lower(${row.name}) = lower(${standard.name})`,
    };
    const found = await this.query.findFirst({
      where: sameName
        ? { OR: [{ standardCode: key }, sameName] }
        : UUID.test(key)
          ? { id: key }
          : { standardCode: key },
      // The standard one first
      orderBy: { standardCode: 'asc' },
      with: { uom: { where: { baseUnitId: { isNull: true } } } },
    });
    if (!found) return { measure: undefined, mainUnit: undefined };
    const { uom: mainUnits, ...measure } = found;
    return { measure, mainUnit: mainUnits[0] };
  }

  // Returns the measures the organization has, or the one a key names, each with its main unit, how many units it holds and
  // whether properties use it
  findWithUse(key?: string): Promise<MeasureUse[]> {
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
        key === undefined ? undefined : UUID.test(key) ? eq(uomMeasures.id, key) : eq(uomMeasures.standardCode, key),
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
