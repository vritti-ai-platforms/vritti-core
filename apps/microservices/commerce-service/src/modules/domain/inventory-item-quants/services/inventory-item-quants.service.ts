import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { CursorCodec, type KeysetOrderBy, KeysetProcessor, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, desc, eq, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type SelectModeQueryOf, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  CostCategoryValues,
  CostDistributionMethodValues,
  type CostSourceType,
  CostSourceTypeValues,
  type InventoryItemLedgerReferenceType,
  type InventoryItemLedgerType,
  type InventoryItemLot,
  type InventoryItemQuant,
  type InventoryItemSerial,
  type InventoryTracking,
  InventoryTrackingValues,
  inventoryItemQuants,
  inventoryItems,
  inventoryStockLevels,
  locations,
  type NewInventoryItemCost,
} from '@/db/schema';
import { GoodsReceiptItemQuantsDto } from '../dto/entity/goods-receipt-item-quants.dto';
import { InventoryItemQuantDto, LocationStockDto } from '../dto/entity/inventory-item-quant.dto';
import { LocationItemDto } from '../dto/entity/location-item.dto';
import { LocationItemQuantDto } from '../dto/entity/location-item-quant.dto';
import { type QUANT_SELECT_MODES, QuantSelectModeValues } from '../dto/request/inventory-item-quants-select-query.dto';
import { InventoryItemCostsDomainRepository } from '../repositories/inventory-item-costs.repository';
import {
  InventoryItemQuantsDomainRepository,
  type RevaluedQuant,
} from '../repositories/inventory-item-quants.repository';

export type CreateQuantParams = {
  inventoryItemId: string;
  locationId: string;
  tracking: InventoryTracking;
  quantity: number;
  unitCost: bigint;
  lotId?: string | null;
  lot?: { lotNumber: string; manufacturingDate?: string | null; expiryDate: string };
  // The supplier the stock came from; stock from different suppliers is kept in separate quants
  supplierId?: string | null;
  serialNumbers?: string[];
  costCurrency?: string;
  sourceType?: CostSourceType;
  sourceId?: string;
  skipCostBaseline?: boolean;
  // How many pieces the quantity is, for an item counted in pieces of its own weight
  pieces?: number;
};

export type QuantCostAllocation = {
  quantId: string;
  allocatedAmount: bigint;
};

export type AdjustQuantParams =
  | {
      tracking: typeof InventoryTrackingValues.QUANTITY | typeof InventoryTrackingValues.LOT;
      delta: number;
      // How many pieces the change is, signed, for a quant counted in pieces
      pieces?: number;
    }
  | { tracking: typeof InventoryTrackingValues.SERIAL | typeof InventoryTrackingValues.LOT_SERIAL; serials: string[] };

@Injectable()
export class InventoryItemQuantsDomainService {
  private readonly logger = new Logger(InventoryItemQuantsDomainService.name);

  private static readonly QUANTS_FIELD_MAP: FieldMap = {
    locationName: { column: locations.name, type: 'string' },
    locationId: { column: inventoryItemQuants.locationId, type: 'string' },
    lotId: { column: inventoryItemQuants.lotId, type: 'string' },
  };
  // Search/sort for a location's grouped items table is on the joined inventory item name + code.
  private static readonly LOCATION_ITEMS_FIELD_MAP: FieldMap = {
    itemName: { column: inventoryItems.name, type: 'string' },
    itemSku: { column: inventoryItems.sku, type: 'string' },
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: InventoryItemQuantsDomainRepository,
    private readonly costsRepository: InventoryItemCostsDomainRepository,
  ) {}

  // Adds a freshly-allocated cost slice to a quant's cost + value (GR post allocation pass).
  async addQuantCostValue(quantId: string, addCost: bigint, addValue: bigint): Promise<InventoryItemQuant> {
    return this.repository.addQuantCostValue(quantId, addCost, addValue);
  }

