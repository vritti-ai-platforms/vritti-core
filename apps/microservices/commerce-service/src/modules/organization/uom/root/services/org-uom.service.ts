import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { OwnTwinDto, UomDto } from '@domain/uom/dto/entity/uom.dto';
import type {
  CreatePackingUomDto,
  CreateUomFromListDto,
  CreateUomInMeasureDto,
} from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { UomDomainRepository, unitTableColumns } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import { inLowestTerms, isSameSize } from '@domain/uom/rules/unit-sizes';
import {
  codeOfListedUnitException,
  decimalsInUseException,
  otherUnitsNeedItException,
  ownMeasureCountsDifferentlyException,
  ownUnitHasAnotherSizeException,
  symbolInUseException,
  symbolOfListedUnitException,
  unitInListException,
} from '@domain/uom/uom.errors';
import { Injectable } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomActivityActionValues, uomActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import {
  findStandardMeasure,
  findStandardUnit,
  findStandardUnitBySymbol,
  mainStandardUnitOf,
  ownTwinOf,
  standardTwinOf,
  standardUnitsOf,
} from '@/db/schema';

@Injectable()
export class OrgUomService {
  private static readonly FIELD_MAP: FieldMap = {
    name: { column: unitTableColumns.name, type: 'string' },
    symbol: { column: unitTableColumns.symbol, type: 'string' },
    unCode: { column: unitTableColumns.unCode, type: 'string' },
    isOn: { column: unitTableColumns.isOn, type: 'boolean' },
    isStandard: { column: unitTableColumns.isStandard, type: 'boolean' },
    size: { column: unitTableColumns.size, type: 'number' },
    decimals: { column: unitTableColumns.decimals, type: 'number' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    name: OrgUomService.FIELD_MAP.name,
    symbol: OrgUomService.FIELD_MAP.symbol,
    unCode: OrgUomService.FIELD_MAP.unCode,
  };

  // The list's own order, own units last
  private static readonly DEFAULT_ORDER = [
    sql`${unitTableColumns.position} asc nulls last`,
    desc(unitTableColumns.isMain),
    asc(unitTableColumns.name),
  ];

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly unitsRepository: UomDomainRepository,
    private readonly measuresRepository: UomMeasuresDomainRepository,
    private readonly variantsService: OfferingVariantsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds a unit of the standard list, such as gram, with its measure (Weight) and the unit it is sized in (kilogram) when
  // they are not there yet. What the organization made itself under the same name becomes the standard one
  async createFromList({ unCode }: CreateUomFromListDto): Promise<CreateResponseDto<UomDto>> {
    const listed = findStandardUnit(unCode);
    if (!listed) throw new NotFoundException('This unit is not in the standard list.');
    const listedMain = mainStandardUnitOf(listed);
    const listedMeasure = listed.measureCode !== null ? findStandardMeasure(listed.measureCode) : undefined;

    // Read
    const [{ measure, mainUnit: measureMain }, found] = await Promise.all([
      listedMeasure
        ? this.measuresRepository.findWithMainUnit(listedMeasure.code)
        : { measure: undefined, mainUnit: undefined },
      this.unitsRepository.findLike(listedMain ? [listedMain, listed] : [listed]),
    ]);

    // Already there: return it as it is
    const existing = found.find((unit) => unit.isStandard && unit.unCode === listed.unCode);
    if (existing) return { success: true, message: `${listed.name} added.`, data: await this.findById(existing.id) };

    // The organization's own unit that is the same one, and the unit both are sized in
    const ownUnits = found.filter(
      (unit) => !unit.isStandard && unit.measureId === (listedMeasure ? measure?.id : null),
    );
    const ownUnit = ownTwinOf(ownUnits, listed);
    const mainUnit =
      listedMain &&
      (found.find((unit) => unit.isStandard && unit.unCode === listedMain.unCode) ?? ownTwinOf(ownUnits, listedMain));

    // Check the measure
    if (listedMeasure && measure && measureMain && !measureMain.isStandard) {
      const [listedFirst] = listedMeasure.units;
      if (standardTwinOf(listedMeasure.units, measureMain)?.unCode !== listedFirst.unCode) {
        throw ownMeasureCountsDifferentlyException(measure, measureMain, listedFirst);
      }
    }

    // Check the main unit, when it has to be added too
    if (listedMain && !mainUnit?.isStandard) {
      if (mainUnit && (mainUnit.baseUnitId !== null || !isSameSize(mainUnit, listedMain))) {
        throw ownUnitHasAnotherSizeException(mainUnit);
      }
      const sameSymbol = found.find((unit) => unit.symbol === listedMain.symbol && unit.id !== mainUnit?.id);
      if (sameSymbol) throw symbolInUseException(listedMain.symbol, sameSymbol.name);
    }

    // Check the unit itself
    if (ownUnit) {
      const isSizedInMain = ownUnit.baseUnitId === (listedMain ? mainUnit?.id : null);
      if (!isSizedInMain || ownUnit.baseOffset !== listed.baseOffset || !isSameSize(ownUnit, listed)) {
        throw ownUnitHasAnotherSizeException(ownUnit);
      }
    }
    const sameSymbol = found.find((unit) => unit.symbol === listed.symbol && unit.id !== ownUnit?.id);
    if (sameSymbol) throw symbolInUseException(listed.symbol, sameSymbol.name);

    const { unit, main } = await this.database.runInTransaction(async () => {
      // Save the measure: the organization's own of that name becomes the standard one, and one not there yet is added
      const keptMeasure =
        listedMeasure && measure?.standardCode === null
          ? await this.measuresRepository.update(measure.id, {
              standardCode: listedMeasure.code,
              name: listedMeasure.name,
            })
          : measure;
      const savedMeasure =
        keptMeasure ??
        (listedMeasure &&
          (await this.measuresRepository.create({ standardCode: listedMeasure.code, name: listedMeasure.name })));

      // Save its main unit, the same way
      const keptMain =
        listedMain && mainUnit && !mainUnit.isStandard
          ? await this.unitsRepository.update(mainUnit.id, {
              name: listedMain.name,
              symbol: listedMain.symbol,
              unCode: listedMain.unCode,
              isStandard: true,
            })
          : mainUnit;
      const main =
        keptMain ??
        (listedMain &&
          (await this.unitsRepository.create({ ...listedMain, isStandard: true, measureId: savedMeasure?.id })));
      if (main && mainUnit && (main.name !== mainUnit.name || main.symbol !== mainUnit.symbol)) {
        await this.variantsService.refreshFacetsUsingUnit(main.id);
      }
      const isMainAdded = main !== mainUnit;

      // Save the unit
      const { name, symbol } = listed;
      const unit = ownUnit
        ? await this.unitsRepository.update(ownUnit.id, { name, symbol, unCode, isStandard: true })
        : await this.unitsRepository.create({
            ...listed,
            isStandard: true,
            measureId: savedMeasure?.id,
            baseUnitId: main?.id,
          });
      if (ownUnit && (ownUnit.name !== name || ownUnit.symbol !== symbol)) {
        await this.variantsService.refreshFacetsUsingUnit(unit.id);
      }

      // Record what was added
      const measureRef = savedMeasure ? { id: savedMeasure.id, name: savedMeasure.name } : null;
      await this.activitiesService.recordMany([
        ...(main && isMainAdded
          ? [
              {
                subject: uomActivitySubject(main.id),
                entry: {
                  action: UomActivityActionValues.ADDED,
                  params: {
                    measure: measureRef,
                    baseUnit: null,
                    baseUomQty: main.baseUomQty,
                    uomQty: main.uomQty,
                    tookOver: mainUnit ? `${mainUnit.name} (${mainUnit.symbol})` : null,
                  },
                },
              },
            ]
          : []),
        {
          subject: uomActivitySubject(unit.id),
          entry: {
            action: UomActivityActionValues.ADDED,
            params: {
              measure: measureRef,
              baseUnit: main ? { id: main.id, name: `${main.name} (${main.symbol})` } : null,
              baseUomQty: unit.baseUomQty,
              uomQty: unit.uomQty,
              tookOver: ownUnit ? `${ownUnit.name} (${ownUnit.symbol})` : null,
            },
          },
        },
      ]);
      return { unit, main };
    });

    return {
      success: true,
      message: `${unit.name} added.`,
      data: ownUnit ? await this.findById(unit.id) : UomDto.fromOwned(unit, main ? main.symbol : null, false),
    };
  }

  // Adds a unit of the organization's own to a measure, such as a maund of 40 kg. A standard measure is added first, with
  // its main unit, when it is not there yet; the first unit of an own measure becomes its main unit
  async createInMeasure(dto: CreateUomInMeasureDto): Promise<CreateResponseDto<UomDto>> {
    const { measure: key, name, symbol, unCode, decimals, baseUomQty, uomQty } = dto;

    // Read
    const symbols = [symbol, ...(findStandardMeasure(key)?.units.slice(0, 1) ?? []).map((unit) => unit.symbol)];
    const [{ measure, mainUnit }, sameSymbols] = await Promise.all([
      this.measuresRepository.findWithMainUnit(key),
      this.unitsRepository.query.findMany({ where: { symbol: { in: symbols } } }),
    ]);
    const listedMeasure = findStandardMeasure(measure?.standardCode ?? key);
    const listedMain = listedMeasure?.units[0];
    if (!measure && !listedMeasure) throw new NotFoundException('Measure not found.');

    // Check the name, symbol and code
    const sameListed = listedMeasure && standardTwinOf(listedMeasure.units, { name, symbol });
    if (sameListed) throw unitInListException(sameListed, sameListed.symbol === symbol ? 'symbol' : 'name');
    const listedSymbol = findStandardUnitBySymbol(symbol);
    if (listedSymbol) throw symbolOfListedUnitException(listedSymbol);
    const sameSymbol = sameSymbols.find((unit) => unit.symbol === symbol);
    if (sameSymbol) throw symbolInUseException(symbol, sameSymbol.name);
    const listedCode = unCode ? findStandardUnit(unCode) : undefined;
    if (listedCode) throw codeOfListedUnitException(listedCode);

    // Check the standard main unit, when it has to be added too
    if (listedMeasure && listedMain && !mainUnit?.isStandard) {
      if (measure && mainUnit && standardTwinOf(listedMeasure.units, mainUnit)?.unCode !== listedMain.unCode) {
        throw ownMeasureCountsDifferentlyException(measure, mainUnit, listedMain);
      }
      const sameMainSymbol = sameSymbols.find((unit) => unit.symbol === listedMain.symbol && unit.id !== mainUnit?.id);
      if (sameMainSymbol) throw symbolInUseException(listedMain.symbol, sameMainSymbol.name);
    }

    // Check the size: every unit but the first one of a measure needs it
    const sizedIn = listedMain ?? mainUnit;
    if (sizedIn && (baseUomQty === undefined || uomQty === undefined)) {
      throw new ValidationException({
        detail: `Say how many ${sizedIn.symbol} it comes to.`,
        errors: [{ field: baseUomQty === undefined ? 'baseUomQty' : 'uomQty', message: 'Size is required' }],
      });
    }
    if (!sizedIn && (baseUomQty !== undefined || uomQty !== undefined)) {
      throw new ValidationException({
        detail: `${name} is the first unit of ${measure?.name}, so the others are sized in it. It takes no size itself.`,
        errors: [{ field: 'baseUomQty', message: 'The first unit takes no size' }],
      });
    }
    const size = baseUomQty !== undefined && uomQty !== undefined ? inLowestTerms({ baseUomQty, uomQty }) : undefined;

    return this.database.runInTransaction(async () => {
      // Save the measure: the organization's own of that name becomes the standard one, and one not there yet is added
      const keptMeasure =
        listedMeasure && measure?.standardCode === null
          ? await this.measuresRepository.update(measure.id, {
              standardCode: listedMeasure.code,
              name: listedMeasure.name,
            })
          : measure;
      const savedMeasure =
        keptMeasure ??
        (listedMeasure &&
          (await this.measuresRepository.create({ standardCode: listedMeasure.code, name: listedMeasure.name })));

      // Save its main unit, the same way
      const keptMain =
        listedMain && mainUnit && !mainUnit.isStandard
          ? await this.unitsRepository.update(mainUnit.id, {
              name: listedMain.name,
              symbol: listedMain.symbol,
              unCode: listedMain.unCode,
              isStandard: true,
            })
          : mainUnit;
      const main =
        keptMain ??
        (listedMain &&
          (await this.unitsRepository.create({ ...listedMain, isStandard: true, measureId: savedMeasure?.id })));
      if (main && mainUnit && (main.name !== mainUnit.name || main.symbol !== mainUnit.symbol)) {
        await this.variantsService.refreshFacetsUsingUnit(main.id);
      }
      const isMainAdded = main !== mainUnit;

      // Save the unit
      const unit = await this.unitsRepository.create({
        name,
        symbol,
        unCode,
        decimals,
        ...size,
        measureId: savedMeasure?.id,
        baseUnitId: main?.id,
      });

      // Record what was added
      const measureRef = savedMeasure ? { id: savedMeasure.id, name: savedMeasure.name } : null;
      await this.activitiesService.recordMany([
        ...(main && isMainAdded
          ? [
              {
                subject: uomActivitySubject(main.id),
                entry: {
                  action: UomActivityActionValues.ADDED,
                  params: {
                    measure: measureRef,
                    baseUnit: null,
                    baseUomQty: main.baseUomQty,
                    uomQty: main.uomQty,
                    tookOver: mainUnit ? `${mainUnit.name} (${mainUnit.symbol})` : null,
                  },
                },
              },
            ]
          : []),
        {
          subject: uomActivitySubject(unit.id),
          entry: {
            action: UomActivityActionValues.ADDED,
            params: {
              measure: measureRef,
              baseUnit: main ? { id: main.id, name: `${main.name} (${main.symbol})` } : null,
              baseUomQty: unit.baseUomQty,
              uomQty: unit.uomQty,
              tookOver: null,
            },
          },
        },
      ]);
      return {
        success: true,
        message: `${unit.name} (${unit.symbol}) added.`,
        data: UomDto.fromOwned(unit, main ? main.symbol : null, false),
      };
    });
  }

  // Adds a packing unit of the organization's own, such as a crate, or a fixed number of another one, such as a score of
  // 20 pieces
  async createPackingUnit(dto: CreatePackingUomDto): Promise<CreateResponseDto<UomDto>> {
    const { name, symbol, unCode, decimals, size } = dto;

    // Read
    const [sameSymbol, baseUnit] = await Promise.all([
      this.unitsRepository.query.findFirst({ columns: { name: true }, where: { symbol } }),
      size ? this.unitsRepository.query.findFirst({ where: { id: size.baseUnitId } }) : undefined,
    ]);

    // Check the name, symbol and code
    const sameListed = standardTwinOf(standardUnitsOf(null), { name, symbol });
    if (sameListed) throw unitInListException(sameListed, sameListed.symbol === symbol ? 'symbol' : 'name');
    const listedSymbol = findStandardUnitBySymbol(symbol);
    if (listedSymbol) throw symbolOfListedUnitException(listedSymbol);
    if (sameSymbol) throw symbolInUseException(symbol, sameSymbol.name);
    const listedCode = unCode ? findStandardUnit(unCode) : undefined;
    if (listedCode) throw codeOfListedUnitException(listedCode);

    // Check the unit it counts in: a score can count in pieces, and nothing can count in scores
    if (size && (!baseUnit || baseUnit.measureId !== null || baseUnit.baseUnitId !== null)) {
      throw new ValidationException({
        detail: 'Pick a packing unit that is not itself a number of another one.',
        errors: [{ field: 'baseUnitId', message: 'Pick a packing unit of no fixed size' }],
      });
    }

    return this.database.runInTransaction(async () => {
      const unit = await this.unitsRepository.create({
        name,
        symbol,
        unCode,
        decimals,
        baseUnitId: baseUnit?.id,
        ...(size && inLowestTerms(size)),
      });
      await this.activitiesService.record(uomActivitySubject(unit.id), {
        action: UomActivityActionValues.ADDED,
        params: {
          measure: null,
          baseUnit: baseUnit ? { id: baseUnit.id, name: `${baseUnit.name} (${baseUnit.symbol})` } : null,
          baseUomQty: unit.baseUomQty,
          uomQty: unit.uomQty,
          tookOver: null,
        },
      });
      return {
        success: true,
        message: `${unit.name} (${unit.symbol}) added.`,
        data: UomDto.fromOwned(unit, baseUnit ? baseUnit.symbol : null, false),
      };
    });
  }

  // Updates a unit; a new name or symbol reaches the variants showing a number in the unit
  async update({ id, ...data }: UpdateUomDto): Promise<SuccessResponseDto> {
    // Read
    const [unit, sameSymbol] = await Promise.all([
      this.unitsRepository.query.findFirst({ where: { id }, with: { measure: true } }),
      data.symbol !== undefined
        ? this.unitsRepository.query.findFirst({ columns: { name: true }, where: { symbol: data.symbol } })
        : undefined,
    ]);
    if (!unit) throw new NotFoundException('Unit of measure not found.');
    const { name = unit.name, symbol = unit.symbol, unCode, decimals = unit.decimals } = data;
    const isRenamed = name !== unit.name || symbol !== unit.symbol;

    // Check: a unit of the standard list changes nothing but its decimals
    const { decimals: _decimals, ...otherFields } = data;
    if (unit.isStandard && Object.values(otherFields).some((value) => value !== undefined)) {
      throw new ConflictException({
        label: 'Standard Unit',
        detail: `${unit.name} comes from the standard list; only its decimals can change.`,
      });
    }

    // Check the size: a main unit has none to change, and a unit in use keeps its size
    const { baseUomQty = unit.baseUomQty, uomQty = unit.uomQty } = unit.baseUnitId !== null ? data : {};
    const isResized = !isSameSize({ baseUomQty, uomQty }, unit);
    if (isResized && (await this.unitsRepository.isReferenced(id))) {
      throw new ConflictException({
        label: 'Unit In Use',
        detail: `${unit.symbol} is already used, so its size can't change: that would change what the recorded quantities mean. Add a new unit instead.`,
        errors: [{ field: 'baseUomQty', message: `${unit.symbol} is in use` }],
      });
    }

    // Check the name, symbol and code. A measure of the organization's own has no list to repeat
    if (isRenamed && (!unit.measure || unit.measure.standardCode !== null)) {
      const sameListed = standardTwinOf(standardUnitsOf(unit.measure ? unit.measure.standardCode : null), {
        name,
        symbol,
      });
      if (sameListed) throw unitInListException(sameListed, sameListed.symbol === symbol ? 'symbol' : 'name');
    }
    if (symbol !== unit.symbol) {
      const listedSymbol = findStandardUnitBySymbol(symbol);
      if (listedSymbol) throw symbolOfListedUnitException(listedSymbol);
      if (sameSymbol) throw symbolInUseException(symbol, sameSymbol.name);
    }
    const listedCode = unCode ? findStandardUnit(unCode) : undefined;
    if (listedCode) throw codeOfListedUnitException(listedCode);

    // Check fewer decimals: every recorded quantity still has to fit
    if (decimals < unit.decimals) {
      const [places, itemNames] = await Promise.all([
        this.unitsRepository.findPlacesOverDecimals(id, decimals),
        this.unitsRepository.findItemsNeedingDecimals(id, decimals),
      ]);
      if (places.length > 0 || itemNames.length > 0) throw decimalsInUseException(unit, places, itemNames);
    }

    // Save, unless nothing changes
    const next = { name, symbol, unCode, decimals, ...(isResized && inLowestTerms({ baseUomQty, uomQty })) };
    const changes = changesBetween<keyof typeof next>(unit, next);
    if (changes.length > 0) {
      await this.database.runInTransaction(async () => {
        await this.unitsRepository.update(id, next);
        if (isRenamed) await this.variantsService.refreshFacetsUsingUnit(id);
        await this.activitiesService.record(uomActivitySubject(id), {
          action: UomActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      });
    }
    return { success: true, message: `${name} updated.` };
  }

  // Finds a unit by ID
  async findById(id: string): Promise<UomDto> {
    const [row] = await this.unitsRepository.findWithUse({ id });
    if (!row) throw new NotFoundException('Unit of measure not found.');
    return UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed);
  }

  // Returns a page of a measure's units for the data table: those the organization has and those it can add
  async findMeasureUnitsForTable(key: string, state: TableState): Promise<{ result: UomDto[]; count: number }> {
    const measure = await this.measuresRepository.findByKey(key);
    const listedMeasure = findStandardMeasure(measure?.standardCode ?? key);
    if (!measure && !listedMeasure) throw new NotFoundException('Measure not found.');

    const listed = listedMeasure ? listedMeasure.units : [];
    const { limit = 20, offset = 0 } = state.pagination;
    const [{ result, count }, units] = await Promise.all([
      this.unitsRepository.findForTable(
        { listed, measureId: measure?.id },
        {
          where: and(
            FilterProcessor.buildWhere(state.filters, OrgUomService.FIELD_MAP),
            FilterProcessor.buildSearch(state.search, OrgUomService.SEARCH_FIELD_MAP),
          ),
          orderBy: [
            ...FilterProcessor.buildOrderBy(state.sort, OrgUomService.FIELD_MAP),
            ...OrgUomService.DEFAULT_ORDER,
          ],
          limit,
          offset,
        },
      ),
      measure ? this.unitsRepository.query.findMany({ where: { measureId: measure.id } }) : [],
    ]);
    return {
      // A listed unit not added yet shows the organization's own unit that repeats it
      result: result.map((row) => {
        const notAdded = row.isOn ? undefined : listed.find((unit) => unit.unCode === row.unCode);
        return UomDto.fromTableRow(row, notAdded ? OwnTwinDto.from(notAdded, units) : null);
      }),
      count,
    };
  }

  // Returns a page of the packing units for the data table: those the organization has and those it can add
  async findPackingUnitsForTable(state: TableState): Promise<{ result: UomDto[]; count: number }> {
    const listed = standardUnitsOf(null);
    const { limit = 20, offset = 0 } = state.pagination;
    const [{ result, count }, units] = await Promise.all([
      this.unitsRepository.findForTable(
        { listed, measureId: null },
        {
          where: and(
            FilterProcessor.buildWhere(state.filters, OrgUomService.FIELD_MAP),
            FilterProcessor.buildSearch(state.search, OrgUomService.SEARCH_FIELD_MAP),
          ),
          orderBy: [
            ...FilterProcessor.buildOrderBy(state.sort, OrgUomService.FIELD_MAP),
            ...OrgUomService.DEFAULT_ORDER,
          ],
          limit,
          offset,
        },
      ),
      this.unitsRepository.query.findMany({ where: { measureId: { isNull: true } } }),
    ]);
    return {
      // A listed unit not added yet shows the organization's own unit that repeats it
      result: result.map((row) => {
        const notAdded = row.isOn ? undefined : listed.find((unit) => unit.unCode === row.unCode);
        return UomDto.fromTableRow(row, notAdded ? OwnTwinDto.from(notAdded, units) : null);
      }),
      count,
    };
  }

  // Returns a measure's units: those of the standard list, added or not, then the organization's own
  async listMeasureUnits(key: string): Promise<UomDto[]> {
    const measure = await this.measuresRepository.findByKey(key);
    const listedMeasure = findStandardMeasure(measure?.standardCode ?? key);
    if (!measure && !listedMeasure) throw new NotFoundException('Measure not found.');

    const added = measure ? await this.unitsRepository.findWithUse({ measureId: measure.id }) : [];
    return UomDto.listFrom(listedMeasure ? listedMeasure.units : [], added);
  }

  // Returns the packing units: those of the standard list, added or not, then the organization's own
  async listPackingUnits(): Promise<UomDto[]> {
    const added = await this.unitsRepository.findWithUse({ measureId: null });
    return UomDto.listFrom(standardUnitsOf(null), added);
  }

  // Removes a unit nothing uses, and its standard measure with its last unit. Returns a unit of the standard list as it can
  // be added again, and null for the organization's own, which is gone
  async delete(id: string): Promise<SuccessResponseDto & { data: UomDto | null }> {
    // Read
    const [[found], sizedInIt] = await Promise.all([
      this.unitsRepository.findWithUse({ id }),
      this.unitsRepository.query.findMany({
        columns: { symbol: true },
        where: { baseUnitId: id },
        orderBy: { name: 'asc' },
      }),
    ]);
    if (!found) throw new NotFoundException('Unit of measure not found.');
    const { unit, isUsed } = found;

    // Check
    if (sizedInIt.length > 0) {
      throw otherUnitsNeedItException(
        unit,
        sizedInIt.map(({ symbol }) => symbol),
      );
    }
    if (isUsed) {
      throw new ConflictException({
        label: 'Unit In Use',
        detail: `${unit.name} is already used by items, prices or documents, so it can't be removed.`,
      });
    }

    // Save
    await this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomActivitySubject(id), {
        action: UomActivityActionValues.REMOVED,
        params: {},
      });
      await this.unitsRepository.delete(id);
      // Every other unit of a measure is sized in its main one, which is therefore the last to go
      if (unit.measureId !== null && unit.baseUnitId === null) {
        await this.measuresRepository.deleteStandardIfEmpty(unit.measureId);
      }
    });
    const listed = unit.isStandard && unit.unCode !== null ? findStandardUnit(unit.unCode) : undefined;
    return {
      success: true,
      message: `${unit.name} removed.`,
      data: listed ? UomDto.fromStandard(listed, null) : null,
    };
  }
}
