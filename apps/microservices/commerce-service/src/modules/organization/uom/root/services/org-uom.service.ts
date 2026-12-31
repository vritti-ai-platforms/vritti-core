import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { UomDto } from '@domain/uom/dto/entity/uom.dto';
import { type CreateOwnUomDto, type CreateUomDto, NewUomKindValues } from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { type UnitTableSource, UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import { type MeasureRef, measureKeyColumns, measureRefOf } from '@domain/uom/rules/measure-rules';
import { type OrganizationUnits, planStandardUnit, type StandardUnitPlan } from '@domain/uom/rules/standard-unit-plan';
import {
  assertDecimalsFit,
  assertNotListed,
  assertOnlyDecimalsChange,
  assertSizeCanChange,
  assertSymbolFree,
  assertSymbolNotListed,
  assertUnCodeFree,
  assertUnitUnused,
  listUnits,
  ownTwinIn,
  requirePackingBase,
} from '@domain/uom/rules/unit-rules';
import { assertNoSize, inLowestTerms, isSameSize, requireSize, type UnitSize } from '@domain/uom/rules/unit-sizes';
import { Injectable } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, sql } from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomActivityActionValues, uomActivitySubject } from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';
import { findStandardUnit, standardUnitsOf, type Uom, type UomMeasure } from '@/db/schema';

// A unit just added, as the activity log tells it
interface AddedUnit {
  unit: Uom;
  measure: UomMeasure | null;
  baseUnit: Uom | null;
  // The organization's own unit it was until now
  tookOver: Uom | undefined;
}

// Where a new unit of the organization's own goes
interface UnitPlace {
  // What is added from the standard list first
  plan: StandardUnitPlan | null;
  measure: UomMeasure | null;
  baseUnit: Uom | null;
  size: UnitSize;
}

const SAME_SIZE: UnitSize = { baseUomQty: 1, uomQty: 1 };

