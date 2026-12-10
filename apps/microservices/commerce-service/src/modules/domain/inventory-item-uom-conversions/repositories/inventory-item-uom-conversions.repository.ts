import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemUomConversion,
  inventoryItems,
  inventoryItemUomConversions,
  itemUnitRecords,
  uom,
} from '@/db/schema';

// An item's primary unit: what its conversions are counted in, and whether it takes decimals
export type PrimaryUnit = { id: string; symbol: string; allowDecimal: boolean };

export type ConversionWithUom = InventoryItemUomConversion & {
  uomName: string;
  uomSymbol: string;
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
    weight: inventoryItemUomConversions.weight,
    volume: inventoryItemUomConversions.volume,
    length: inventoryItemUomConversions.length,
    width: inventoryItemUomConversions.width,
    height: inventoryItemUomConversions.height,
    createdAt: inventoryItemUomConversions.createdAt,
    updatedAt: inventoryItemUomConversions.updatedAt,
    uomName: uom.name,
    uomSymbol: uom.symbol,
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
      .select({ id: uom.id, symbol: uom.symbol, allowDecimal: uom.allowDecimal })
      .from(inventoryItems)
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row;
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
