import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import type { CreatedPropertyDto } from '@domain/properties/dto/entity/created-property.dto';
import type { PropertyAllowedNumberDto, PropertyDto } from '@domain/properties/dto/entity/property.dto';
import type { CreatePropertyDto } from '@domain/properties/dto/request/create-property.dto';
import type { SetPropertyAllowedNumbersDto } from '@domain/properties/dto/request/set-property-allowed-numbers.dto';
import type { UpdatePropertyDto } from '@domain/properties/dto/request/update-property.dto';
import type { UpsertPropertyValuesDto } from '@domain/properties/dto/request/upsert-property-values.dto';
import { PropertiesDomainService } from '@domain/properties/services/properties.service';
import { UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import { ownMeasureCountsDifferentlyException, symbolInUseException } from '@domain/uom/uom.errors';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  PropertyActivityActionValues,
  propertyActivitySubject,
  UomActivityActionValues,
  uomActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import { findStandardMeasure, standardTwinOf } from '@/db/schema';

@Injectable()
export class OrgPropertiesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly properties: PropertiesDomainService,
    private readonly variants: OfferingVariantsDomainService,
    private readonly conversions: UomConversionsDomainService,
    private readonly unitsRepository: UomDomainRepository,
    private readonly measuresRepository: UomMeasuresDomainRepository,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a property; a standard measure the organization does not have yet is added with its main unit, as the user
  async create(dto: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyDto>> {
    const { measure: measureKey, ...fields } = dto;

    // Read the measure
    const listedMain = measureKey !== undefined ? findStandardMeasure(measureKey)?.units[0] : undefined;
    const [{ measure, mainUnit }, sameMainSymbol] = await Promise.all([
      measureKey !== undefined
        ? this.measuresRepository.findWithMainUnit(measureKey)
        : { measure: undefined, mainUnit: undefined },
      listedMain ? this.unitsRepository.query.findFirst({ where: { symbol: listedMain.symbol } }) : undefined,
    ]);
    const listedMeasure =
      measureKey !== undefined ? findStandardMeasure(measure?.standardCode ?? measureKey) : undefined;
    if (measureKey !== undefined && !measure && !listedMeasure) throw new NotFoundException('Measure not found.');

    // Check the standard main unit, when it has to be added
    if (listedMeasure && listedMain && !mainUnit?.isStandard) {
      if (measure && mainUnit && standardTwinOf(listedMeasure.units, mainUnit)?.unCode !== listedMain.unCode) {
        throw ownMeasureCountsDifferentlyException(measure, mainUnit, listedMain);
      }
      if (sameMainSymbol && sameMainSymbol.id !== mainUnit?.id) {
        throw symbolInUseException(listedMain.symbol, sameMainSymbol.name);
      }
    }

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
        await this.variants.refreshFacetsUsingUnit(main.id);
      }
      if (main && savedMeasure && main !== mainUnit) {
        await this.activitiesService.record(uomActivitySubject(main.id), {
          action: UomActivityActionValues.ADDED,
          params: {
            measure: { id: savedMeasure.id, name: savedMeasure.name },
            baseUnit: null,
            baseUomQty: main.baseUomQty,
            uomQty: main.uomQty,
            tookOver: mainUnit ? `${mainUnit.name} (${mainUnit.symbol})` : null,
          },
        });
      }

      // Save the property
      const result = await this.properties.create(
        fields,
        savedMeasure ? { id: savedMeasure.id, name: savedMeasure.name } : null,
      );
      await this.activitiesService.record(propertyActivitySubject(result.data.id), {
        action: PropertyActivityActionValues.CREATED,
        params: { code: result.data.code, type: result.data.type, unitGroup: result.data.unitGroup },
      });
      return result;
    });
  }

  // Updates a property and rebuilds the cached facets of the variants showing it, as the user
  async update(dto: UpdatePropertyDto): Promise<SuccessResponseDto> {
    const { id, ...fields } = dto;
    const property = await this.properties.findById(id);
    const changes = changesBetween(this.editableFieldsOf(property), fields);
    return this.database.runInTransaction(async () => {
      const result = await this.properties.update(id, fields);
      await this.variants.refreshFacetsShowing(property.code);
      if (changes.length > 0) {
        await this.activitiesService.record(propertyActivitySubject(id), {
          action: PropertyActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Replaces a value list property's values and rebuilds the cached facets showing it, as the user
  upsertValues(dto: UpsertPropertyValuesDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const change = await this.properties.upsertValues(dto);
      await this.variants.refreshFacetsShowing(change.propertyCode);
      if (change.added.length + change.removed.length + change.renamed.length > 0) {
        await this.activitiesService.record(propertyActivitySubject(change.propertyId), {
          action: PropertyActivityActionValues.VALUES_CHANGED,
          params: { added: change.added, removed: change.removed, renamed: change.renamed },
        });
      }
      return {
        success: true,
        message: `"${change.propertyName}" now has ${pluralize('value', change.valueCount, true)}.`,
      };
    });
  }

  // Replaces the numbers a number property offers to pick from, as the user
  async setAllowedNumbers(dto: SetPropertyAllowedNumbersDto): Promise<SuccessResponseDto> {
    const before = await this.properties.findById(dto.propertyId);
    const sizes = await this.conversions.findBaseUnitSizes(
      dto.numbers.flatMap((entry) => (entry.uomId === undefined ? [] : [entry.uomId])),
    );
    const numbers = dto.numbers.map((entry, index) => {
      if (entry.uomId === undefined) return { number: entry.number, unit: null };
      const size = sizes.get(entry.uomId);
      if (!size) {
        throw new BadRequestException({
          label: 'Unknown Unit',
          detail: 'Pick a unit of the measure of this property.',
          errors: [{ field: `numbers.${index}.uomId`, message: 'Unknown unit' }],
        });
      }
      return {
        number: entry.number,
        unit: { id: entry.uomId, measureId: size.measureId, baseUnits: size.baseUnits, baseOffset: size.baseOffset },
      };
    });

    return this.database.runInTransaction(async () => {
      const result = await this.properties.setAllowedNumbers(dto.propertyId, {
        allowsOtherValues: dto.allowsOtherValues,
        numbers,
      });
      const after = await this.properties.findById(dto.propertyId);
      const was = new Set((before.allowedNumbers ?? []).map((entry) => this.numberLabel(entry)));
      const now = new Set((after.allowedNumbers ?? []).map((entry) => this.numberLabel(entry)));
      const added = [...now].filter((label) => !was.has(label));
      const removed = [...was].filter((label) => !now.has(label));
      if (added.length + removed.length > 0) {
        await this.activitiesService.record(propertyActivitySubject(dto.propertyId), {
          action: PropertyActivityActionValues.VALUES_CHANGED,
          params: { added, removed, renamed: [] },
        });
      }
      const changes = changesBetween(
        { allowsOtherValues: before.allowsOtherValues },
        { allowsOtherValues: dto.allowsOtherValues },
      );
      if (changes.length > 0) {
        await this.activitiesService.record(propertyActivitySubject(dto.propertyId), {
          action: PropertyActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Switches a property on or off, as the user
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const result = await this.properties.setActive(id, isActive);
      await this.activitiesService.record(propertyActivitySubject(id), {
        action: isActive ? PropertyActivityActionValues.ACTIVATED : PropertyActivityActionValues.DEACTIVATED,
        params: {},
      });
      return result;
    });
  }

  // Returns a property with its list entries and the numbers it offers
  findById(id: string): Promise<PropertyDto> {
    return this.properties.findById(id);
  }

  // Returns paginated properties for the data table
  findForTable(state: TableState): Promise<{ result: PropertyDto[]; count: number }> {
    return this.properties.findForTable(state);
  }

  // Deletes a property, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(propertyActivitySubject(id), {
        action: PropertyActivityActionValues.DELETED,
        params: {},
      });
      return this.properties.delete(id);
    });
  }

  // Returns the fields of a property an update may change, as they stand
  private editableFieldsOf(property: PropertyDto) {
    return {
      name: property.name,
      description: property.description,
      decimalPlaces: property.decimalPlaces,
      isMultiValued: property.isMultiValued,
      trueLabel: property.trueLabel,
      falseLabel: property.falseLabel,
    };
  }

  // A number a property offers as people read it
  private numberLabel(entry: PropertyAllowedNumberDto): string {
    return entry.uomSymbol === null ? entry.number : `${entry.number} ${entry.uomSymbol}`;
  }
}