@Injectable()
export class OrgUomService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly unitsRepository: UomDomainRepository,
    private readonly measuresRepository: UomMeasuresDomainRepository,
    private readonly variants: OfferingVariantsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds a unit of the standard list or of the organization's own, as the user
  create(dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    return dto.kind === NewUomKindValues.STANDARD ? this.addStandard(dto.unCode) : this.addOwn(dto);
  }

  // Updates a unit, as the user; a new name or symbol reaches the variants showing a number in the unit
  async update({ id, ...data }: UpdateUomDto): Promise<SuccessResponseDto> {
    const [unit, sameSymbol] = await Promise.all([
      this.unitsRepository.query.findFirst({ where: { id }, with: { measure: true } }),
      data.symbol === undefined
        ? undefined
        : this.unitsRepository.query.findFirst({ columns: { id: true, name: true }, where: { symbol: data.symbol } }),
    ]);
    if (!unit) throw new NotFoundException('Unit of measure not found.');
    const { decimals, ...more } = data;
    assertOnlyDecimalsChange(
      unit,
      Object.values(more).some((value) => value !== undefined),
    );

    const size: UnitSize =
      unit.baseUnitId === null
        ? unit
        : { baseUomQty: data.baseUomQty ?? unit.baseUomQty, uomQty: data.uomQty ?? unit.uomQty };
    const sizeChanges = !isSameSize(size, unit);
    if (sizeChanges) assertSizeCanChange(unit, await this.unitsRepository.isReferenced(id));

    const { name = unit.name, symbol = unit.symbol } = data;
    if (name !== unit.name || symbol !== unit.symbol) {
      const ref = unit.measure && measureRefOf(unit.measure.id, unit.measure);
      assertNotListed(ref === null ? null : (ref.standard ?? undefined), { name, symbol });
    }
    if (symbol !== unit.symbol) {
      assertSymbolNotListed(symbol);
      assertSymbolFree(symbol, sameSymbol);
    }
    if (data.unCode) assertUnCodeFree(data.unCode);
    if (decimals !== undefined && decimals < unit.decimals) {
      const [places, itemNames] = await Promise.all([
        this.unitsRepository.findPlacesOverDecimals(id, decimals),
        this.unitsRepository.findItemsNeedingDecimals(id, decimals),
      ]);
      assertDecimalsFit(unit, places, itemNames);
    }

    const next = { name, symbol, unCode: data.unCode, decimals, ...(sizeChanges && inLowestTerms(size)) };
    const changes = changesBetween(OrgUomService.fields(unit), next);
    if (changes.length > 0) {
      await this.database.runInTransaction(async () => {
        await this.unitsRepository.update(id, next);
        if (name !== unit.name || symbol !== unit.symbol) await this.variants.refreshFacetsUsingUnit(id);
        await this.activitiesService.record(uomActivitySubject(id), {
          action: UomActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      });
    }
    return { success: true, message: `${name} updated.` };
  }

  // Returns the organization's row of a measure named by its key, adding a standard one with its main unit first
  async addMeasure(key: string): Promise<UomMeasure> {
    const organization = await this.readOrganization();
    const ref = OrgUomService.measureIn(organization, key);
    if (ref.standard === null) return ref.row;
    const plan = planStandardUnit(ref.standard.units[0], organization);
    if (ref.row && plan.units.length === 0) return ref.row;
    return this.database.runInTransaction(async () => {
      const { measure, added } = await this.savePlan(plan);
      await this.recordAdded(added);
      return measure as UomMeasure;
    });
  }

  // Finds a unit by ID
  async findById(id: string): Promise<UomDto> {
    const [row] = await this.unitsRepository.findWithUse({ id });
    if (!row) throw new NotFoundException('Unit of measure not found.');
    return UomDto.fromOwned(row.unit, row.baseSymbol, row.isUsed);
  }

  // Returns a page of a measure's units for the data table: those the organization has and those it can add
  async findMeasureUnitsForTable(key: string, state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.findUnitsForTable(await this.findMeasure(key), state);
  }

  // Returns a page of the packing units for the data table: those the organization has and those it can add
  findPackingUnitsForTable(state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.findUnitsForTable(null, state);
  }

  // Returns a measure's units, or the packing units when no measure is named: those the organization has and those of the
  // standard list it can add
  async list(key: string | undefined): Promise<UomDto[]> {
    if (key === undefined) {
      return listUnits(standardUnitsOf(null), await this.unitsRepository.findWithUse({ measureId: null }));
    }
    const { standard, row } = await this.findMeasure(key);
    const rows = row ? await this.unitsRepository.findWithUse({ measureId: row.id }) : [];
    return listUnits(standard ? standard.units : [], rows);
  }

  // Removes a unit nothing uses, and its standard measure with its last unit, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const [[found], derived] = await Promise.all([
      this.unitsRepository.findWithUse({ id }),
      this.unitsRepository.query.findMany({
        columns: { symbol: true },
        where: { baseUnitId: id },
        orderBy: { name: 'asc' },
      }),
    ]);
    if (!found) throw new NotFoundException('Unit of measure not found.');
    const { unit, isUsed } = found;
    assertUnitUnused(
      unit,
      isUsed,
      derived.map(({ symbol }) => symbol),
    );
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
    return { success: true, message: `${unit.name} removed.` };
  }

  // Adds a unit of the standard list, with the unit it is sized in; one already there is returned as it is
  private async addStandard(unCode: string): Promise<CreateResponseDto<UomDto>> {
    const standard = findStandardUnit(unCode);
    if (!standard) throw new NotFoundException('This unit is not in the standard list.');
    const organization = await this.readOrganization();
    const plan = planStandardUnit(standard, organization);
    const response = { success: true, message: `${standard.name} added.` };
    const existing = organization.units.find((unit) => unit.isStandard && unit.unCode === unCode);
    if (existing) return { ...response, data: await this.findById(existing.id) };

    const added = await this.database.runInTransaction(async () => {
      const saved = await this.savePlan(plan);
      await this.recordAdded(saved.added);
      return saved.added;
    });
    const { unit, baseUnit, tookOver } = added[added.length - 1];
    // Only a unit that was the organization's own can be used already
    if (tookOver) return { ...response, data: await this.findById(unit.id) };
    return { ...response, data: UomDto.fromOwned(unit, baseUnit?.symbol ?? null, false) };
  }

  // Adds a unit of the organization's own, with the standard unit it is sized in when that is not there yet
  private async addOwn(dto: CreateOwnUomDto): Promise<CreateResponseDto<UomDto>> {
    const { name, symbol, unCode, decimals } = dto;
    const organization = await this.readOrganization();
    const ref = dto.kind === NewUomKindValues.MEASURE ? OrgUomService.measureIn(organization, dto.measure) : null;
    assertNotListed(ref === null ? null : (ref.standard ?? undefined), dto);
    assertSymbolNotListed(symbol);
    assertSymbolFree(
      symbol,
      organization.units.find((unit) => unit.symbol === symbol),
    );
    assertUnCodeFree(unCode);
    const place = OrgUomService.placeOf(dto, ref, organization);

    return this.database.runInTransaction(async () => {
      const saved = place.plan ? await this.savePlan(place.plan) : { ...place, main: place.baseUnit, added: [] };
      const { measure, main: baseUnit, added } = saved;
      const unit = await this.unitsRepository.create({
        name,
        symbol,
        unCode,
        decimals,
        measureId: measure?.id,
        baseUnitId: baseUnit?.id,
        ...place.size,
      });
      await this.recordAdded([...added, { unit, measure, baseUnit, tookOver: undefined }]);
      return {
        success: true,
        message: `${unit.name} (${unit.symbol}) added.`,
        data: UomDto.fromOwned(unit, baseUnit?.symbol ?? null, false),
      };
    });
  }

  // Writes what a plan adds: the measure, then its main unit, then the unit asked for
  private async savePlan(
    plan: StandardUnitPlan,
  ): Promise<{ measure: UomMeasure | null; main: Uom | null; added: AddedUnit[] }> {
    const measure = plan.measure && (await this.saveStandardMeasure(plan.measure));
    let main = plan.main ?? null;
    const added: AddedUnit[] = [];
    for (const { standard, twin } of plan.units) {
      const { unCode, name, symbol, baseUomQty, uomQty, baseOffset, decimals } = standard;
      const baseUnit = standard.isMain ? null : main;
      const unit = twin
        ? await this.unitsRepository.update(twin.id, { name, symbol, unCode, isStandard: true })
        : await this.unitsRepository.create({
            ...{ name, symbol, unCode, isStandard: true, baseUomQty, uomQty, baseOffset, decimals },
            measureId: measure?.id,
            baseUnitId: baseUnit?.id,
          });
      if (twin && (twin.name !== name || twin.symbol !== symbol)) await this.variants.refreshFacetsUsingUnit(unit.id);
      if (standard.isMain) main = unit;
      added.push({ unit, measure, baseUnit, tookOver: twin });
    }
    return { measure, main, added };
  }

  // Adds a standard measure's row, or makes the organization's own measure of that name the standard one
  private async saveStandardMeasure({ entry, row }: NonNullable<StandardUnitPlan['measure']>): Promise<UomMeasure> {
    const fields = { standardCode: entry.code, name: entry.name };
    if (!row) return this.measuresRepository.create(fields);
    return row.standardCode === entry.code ? row : this.measuresRepository.update(row.id, fields);
  }

  private recordAdded(added: AddedUnit[]): Promise<void> {
    return this.activitiesService.recordMany(
      added.map(({ unit, measure, baseUnit, tookOver }) => ({
        subject: uomActivitySubject(unit.id),
        entry: {
          action: UomActivityActionValues.ADDED,
          params: {
            dimension: measure && { id: measure.id, name: measure.name },
            baseUnit: baseUnit && OrgUomService.unitRef(baseUnit),
            baseUomQty: unit.baseUomQty,
            uomQty: unit.uomQty,
            tookOver: tookOver ? OrgUomService.unitRef(tookOver).name : null,
          },
        },
      })),
    );
  }

  // Reads every unit and measure of the organization, a few dozen rows, for the rules to look through
  private async readOrganization(): Promise<OrganizationUnits> {
    const [units, measures] = await Promise.all([
      this.unitsRepository.query.findMany(),
      this.measuresRepository.query.findMany(),
    ]);
    return { units, measures };
  }

  private async findMeasure(key: string): Promise<MeasureRef<UomMeasure>> {
    return measureRefOf(key, await this.measuresRepository.query.findFirst({ where: measureKeyColumns(key) }));
  }

  // Pages through a measure's units, or the packing units, in the list's own order unless sorted, own units last
  private async findUnitsForTable(
    ref: MeasureRef<UomMeasure> | null,
    state: TableState,
  ): Promise<{ result: UomDto[]; count: number }> {
    const listed = ref ? (ref.standard ? ref.standard.units : []) : standardUnitsOf(null);
    const measureId = ref ? ref.row?.id : null;
    const source = this.unitsRepository.unitTableSource(listed, measureId);
    const fieldMap = OrgUomService.tableFields(source);
    const { limit = 20, offset = 0 } = state.pagination;
    const sorted = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const [{ result, count }, units] = await Promise.all([
      this.unitsRepository.findForTable(source, {
        where: and(
          FilterProcessor.buildWhere(state.filters, fieldMap),
          FilterProcessor.buildSearch(state.search, OrgUomService.searchFields(source)),
        ),
        orderBy: [...sorted, sql`${source.position} asc nulls last`, desc(source.isMain), asc(source.name)],
        limit,
        offset,
      }),
      measureId === undefined
        ? []
        : this.unitsRepository.query.findMany({ where: { measureId: measureId ?? { isNull: true } } }),
    ]);
    return {
      result: result.map((row) => {
        const standard = row.isOn ? undefined : listed.find((unit) => unit.unCode === row.unCode);
        return UomDto.fromTableRow(row, standard ? ownTwinIn(units, standard) : null);
      }),
      count,
    };
  }

  // Works out what a new own unit is sized in: its measure's main unit, or for a packing unit the one it names
  private static placeOf(
    dto: CreateOwnUomDto,
    ref: MeasureRef<UomMeasure> | null,
    organization: OrganizationUnits,
  ): UnitPlace {
    if (ref === null || dto.kind === NewUomKindValues.PACKING) {
      const size = dto.kind === NewUomKindValues.PACKING ? dto.size : undefined;
      if (!size) return { plan: null, measure: null, baseUnit: null, size: SAME_SIZE };
      const baseUnit = requirePackingBase(organization.units.find((unit) => unit.id === size.baseUnitId));
      return { plan: null, measure: null, baseUnit, size: requireSize(size, baseUnit) };
    }
    if (ref.standard) {
      const [main] = ref.standard.units;
      const plan = planStandardUnit(main, organization);
      return { plan, measure: null, baseUnit: null, size: requireSize(dto, main) };
    }
    const measure = ref.row;
    const main = organization.units.find((unit) => unit.measureId === measure.id && unit.baseUnitId === null);
    if (main) return { plan: null, measure, baseUnit: main, size: requireSize(dto, main) };
    assertNoSize(dto.name, measure.name, dto);
    return { plan: null, measure, baseUnit: null, size: SAME_SIZE };
  }

  private static measureIn({ measures }: OrganizationUnits, key: string): MeasureRef<UomMeasure> {
    return measureRefOf(
      key,
      measures.find((measure) => measure.id === key || measure.standardCode === key),
    );
  }

  // Names a unit for an activity as the activity log names it: its name and symbol
  private static unitRef(unit: Uom): ActivityRef {
    return { id: unit.id, name: `${unit.name} (${unit.symbol})` };
  }

  // The fields of a unit an edit can change, as an activity compares them
  private static fields({ name, symbol, unCode, decimals, baseUomQty, uomQty }: Uom) {
    return { name, symbol, unCode, decimals, baseUomQty, uomQty };
  }

  // The fields a units table filters and sorts by
  private static tableFields(source: UnitTableSource): FieldMap {
    return {
      ...OrgUomService.searchFields(source),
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
}
