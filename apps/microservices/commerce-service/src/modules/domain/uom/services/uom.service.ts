import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, desc, sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectModeQueryOf, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  findStandardMeasure,
  findStandardUnit,
  mainStandardUnitOf,
  ownTwinOf,
  type StandardUnit,
  standardTwinOf,
  standardUnitsOf,
  type Uom,
  type UomMeasure,
} from '@/db/schema';
import { type OwnTwinDto, UomDto } from '../dto/entity/uom.dto';
import type { CreateUomDto } from '../dto/request/create-uom.dto';
import { type UOM_SELECT_MODES, UomSelectModeValues } from '../dto/request/uom-select-query.dto';
import type { UpdateUomDto } from '../dto/request/update-uom.dto';
import { type UnitTableSource, UomDomainRepository } from '../repositories/uom.repository';
import { type MeasureRef, UomMeasuresDomainService } from './uom-measures.service';

type UnitRatio = { baseUomQty: number; uomQty: number };

// A unit the organization got from the standard list: added, or its own unit taken over, with what that was called
export type TurnedOnUnit = {
  unit: Uom;
  measure: UomMeasure | null;
  baseUnit: Uom | null;
  tookOver: { name: string; symbol: string } | null;
};

const SAME_SIZE: UnitRatio = { baseUomQty: 1, uomQty: 1 };

@Injectable()
export class UomDomainService {
  private readonly logger = new Logger(UomDomainService.name);

  constructor(
    private readonly repository: UomDomainRepository,
    private readonly measures: UomMeasuresDomainService,
  ) {}

  // Creates a unit of the organization's own: in a measure, sized in its main unit — or its main unit when the measure
  // is the organization's own and has none yet — or a packing unit, sized in another one when it holds a fixed number
  async create(
    data: CreateUomDto,
  ): Promise<{ created: Uom; measure: UomMeasure | null; baseUnit: Uom | null; turnedOn: TurnedOnUnit[] }> {
    const ref = data.measure === undefined ? null : await this.measures.requireByKey(data.measure);
    if (ref === null || ref.standard) {
      const twin = standardTwinOf(standardUnitsOf(ref ? ref.standard.code : null), data);
      if (twin) {
        throw new ConflictException({
          label: 'Already In The List',
          detail: `${twin.name} (${twin.symbol}) is already in the list. Turn it on instead.`,
          errors: [{ field: 'name', message: 'Already in the list' }],
        });
      }
    }
    await this.assertSymbolFree(data.symbol);
    this.assertUnCodeFree(data.unCode);

    let measure: UomMeasure | null = null;
    let baseUnit: Uom | null = null;
    let turnedOn: TurnedOnUnit[] = [];
    if (ref?.standard) {
      turnedOn = await this.turnOn(ref.standard.units[0].unCode);
      measure = await this.measures.turnOn(ref.standard);
      baseUnit = await this.requireMainUnitOf(measure.id);
    } else if (ref) {
      measure = ref.row;
      const main = await this.repository.findMainUnitOf(measure.id);
      baseUnit = main === undefined ? null : main;
    } else if (data.baseUnitId !== undefined) {
      baseUnit = await this.requirePackingBase(data.baseUnitId);
    }

    const created = await this.repository.create({
      measureId: measure?.id,
      name: data.name,
      symbol: data.symbol,
      unCode: data.unCode,
      baseUnitId: baseUnit?.id,
      ...(baseUnit ? UomDomainService.requireRatio(data, baseUnit) : SAME_SIZE),
      decimals: data.decimals,
    });
    this.logger.log(`Created unit: ${created.name} (${created.symbol})`);
    return { created, measure, baseUnit, turnedOn };
  }

