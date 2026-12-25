import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import type { CreatedPropertyDto } from '@domain/properties/dto/entity/created-property.dto';
import type { PropertyDto } from '@domain/properties/dto/entity/property.dto';
import type { CreatePropertyDto } from '@domain/properties/dto/request/create-property.dto';
import type { UpdatePropertyDto } from '@domain/properties/dto/request/update-property.dto';
import type { UpsertPropertyValuesDto } from '@domain/properties/dto/request/upsert-property-values.dto';
import { PropertiesDomainService } from '@domain/properties/services/properties.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PropertyActivityActionValues, propertyActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgPropertiesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly properties: PropertiesDomainService,
    private readonly variants: OfferingVariantsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a property, as the user
  create(dto: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyDto>> {
    return this.database.runInTransaction(async () => {
      const result = await this.properties.create(dto);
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

  // Replaces a value list property's values and rebuilds the cached facets showing a renamed one, as the user
  upsertValues(dto: UpsertPropertyValuesDto): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      const change = await this.properties.upsertValues(dto);
      if (change.renamed.length > 0) await this.variants.refreshFacetsShowing(change.propertyCode);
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

  // Returns a property with its values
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
      trueLabel: this.booleanLabelOf(property, true),
      falseLabel: this.booleanLabelOf(property, false),
    };
  }

  // Returns the label a boolean property shows for yes or for no, or null on any other type
  private booleanLabelOf(property: PropertyDto, flag: boolean): string | null {
    const value = property.values?.find((entry) => entry.booleanValue === flag);
    return value ? value.value : null;
  }
}
