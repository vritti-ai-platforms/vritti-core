import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { UomDto } from '@domain/uom/dto/entity/uom.dto';
import { type CreateOwnUomDto, type CreateUomDto, NewUomKindValues } from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { type AddedUnit, UomDomainService } from '@domain/uom/services/uom.service';
import { UomMeasuresDomainService } from '@domain/uom/services/uom-measures.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomActivityActionValues, uomActivitySubject } from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';
import type { Uom, UomMeasure } from '@/db/schema';

@Injectable()
export class OrgUomService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly units: UomDomainService,
    private readonly measures: UomMeasuresDomainService,
    private readonly variants: OfferingVariantsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds a unit of the standard list or of the organization's own, as the user
  create(dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    return dto.kind === NewUomKindValues.STANDARD ? this.addStandard(dto.unCode) : this.createOwn(dto);
  }

  // Updates a unit, as the user; a new name or symbol reaches the variants showing a number in the unit
  async update(dto: UpdateUomDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    const before = await this.units.requireById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.units.update(before, data);
      const after = await this.units.requireById(id);
      if (after.symbol !== before.symbol || after.name !== before.name) await this.variants.refreshFacetsUsingUnit(id);
      const changes = changesBetween(OrgUomService.fields(before), OrgUomService.fields(after));
      if (changes.length > 0) {
        await this.activitiesService.record(uomActivitySubject(id), {
          action: UomActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Returns the organization's row of a measure named by its key, adding a standard one with its main unit first
  addMeasure(key: string): Promise<UomMeasure> {
    return this.database.runInTransaction(async () => {
      const ref = await this.measures.requireByKey(key);
      if (ref.standard === null) return ref.row;
      await this.recordAdded(await this.units.addStandard(ref.standard.units[0].unCode));
      return this.measures.addStandard(ref.standard);
    });
  }

  // Finds a unit by ID
  findById(id: string): Promise<UomDto> {
    return this.units.findById(id);
  }

  // Returns a page of a measure's units for the data table
  findMeasureUnitsForTable(measureKey: string, state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.units.findMeasureUnitsForTable(measureKey, state);
  }

  // Returns a page of the packing units for the data table
  findPackingUnitsForTable(state: TableState): Promise<{ result: UomDto[]; count: number }> {
    return this.units.findPackingUnitsForTable(state);
  }

  // Returns a measure's units, or the packing units: those the organization has and those it can add
  list(measureKey: string | undefined): Promise<UomDto[]> {
    return this.units.list(measureKey);
  }

  // Removes a unit by ID, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const unit = await this.units.requireById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomActivitySubject(id), {
        action: UomActivityActionValues.REMOVED,
        params: {},
      });
      return this.units.delete(unit);
    });
  }

  // Adds a unit of the standard list, with the unit it is sized in; one already there is returned as it is
  private addStandard(unCode: string): Promise<CreateResponseDto<UomDto>> {
    return this.database.runInTransaction(async () => {
      await this.recordAdded(await this.units.addStandard(unCode));
      const { id, name } = await this.units.requireStandardByCode(unCode);
      return { success: true, message: `${name} added.`, data: await this.units.findById(id) };
    });
  }

  // Adds a unit of the organization's own, with the standard unit it is sized in when that is not there yet
  private createOwn(dto: CreateOwnUomDto): Promise<CreateResponseDto<UomDto>> {
    return this.database.runInTransaction(async () => {
      const { created, measure, baseUnit, added } = await this.units.create(dto);
      await this.recordAdded(added);
      await this.activitiesService.record(uomActivitySubject(created.id), {
        action: UomActivityActionValues.ADDED,
        params: {
          dimension: measure && { id: measure.id, name: measure.name },
          baseUnit: baseUnit && OrgUomService.unitRef(baseUnit),
          baseUomQty: created.baseUomQty,
          uomQty: created.uomQty,
          tookOver: null,
        },
      });
      return {
        success: true,
        message: `${created.name} (${created.symbol}) added.`,
        data: UomDto.fromOwned(created, baseUnit === null ? null : baseUnit.symbol, false),
      };
    });
  }

  // Records every unit added from the standard list, with the own unit it took over
  private async recordAdded(added: AddedUnit[]): Promise<void> {
    for (const { unit, measure, baseUnit, tookOver } of added) {
      const changes = tookOver
        ? changesBetween({ name: tookOver.name, symbol: tookOver.symbol }, { name: unit.name, symbol: unit.symbol })
        : [];
      if (changes.length > 0) await this.variants.refreshFacetsUsingUnit(unit.id);
      await this.activitiesService.record(uomActivitySubject(unit.id), {
        action: UomActivityActionValues.ADDED,
        params: {
          dimension: measure && { id: measure.id, name: measure.name },
          baseUnit: baseUnit && OrgUomService.unitRef(baseUnit),
          baseUomQty: unit.baseUomQty,
          uomQty: unit.uomQty,
          tookOver: tookOver && `${tookOver.name} (${tookOver.symbol})`,
        },
      });
    }
  }

  // Names a unit for an activity as the activity log names it: its name and symbol
  private static unitRef(unit: Uom): ActivityRef {
    return { id: unit.id, name: `${unit.name} (${unit.symbol})` };
  }

  // The fields of a unit an edit can change, as an activity compares them
  private static fields(unit: Uom) {
    return {
      name: unit.name,
      symbol: unit.symbol,
      unCode: unit.unCode,
      decimals: unit.decimals,
      baseUomQty: unit.baseUomQty,
      uomQty: unit.uomQty,
    };
  }
}