  // Creates a new quant in its own transaction and writes the ledger entry.
  async createQuant(params: {
    inventoryItemId: string;
    locationId: string;
    quantity: number;
    unitCost: bigint;
    lotId?: string | null;
    supplierId?: string | null;
    serialNumbers?: string[];
    costCurrency?: string;
    sourceType?: CostSourceType;
    sourceId?: string;
    type: InventoryItemLedgerType;
    referenceType?: InventoryItemLedgerReferenceType;
    referenceId?: string;
    notes?: string;
  }): Promise<{ quant: InventoryItemQuant }> {
    const tracking = await this.repository.findItemTracking(params.inventoryItemId);
    const provenance = {
      supplierId: params.supplierId,
      unitCost: params.unitCost,
      costCurrency: params.costCurrency,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
    };
    let createParams: CreateQuantParams;
    if (tracking === InventoryTrackingValues.QUANTITY) {
      createParams = {
        inventoryItemId: params.inventoryItemId,
        locationId: params.locationId,
        tracking,
        quantity: params.quantity,
        ...provenance,
      };
    } else if (tracking === InventoryTrackingValues.SERIAL) {
      createParams = {
        inventoryItemId: params.inventoryItemId,
        locationId: params.locationId,
        tracking,
        quantity: params.quantity,
        serialNumbers: params.serialNumbers,
        ...provenance,
      };
    } else {
      createParams = {
        inventoryItemId: params.inventoryItemId,
        locationId: params.locationId,
        tracking,
        quantity: params.quantity,
        lotId: params.lotId,
        serialNumbers: params.serialNumbers,
        ...provenance,
      };
    }

    const quant = await this.database.runInTransaction(async () => {
      const { quant: q } = await this.createQuantScoped(createParams);
      return q;
    });

    this.logger.log(
      `Created quant ${quant.id} for item ${params.inventoryItemId} (${params.type}, qty: ${params.quantity})`,
    );
    return { quant };
  }

  // Creates or upserts a quant within a transaction.
  async createQuantScoped(
    params: CreateQuantParams,
  ): Promise<{ quant: InventoryItemQuant; lot: InventoryItemLot | null; quantItems: InventoryItemSerial[] }> {
    this.validateCreateParams(params);

    return this.database.runInTransaction(async () => {
      if (
        (params.tracking === InventoryTrackingValues.LOT || params.tracking === InventoryTrackingValues.LOT_SERIAL) &&
        params.lotId == null
      ) {
        throw new BadRequestException(
          'lotId is required for tracking=LOT or LOT_SERIAL. App-layer must resolve the lot.',
        );
      }

      const lotId = params.lotId ?? null;

      const supplierId = params.supplierId ?? null;
      const packUomId = await this.pieceUnitOf(params);

      // Merge only into a quant with the SAME supplier and unit cost — either differing ⇒ separate segment.
      const existing = await this.repository.findByItemLocationLotSupplierCost(
        params.inventoryItemId,
        params.locationId,
        lotId,
        supplierId,
        params.unitCost,
        packUomId,
      );

      // GR post passes skipCostBaseline: the allocation pass sets quant_cost/value exactly.
      const baseline = params.skipCostBaseline ? 0n : this.roundMinor(params.unitCost, params.quantity);

      let quant: InventoryItemQuant;
      if (existing) {
        quant = await this.repository.updateQuantity(existing.id, params.quantity, params.pieces);
        if (baseline > 0n) {
          quant = await this.repository.addQuantCostValue(existing.id, baseline, baseline);
        }
      } else {
        quant = await this.repository.createQuant({
          inventoryItemId: params.inventoryItemId,
          locationId: params.locationId,
          lotId,
          supplierId,
          quantity: params.quantity,
          packUomId,
          packQty: params.pieces,
          unitCost: params.unitCost,
          costCurrency: params.costCurrency,
          sourceType: params.sourceType,
          sourceId: params.sourceId,
          quantCost: baseline,
          quantValue: baseline,
        });
      }

      // Non-GR creation books its baseline as its own cost header (transfers/conversions create a fresh header for the
      // destination quant's value; the source outflow already reduced its value, so system cost nets out).
      if (baseline > 0n) {
        await this.bookBaselineCost(quant, baseline, params);
      }

      let quantItems: InventoryItemSerial[] = [];
      if (
        params.tracking === InventoryTrackingValues.SERIAL ||
        params.tracking === InventoryTrackingValues.LOT_SERIAL
      ) {
        const serials = params.serialNumbers ?? [];
        quantItems = await this.repository.insertQuantItems(
          serials.map((serialNumber) => ({
            inventoryItemQuantId: quant.id,
            inventoryItemId: params.inventoryItemId,
            serialNumber,
          })),
        );
      }

      return { quant, lot: null, quantItems };
    });
  }

