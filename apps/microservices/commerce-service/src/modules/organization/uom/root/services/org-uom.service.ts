import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { UomDto } from '@domain/uom/dto/entity/uom.dto';
import type { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { type TurnedOnUnit, UomDomainService } from '@domain/uom/services/uom.service';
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

  // Creates a unit of the organization's own, as the user
  create(dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    return this.database.runInTransaction(async () => {
      const { created, measure, baseUnit, turnedOn } = await this.units.create(dto);
      await this.recordTurnedOn(turnedOn);
      await this.activitiesService.record(uomActivitySubject(created.id), {
        action: UomActivityActionValues.CREATED,
        params: {
          dimension: measure && { id: measure.id, name: measure.name },
          baseUnit: baseUnit && OrgUomService.unitRef(baseUnit),
          baseUomQty: created.baseUomQty,
          uomQty: created.uomQty,
        },
      });
      return {
        success: true,
        message: `${created.name} (${created.symbol}) created.`,
        data: UomDto.fromOwned(created, baseUnit === null ? null : baseUnit.symbol, false),
      };
    });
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

  // Turns a unit of the standard list on, with the unit it is sized in, as the user
  turnOn(unCode: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const turnedOn = await this.units.turnOn(unCode);
      await this.recordTurnedOn(turnedOn);
      const { name } = await this.units.requireOnByCode(unCode);
      return { success: true, message: `${name} turned on.` };
    });
  }

  // Turns a unit of the standard list off while nothing uses it, as the user
  async turnOff(unCode: string): Promise<SuccessResponseDto> {
    const unit = await this.units.requireOnByCode(unCode);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomActivitySubject(unit.id), {
        action: UomActivityActionValues.TURNED_OFF,
        params: {},
      });
      return this.units.delete(unit);
    });
  }

  // Returns the organization's row of a measure named by its key, turning a standard one on with its main unit first
  turnOnMeasure(key: string): Promise<UomMeasure> {
    return this.database.runInTransaction(async () => {
      const ref = await this.measures.requireByKey(key);
      if (ref.standard === null) return ref.row;
      await this.recordTurnedOn(await this.units.turnOn(ref.standard.units[0].unCode));
      return this.measures.turnOn(ref.standard);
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

  // Returns a measure's units, or the packing units: those the organization has and those it can turn on
  list(measureKey: string | undefined): Promise<UomDto[]> {
    return this.units.list(measureKey);
  }

  // Deletes a unit by ID, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const unit = await this.units.requireById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomActivitySubject(id), {
        action: UomActivityActionValues.DELETED,
        params: {},
      });
      return this.units.delete(unit);
    });
  }

  // Records every unit that came on from the standard list, with the own unit it took over
  private async recordTurnedOn(turnedOn: TurnedOnUnit[]): Promise<void> {
    for (const { unit, measure, baseUnit, tookOver } of turnedOn) {
      const changes = tookOver
        ? changesBetween({ name: tookOver.name, symbol: tookOver.symbol }, { name: unit.name, symbol: unit.symbol })
        : [];
      if (changes.length > 0) await this.variants.refreshFacetsUsingUnit(unit.id);
      await this.activitiesService.record(uomActivitySubject(unit.id), {
        action: UomActivityActionValues.TURNED_ON,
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
