import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemUomConversion,
  inventoryItems,
  inventoryItemUomConversions,
  supplierItems,
  uom,
} from '@/db/schema';

// An item's primary unit: what its conversions are counted in, and whether it takes decimals
export type PrimaryUnit = { id: string; symbol: string; allowDecimal: boolean };

export type ConversionWithUom = InventoryItemUomConversion & {
  uomName: string;
  uomSymbol: string;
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

  // Returns the unit an inventory item is displayed in
  async findInventoryItemDisplayUomId(inventoryItemId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ displayUomId: inventoryItems.displayUomId })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row?.displayUomId;
  }

  // True when a supplier item is priced in this (inventory item, UOM) pair — deleting the conversion would orphan it,
  // so the delete is blocked.
  async isUsedBySupplierItem(inventoryItemId: string, uomId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ one: sql<number>`1` })
      .from(supplierItems)
      .where(and(eq(supplierItems.inventoryItemId, inventoryItemId), eq(supplierItems.uomId, uomId)))
      .limit(1);
    return !!row;
  }

  // UOM ids referenced by supplier items for this inventory item — drives per-row canDelete.
  async findUomIdsUsedBySupplierItems(inventoryItemId: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ uomId: supplierItems.uomId })
      .from(supplierItems)
      .where(eq(supplierItems.inventoryItemId, inventoryItemId));
    return rows.map((r) => r.uomId);
  }
}
