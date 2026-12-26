import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import {
  CursorCodec,
  type KeysetOrderBy,
  KeysetProcessor,
  keysetSignature,
  type TableState,
} from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, desc, eq, isNotNull, isNull, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectModeQueryOf, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { MAX_UOM_QTY, type Uom, uom } from '@/db/schema';
import { UomDto } from '../dto/entity/uom.dto';
import type { CreateUomDto } from '../dto/request/create-uom.dto';
import { type UOM_SELECT_MODES, UomSelectModeValues } from '../dto/request/uom-select-query.dto';
import type { UpdateUomDto } from '../dto/request/update-uom.dto';
import { UomDomainRepository } from '../repositories/uom.repository';

export type UomDimensionContext = { id: string; name: string; isPhysical: boolean };

type UnitRatio = { baseUomQty: number; uomQty: number };

export type UnitJoin = { unit: Uom; ratio: UnitRatio };

export type JoinPlan = { base: Uom; moves: UnitJoin[] };

type JoinedUnit = { row: Uom; ratio: UnitRatio; measureId: string };

const BASE_RATIO: UnitRatio = { baseUomQty: 1, uomQty: 1 };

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

  // Creates a UOM in the dimension the caller read, deriving from its base when the dimension is physical
  async create(data: CreateUomDto, dimension: UomDimensionContext): Promise<CreateResponseDto<UomDto>> {
    if (data.baseUnitId) await this.requireBaseUnit(data.baseUnitId, dimension.id);
    else await this.assertBaseAllowed(dimension);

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
      ...(data.baseUnitId ? { baseUomQty: data.baseUomQty, uomQty: data.uomQty } : BASE_RATIO),
      allowDecimal: data.allowDecimal,
    });

    this.logger.log(`Created UOM: ${entity.name} (${entity.symbol})`);
    return {
      success: true,
      message: `Unit "${entity.name}" (${entity.symbol}) created successfully.`,
      data: UomDto.from(entity),
    };
  }

  // Updates a UOM's name, symbol and decimals, and a derived unit's ratio while nothing uses it
  async update(existing: Uom, data: Omit<UpdateUomDto, 'id'>): Promise<SuccessResponseDto> {
    const ratio: UnitRatio = {
      baseUomQty: data.baseUomQty ?? existing.baseUomQty,
      uomQty: data.uomQty ?? existing.uomQty,
    };
    const ratioChanges = existing.baseUnitId !== null && !UomDomainService.sameRatio(ratio, existing);

    if (ratioChanges) await this.assertUnused(existing, 'baseUomQty', 'change its ratio');
    if (data.allowDecimal === false && existing.allowDecimal) {
      const items = await this.uomRepository.countItemsWithFractionalConversions(existing.id);
      if (items > 0) {
        throw new ConflictException({
          label: 'Decimals Needed',
          detail: `${existing.symbol} is used in fractions by ${pluralize('item', items, true)}' conversions.`,
          errors: [{ field: 'allowDecimal', message: 'Used in fractions' }],
        });
      }
      const itemsWithFractionalRecords = await this.uomRepository.findItemsWithFractionalRecords(existing.id);
      if (itemsWithFractionalRecords.length > 0) {
        throw new ConflictException({
          label: 'Decimals Needed',
          detail: `${existing.symbol} is used in fractions by ${UomDomainService.shortList(itemsWithFractionalRecords)}.`,
          errors: [
            {
              field: 'allowDecimal',
              message: 'Used in fractions',
            },
          ],
        });
      }
    }
    if (data.symbol && data.symbol !== existing.symbol) {
      const dup = await this.uomRepository.findBySymbol(data.symbol);
      if (dup && dup.id !== existing.id) {
        throw new ConflictException({
          label: 'Duplicate Symbol',
          detail: `A unit with symbol "${data.symbol}" already exists.`,
        });
      }
    }

    const updated = await this.uomRepository.update(existing.id, {
      name: data.name,
      symbol: data.symbol,
      allowDecimal: data.allowDecimal,
      ...(ratioChanges ? UomDomainService.reduced(ratio) : {}),
    });
    this.logger.log(`Updated UOM: ${updated.name} (${updated.symbol})`);
    return { success: true, message: `Unit "${updated.name}" updated successfully.` };
  }

  // Makes the planned units derive from the plan's base unit at their planned sizes
  async joinUnits(plan: JoinPlan): Promise<void> {
    for (const move of plan.moves) {
      await this.uomRepository.update(move.unit.id, { baseUnitId: plan.base.id, ...move.ratio });
    }
    this.logger.log(`Made ${pluralize('unit', plan.moves.length, true)} derive from ${plan.base.symbol}`);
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

  // Returns unit options in the request's mode: units, an item's units, a supplier's or a quotation's units of an item
  findForSelect(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    const page = selectPageOptions(query);
    switch (query.mode) {
      case UomSelectModeValues.ITEM_UNITS:
        return this.uomRepository.findForItemUnitSelectOptions(page, query.inventoryItemId);
      case UomSelectModeValues.SUPPLIER_UNITS:
        return this.uomRepository.findForSupplierUnitSelectOptions(page, query.inventoryItemId, query.supplierId);
      case UomSelectModeValues.NEW_SUPPLIER_UNITS:
        return this.uomRepository.findForNewSupplierUnitSelectOptions(
          page,
          query.inventoryItemId,
          query.supplierId,
          query.supplierItemId,
        );
      case UomSelectModeValues.QUOTATION:
        return this.uomRepository.findForQuotationUnitSelectOptions(page, query.quotationId, query.inventoryItemId);
      default:
        return this.uomRepository.findForUnitSelectOptions(page, {
          dimensionId: query.dimensionId,
          kind: query.kind,
          measure: query.measure,
        });
    }
  }

  // Returns a dimension's base units as rows
  findBaseUnitsOfDimension(dimensionId: string): Promise<Uom[]> {
    return this.uomRepository.findBaseUnitsOfDimension(dimensionId);
  }

  // Returns a UOM row by ID or throws NotFoundException
  async requireById(id: string): Promise<Uom> {
    const unit = await this.uomRepository.findById(id);
    if (!unit) throw new NotFoundException('Unit of measure not found.');
    return unit;
  }

  // Plans base units deriving from another at the given sizes, refusing a join that items' conversions disagree with
  async planJoin(base: Uom, joins: UnitJoin[]): Promise<JoinPlan> {
    const [baseUnits, ...followers] = await Promise.all([
      this.uomRepository.findDerivedUnits(base.id),
      ...joins.map((join) => this.uomRepository.findDerivedUnits(join.unit.id)),
    ]);
    const units = new Map<string, JoinedUnit>([[base.id, { row: base, ratio: BASE_RATIO, measureId: base.id }]]);
    for (const row of baseUnits) units.set(row.id, { row, ratio: row, measureId: base.id });
    const moves: UnitJoin[] = [];
    joins.forEach((join, index) => {
      units.set(join.unit.id, { row: join.unit, ratio: join.ratio, measureId: join.unit.id });
      moves.push({ unit: join.unit, ratio: UomDomainService.reduced(join.ratio) });
      for (const follower of followers[index]) {
        const ratio = UomDomainService.throughBase(follower, join.ratio);
        units.set(follower.id, { row: follower, ratio, measureId: join.unit.id });
        moves.push({ unit: follower, ratio: UomDomainService.reduced(ratio) });
      }
    });

    UomDomainService.assertRatiosFit(base, moves);
    await this.assertNoItemConversionsOn(base, moves);
    await this.assertConversionsAgree(units);
    await this.assertWholeUnitsStayWhole(units);
    return { base, moves };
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

  // Returns the base unit a new unit derives from: a base unit of the same dimension
  private async requireBaseUnit(baseUnitId: string, dimensionId: string): Promise<Uom> {
    const base = await this.uomRepository.findById(baseUnitId);
    if (base && base.dimensionId === dimensionId && base.baseUnitId === null) return base;
    throw new BadRequestException({
      label: 'Invalid Base Unit',
      detail: 'A unit derives from another unit of its dimension that is itself a base unit.',
      errors: [{ field: 'baseUnitId', message: 'Pick a base unit of this dimension' }],
    });
  }

  // Refuses a second base unit in a physical dimension: its units after the first derive from that one
  private async assertBaseAllowed(dimension: UomDimensionContext): Promise<void> {
    if (!dimension.isPhysical) return;
    const [base] = await this.uomRepository.findBaseUnitsOfDimension(dimension.id);
    if (!base) return;
    throw new BadRequestException({
      label: 'One Base Unit',
      detail: `${dimension.name} is a physical measure with ${base.symbol} as its base unit; its other units derive from ${base.symbol}.`,
      errors: [{ field: 'baseUnitId', message: `Derive it from ${base.symbol}` }],
    });
  }

  // Refuses a change to what a unit means once anything uses it: its existing figures were recorded at the old meaning
  private async assertUnused(unit: Uom, field: string, change: string): Promise<void> {
    if (!(await this.uomRepository.isReferenced(unit.id))) return;
    throw new ConflictException({
      label: 'Unit In Use',
      detail: `${unit.symbol} is already used by items, supplier items, prices or documents, so you can't ${change} — that would change what their quantities mean. Create a new unit instead.`,
      errors: [{ field, message: `${unit.symbol} is in use` }],
    });
  }

  // Refuses a join while items have their own conversion on a unit that would stop being a base unit or follow one
  private async assertNoItemConversionsOn(base: Uom, moves: UnitJoin[]): Promise<void> {
    const conversions = await this.uomRepository.findItemConversionsOn(moves.map((move) => move.unit.id));
    if (conversions.length === 0) return;
    const items = _.uniq(conversions.map((row) => row.inventoryItemName));
    const units = _.uniq(conversions.map((row) => moves.find((move) => move.unit.id === row.uomId)?.unit.symbol));
    throw new ConflictException({
      label: 'Items Convert These Units',
      detail: `Change ${UomDomainService.shortList(items)} to convert ${base.symbol} instead of ${units.join(', ')} first.`,
      errors: [{ field: 'baseUnitId', message: `${pluralize('item', items.length, true)} convert these units` }],
    });
  }

  // Refuses a join where an item's own conversion between two joining measures disagrees with the joined sizes
  private async assertConversionsAgree(units: Map<string, JoinedUnit>): Promise<void> {
    const disagreeing = (await this.uomRepository.findConversionsAmong([...units.keys()])).filter((row) => {
      const from = units.get(row.uomId);
      const to = units.get(row.primaryUomId);
      if (!from || !to || from.measureId === to.measureId) return false;
      return !UomDomainService.factor(from.ratio, to.ratio).eq(new Decimal(row.primaryUomQty).dividedBy(row.uomQty));
    });
    if (disagreeing.length === 0) return;
    const named = disagreeing.slice(0, 5).map((row) => {
      const from = units.get(row.uomId)?.row.symbol;
      const to = units.get(row.primaryUomId)?.row.symbol;
      return `${row.inventoryItemName} (1 ${from} = ${new Decimal(row.primaryUomQty).dividedBy(row.uomQty).toString()} ${to})`;
    });
    throw new ConflictException({
      label: 'Conversions Disagree',
      detail: `${pluralize('item', disagreeing.length, true)} convert between these units differently: ${named.join(', ')}. Correct those items' conversions to match, then try again.`,
      errors: [{ field: 'baseUomQty', message: 'Disagrees with item conversions' }],
    });
  }

  // Refuses a join giving items counted in a whole-only unit another measure's unit worth a fraction of it
  private async assertWholeUnitsStayWhole(units: Map<string, JoinedUnit>): Promise<void> {
    const wholeUnits = await this.uomRepository.findWholePrimaryUnits([...units.keys()]);
    for (const whole of wholeUnits) {
      const primary = units.get(whole.id);
      if (!primary) continue;
      for (const other of units.values()) {
        if (other.measureId === primary.measureId) continue;
        const size = UomDomainService.factor(other.ratio, primary.ratio);
        if (size.isInteger()) continue;
        throw new ConflictException({
          label: 'Whole Units Only',
          detail: `1 ${other.row.symbol} would be ${size.toString()} ${primary.row.symbol}, but ${primary.row.symbol} takes no decimals and counts ${pluralize('item', whole.itemCount, true)}. Let ${primary.row.symbol} take decimals first.`,
          errors: [{ field: 'baseUomQty', message: `${primary.row.symbol} takes no decimals` }],
        });
      }
    }
  }

  // Refuses a join leaving a unit a ratio to the base larger than a unit's ratio can hold
  private static assertRatiosFit(base: Uom, moves: UnitJoin[]): void {
    const tooLarge = moves.find(
      (move) => new Decimal(move.ratio.uomQty).gt(MAX_UOM_QTY) || new Decimal(move.ratio.baseUomQty).gt(MAX_UOM_QTY),
    );
    if (!tooLarge) return;
    throw new BadRequestException({
      label: 'Ratio Too Large',
      detail: `${tooLarge.unit.symbol} would come to ${tooLarge.ratio.uomQty} ${tooLarge.unit.symbol} = ${tooLarge.ratio.baseUomQty} ${base.symbol}, larger than a unit ratio can hold.`,
      errors: [{ field: 'baseUomQty', message: 'Ratio too large' }],
    });
  }

  // Returns up to three names, then how many more
  private static shortList(names: string[]): string {
    const shown = names.slice(0, 3).join(', ');
    return names.length > 3 ? `${shown} and ${names.length - 3} more` : shown;
  }

  // Returns how many of the second unit one of the first comes to, both given against the same base unit
  private static factor(from: UnitRatio, to: UnitRatio): Decimal {
    return new Decimal(from.baseUomQty).times(to.uomQty).dividedBy(new Decimal(from.uomQty).times(to.baseUomQty));
  }

  // Returns a unit's ratio to its base's own base, given the base's ratio to it
  private static throughBase(unit: UnitRatio, base: UnitRatio): UnitRatio {
    return {
      baseUomQty: new Decimal(unit.baseUomQty).times(base.baseUomQty).toNumber(),
      uomQty: new Decimal(unit.uomQty).times(base.uomQty).toNumber(),
    };
  }

  // Returns the ratio in its lowest whole terms
  private static reduced(ratio: UnitRatio): UnitRatio {
    const baseUomQty = new Decimal(ratio.baseUomQty);
    const uomQty = new Decimal(ratio.uomQty);
    const divisor = UomDomainService.greatestCommonDivisor(baseUomQty, uomQty);
    return { baseUomQty: baseUomQty.dividedBy(divisor).toNumber(), uomQty: uomQty.dividedBy(divisor).toNumber() };
  }

  // Returns the greatest common divisor of two whole numbers
  private static greatestCommonDivisor(a: Decimal, b: Decimal): Decimal {
    return b.isZero() ? a : UomDomainService.greatestCommonDivisor(b, a.mod(b));
  }

  // Returns whether two ratios are the same in any terms
  private static sameRatio(a: UnitRatio, b: UnitRatio): boolean {
    return new Decimal(a.baseUomQty).times(b.uomQty).eq(new Decimal(b.baseUomQty).times(a.uomQty));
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
