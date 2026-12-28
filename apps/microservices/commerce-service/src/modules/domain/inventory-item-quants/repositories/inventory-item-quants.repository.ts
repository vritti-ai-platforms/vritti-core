import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  notInArray,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SelectPageOptions } from '@vritti/api-sdk/select';
import {
  type DisplayUnitRatios,
  displayUnitRatios,
  type InventoryItemQuant,
  type InventoryItemSerial,
  type InventoryItemType,
  type InventoryPickStrategy,
  type InventoryTracking,
  inventoryItemLots,
  inventoryItemQuants,
  inventoryItemSerials,
  inventoryItemSites,
  inventoryItems,
  inventoryItemUomConversions,
  inventoryStockLevels,
  LocationRoleValues,
  locations,
  quantInTransit,
  quantOnHand,
  type SerialStatus,
  SerialStatusValues,
  UomSizeKindValues,
  unitByBatchSymbol,
  uom,
} from '@/db/schema';

export type InventoryItemQuantWithRefs = InventoryItemQuant & {
  locationName: string | null;
  locationPath: string | null;
  lotNumber: string | null;
  manufacturingDate: string | null;
  expiryDate: string | null;
  // The unit its pieces are counted in, for an item counted in pieces of its own weight
  packUomSymbol: string | null;
  displayUnitRatios: DisplayUnitRatios;
};

// The unit an item counts its pieces in
const pieceUom = alias(uom, 'piece_uom');

// What picking needs to know of a stock item: its unit and the order its stock is taken in
export interface PickItemRow {
  inventoryItemId: string;
  type: InventoryItemType;
  uomSymbol: string;
  decimals: number;
  pickStrategy: InventoryPickStrategy;
  tracking: InventoryTracking;
  // Grams per stock unit
  weight: number | null;
  // The unit its batches are counted in piece by piece, each batch at its own weight; null for any other item
  pieceUomId: string | null;
  pieceUomSymbol: string | null;
}

// One quant an item can be picked from, with where it is and the lot it belongs to
export interface PickQuantRow {
  quantId: string;
  inventoryItemId: string;
  locationId: string;
  locationName: string | null;
  locationPath: string | null;
  lotId: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  supplierId: string | null;
  quantity: number;
  reservedQuantity: number;
  // How many pieces it holds and has reserved, for stock counted in pieces of its own weight
  packQty: number | null;
  reservedPackQty: number;
  unitCost: bigint;
  createdAt: Date;
}

export interface LocationItemRow {
  inventoryItemId: string;
  itemName: string;
  itemSku: string;
  uomSymbol: string;
  totalQuantity: number;
  reservedQuantity: number;
  // What the batches at the location carry, and how the site values the item: at a price, or batch by batch
  batchValueMinor: bigint;
  valuationPrice: bigint | null;
  valuedPerBatch: boolean | null;
  costCurrency: string | null;
  batchCount: number;
  // Pieces held and still free, for an item counted in pieces of its own weight
  packQty: number | null;
  availablePackQty: number | null;
  packUomSymbol: string | null;
  displayUnitRatios: DisplayUnitRatios;
}

export interface LocationItemQuantRow {
  quantId: string;
  lotNumber: string | null;
  expiryDate: string | null;
  quantity: number;
  reservedQuantity: number;
  packQty: number | null;
  reservedPackQty: number;
  packUomSymbol: string | null;
  unitCost: bigint;
  costCurrency: string | null;
  quantValue: bigint;
  displayUnitRatios: DisplayUnitRatios;
}

export interface GrItemQuantCostRow {
  quantId: string;
  locationName: string | null;
  lotNumber: string | null;
  quantity: number;
  unitCost: bigint;
  quantCost: bigint;
  quantValue: bigint;
  costCurrency: string | null;
  displayUnitRatios: DisplayUnitRatios;
}

// The item and site of a quant a revaluation moved
export interface RevaluedQuant {
  inventoryItemId: string;
  siteId: string;
}