  // Moves a quant's cost laid in and its on-hand value by a revaluation, re-deriving its unit cost, in the caller's transaction
  revalueQuant(quantId: string, costDelta: bigint, onHandDelta: bigint): Promise<RevaluedQuant> {
    return this.repository.revalueQuant(quantId, costDelta, onHandDelta);
  }

  // Books a cost header with one allocation per quant, in the caller's transaction
  async bookCost(cost: NewInventoryItemCost, allocations: QuantCostAllocation[]): Promise<void> {
    const costId = await this.costsRepository.insertCost(cost);
    await this.costsRepository.insertQuantCosts(allocations.map((allocation) => ({ ...allocation, costId })));
  }

  // Adjusts a quant in its own transaction and writes the ledger entry. Tracking-aware.
  async adjustQuant(params: {
    quantId: string;
    quantity: number; // signed; for tracking='SERIAL' should equal -serials.length
    serials?: string[]; // tracking='SERIAL' only
    type: InventoryItemLedgerType;
    referenceType?: InventoryItemLedgerReferenceType;
    referenceId?: string;
    notes?: string;
  }): Promise<{ quant: InventoryItemQuant }> {
    const quant = await this.repository.findByIdWithRefs(params.quantId);
    if (!quant) throw new NotFoundException('Quant not found.');

    const tracking = await this.repository.findItemTracking(quant.inventoryItemId);

    const adjustParams: AdjustQuantParams =
      tracking === InventoryTrackingValues.SERIAL || tracking === InventoryTrackingValues.LOT_SERIAL
        ? { tracking, serials: params.serials ?? [] }
        : { tracking, delta: params.quantity };

    const updated = await this.database.runInTransaction(async () => {
      const { quant: u } = await this.adjustQuantScoped(params.quantId, adjustParams);
      return u;
    });

    this.logger.log(`Adjusted quant ${updated.id} by ${params.quantity} (${params.type})`);
    return { quant: updated };
  }

  // Adjusts a quant within a transaction (no ledger — caller handles it), answering with how its value moved.
  // QUANTITY | LOT: delta-based adjustment. SERIAL | LOT_SERIAL: resolves serials → consumes those quant_items
  async adjustQuantScoped(
    quantId: string,
    params: AdjustQuantParams,
  ): Promise<{ quant: InventoryItemQuant; consumedItems: InventoryItemSerial[]; valueDelta: bigint }> {
    return this.database.runInTransaction(async () => {
      // PR4 (cost-tracking foundation, plan §6): zero-qty quants STAY — cost history, returns, and period-end snapshots
      // all read this row.
      switch (params.tracking) {
        case InventoryTrackingValues.QUANTITY:
        case InventoryTrackingValues.LOT: {
          const moved = await this.repository.updateQuantity(quantId, params.delta, params.pieces);
          this.assertPiecesMoved(moved, params.pieces);
          let quant = moved;
          // Outflow: decrement value (clears to 0 on final depletion). Inflow (rare): add baseline.
          if (params.delta < 0) {
            quant = await this.repository.applyOutflowValue(quantId, Math.abs(params.delta));
          } else if (params.delta > 0) {
            const add = this.roundMinor(quant.unitCost, params.delta);
            quant = await this.repository.addQuantCostValue(quantId, add, add);
          }
          return { quant, consumedItems: [], valueDelta: quant.quantValue - moved.quantValue };
        }
        case InventoryTrackingValues.SERIAL:
        case InventoryTrackingValues.LOT_SERIAL: {
          const items = await this.repository.loadAvailableQuantItemsBySerials(quantId, params.serials);
          if (items.length !== params.serials.length) {
            throw new BadRequestException('Some serials are not AVAILABLE or do not belong to the given quant.');
          }
          await this.repository.consumeQuantItems(items.map((i) => i.id));
          const moved = await this.repository.updateQuantity(quantId, -items.length);
          const quant = await this.repository.applyOutflowValue(quantId, items.length);
          return { quant, consumedItems: items, valueDelta: quant.quantValue - moved.quantValue };
        }
      }
    });
  }