  // Changes a unit's decimals, and an own unit's name, symbol, code and — while nothing uses it — size
  async update(existing: Uom, data: Omit<UpdateUomDto, 'id'>): Promise<SuccessResponseDto> {
    const { decimals, ...own } = data;
    if (existing.isStandard && Object.values(own).some((value) => value !== undefined)) {
      throw new ConflictException({
        label: 'Standard Unit',
        detail: `${existing.name} comes from the standard list; only its decimals can change.`,
      });
    }
    const ratio =
      existing.baseUnitId === null
        ? existing
        : { baseUomQty: data.baseUomQty ?? existing.baseUomQty, uomQty: data.uomQty ?? existing.uomQty };
    const ratioChanges = !UomDomainService.sameRatio(ratio, existing);
    if (ratioChanges && (await this.repository.isReferenced(existing.id))) {
      throw new ConflictException({
        label: 'Unit In Use',
        detail: `${existing.symbol} is already used, so its size can't change: that would change what the recorded quantities mean. Add a new unit instead.`,
        errors: [{ field: 'baseUomQty', message: `${existing.symbol} is in use` }],
      });
    }
    if (data.name !== undefined || data.symbol !== undefined) {
      await this.assertNotListed(existing, {
        name: data.name ?? existing.name,
        symbol: data.symbol ?? existing.symbol,
      });
    }
    if (data.symbol !== undefined && data.symbol !== existing.symbol) {
      await this.assertSymbolFree(data.symbol, existing.id);
    }
    if (data.unCode) this.assertUnCodeFree(data.unCode);
    if (decimals !== undefined && decimals < existing.decimals) await this.assertDecimalsFit(existing, decimals);

    const updated = await this.repository.update(existing.id, {
      name: data.name,
      symbol: data.symbol,
      unCode: data.unCode,
      decimals,
      ...(ratioChanges ? UomDomainService.reduced(ratio) : {}),
    });
    this.logger.log(`Updated unit: ${updated.name} (${updated.symbol})`);
    return { success: true, message: `${updated.name} updated.` };
  }

  // Turns a standard unit on with what it is sized in, returning the units that came on: none when it already was
  async turnOn(unCode: string): Promise<TurnedOnUnit[]> {
    const standard = this.requireStandard(unCode);
    if (await this.repository.findStandard(unCode)) return [];
    const main = mainStandardUnitOf(standard);
    const before = main ? await this.turnOn(main.unCode) : [];
    const entry = standard.measureCode === null ? undefined : findStandardMeasure(standard.measureCode);
    const measure = entry ? await this.measures.turnOn(entry) : null;
    const baseUnit = main ? await this.requireTurnedOn(main) : null;
    const twin = ownTwinOf(await this.repository.findOwnOf(measure ? measure.id : null), standard);
    if (twin && !UomDomainService.isSameUnit(twin, standard, baseUnit)) {
      throw new ConflictException({
        label: 'Your Unit Has Another Size',
        detail: `You already have ${twin.name} (${twin.symbol}), and it is not the size of the standard one. Rename yours to keep both.`,
      });
    }
    await this.assertSymbolFree(standard.symbol, twin?.id);

    const fields = { name: standard.name, symbol: standard.symbol, unCode: standard.unCode, isStandard: true };
    const unit = twin
      ? await this.repository.update(twin.id, fields)
      : await this.repository.create({
          ...fields,
          measureId: measure?.id,
          baseUnitId: baseUnit?.id,
          baseUomQty: standard.baseUomQty,
          uomQty: standard.uomQty,
          baseOffset: standard.baseOffset,
          decimals: standard.decimals,
        });
    this.logger.log(`Turned on unit: ${unit.name} (${unit.symbol})`);
    return [...before, { unit, measure, baseUnit, tookOver: twin ? { name: twin.name, symbol: twin.symbol } : null }];
  }