@Injectable()
export class InventoryItemQuantsDomainRepository extends PrimaryBaseRepository<typeof inventoryItemQuants> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemQuants);
  }

  async findQuantsForTable(
    inventoryItemId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: InventoryItemQuantWithRefs[]; count: number }> {
    const baseWhere = eq(inventoryItemQuants.inventoryItemId, inventoryItemId);
    const combinedWhere = options.where ? and(baseWhere, options.where) : baseWhere;
    return this.findAllAndCount<InventoryItemQuantWithRefs>({
      select: {
        id: inventoryItemQuants.id,
        organizationId: inventoryItemQuants.organizationId,
        siteId: inventoryItemQuants.siteId,
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        locationId: inventoryItemQuants.locationId,
        lotId: inventoryItemQuants.lotId,
        quantity: inventoryItemQuants.quantity,
        reservedQuantity: inventoryItemQuants.reservedQuantity,
        packUomId: inventoryItemQuants.packUomId,
        packQty: inventoryItemQuants.packQty,
        reservedPackQty: inventoryItemQuants.reservedPackQty,
        packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
        unitCost: inventoryItemQuants.unitCost,
        costCurrency: inventoryItemQuants.costCurrency,
        quantCost: inventoryItemQuants.quantCost,
        quantValue: inventoryItemQuants.quantValue,
        createdAt: inventoryItemQuants.createdAt,
        updatedAt: inventoryItemQuants.updatedAt,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        lotNumber: inventoryItemLots.lotNumber,
        manufacturingDate: inventoryItemLots.manufacturingDate,
        expiryDate: inventoryItemLots.expiryDate,
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemQuants.inventoryItemId), type: 'inner' },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id) },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id) },
      ],
      where: combinedWhere,
      orderBy: options.orderBy?.length ? options.orderBy : [desc(inventoryItemQuants.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Keyset page for the mobile Relay quants feed.
  async findQuantsFeedKeyset(options: { where?: SQL; orderBy: SQL[]; limit: number }): Promise<{
    rows: InventoryItemQuantWithRefs[];
    hasMore: boolean;
  }> {
    return this.findKeyset<InventoryItemQuantWithRefs>({
      select: {
        id: inventoryItemQuants.id,
        organizationId: inventoryItemQuants.organizationId,
        siteId: inventoryItemQuants.siteId,
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        locationId: inventoryItemQuants.locationId,
        lotId: inventoryItemQuants.lotId,
        quantity: inventoryItemQuants.quantity,
        reservedQuantity: inventoryItemQuants.reservedQuantity,
        packUomId: inventoryItemQuants.packUomId,
        packQty: inventoryItemQuants.packQty,
        reservedPackQty: inventoryItemQuants.reservedPackQty,
        packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
        unitCost: inventoryItemQuants.unitCost,
        costCurrency: inventoryItemQuants.costCurrency,
        quantCost: inventoryItemQuants.quantCost,
        quantValue: inventoryItemQuants.quantValue,
        createdAt: inventoryItemQuants.createdAt,
        updatedAt: inventoryItemQuants.updatedAt,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        lotNumber: inventoryItemLots.lotNumber,
        manufacturingDate: inventoryItemLots.manufacturingDate,
        expiryDate: inventoryItemLots.expiryDate,
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemQuants.inventoryItemId) },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id) },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id) },
      ],
      where: options.where,
      orderBy: options.orderBy,
      limit: options.limit,
    });
  }

  // Returns true when the quant sits in a transit location, on its way between sites
  isInTransit(quantId: string): Promise<boolean> {
    return this.exists(and(eq(inventoryItemQuants.id, quantId), quantInTransit) as SQL);
  }

  async findByIdWithRefs(id: string): Promise<InventoryItemQuantWithRefs | undefined> {
    return this.findById<InventoryItemQuantWithRefs>(id, {
      select: {
        id: inventoryItemQuants.id,
        organizationId: inventoryItemQuants.organizationId,
        siteId: inventoryItemQuants.siteId,
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        locationId: inventoryItemQuants.locationId,
        lotId: inventoryItemQuants.lotId,
        quantity: inventoryItemQuants.quantity,
        reservedQuantity: inventoryItemQuants.reservedQuantity,
        packUomId: inventoryItemQuants.packUomId,
        packQty: inventoryItemQuants.packQty,
        reservedPackQty: inventoryItemQuants.reservedPackQty,
        packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
        unitCost: inventoryItemQuants.unitCost,
        costCurrency: inventoryItemQuants.costCurrency,
        quantCost: inventoryItemQuants.quantCost,
        quantValue: inventoryItemQuants.quantValue,
        createdAt: inventoryItemQuants.createdAt,
        updatedAt: inventoryItemQuants.updatedAt,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        lotNumber: inventoryItemLots.lotNumber,
        manufacturingDate: inventoryItemLots.manufacturingDate,
        expiryDate: inventoryItemLots.expiryDate,
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemQuants.inventoryItemId), type: 'inner' },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id) },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id) },
      ],
    });
  }

  // Moves a quant's quantity, and its pieces with it when it is counted in them
  async updateQuantity(id: string, delta: number, piecesDelta?: number): Promise<InventoryItemQuant> {
    const results = await this.db
      .update(inventoryItemQuants)
      .set({
        quantity: sql`${inventoryItemQuants.quantity} + ${delta}::decimal`,
        ...(piecesDelta === undefined ? {} : { packQty: sql`${inventoryItemQuants.packQty} + ${piecesDelta}::int` }),
      })
      .where(eq(inventoryItemQuants.id, id))
      .returning();

    return results[0] as InventoryItemQuant;
  }

  // Returns the unit the item's batches are counted in piece by piece, none when it has no such unit
  async findPieceUnitId(inventoryItemId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ uomId: inventoryItemUomConversions.uomId })
      .from(inventoryItemUomConversions)
      .where(
        and(
          eq(inventoryItemUomConversions.inventoryItemId, inventoryItemId),
          eq(inventoryItemUomConversions.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
        ),
      )
      .limit(1);
    return row?.uomId;
  }

  // Moves how much of the quant is set aside for orders, with its pieces when it is counted in them: up when stock is
  // held, down when it is freed or leaves
  async adjustReserved(id: string, delta: number, piecesDelta?: number): Promise<void> {
    await this.db
      .update(inventoryItemQuants)
      .set({
        reservedQuantity: sql`GREATEST(0, ${inventoryItemQuants.reservedQuantity} + ${delta}::decimal)`,
        ...(piecesDelta === undefined
          ? {}
          : { reservedPackQty: sql`GREATEST(0, ${inventoryItemQuants.reservedPackQty} + ${piecesDelta}::int)` }),
      })
      .where(eq(inventoryItemQuants.id, id));
  }

  // Decrements quant_value by ROUND(unit_cost × qtyOut); clears it to 0 once quantity has reached 0 (read
  // post-decrement), absorbing the rounding residual on final depletion.
  async applyOutflowValue(quantId: string, qtyOut: number): Promise<InventoryItemQuant> {
    const results = await this.db
      .update(inventoryItemQuants)
      .set({
        quantValue: sql`CASE WHEN ${inventoryItemQuants.quantity} = 0 THEN 0
          ELSE GREATEST(0, ${inventoryItemQuants.quantValue} - ROUND(${inventoryItemQuants.unitCost}::numeric * ${qtyOut})::bigint) END`,
      })
      .where(eq(inventoryItemQuants.id, quantId))
      .returning();
    return results[0] as InventoryItemQuant;
  }

  // Adds to both quant_cost and quant_value (a freshly received slice or a positive adjust inflow).
  async addQuantCostValue(quantId: string, addCost: bigint, addValue: bigint): Promise<InventoryItemQuant> {
    const results = await this.db
      .update(inventoryItemQuants)
      .set({
        quantCost: sql`${inventoryItemQuants.quantCost} + ${addCost}`,
        quantValue: sql`${inventoryItemQuants.quantValue} + ${addValue}`,
      })
      .where(eq(inventoryItemQuants.id, quantId))
      .returning();
    return results[0] as InventoryItemQuant;
  }

  // Moves a quant's cost laid in by the full cost difference and its value by the on-hand share, then re-derives its
  // unit cost from the value per unit left so later outflows carry the revalued cost
  async revalueQuant(quantId: string, costDelta: bigint, onHandDelta: bigint): Promise<RevaluedQuant> {
    const revaluedPerUnit = sql`round((${inventoryItemQuants.quantValue} + ${onHandDelta}) / ${inventoryItemQuants.quantity})`;
    const [quant] = await this.db
      .update(inventoryItemQuants)
      .set({
        quantCost: sql`${inventoryItemQuants.quantCost} + ${costDelta}`,
        quantValue: sql`${inventoryItemQuants.quantValue} + ${onHandDelta}`,
        unitCost: sql`case when ${inventoryItemQuants.quantity} > 0 and ${revaluedPerUnit} > 0
          then ${revaluedPerUnit}::bigint else ${inventoryItemQuants.unitCost} end`,
      })
      .where(eq(inventoryItemQuants.id, quantId))
      .returning({ inventoryItemId: inventoryItemQuants.inventoryItemId, siteId: inventoryItemQuants.siteId });
    if (!quant) throw new NotFoundException('Stock to revalue was not found.');
    return quant;
  }

  async createQuant(data: typeof inventoryItemQuants.$inferInsert): Promise<InventoryItemQuant> {
    const results = await this.db.insert(inventoryItemQuants).values(data).returning();
    return results[0] as InventoryItemQuant;
  }

  // Quants resolved from a GR-item's lines, with location + lot labels and the denormalized landed cost.
  async findCostsByGrItemId(grItemId: string): Promise<GrItemQuantCostRow[]> {
    const rows = await this.db
      .select({
        quantId: inventoryItemQuants.id,
        locationName: locations.name,
        lotNumber: inventoryItemLots.lotNumber,
        quantity: inventoryItemQuants.quantity,
        unitCost: inventoryItemQuants.unitCost,
        quantCost: inventoryItemQuants.quantCost,
        quantValue: inventoryItemQuants.quantValue,
        costCurrency: inventoryItemQuants.costCurrency,
        displayUnitRatios: displayUnitRatios(),
      })
      .from(inventoryItemQuants)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemQuants.inventoryItemId))
      .leftJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .where(
        sql`${inventoryItemQuants.id} IN (
          SELECT resolved_quant_id FROM ${sql.identifier('commerce')}.goods_receipt_lines
          WHERE goods_receipt_item_id = ${grItemId} AND resolved_quant_id IS NOT NULL
        )`,
      )
      .orderBy(inventoryItemQuants.createdAt);
    return rows.map((r) => ({
      ...r,
      unitCost: BigInt(r.unitCost as unknown as string),
      quantCost: BigInt(r.quantCost as unknown as string),
      quantValue: BigInt(r.quantValue as unknown as string),
    }));
  }

  // Returns the tracking type for an item (none | lot | item)
  async findItemTracking(inventoryItemId: string): Promise<InventoryTracking> {
    const rows = await this.db
      .select({ tracking: inventoryItems.tracking })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    const tracking = rows[0]?.tracking;
    if (!tracking) throw new Error(`Inventory item ${inventoryItemId} not found.`);
    return tracking;
  }

  // Finds the quant a receipt merges into: same item, location, lot, supplier, unit cost and unit its pieces are counted
  // in; a null lot, supplier or piece unit matches only a quant without one
  async findByItemLocationLotSupplierCost(
    inventoryItemId: string,
    locationId: string,
    lotId: string | null,
    supplierId: string | null,
    unitCost: bigint,
    packUomId: string | null,
  ): Promise<InventoryItemQuant | undefined> {
    const condition = and(
      eq(inventoryItemQuants.inventoryItemId, inventoryItemId),
      eq(inventoryItemQuants.locationId, locationId),
      eq(inventoryItemQuants.unitCost, unitCost),
      lotId != null ? eq(inventoryItemQuants.lotId, lotId) : isNull(inventoryItemQuants.lotId),
      supplierId != null ? eq(inventoryItemQuants.supplierId, supplierId) : isNull(inventoryItemQuants.supplierId),
      packUomId != null ? eq(inventoryItemQuants.packUomId, packUomId) : isNull(inventoryItemQuants.packUomId),
    );
    const [row] = await this.db.select().from(inventoryItemQuants).where(condition).limit(1);
    return row;
  }

  // Inserts one row per serial number into inventory_item_serials (status='AVAILABLE')
  async insertQuantItems(
    items: { inventoryItemQuantId: string; inventoryItemId: string; serialNumber: string }[],
  ): Promise<InventoryItemSerial[]> {
    if (items.length === 0) return [];
    const results = await this.db
      .insert(inventoryItemSerials)
      .values(
        items.map((item) => ({
          inventoryItemQuantId: item.inventoryItemQuantId,
          inventoryItemId: item.inventoryItemId,
          serialNumber: item.serialNumber,
          status: SerialStatusValues.AVAILABLE,
        })),
      )
      .returning();
    return results as InventoryItemSerial[];
  }

  // Returns the single serial row matching (item, serial) along with its parent quant + status.
  async findSerial(
    inventoryItemId: string,
    serialNumber: string,
  ): Promise<{ id: string; inventoryItemQuantId: string | null; status: string } | null> {
    const rows = await this.db
      .select({
        id: inventoryItemSerials.id,
        inventoryItemQuantId: inventoryItemSerials.inventoryItemQuantId,
        status: inventoryItemSerials.status,
      })
      .from(inventoryItemSerials)
      .where(
        and(
          eq(inventoryItemSerials.inventoryItemId, inventoryItemId),
          eq(inventoryItemSerials.serialNumber, serialNumber),
        ),
      )
      .limit(1);
    return (rows[0] as { id: string; inventoryItemQuantId: string | null; status: string } | undefined) ?? null;
  }

  // Validate serials belong to a quant and are AVAILABLE by serial number; returns the rows
  async loadAvailableQuantItemsBySerials(quantId: string, serials: string[]): Promise<InventoryItemSerial[]> {
    if (serials.length === 0) return [];
    const rows = await this.db
      .select()
      .from(inventoryItemSerials)
      .where(
        and(
          eq(inventoryItemSerials.inventoryItemQuantId, quantId),
          eq(inventoryItemSerials.status, SerialStatusValues.AVAILABLE),
          inArray(inventoryItemSerials.serialNumber, serials),
        ),
      );
    return rows as InventoryItemSerial[];
  }

  // How many units each quant still has free, for the quants of serial-tracked items
  async countAvailableSerials(quantIds: string[]): Promise<Map<string, number>> {
    if (quantIds.length === 0) return new Map();
    const rows = await this.db
      .select({ quantId: inventoryItemSerials.inventoryItemQuantId, count: sql<number>`count(*)`.mapWith(Number) })
      .from(inventoryItemSerials)
      .where(
        and(
          inArray(inventoryItemSerials.inventoryItemQuantId, quantIds),
          eq(inventoryItemSerials.status, SerialStatusValues.AVAILABLE),
        ),
      )
      .groupBy(inventoryItemSerials.inventoryItemQuantId);
    return new Map(rows.flatMap((row) => (row.quantId ? [[row.quantId, row.count] as const] : [])));
  }

  // The free units of the given quants, lowest serial number first. `limit` and `lock` take that many of one quant and
  // hold them for the caller's transaction
  async findAvailableSerials(
    quantIds: string[],
    options: { limit?: number; lock?: boolean } = {},
  ): Promise<InventoryItemSerial[]> {
    if (quantIds.length === 0) return [];
    const base = this.db
      .select()
      .from(inventoryItemSerials)
      .where(
        and(
          inArray(inventoryItemSerials.inventoryItemQuantId, quantIds),
          eq(inventoryItemSerials.status, SerialStatusValues.AVAILABLE),
        ),
      )
      .orderBy(asc(inventoryItemSerials.serialNumber));
    const limited = options.limit === undefined ? base : base.limit(options.limit);
    return (await (options.lock ? limited.for('update') : limited)) as InventoryItemSerial[];
  }

  // One serial, held for the caller's transaction
  async findSerialForUpdate(id: string): Promise<InventoryItemSerial | undefined> {
    const rows = await this.db.select().from(inventoryItemSerials).where(eq(inventoryItemSerials.id, id)).for('update');
    return rows[0] as InventoryItemSerial | undefined;
  }

  async setSerialStatus(ids: string[], status: SerialStatus): Promise<void> {
    if (ids.length === 0) return;
    await this.db.update(inventoryItemSerials).set({ status }).where(inArray(inventoryItemSerials.id, ids));
  }

  // Moves the units to another quant of their item, as their stock moves with them
  async moveSerials(ids: string[], quantId: string): Promise<void> {
    if (ids.length === 0) return;
    await this.db
      .update(inventoryItemSerials)
      .set({ inventoryItemQuantId: quantId })
      .where(inArray(inventoryItemSerials.id, ids));
  }

  // One quant, held for the caller's transaction
  async findQuantForUpdate(id: string): Promise<InventoryItemQuant | undefined> {
    const rows = await this.db.select().from(inventoryItemQuants).where(eq(inventoryItemQuants.id, id)).for('update');
    return rows[0] as InventoryItemQuant | undefined;
  }

  // Marks the given serials as CONSUMED (by id)
  async consumeQuantItems(quantItemIds: string[]): Promise<void> {
    if (quantItemIds.length === 0) return;
    await this.db
      .update(inventoryItemSerials)
      .set({ status: SerialStatusValues.CONSUMED })
      .where(inArray(inventoryItemSerials.id, quantItemIds));
  }

  async findLocationStockByInventoryItemId(inventoryItemId: string): Promise<
    {
      locationId: string;
      locationName: string | null;
      locationPath: string | null;
      stockedQuantity: string;
      reservedQuantity: string;
      availableQuantity: string;
    }[]
  > {
    return this.db
      .select({
        locationId: inventoryStockLevels.locationId,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        stockedQuantity: inventoryStockLevels.stockedQuantity,
        reservedQuantity: inventoryStockLevels.reservedQuantity,
        availableQuantity: inventoryStockLevels.availableQuantity,
      })
      .from(inventoryStockLevels)
      .leftJoin(locations, eq(inventoryStockLevels.locationId, locations.id))
      .where(eq(inventoryStockLevels.inventoryItemId, inventoryItemId));
  }

  // Keyset page for the mobile Relay stock-levels feed (a VIEW aggregate — not this repo's base table, so built
  // directly on this.db rather than the base findKeyset).
  async findLocationStockKeyset(options: { where: SQL; orderBy: SQL[]; limit: number }): Promise<{
    rows: {
      locationId: string;
      locationName: string | null;
      locationPath: string | null;
      stockedQuantity: string;
      reservedQuantity: string;
      availableQuantity: string;
    }[];
    hasMore: boolean;
  }> {
    const rows = await this.db
      .select({
        locationId: inventoryStockLevels.locationId,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        stockedQuantity: inventoryStockLevels.stockedQuantity,
        reservedQuantity: inventoryStockLevels.reservedQuantity,
        availableQuantity: inventoryStockLevels.availableQuantity,
      })
      .from(inventoryStockLevels)
      .leftJoin(locations, eq(inventoryStockLevels.locationId, locations.id))
      .where(options.where)
      .orderBy(...options.orderBy)
      .limit(options.limit + 1);

    const hasMore = rows.length > options.limit;
    return { rows: hasMore ? rows.slice(0, options.limit) : rows, hasMore };
  }

  // The stock unit and pick strategy of each item
  async findPickItems(inventoryItemIds: string[]): Promise<PickItemRow[]> {
    if (inventoryItemIds.length === 0) return [];
    return this.db
      .select({
        inventoryItemId: inventoryItems.id,
        type: inventoryItems.type,
        uomSymbol: uom.symbol,
        decimals: uom.decimals,
        pickStrategy: inventoryItems.pickStrategy,
        tracking: inventoryItems.tracking,
        weight: inventoryItems.weight,
        pieceUomId: inventoryItemUomConversions.uomId,
        pieceUomSymbol: pieceUom.symbol,
      })
      .from(inventoryItems)
      .innerJoin(uom, eq(inventoryItems.uomId, uom.id))
      .leftJoin(
        inventoryItemUomConversions,
        and(
          eq(inventoryItemUomConversions.inventoryItemId, inventoryItems.id),
          eq(inventoryItemUomConversions.sizeKind, UomSizeKindValues.PIECES_BY_BATCH),
        ),
      )
      .leftJoin(pieceUom, eq(pieceUom.id, inventoryItemUomConversions.uomId))
      .where(inArray(inventoryItems.id, inventoryItemIds));
  }

  // Every quant of the items that still holds stock at the site in context, oldest first, with its location, lot,
  // supplier and cost. Stock in a shipping location is left out: it is packed for an order and waits for its courier; so
  // is stock in transit, which is on its way here and not yet on hand. `lock` holds the quants for the caller's
  // transaction, so two orders packed at once cannot take the same stock
  async findPickQuants(inventoryItemIds: string[], lock = false): Promise<PickQuantRow[]> {
    if (inventoryItemIds.length === 0) return [];
    const query = this.db
      .select({
        quantId: inventoryItemQuants.id,
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        locationId: inventoryItemQuants.locationId,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        lotId: inventoryItemQuants.lotId,
        lotNumber: inventoryItemLots.lotNumber,
        expiryDate: inventoryItemLots.expiryDate,
        supplierId: inventoryItemQuants.supplierId,
        quantity: inventoryItemQuants.quantity,
        reservedQuantity: inventoryItemQuants.reservedQuantity,
        packQty: inventoryItemQuants.packQty,
        reservedPackQty: inventoryItemQuants.reservedPackQty,
        unitCost: inventoryItemQuants.unitCost,
        createdAt: inventoryItemQuants.createdAt,
      })
      .from(inventoryItemQuants)
      .innerJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .where(
        and(
          inArray(inventoryItemQuants.inventoryItemId, inventoryItemIds),
          gt(inventoryItemQuants.quantity, 0),
          notInArray(locations.locationRole, [LocationRoleValues.SHIPPING, LocationRoleValues.TRANSIT]),
        ),
      )
      .orderBy(asc(inventoryItemQuants.createdAt));
    return lock ? query.for('update', { of: inventoryItemQuants }) : query;
  }

  // Each item's stock free to take at the site: what its quants there hold beyond what is reserved, counting only the
  // quants findPickQuants picks from, so stock waiting in a shipping location or in transit is left out. Items with none
  // are absent
  async findFreeStockAtSite(siteId: string, inventoryItemIds: string[]): Promise<Map<string, number>> {
    if (inventoryItemIds.length === 0) return new Map();
    const rows = await this.db
      .select({
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        freeStock: sql<number>`sum(${inventoryItemQuants.quantity} - ${inventoryItemQuants.reservedQuantity})`.mapWith(
          Number,
        ),
      })
      .from(inventoryItemQuants)
      .innerJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .where(
        and(
          eq(inventoryItemQuants.siteId, siteId),
          inArray(inventoryItemQuants.inventoryItemId, inventoryItemIds),
          gt(inventoryItemQuants.quantity, 0),
          notInArray(locations.locationRole, [LocationRoleValues.SHIPPING, LocationRoleValues.TRANSIT]),
        ),
      )
      .groupBy(inventoryItemQuants.inventoryItemId);
    return new Map(rows.map((row) => [row.inventoryItemId, row.freeStock]));
  }

  // Groups a location's non-zero quants by inventory item: SUM(quantity), SUM(reserved), SUM(quant_value), COUNT(*) as
  // batchCount, joined to item name/code and uom symbol.
  async findItemsForLocation(
    locationId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: LocationItemRow[]; count: number }> {
    const baseWhere = and(eq(inventoryItemQuants.locationId, locationId), gt(inventoryItemQuants.quantity, 0));
    const where = options.where ? and(baseWhere, options.where) : baseWhere;

    return this.findAllAndCount<LocationItemRow>({
      select: {
        inventoryItemId: inventoryItemQuants.inventoryItemId,
        itemName: inventoryItems.name,
        itemSku: inventoryItems.sku,
        uomSymbol: uom.symbol,
        totalQuantity: sql<number>`SUM(${inventoryItemQuants.quantity})`.mapWith(Number),
        reservedQuantity: sql<number>`SUM(${inventoryItemQuants.reservedQuantity})`.mapWith(Number),
        batchValueMinor: sql<bigint>`SUM(${inventoryItemQuants.quantValue})`.mapWith((v) => BigInt(v ?? '0')),
        valuationPrice: inventoryItemSites.valuationPrice,
        valuedPerBatch: inventoryItemSites.valuedPerBatch,
        costCurrency: sql<string | null>`MAX(${inventoryItemQuants.costCurrency})`,
        batchCount: sql<number>`COUNT(*)`.mapWith(Number),
        packQty: sql<number | null>`SUM(${inventoryItemQuants.packQty})`.mapWith(Number),
        availablePackQty: sql<
          number | null
        >`SUM(${inventoryItemQuants.packQty} - ${inventoryItemQuants.reservedPackQty})`.mapWith(Number),
        packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItemQuants.inventoryItemId, inventoryItems.id), type: 'inner' },
        { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'inner' },
        {
          table: inventoryItemSites,
          on: and(
            eq(inventoryItemSites.inventoryItemId, inventoryItemQuants.inventoryItemId),
            eq(inventoryItemSites.siteId, inventoryItemQuants.siteId),
          ),
          type: 'left',
        },
      ],
      groupBy: [
        inventoryItemQuants.inventoryItemId,
        inventoryItems.id,
        inventoryItems.name,
        inventoryItems.sku,
        uom.symbol,
        inventoryItemSites.id,
      ],
      where,
      orderBy: options.orderBy?.length ? options.orderBy : [asc(inventoryItems.name)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Per-quant breakdown for a single (location, item): non-zero quants joined to locations + lots, selecting quantity,
  // reservedQuantity, unit cost, cost currency, quant value, lot number, and expiry date.
  async findItemBreakdownForLocation(locationId: string, inventoryItemId: string): Promise<LocationItemQuantRow[]> {
    const rows = await this.db
      .select({
        quantId: inventoryItemQuants.id,
        lotNumber: inventoryItemLots.lotNumber,
        expiryDate: inventoryItemLots.expiryDate,
        quantity: inventoryItemQuants.quantity,
        reservedQuantity: inventoryItemQuants.reservedQuantity,
        packQty: inventoryItemQuants.packQty,
        reservedPackQty: inventoryItemQuants.reservedPackQty,
        packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
        unitCost: inventoryItemQuants.unitCost,
        costCurrency: inventoryItemQuants.costCurrency,
        quantValue: inventoryItemQuants.quantValue,
        displayUnitRatios: displayUnitRatios(),
      })
      .from(inventoryItemQuants)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemQuants.inventoryItemId))
      .innerJoin(locations, eq(inventoryItemQuants.locationId, locations.id))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .where(
        and(
          eq(inventoryItemQuants.locationId, locationId),
          eq(inventoryItemQuants.inventoryItemId, inventoryItemId),
          gt(inventoryItemQuants.quantity, 0),
        ),
      )
      .orderBy(asc(inventoryItemQuants.createdAt));

    return rows.map((r) => ({
      quantId: r.quantId,
      lotNumber: r.lotNumber,
      expiryDate: r.expiryDate,
      quantity: Number(r.quantity ?? 0),
      reservedQuantity: Number(r.reservedQuantity ?? 0),
      packQty: r.packQty,
      reservedPackQty: r.reservedPackQty,
      packUomSymbol: r.packUomSymbol,
      unitCost: BigInt(r.unitCost as unknown as string),
      costCurrency: r.costCurrency,
      quantValue: BigInt(r.quantValue as unknown as string),
      displayUnitRatios: r.displayUnitRatios,
    }));
  }

  // One item's quant options, each by its lot and location, searched by either
  findForItemSelectOptions(page: SelectPageOptions, inventoryItemId: string) {
    return this.findForSelect({
      ...this.quantSelect(page),
      label: { default: 'lotNumber', allowed: this.quantLabels() },
      description: { default: 'pathBreadcrumb', allowed: this.quantDescriptions() },
      where: { inventoryItemId },
      conditions: [
        quantOnHand,
        ...(page.search
          ? [
              or(
                ilike(locations.name, `%${page.search}%`),
                ilike(inventoryItemLots.lotNumber, `%${page.search}%`),
              ) as SQL,
            ]
          : []),
      ],
    });
  }

  // Every item's quant options, each by its item and lot, searched by either
  findForSelectOptions(page: SelectPageOptions) {
    return this.findForSelect({
      ...this.quantSelect(page),
      label: { default: 'name', allowed: this.quantLabels() },
      description: { default: 'lotNumber', allowed: this.quantDescriptions() },
      conditions: [
        quantOnHand,
        ...(page.search
          ? [
              or(
                ilike(inventoryItems.name, `%${page.search}%`),
                ilike(inventoryItemLots.lotNumber, `%${page.search}%`),
              ) as SQL,
            ]
          : []),
      ],
    });
  }

  // What every quant picker lists by: the quant with its item, lot, location and the item's unit, soonest expiry
  // first, stock in transit left out; the search is each mode's own
  private quantSelect(page: SelectPageOptions) {
    return {
      ...page,
      search: undefined,
      value: { default: 'id', allowed: { id: inventoryItemQuants.id } },
      additionals: {
        allowed: {
          quantity: inventoryItemQuants.quantity,
          symbol: uom.symbol,
          packQty: inventoryItemQuants.packQty,
          packUomId: inventoryItemQuants.packUomId,
          packUomSymbol: unitByBatchSymbol(inventoryItems.id, UomSizeKindValues.PIECES_BY_BATCH),
          pathBreadcrumb: locations.pathBreadcrumb,
        },
      },
      orderBy: {
        default: 'expiry',
        allowed: { expiry: inventoryItemLots.expiryDate, location: locations.path },
      },
      joins: [
        {
          table: inventoryItems,
          on: eq(inventoryItemQuants.inventoryItemId, inventoryItems.id),
          type: 'inner' as const,
        },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id), type: 'left' as const },
        { table: locations, on: eq(inventoryItemQuants.locationId, locations.id), type: 'left' as const },
        { table: uom, on: eq(inventoryItems.uomId, uom.id), type: 'inner' as const },
      ],
    };
  }

  // The labels a quant picker may show
  private quantLabels() {
    return { lotNumber: inventoryItemLots.lotNumber, name: inventoryItems.name };
  }

  // The descriptions a quant picker may show
  private quantDescriptions() {
    return { pathBreadcrumb: locations.pathBreadcrumb, lotNumber: inventoryItemLots.lotNumber };
  }
}