  async findQuantById(id: string): Promise<InventoryItemQuantDto> {
    const row = await this.repository.findByIdWithRefs(id);
    if (!row) throw new NotFoundException('Quant not found.');
    return InventoryItemQuantDto.from(row, true);
  }

  // Returns a location's stocked items (grouped, non-zero), table-shaped with FilterProcessor search/sort.
  async findItemsForLocationTable(
    locationId: string,
    state: TableState,
  ): Promise<{ result: LocationItemDto[]; count: number }> {
    this.logger.log(`findItemsForLocationTable — locationId=${locationId}`);
    const filterWhere = FilterProcessor.buildWhere(
      state.filters,
      InventoryItemQuantsDomainService.LOCATION_ITEMS_FIELD_MAP,
    );
    const searchWhere = FilterProcessor.buildSearch(
      state.search,
      InventoryItemQuantsDomainService.LOCATION_ITEMS_FIELD_MAP,
    );
    const where = and(filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, InventoryItemQuantsDomainService.LOCATION_ITEMS_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findItemsForLocation(locationId, {
      where,
      orderBy: orderBy.length > 0 ? orderBy : undefined,
      limit,
      offset,
    });

    return { result: result.map((row) => LocationItemDto.from(row)), count };
  }

  async findQuantsForTable(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemQuantDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, InventoryItemQuantsDomainService.QUANTS_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, InventoryItemQuantsDomainService.QUANTS_FIELD_MAP);
    const where = and(filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, InventoryItemQuantsDomainService.QUANTS_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findQuantsForTable(inventoryItemId, {
      where,
      orderBy: orderBy.length > 0 ? orderBy : undefined,
      limit,
      offset,
    });

    return { result: result.map((row) => InventoryItemQuantDto.from(row, true)), count };
  }

  // Quants produced by a GR-item (after posting) with their landed cost, for the Items Cost dialog.
  async findCostsByGrItemId(grItemId: string): Promise<GoodsReceiptItemQuantsDto> {
    const rows = await this.repository.findCostsByGrItemId(grItemId);
    return GoodsReceiptItemQuantsDto.from(rows);
  }

  // Returns the per-quant breakdown for a single item within a location.
  async findItemBreakdownForLocation(locationId: string, itemId: string): Promise<LocationItemQuantDto[]> {
    this.logger.log(`findItemBreakdownForLocation — locationId=${locationId}, itemId=${itemId}`);
    const rows = await this.repository.findItemBreakdownForLocation(locationId, itemId);
    return rows.map((row) => LocationItemQuantDto.from(row));
  }

  // Loads the lot for a quant. Useful for stock transfers preserving source lot at destination.
  async loadLotByQuantId(quantId: string): Promise<InventoryItemLot | null> {
    const quant = await this.repository.findByIdWithRefs(quantId);
    if (!quant?.lotNumber) return null;
    return {
      id: quant.lotId as string,
      organizationId: '',
      inventoryItemId: quant.inventoryItemId,
      lotNumber: quant.lotNumber,
      manufacturingDate: quant.manufacturingDate ?? null,
      expiryDate: quant.expiryDate ?? null,
      createdAt: quant.createdAt,
      updatedAt: quant.updatedAt,
    } as InventoryItemLot;
  }

  // Keyset page of an item's quants for the mobile Relay feed (read-only).
  async findQuantsFeed(
    inventoryItemId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    edges: { cursor: string; node: InventoryItemQuantDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const orderByEntries: (KeysetOrderBy & { key: string })[] = [
      { column: inventoryItemQuants.createdAt, direction: 'desc', key: 'createdAt' },
      { column: inventoryItemQuants.id, direction: 'asc', key: 'id' },
    ];
    const orderBy = orderByEntries.map((e) => (e.direction === 'asc' ? asc(e.column) : desc(e.column)));
    const cursorWhere = cursor ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(cursor)) : undefined;
    const where = and(eq(inventoryItemQuants.inventoryItemId, inventoryItemId), cursorWhere);

    const { rows, hasMore } = await this.repository.findQuantsFeedKeyset({ where, orderBy, limit });
    const edges = rows.map((row) => ({
      cursor: CursorCodec.encode(orderByEntries.map((e) => (row as Record<string, unknown>)[e.key])),
      node: InventoryItemQuantDto.from(row, false),
    }));
    return {
      edges,
      pageInfo: { hasNextPage: hasMore, endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null },
    };
  }

  async findLocationStockByInventoryItemId(inventoryItemId: string): Promise<LocationStockDto[]> {
    const rows = await this.repository.findLocationStockByInventoryItemId(inventoryItemId);
    return rows.map((row) => {
      const dto = new LocationStockDto();
      dto.locationId = row.locationId;
      dto.locationName = row.locationName ?? null;
      dto.locationPath = row.locationPath ?? null;
      dto.stockedQuantity = Number(row.stockedQuantity);
      dto.reservedQuantity = Number(row.reservedQuantity);
      dto.availableQuantity = Number(row.availableQuantity);
      return dto;
    });
  }

  // Keyset page backing the mobile Relay stock-levels feed.
  async findLocationStockFeed(
    inventoryItemId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    edges: { cursor: string; node: LocationStockDto & { id: string } }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const orderByEntries: (KeysetOrderBy & { key: string })[] = [
      { column: locations.name, direction: 'asc', key: 'locationName' },
      { column: locations.id, direction: 'asc', key: 'locationId' },
    ];
    const orderBy = orderByEntries.map((e) => (e.direction === 'asc' ? asc(e.column) : desc(e.column)));
    const cursorWhere = cursor ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(cursor)) : undefined;
    const baseWhere = eq(inventoryStockLevels.inventoryItemId, inventoryItemId);
    const where = cursorWhere ? (and(baseWhere, cursorWhere) as SQL) : baseWhere;

    const { rows, hasMore } = await this.repository.findLocationStockKeyset({ where, orderBy, limit });
    const edges = rows.map((row) => {
      const node: LocationStockDto & { id: string } = {
        id: `${inventoryItemId}:${row.locationId}`,
        locationId: row.locationId,
        locationName: row.locationName ?? null,
        locationPath: row.locationPath ?? null,
        stockedQuantity: Number(row.stockedQuantity),
        reservedQuantity: Number(row.reservedQuantity),
        availableQuantity: Number(row.availableQuantity),
      };
      return {
        cursor: CursorCodec.encode(orderByEntries.map((e) => (row as Record<string, unknown>)[e.key])),
        node,
      };
    });
    return {
      edges,
      pageInfo: { hasNextPage: hasMore, endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null },
    };
  }

