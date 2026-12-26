import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, exists, ilike, isNull, or, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  catalogPriceRecords,
  inventoryItems,
  supplierItems,
  type UomDimension,
  type UomMeasure,
  uom,
  uomDimensions,
} from '@/db/schema';

export type DimensionBaseUnitRow = { id: string; name: string; symbol: string };

@Injectable()
export class UomDimensionsDomainRepository extends PrimaryBaseRepository<typeof uomDimensions> {
  constructor(database: PrimaryDatabaseService) {
    super(database, uomDimensions);
  }

  async findByCode(code: string): Promise<UomDimension | undefined> {
    return this.model.findFirst({ where: { code } });
  }

  // The organization's dimension of weights, or of volumes
  async findByMeasure(measure: UomMeasure): Promise<UomDimension | undefined> {
    return this.model.findFirst({ where: { measure } });
  }

  // Whether a price record is entered per a unit of this dimension, or holds scales counted in one
  async hasPriceRecords(id: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: uom.id })
      .from(uom)
      .where(
        and(
          eq(uom.dimensionId, id),
          exists(
            this.db
              .select({ id: catalogPriceRecords.id })
              .from(catalogPriceRecords)
              .where(or(eq(catalogPriceRecords.uomId, uom.id), eq(catalogPriceRecords.scaleUomId, uom.id))),
          ),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  // Returns dimensions, optionally filtered by name or code search
  async findAllOrSearch(search?: string): Promise<UomDimension[]> {
    const where = search
      ? or(ilike(uomDimensions.name, `%${search}%`), ilike(uomDimensions.code, `%${search}%`))
      : undefined;
    return this.db.select().from(uomDimensions).where(where).orderBy(uomDimensions.name);
  }

  // Returns the dimension's base units by name
  findBaseUnits(dimensionId: string): Promise<DimensionBaseUnitRow[]> {
    return this.db
      .select({ id: uom.id, name: uom.name, symbol: uom.symbol })
      .from(uom)
      .where(and(eq(uom.dimensionId, dimensionId), isNull(uom.baseUnitId)))
      .orderBy(uom.name);
  }

  // Counts external entities (inventory items, supplier items) that reference any UOM in this dimension.
  async countReferences(id: string): Promise<{ inventoryItems: number; supplierItems: number }> {
    const [invResult, suppResult] = await Promise.all([
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(inventoryItems)
        .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
        .where(eq(uom.dimensionId, id)),
      this.db
        .select({ count: sql<number>`count(*)` })
        .from(supplierItems)
        .innerJoin(uom, eq(uom.id, supplierItems.uomId))
        .where(eq(uom.dimensionId, id)),
    ]);
    return {
      inventoryItems: Number(invResult[0]?.count ?? 0),
      supplierItems: Number(suppResult[0]?.count ?? 0),
    };
  }

  // Bulk-deletes all UOMs in a dimension (used to cascade on dimension delete)
  async deleteUomsByDimensionId(id: string): Promise<void> {
    await this.db.delete(uom).where(eq(uom.dimensionId, id));
  }
}