  // Finds a unit by ID or throws NotFoundException
  async findById(id: string): Promise<UomDto> {
    const [row] = await this.repository.findWithUse({ id });
    if (!row) throw new NotFoundException('Unit of measure not found.');
    return UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed);
  }

  // Returns a page of a measure's units for the data table: those the organization has and those it can turn on
  async findMeasureUnitsForTable(measureKey: string, state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.findUnitsForTable(await this.measures.requireByKey(measureKey), state);
  }

  // Returns a page of the packing units for the data table: those the organization has and those it can turn on
  findPackingUnitsForTable(state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.findUnitsForTable(null, state);
  }

  // Returns a measure's units — or the packing units when no measure is named — those the organization has and those of
  // the standard list it can turn on
  async list(measureKey: string | undefined): Promise<UomDto[]> {
    const ref = measureKey === undefined ? null : await this.measures.requireByKey(measureKey);
    const rows = ref && !ref.row ? [] : await this.repository.findWithUse({ measureId: ref?.row ? ref.row.id : null });
    const listed = ref ? (ref.standard ? ref.standard.units : []) : standardUnitsOf(null);
    const own = rows.filter((row) => !row.unit.isStandard);
    const units = rows.map((row) => row.unit);
    const onByCode = new Map(rows.filter((row) => row.unit.isStandard).map((row) => [row.unit.unCode, row]));
    const standard = listed.map((unit) => {
      const on = onByCode.get(unit.unCode);
      if (on) return UomDto.fromOwned(on.unit, on.baseSymbol, on.isUsed);
      return UomDto.fromStandard(unit, this.twinOf(units, unit));
    });
    return [...standard, ...own.map((row) => UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed))];
  }

  // Returns unit options in the request's mode: units, an item's units, a supplier's or a quotation's units of an item
  findForSelect(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    const page = selectPageOptions(query);
    switch (query.mode) {
      case UomSelectModeValues.ITEM_UNITS:
        return this.repository.findForItemUnitSelectOptions(page, query.inventoryItemId);
      case UomSelectModeValues.SUPPLIER_UNITS:
        return this.repository.findForSupplierUnitSelectOptions(page, query.inventoryItemId, query.supplierId);
      case UomSelectModeValues.NEW_SUPPLIER_UNITS:
        return this.repository.findForNewSupplierUnitSelectOptions(
          page,
          query.inventoryItemId,
          query.supplierId,
          query.supplierItemId,
        );
      case UomSelectModeValues.QUOTATION:
        return this.repository.findForQuotationUnitSelectOptions(page, query.quotationId, query.inventoryItemId);
      default:
        return this.repository.findForUnitSelectOptions(page, {
          measureId: query.measureId,
          kind: query.kind,
          measure: query.measure,
        });
    }
  }

  // Returns a unit row by ID or throws NotFoundException
  async requireById(id: string): Promise<Uom> {
    const unit = await this.repository.findById(id);
    if (!unit) throw new NotFoundException('Unit of measure not found.');
    return unit;
  }

  // Returns the organization's row of a standard unit that is on, or throws NotFoundException
  async requireOnByCode(unCode: string): Promise<Uom> {
    const unit = await this.repository.findStandard(unCode);
    if (!unit) throw new NotFoundException('This unit is not turned on.');
    return unit;
  }

  // Deletes a unit nothing uses — a standard one is turned off — and its standard measure with its last unit
  async delete(unit: Uom): Promise<SuccessResponseDto> {
    const verb = unit.isStandard ? 'turned off' : 'deleted';
    const derived = await this.repository.findDerivedSymbols(unit.id);
    if (derived.length > 0) {
      throw new ConflictException({
        label: 'Other Units Need It',
        detail: `${UomDomainService.shortList(derived)} are sized in ${unit.symbol}, so it can't be ${verb}.`,
      });
    }
    if (await this.repository.isReferenced(unit.id)) {
      throw new ConflictException({
        label: 'Unit In Use',
        detail: `${unit.name} is already used by items, prices or documents, so it can't be ${verb}.`,
      });
    }
    await this.repository.delete(unit.id);
    if (unit.measureId !== null) await this.measures.deleteIfEmpty(unit.measureId);
    this.logger.log(`Removed unit: ${unit.name} (${unit.id})`);
    return { success: true, message: `${unit.name} ${verb}.` };
  }

  // Pages through a measure's units, or the packing units, in the list's own order unless sorted, own units last
  private async findUnitsForTable(
    ref: MeasureRef | null,
    state: TableState,
  ): Promise<{ result: UomDto[]; count: number }> {
    const listed = ref ? (ref.standard ? ref.standard.units : []) : standardUnitsOf(null);
    const measureId = ref ? ref.row?.id : null;
    const source = this.repository.unitTableSource(listed, measureId);
    const fieldMap = UomDomainService.tableFields(source);
    const { limit = 20, offset = 0 } = state.pagination;
    const sorted = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const [{ result, count }, units] = await Promise.all([
      this.repository.findForTable(source, {
        where: and(
          FilterProcessor.buildWhere(state.filters, fieldMap),
          FilterProcessor.buildSearch(state.search, UomDomainService.searchFields(source)),
        ),
        orderBy: [...sorted, sql`${source.position} asc nulls last`, desc(source.isMain), asc(source.name)],
        limit,
        offset,
      }),
      measureId === undefined ? [] : this.repository.findAllOf(measureId),
    ]);
    return {
      result: result.map((row) => {
        const standard = row.isOn ? undefined : listed.find((unit) => unit.unCode === row.unCode);
        return UomDto.fromTableRow(row, standard ? this.twinOf(units, standard) : null);
      }),
      count,
    };
  }

  // The fields a units table filters and sorts by
  private static tableFields(source: UnitTableSource): FieldMap {
    return {
      ...UomDomainService.searchFields(source),
      isOn: { column: source.isOn, type: 'boolean' },
      isStandard: { column: source.isStandard, type: 'boolean' },
      size: { column: source.size, type: 'number' },
      decimals: { column: source.decimals, type: 'number' },
    };
  }

  // The fields a units table searches
  private static searchFields(source: UnitTableSource): FieldMap {
    return {
      name: { column: source.name, type: 'string' },
      symbol: { column: source.symbol, type: 'string' },
      unCode: { column: source.unCode, type: 'string' },
    };
  }

  // Describes the organization's own unit that repeats a standard one it has not turned on
  private twinOf(units: Uom[], standard: StandardUnit): OwnTwinDto | null {
    const own = units.filter((unit) => !unit.isStandard);
    const twin = ownTwinOf(own, standard);
    if (!twin) return null;
    const main = mainStandardUnitOf(standard);
    const base = main ? units.find((unit) => unit.isStandard && unit.unCode === main.unCode) : undefined;
    const ownBase = own.find((unit) => unit.id === twin.baseUnitId);
    const baseMatches = main
      ? base
        ? twin.baseUnitId === base.id
        : ownBase !== undefined && standardTwinOf(standardUnitsOf(standard.measureCode), ownBase) === main
      : twin.baseUnitId === null;
    return {
      id: twin.id,
      name: twin.name,
      symbol: twin.symbol,
      sameSize: baseMatches && twin.baseOffset === standard.baseOffset && UomDomainService.sameRatio(twin, standard),
    };
  }

  private requireStandard(unCode: string): StandardUnit {
    const standard = findStandardUnit(unCode);
    if (!standard) throw new NotFoundException('This unit is not in the standard list.');
    return standard;
  }

  private async requireTurnedOn(standard: StandardUnit): Promise<Uom> {
    return this.requireOnByCode(standard.unCode);
  }

  private async requireMainUnitOf(measureId: string): Promise<Uom> {
    const main = await this.repository.findMainUnitOf(measureId);
    if (!main) throw new NotFoundException('Main unit not found.');
    return main;
  }

  // Returns the packing unit a new one of a fixed size counts in: one that is not itself sized in another
  private async requirePackingBase(id: string): Promise<Uom> {
    const base = await this.repository.findById(id);
    if (base && base.measureId === null && base.baseUnitId === null) return base;
    throw new ValidationException({
      detail: 'Pick a packing unit that is not itself a number of another one.',
      errors: [{ field: 'baseUnitId', message: 'Pick a packing unit of no fixed size' }],
    });
  }

  // Refuses renaming an own unit into one the standard list has
  private async assertNotListed(existing: Uom, entered: { name: string; symbol: string }): Promise<void> {
    if (existing.name === entered.name && existing.symbol === entered.symbol) return;
    const ref = existing.measureId === null ? null : await this.measures.requireByKey(existing.measureId);
    if (ref && !ref.standard) return;
    const twin = standardTwinOf(standardUnitsOf(ref ? ref.standard.code : null), entered);
    if (!twin) return;
    throw new ConflictException({
      label: 'Already In The List',
      detail: `${twin.name} (${twin.symbol}) is already in the list. Turn it on instead.`,
      errors: [{ field: 'name', message: 'Already in the list' }],
    });
  }

  private async assertSymbolFree(symbol: string, exceptId?: string): Promise<void> {
    const other = await this.repository.findBySymbol(symbol);
    if (!other || other.id === exceptId) return;
    throw new ConflictException({
      label: 'Symbol In Use',
      detail: `Your unit ${other.name} already has the symbol "${symbol}".`,
      errors: [{ field: 'symbol', message: `Used by ${other.name}` }],
    });
  }

  // Refuses an own unit a code the standard list gives to another unit
  private assertUnCodeFree(unCode: string | undefined): void {
    const standard = unCode === undefined ? undefined : findStandardUnit(unCode);
    if (!standard) return;
    throw new ConflictException({
      label: 'Code In Use',
      detail: `${unCode} is the code of ${standard.name} in the standard list.`,
      errors: [{ field: 'unCode', message: `Code of ${standard.name}` }],
    });
  }

  // Refuses fewer decimals than recorded quantities, item conversions or records in another unit already need
  private async assertDecimalsFit(unit: Uom, decimals: number): Promise<void> {
    const [places, itemNames] = await Promise.all([
      this.repository.findPlacesOverDecimals(unit.id, decimals),
      this.repository.findItemsNeedingDecimals(unit.id, decimals),
    ]);
    if (places.length === 0 && itemNames.length === 0) return;
    const where = [
      ...(places.length > 0 ? [`quantities in ${places.join(', ')}`] : []),
      ...(itemNames.length > 0 ? [`the units of ${UomDomainService.shortList(itemNames)}`] : []),
    ].join(' and ');
    throw new ConflictException({
      label: 'More Decimals Are In Use',
      detail: `${unit.symbol} needs its decimals for ${where}.`,
      errors: [{ field: 'decimals', message: 'Recorded quantities need more' }],
    });
  }

  // Returns the size entered for a unit in its lowest terms, refusing one that is missing
  private static requireRatio(data: { baseUomQty?: number; uomQty?: number }, base: Uom): UnitRatio {
    if (data.baseUomQty === undefined || data.uomQty === undefined) {
      throw new ValidationException({
        detail: `Say how many ${base.symbol} it comes to.`,
        errors: [{ field: data.baseUomQty === undefined ? 'baseUomQty' : 'uomQty', message: 'Size is required' }],
      });
    }
    return UomDomainService.reduced({ baseUomQty: data.baseUomQty, uomQty: data.uomQty });
  }

  // Whether an own unit is what the standard one is: sized in the same unit, by the same amount
  private static isSameUnit(own: Uom, standard: StandardUnit, baseUnit: Uom | null): boolean {
    return (
      own.baseUnitId === (baseUnit ? baseUnit.id : null) &&
      own.baseOffset === standard.baseOffset &&
      UomDomainService.sameRatio(own, standard)
    );
  }

  // Returns up to three names, then how many more
  private static shortList(names: string[]): string {
    const shown = names.slice(0, 3).join(', ');
    return names.length > 3 ? `${shown} and ${names.length - 3} more` : shown;
  }

  private static reduced(ratio: UnitRatio): UnitRatio {
    const baseUomQty = new Decimal(ratio.baseUomQty);
    const uomQty = new Decimal(ratio.uomQty);
    const divisor = UomDomainService.greatestCommonDivisor(baseUomQty, uomQty);
    return { baseUomQty: baseUomQty.dividedBy(divisor).toNumber(), uomQty: uomQty.dividedBy(divisor).toNumber() };
  }

  private static greatestCommonDivisor(a: Decimal, b: Decimal): Decimal {
    return b.isZero() ? a : UomDomainService.greatestCommonDivisor(b, a.mod(b));
  }

  private static sameRatio(a: UnitRatio, b: UnitRatio): boolean {
    return new Decimal(a.baseUomQty).times(b.uomQty).eq(new Decimal(b.baseUomQty).times(a.uomQty));
  }
}