  // Returns each item's stock free to take at the site — what packing can still take there — leaving out items with none
  findFreeStockAtSite(siteId: string, inventoryItemIds: string[]): Promise<Map<string, number>> {
    return this.repository.findFreeStockAtSite(siteId, inventoryItemIds);
  }

  // Returns quant options in the request's mode: item lists one item's quants by lot and location, all every item's by
  // item and lot
  findForSelect(query: SelectModeQueryOf<typeof QUANT_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case QuantSelectModeValues.ALL:
        return this.repository.findForSelectOptions(selectPageOptions(query));
      default:
        return this.repository.findForItemSelectOptions(selectPageOptions(query), query.inventoryItemId);
    }
  }

  // Removes the costs the given sources booked with their allocations, in the caller's transaction
  async removeCostsBySources(sourceType: CostSourceType, sourceIds: string[]): Promise<void> {
    await this.costsRepository.deleteBySources(sourceType, sourceIds);
  }

  // Returns the unit new stock is counted in piece by piece, refusing it without its pieces and pieces it has no unit for
  private async pieceUnitOf(params: CreateQuantParams): Promise<string | null> {
    const pieceUnitId =
      params.tracking === InventoryTrackingValues.LOT
        ? await this.repository.findPieceUnitId(params.inventoryItemId)
        : undefined;
    if ((pieceUnitId !== undefined) === (params.pieces !== undefined)) return pieceUnitId ?? null;
    throw new ConflictException({
      label: 'Pieces Not Counted',
      detail: pieceUnitId
        ? 'This item is counted in pieces of its own weight, so its stock needs how many pieces it is.'
        : 'This item is not counted in pieces.',
    });
  }

  // Refuses a change that would leave a quant counted in pieces with a wrong count; the transaction takes it back
  private assertPiecesMoved(quant: InventoryItemQuant, pieces: number | undefined): void {
    if ((quant.packUomId !== null) === (pieces !== undefined)) return;
    throw new ConflictException({
      label: 'Pieces Not Counted',
      detail: quant.packUomId
        ? 'This stock is counted in pieces of its own weight, so the change needs how many pieces it is.'
        : 'This stock is not counted in pieces.',
    });
  }

  // Rounds unit_cost × qty to whole minor units (ROUND_HALF_UP).
  private roundMinor(unitCost: bigint, qty: number): bigint {
    return BigInt(new Decimal(unitCost.toString()).times(qty).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
  }

  // Creates a cost header + one junction row for a non-GR baseline; skips when no currency is known
  // (header.currency_code is NOT NULL).
  private async bookBaselineCost(
    quant: InventoryItemQuant,
    baseline: bigint,
    params: CreateQuantParams,
  ): Promise<void> {
    const currencyCode = params.costCurrency ?? quant.costCurrency;
    if (!currencyCode) return;
    const costId = await this.costsRepository.insertCost({
      category: CostCategoryValues.ITEM,
      totalAmount: baseline,
      currencyCode,
      sourceType: params.sourceType ?? CostSourceTypeValues.MANUAL_ADJUSTMENT,
      sourceId: params.sourceId ?? quant.id,
      distributionMethod: CostDistributionMethodValues.EQUAL,
      unallocatedAmount: 0n,
    });
    await this.costsRepository.insertQuantCosts([{ quantId: quant.id, costId, allocatedAmount: baseline }]);
  }

  private validateCreateParams(params: CreateQuantParams): void {
    if (params.quantity <= 0) {
      throw new BadRequestException('Quantity must be positive.');
    }
    if (params.unitCost <= 0n) {
      throw new BadRequestException('Unit cost must be a positive amount.');
    }
    if (params.tracking === InventoryTrackingValues.QUANTITY) {
      if (params.lot) throw new BadRequestException('lot must not be provided for tracking=QUANTITY.');
      if (params.serialNumbers?.length) {
        throw new BadRequestException('serialNumbers must not be provided for tracking=QUANTITY.');
      }
      return;
    }
    if (params.tracking === InventoryTrackingValues.LOT) {
      if (!params.lot?.lotNumber && params.lotId == null) {
        throw new BadRequestException('lot.lotNumber or a pre-resolved lotId is required for tracking=LOT.');
      }
      if (params.serialNumbers?.length) {
        throw new BadRequestException('serialNumbers must not be provided for tracking=LOT.');
      }
      return;
    }
    if (params.tracking === InventoryTrackingValues.SERIAL) {
      if (params.lot) throw new BadRequestException('lot must not be provided for tracking=SERIAL.');
      const serials = params.serialNumbers ?? [];
      if (serials.length !== params.quantity) {
        throw new BadRequestException(
          `serialNumbers.length (${serials.length}) must equal quantity (${params.quantity}).`,
        );
      }
      const unique = new Set(serials);
      if (unique.size !== serials.length) {
        throw new BadRequestException('serialNumbers must be unique within the same quant creation.');
      }
      return;
    }
    // LOT_SERIAL: lot (or pre-resolved lotId) required + serials required
    if (!params.lot?.lotNumber && params.lotId == null) {
      throw new BadRequestException('lot.lotNumber or a pre-resolved lotId is required for tracking=LOT_SERIAL.');
    }
    const serials = params.serialNumbers ?? [];
    if (serials.length !== params.quantity) {
      throw new BadRequestException(
        `serialNumbers.length (${serials.length}) must equal quantity (${params.quantity}).`,
      );
    }
    const unique = new Set(serials);
    if (unique.size !== serials.length) {
      throw new BadRequestException('serialNumbers must be unique within the same quant creation.');
    }
  }
}
