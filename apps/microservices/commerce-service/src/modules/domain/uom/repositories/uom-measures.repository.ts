import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNull, sql } from '@vritti/api-sdk/drizzle-orm';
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

  findByStandardCode(standardCode: string): Promise<UomMeasure | undefined> {
    return this.model.findFirst({ where: { standardCode } });
  }

  // Returns the measure of a name, whatever its capitals
  async findByName(name: string): Promise<UomMeasure | undefined> {
    const [row] = await this.db
      .select()
      .from(uomMeasures)
      .where(sql`lower(${uomMeasures.name}) = lower(${name})`)
      .limit(1);
    return row;
  }

  // Returns the measures the organization has, or the one of an id, each with its main unit, how many units it holds and
  // whether properties use it
  findWithUse(id?: string): Promise<MeasureUse[]> {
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
      .where(id === undefined ? undefined : eq(uomMeasures.id, id))
      .orderBy(uomMeasures.name);
  }

  // Whether any unit or property points at the measure, past row-level security
  async isReferenced(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ referenced: sql<boolean>`${rowIsReferenced(uomMeasures, id)}` })
      .from(uomMeasures)
      .where(eq(uomMeasures.id, id));
    return row.referenced;
  }
}
