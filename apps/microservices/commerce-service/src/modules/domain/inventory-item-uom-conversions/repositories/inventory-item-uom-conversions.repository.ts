import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, gt, inArray, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type FigureUnit,
  type InventoryItemUomConversion,
  type InventoryTracking,
  inventoryItemQuants,
  inventoryItems,
  inventoryItemUomConversions,
  itemUnitRecords,
  UomSizeKindValues,
  uom,
  uomMeasures,
} from '@/db/schema';

// An item's primary unit: what its conversions are counted in, and the decimals it takes, with how the item is tracked
export type PrimaryUnit = { id: string; symbol: string; decimals: number; tracking: InventoryTracking };

export type ConversionWithUom = InventoryItemUomConversion & {
  uomName: string;
  uomSymbol: string;
  uomDecimals: number;
  uomGroupId: string;
};

function buildJoinedSelect() {
  return {
    id: inventoryItemUomConversions.id,
    organizationId: inventoryItemUomConversions.organizationId,
    inventoryItemId: inventoryItemUomConversions.inventoryItemId,
    uomId: inventoryItemUomConversions.uomId,
    primaryUomQty: inventoryItemUomConversions.primaryUomQty,
    uomQty: inventoryItemUomConversions.uomQty,
    sizeKind: inventoryItemUomConversions.sizeKind,
    tolerancePercent: inventoryItemUomConversions.tolerancePercent,
    weight: inventoryItemUomConversions.weight,
    volume: inventoryItemUomConversions.volume,
    length: inventoryItemUomConversions.length,
    width: inventoryItemUomConversions.width,
    height: inventoryItemUomConversions.height,
    weightUomId: inventoryItemUomConversions.weightUomId,
    volumeUomId: inventoryItemUomConversions.volumeUomId,
    sizeUomId: inventoryItemUomConversions.sizeUomId,
    createdAt: inventoryItemUomConversions.createdAt,
    updatedAt: inventoryItemUomConversions.updatedAt,
    uomName: uom.name,
    uomSymbol: uom.symbol,
    uomDecimals: uom.decimals,
    uomGroupId: sql<string>`coalesce(${uom.baseUnitId}, ${uom.id})`,
  };
}

@Injectable()
export class InventoryItemUomConversionsDomainRepository extends PrimaryBaseRepository<
  typeof inventoryItemUomConversions
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemUomConversions);
  }

  // Returns paginated, filtered, sorted UOM overrides for an inventory item with joined UOM details
  async findForTable(
    inventoryItemId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: ConversionWithUom[]; count: number }> {
    const baseWhere = eq(inventoryItemUomConversions.inventoryItemId, inventoryItemId);
    const combinedWhere = options.where ? and(baseWhere, options.where) : baseWhere;

    const { result, count } = await this.findAllAndCount<ConversionWithUom>({
      select: buildJoinedSelect(),
      joins: [{ table: uom, on: eq(inventoryItemUomConversions.uomId, uom.id), type: 'inner' }],
      where: combinedWhere,
      orderBy: options.orderBy ?? [asc(inventoryItemUomConversions.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });

    return { result: result as ConversionWithUom[], count };
  }

  // Returns a single UOM conversion by ID with joined UOM details
  async findByIdWithUom(id: string): Promise<ConversionWithUom | undefined> {
    return this.findById<ConversionWithUom>(id, {
      select: buildJoinedSelect(),
      joins: [{ table: uom, on: eq(inventoryItemUomConversions.uomId, uom.id), type: 'inner' }],
    });
  }

  // Returns an override by composite key (inventory item + UOM) for duplicate detection
  async findByInventoryItemAndUom(
    inventoryItemId: string,
    uomId: string,
  ): Promise<InventoryItemUomConversion | undefined> {
    return this.model.findFirst({ where: { inventoryItemId, uomId } });
  }

  // Returns the primary unit of a given inventory item, with its symbol and whether it takes decimals
  async findInventoryItemPrimaryUom(inventoryItemId: string): Promise<PrimaryUnit | undefined> {
    const [row] = await this.db
      .select({ id: uom.id, symbol: uom.symbol, decimals: uom.decimals, tracking: inventoryItems.tracking })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row;
  }

  // Returns the unit of the item whose size is measured batch by batch, if it has one
  async findUnitByBatch(inventoryItemId: string): Promise<{ id: string; symbol: string } | undefined> {
    const [row] = await this.db
      .select({ id: inventoryItemUomConversions.id, symbol: uom.symbol })
      .from(inventoryItemUomConversions)
      .innerJoin(uom, eq(uom.id, inventoryItemUomConversions.uomId))
      .where(
        and(
          eq(inventoryItemUomConversions.inventoryItemId, inventoryItemId),
          ne(inventoryItemUomConversions.sizeKind, UomSizeKindValues.FIXED),
        ),
      )
      .limit(1);
    return row;
  }

  // Returns whether a site the request reaches holds stock of the item
  async hasStock(inventoryItemId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: inventoryItemQuants.id })
      .from(inventoryItemQuants)
      .where(and(eq(inventoryItemQuants.inventoryItemId, inventoryItemId), gt(inventoryItemQuants.quantity, 0)))
      .limit(1);
    return !!row;
  }

  // Returns the units figures are entered in, by id, with what each measures and its size
  async findFigureUnits(uomIds: string[]): Promise<Map<string, FigureUnit>> {
    if (uomIds.length === 0) return new Map();
    const units = await this.db
      .select({
        id: uom.id,
        symbol: uom.symbol,
        measure: uomMeasures.standardCode,
        baseUomQty: uom.baseUomQty,
        uomQty: uom.uomQty,
        baseOffset: uom.baseOffset,
      })
      .from(uom)
      .leftJoin(uomMeasures, eq(uomMeasures.id, uom.measureId))
      .where(inArray(uom.id, uomIds));
    return new Map(units.map((unit) => [unit.id, unit]));
  }

  // Returns the group of the unit an inventory item is displayed in
  async findInventoryItemDisplayUnitGroup(inventoryItemId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ groupId: sql<string>`coalesce(${uom.baseUnitId}, ${uom.id})` })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.displayUomId))
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row?.groupId;
  }

  // Returns whether the item has records in a unit of the group: supplier items, quotations, orders, receipts and the like
  async isGroupInUse(inventoryItemId: string, groupId: string): Promise<boolean> {
    const records = itemUnitRecords().as('records');
    const [row] = await this.db
      .select({ one: sql<number>`1` })
      .from(records)
      .innerJoin(uom, eq(uom.id, records.uomId))
      .where(
        and(eq(records.inventoryItemId, inventoryItemId), sql`coalesce(${uom.baseUnitId}, ${uom.id}) = ${groupId}`),
      )
      .limit(1);
    return !!row;
  }

  // Returns the groups of the units the item has records in
  async findUnitGroupsInUse(inventoryItemId: string): Promise<string[]> {
    const records = itemUnitRecords().as('records');
    const rows = await this.db
      .selectDistinct({ groupId: sql<string>`coalesce(${uom.baseUnitId}, ${uom.id})` })
      .from(records)
      .innerJoin(uom, eq(uom.id, records.uomId))
      .where(eq(records.inventoryItemId, inventoryItemId));
    return rows.map((row) => row.groupId);
  }
}
