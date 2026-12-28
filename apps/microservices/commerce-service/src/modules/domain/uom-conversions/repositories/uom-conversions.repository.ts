import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, inArray, ne } from '@vritti/api-sdk/drizzle-orm';
import { inventoryItems, inventoryItemUomConversions, UomSizeKindValues, uom } from '@/db/schema';
import type { UnitByBatchDto } from '../dto/entity/unit-by-batch.dto';

export interface ConversionPair {
  primaryUomQty: number;
  uomQty: number;
}

export interface UomRow {
  name: string;
  symbol: string;
  baseUomQty: number;
  uomQty: number;
  measureId: string | null;
  baseUnitId: string | null;
  baseOffset: number | null;
  decimals: number;
}

// The unit an item's content is priced in, with how much of it the item usually holds
export interface ContentUnit extends ConversionPair {
  uomId: string;
  symbol: string;
}

@Injectable()
export class UomConversionsDomainRepository extends PrimaryBaseRepository<typeof inventoryItemUomConversions> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemUomConversions);
  }

  async findInventoryItemPrimaryUomId(inventoryItemId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ uomId: inventoryItems.uomId })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row?.uomId ?? null;
  }

  // Primary UOM id + name in one read — used by resolveFactor so it doesn't re-query the item just to label an error.
  async findInventoryItem(inventoryItemId: string): Promise<{ primaryUomId: string; name: string } | null> {
    const [row] = await this.db
      .select({ primaryUomId: inventoryItems.uomId, name: inventoryItems.name })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row ?? null;
  }

  // Primary UOM id per inventory item, for the given items
  async findInventoryItemPrimaryUomIds(inventoryItemIds: string[]): Promise<Map<string, string>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: inventoryItems.id, uomId: inventoryItems.uomId })
      .from(inventoryItems)
      .where(inArray(inventoryItems.id, inventoryItemIds));
    return new Map(rows.map((row) => [row.id, row.uomId]));
  }

  // Per-item conversion pairs of the given items, without what a batch only contains, which counts no stock
  findInventoryItemConversions(
    inventoryItemIds: string[],
  ): Promise<({ inventoryItemId: string; uomId: string } & ConversionPair)[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        inventoryItemId: inventoryItemUomConversions.inventoryItemId,
        uomId: inventoryItemUomConversions.uomId,
        primaryUomQty: inventoryItemUomConversions.primaryUomQty,
        uomQty: inventoryItemUomConversions.uomQty,
      })
      .from(inventoryItemUomConversions)
      .where(
        and(
          inArray(inventoryItemUomConversions.inventoryItemId, inventoryItemIds),
          ne(inventoryItemUomConversions.sizeKind, UomSizeKindValues.CONTENT_BY_BATCH),
        ),
      );
  }

  // The unit each of the items given is priced in by its content, by item; items with none are left out
  async findContentUnits(inventoryItemIds: string[]): Promise<Map<string, ContentUnit>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        inventoryItemId: inventoryItemUomConversions.inventoryItemId,
        uomId: inventoryItemUomConversions.uomId,
        symbol: uom.symbol,
        primaryUomQty: inventoryItemUomConversions.primaryUomQty,
        uomQty: inventoryItemUomConversions.uomQty,
      })
      .from(inventoryItemUomConversions)
      .innerJoin(uom, eq(uom.id, inventoryItemUomConversions.uomId))
      .where(
        and(
          inArray(inventoryItemUomConversions.inventoryItemId, inventoryItemIds),
          eq(inventoryItemUomConversions.sizeKind, UomSizeKindValues.CONTENT_BY_BATCH),
        ),
      );
    return new Map(rows.map(({ inventoryItemId, ...unit }) => [inventoryItemId, unit]));
  }

  // The unit of an item whose size is measured batch by batch, none when every size is fixed
  async findUnitByBatch(inventoryItemId: string): Promise<UnitByBatchDto | null> {
    const [row] = await this.db
      .select({
        uomId: inventoryItemUomConversions.uomId,
        symbol: uom.symbol,
        decimals: uom.decimals,
        primaryUomQty: inventoryItemUomConversions.primaryUomQty,
        uomQty: inventoryItemUomConversions.uomQty,
        sizeKind: inventoryItemUomConversions.sizeKind,
        tolerancePercent: inventoryItemUomConversions.tolerancePercent,
      })
      .from(inventoryItemUomConversions)
      .innerJoin(uom, eq(uom.id, inventoryItemUomConversions.uomId))
      .where(
        and(
          eq(inventoryItemUomConversions.inventoryItemId, inventoryItemId),
          ne(inventoryItemUomConversions.sizeKind, UomSizeKindValues.FIXED),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  // The unit each of the items given is counted in by the piece, by item; items counted in no pieces are left out
  async findPieceUnits(inventoryItemIds: string[]): Promise<Map<string, { uomId: string; symbol: string }>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        inventoryItemId: inventoryItemUomConversions.inventoryItemId,
        uomId: inventoryItemUomConversions.uomId,
        symbol: uom.symbol,
      })
      .from(inventoryItemUomConversions)
      .innerJoin(uom, eq(uom.id, inventoryItemUomConversions.uomId))
      .where(
        and(
          inArray(inventoryItemUomConversions.inventoryItemId, inventoryItemIds),
          eq(inventoryItemUomConversions.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
        ),
      );
    return new Map(rows.map(({ inventoryItemId, ...unit }) => [inventoryItemId, unit]));
  }

  // UOM rows of the given ids, keyed by id
  async findUoms(uomIds: string[]): Promise<Map<string, UomRow>> {
    if (uomIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        id: uom.id,
        name: uom.name,
        symbol: uom.symbol,
        baseUomQty: uom.baseUomQty,
        uomQty: uom.uomQty,
        measureId: uom.measureId,
        baseUnitId: uom.baseUnitId,
        baseOffset: uom.baseOffset,
        decimals: uom.decimals,
      })
      .from(uom)
      .where(inArray(uom.id, uomIds));
    return new Map(rows.map(({ id, ...row }) => [id, row]));
  }
}
