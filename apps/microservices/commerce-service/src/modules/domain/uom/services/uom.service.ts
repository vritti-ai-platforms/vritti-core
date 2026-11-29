import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import {
  CursorCodec,
  type KeysetOrderBy,
  KeysetProcessor,
  keysetSignature,
  type TableState,
} from '@vritti/api-sdk/data-table';
import { and, asc, desc, eq, isNotNull, isNull, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectModeQueryOf, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { uom } from '@/db/schema';
import { UomDto } from '../dto/entity/uom.dto';
import type { CreateUomDto } from '../dto/request/create-uom.dto';
import { type UOM_SELECT_MODES, UomSelectModeValues } from '../dto/request/uom-select-query.dto';
import type { UpdateUomDto } from '../dto/request/update-uom.dto';
import { UomDomainRepository } from '../repositories/uom.repository';

@Injectable()
export class UomDomainService {
  private readonly logger = new Logger(UomDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: uom.name, type: 'string' },
    symbol: { column: uom.symbol, type: 'string' },
    baseUnitId: { column: uom.baseUnitId, type: 'string' },
    // Virtual field: 'base' → base_unit_id IS NULL; 'derived' → base_unit_id IS NOT NULL
    kind: {
      type: 'string',
      expression: (value) => (value === 'base' ? isNull(uom.baseUnitId) : isNotNull(uom.baseUnitId)),
    },
    baseUomQty: { column: uom.baseUomQty, type: 'number' },
    uomQty: { column: uom.uomQty, type: 'number' },
  };

  constructor(private readonly uomRepository: UomDomainRepository) {}

  // Creates a new UOM
  async create(data: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    if (data.baseUnitId) await this.validateBaseUnitId(data.baseUnitId);

    const dup = await this.uomRepository.findBySymbol(data.symbol);
    if (dup) {
      throw new ConflictException({
        label: 'Duplicate Symbol',
        detail: `A unit with symbol "${data.symbol}" already exists.`,
      });
    }

    const entity = await this.uomRepository.create({
      dimensionId: data.dimensionId,
      name: data.name,
      symbol: data.symbol,
      baseUnitId: data.baseUnitId,
      baseUomQty: data.baseUomQty,
      uomQty: data.uomQty,
      allowDecimal: data.allowDecimal,
    });

    this.logger.log(`Created UOM: ${entity.name} (${entity.symbol})`);
    return {
      success: true,
      message: `Unit "${entity.name}" (${entity.symbol}) created successfully.`,
      data: UomDto.from(entity),
    };
  }

  // Updates a UOM
  async update(id: string, data: Omit<UpdateUomDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.uomRepository.findById(id);
    if (!existing) throw new NotFoundException('Unit of measure not found.');
    if (data.baseUnitId) await this.validateBaseUnitId(data.baseUnitId, id);
    if (data.allowDecimal === false && existing.allowDecimal) {
      const items = await this.uomRepository.countItemsWithFractionalConversions(id);
      if (items > 0) {
        throw new ConflictException({
          label: 'Fractional Conversions',
          detail: `${existing.symbol} must keep taking decimals while units hold a fraction of it, on ${pluralize('item', items, true)} counted in it. Update those conversions first.`,
          errors: [
            { field: 'allowDecimal', message: `${pluralize('item', items, true)} need decimals of ${existing.symbol}` },
          ],
        });
      }
    }

    if (data.symbol && data.symbol !== existing.symbol) {
      const dup = await this.uomRepository.findBySymbol(data.symbol);
      if (dup && dup.id !== id) {
        throw new ConflictException({
          label: 'Duplicate Symbol',
          detail: `A unit with symbol "${data.symbol}" already exists.`,
        });
      }
    }

    const updated = await this.uomRepository.update(id, data);
    this.logger.log(`Updated UOM: ${updated.name} (${updated.symbol})`);
    return { success: true, message: `Unit "${updated.name}" updated successfully.` };
  }

  // Finds a UOM by ID or throws NotFoundException
  async findById(id: string): Promise<UomDto> {
    return this.toDto(id);
  }

  // Returns paginated UOMs for the data table, scoped to a dimension; joined with base unit symbol
  async findForTable(state: TableState & { dimensionId: string }): Promise<{ result: UomDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, UomDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, UomDomainService.FIELD_MAP);
    const dimensionWhere = eq(uom.dimensionId, state.dimensionId);
    const where = and(dimensionWhere, filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, UomDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.uomRepository.findForTableWithBase({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(uom.createdAt)],
      limit,
      offset,
    });

    const referencedIds = await this.uomRepository.findReferencedIds(rows.map((r) => r.id));
    return {
      result: rows.map((row) => UomDto.from(row, !referencedIds.has(row.id), row.baseUnitSymbol)),
      count,
    };
  }

  // Keyset/cursor Relay connection of a dimension's units (base + derived) for the mobile infinite feed.
  async findForFeed(query: { dimensionId: string; limit?: number; cursor?: string }): Promise<{
    edges: { cursor: string; node: UomDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    const orderByEntries: (KeysetOrderBy & { key: string })[] = [
      { column: uom.baseUnitId, direction: 'asc', nulls: 'first', key: 'baseUnitId' },
      { column: uom.name, direction: 'asc', key: 'name' },
      { column: uom.id, direction: 'asc', key: 'id' },
    ];
    const orderBy = [sql`${uom.baseUnitId} ASC NULLS FIRST`, asc(uom.name), asc(uom.id)];

    const signature = keysetSignature(orderByEntries);
    const cursorWhere = query.cursor
      ? KeysetProcessor.buildAfter(orderByEntries, CursorCodec.decode(query.cursor, signature))
      : undefined;
    const where = and(eq(uom.dimensionId, query.dimensionId), cursorWhere);

    const limit = query.limit ?? 20;
    const { rows, hasMore } = await this.uomRepository.findKeysetWithBase({ where, orderBy, limit });

    const referencedIds = await this.uomRepository.findReferencedIds(rows.map((r) => r.id));
    const edges = rows.map((row) => ({
      cursor: CursorCodec.encode(
        orderByEntries.map((e) => (row as Record<string, unknown>)[e.key]),
        signature,
      ),
      node: UomDto.from(row, !referencedIds.has(row.id), row.baseUnitSymbol),
    }));

    return {
      edges,
      pageInfo: {
        hasNextPage: hasMore,
        endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
      },
    };
  }

  // Returns base units, optionally filtered by search
  async findBaseUnits(search: string | undefined): Promise<UomDto[]> {
    const entities = await this.uomRepository.findBaseUnits(search);
    const referencedIds = await this.uomRepository.findReferencedIds(entities.map((e) => e.id));
    return entities.map((e) => UomDto.from(e, !referencedIds.has(e.id)));
  }

  // Returns all derived units for a given base unit
  async findDerivedUnits(baseUnitId: string): Promise<UomDto[]> {
    const baseUnit = await this.uomRepository.findById(baseUnitId);
    if (!baseUnit) throw new NotFoundException('Base unit not found.');
    const entities = await this.uomRepository.findDerivedUnits(baseUnitId);
    const referencedIds = await this.uomRepository.findReferencedIds(entities.map((e) => e.id));
    return entities.map((e) => UomDto.from(e, !referencedIds.has(e.id)));
  }

  // Returns unit options in the request's mode: units lists the units by the picker's filters; itemUnits lists an item's
  // units, each with its size against the item's primary unit
  findForSelect(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case UomSelectModeValues.ITEM_UNITS:
        return this.uomRepository.findForItemUnitSelectOptions(selectPageOptions(query), query.inventoryItemId);
      default:
        return this.uomRepository.findForSelectOptions(selectPageOptions(query), {
          derivedOnly: query.derivedOnly,
          baseOnly: query.baseOnly,
          dimensionId: query.dimensionId,
          inventoryItemId: query.inventoryItemId,
          newForSupplierId: query.supplierId,
          soldBySupplierId: query.soldBySupplierId,
        });
    }
  }

  // Deletes a UOM by ID; throws ConflictException if referenced
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.uomRepository.findById(id);
    if (!existing) throw new NotFoundException('Unit of measure not found.');
    const refs = await this.uomRepository.countReferences(id);
    const refLabels: [number, string][] = [
      [refs.inventoryItems, 'inventory item'],
      [refs.supplierItems, 'supplier item'],
      [refs.derivedUnits, 'derived unit'],
      [refs.uomOverrides, 'per-item override'],
    ];
    const parts = refLabels.filter(([n]) => n > 0).map(([n, label]) => `${n} ${pluralize(label, n)}`);
    if (parts.length > 0) {
      throw new ConflictException({
        label: 'Unit In Use',
        detail: `Cannot delete "${existing.name}" — it is referenced by ${parts.join(', ')}. Remove those references first.`,
      });
    }
    await this.uomRepository.delete(id);
    this.logger.log(`Deleted UOM: ${existing.name} (${id})`);
    return { success: true, message: `Unit "${existing.name}" deleted successfully.` };
  }

  // Validates that baseUnitId exists and is not self-referencing
  private async validateBaseUnitId(baseUnitId: string, selfId?: string): Promise<void> {
    if (selfId && baseUnitId === selfId) {
      throw new BadRequestException('A unit of measure cannot reference itself as its base unit.');
    }
    const baseUnit = await this.uomRepository.findById(baseUnitId);
    if (!baseUnit) throw new BadRequestException('The specified base unit does not exist.');
  }

  // Builds a COMPLETE UomDto by id — same primitives findForFeed uses, so canDelete and baseUnitSymbol are computed
  // identically on every read path (the by-id re-read after update/create).
  private async toDto(id: string): Promise<UomDto> {
    const { result } = await this.uomRepository.findForTableWithBase({
      where: eq(uom.id, id),
      orderBy: [asc(uom.name)],
      limit: 1,
      offset: 0,
    });
    const row = result[0];
    if (!row) throw new NotFoundException('Unit of measure not found.');
    const referenced = await this.uomRepository.findReferencedIds([id]);
    return UomDto.from(row, !referenced.has(id), row.baseUnitSymbol);
  }
}
