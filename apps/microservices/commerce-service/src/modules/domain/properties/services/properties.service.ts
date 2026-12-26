import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, eq, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { format, isValid, parse } from 'date-fns';
import {
  type HeldPropertyValue,
  heldValueKey,
  type NewPropertyAllowedNumber,
  type PropertyType,
  PropertyTypeValues,
  properties,
  propertyAllowedNumbers,
  propertyValues,
  uom,
} from '@/db/schema';
import type { CreatedPropertyDto } from '../dto/entity/created-property.dto';
import { type PropertyAllowedNumberSource, PropertyDto, type PropertySource } from '../dto/entity/property.dto';
import type {
  NumberPropertyValueInput,
  PropertyValueInput,
  PropertyValueUnit,
} from '../dto/entity/property-value-input.dto';
import type { PropertyValuesChangeDto } from '../dto/entity/property-values-change.dto';
import type { CreatePropertyDto } from '../dto/request/create-property.dto';
import type { UpdatePropertyDto } from '../dto/request/update-property.dto';
import type { PropertyListValueInputDto, UpsertPropertyValuesDto } from '../dto/request/upsert-property-values.dto';
import { PropertiesDomainRepository, type PropertyUnitGroup } from '../repositories/properties.repository';
import { PropertyAllowedNumbersDomainRepository } from '../repositories/property-allowed-numbers.repository';
import { PropertyValuesDomainRepository } from '../repositories/property-values.repository';

const DATE_FORMAT = 'yyyy-MM-dd';
const MAX_NUMBER_VALUE = new Decimal('1e12');

@Injectable()
export class PropertiesDomainService {
  private readonly logger = new Logger(PropertiesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    code: { column: properties.code, type: 'string' },
    name: { column: properties.name, type: 'string' },
    type: { column: properties.type, type: 'string' },
    isMultiValued: { column: properties.isMultiValued, type: 'boolean' },
    isActive: { column: properties.isActive, type: 'boolean' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    code: PropertiesDomainService.FIELD_MAP.code,
    name: PropertiesDomainService.FIELD_MAP.name,
  };

  constructor(
    private readonly repository: PropertiesDomainRepository,
    private readonly valuesRepository: PropertyValuesDomainRepository,
    private readonly allowedNumbersRepository: PropertyAllowedNumbersDomainRepository,
  ) {}

  // Creates a property of the organization
  async create(data: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyDto>> {
    await this.assertKeysFree(data.name, data.code);
    const unitGroup = await this.requireUnitGroup(data);
    const decimalPlaces = this.decimalPlacesOf(data);
    this.assertMultiValuedFits(data.type, data.isMultiValued);
    const booleanLabels = this.booleanLabelsOf(data);

    const property = await this.repository.create({
      sortOrder: await this.repository.nextSortOrder(),
      code: data.code,
      name: data.name,
      description: data.description,
      type: data.type,
      uomDimensionId: unitGroup?.id,
      decimalPlaces,
      isMultiValued: data.isMultiValued,
      trueLabel: booleanLabels?.trueLabel,
      falseLabel: booleanLabels?.falseLabel,
    });

    this.logger.log(`Created property: ${property.name} (${property.code})`);
    return {
      success: true,
      message:
        property.type === PropertyTypeValues.VALUE_LIST
          ? `Property "${property.name}" created. Add its values next.`
          : `Property "${property.name}" created.`,
      data: {
        id: property.id,
        code: property.code,
        type: property.type,
        unitGroup: unitGroup ? { id: unitGroup.id, name: unitGroup.name } : null,
      },
    };
  }

  // Updates a property's name, description, decimal places, multi-value switch or boolean labels
  async update(id: string, data: Omit<UpdatePropertyDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireProperty(id);
    if (data.name !== undefined && data.name.toLowerCase() !== existing.name.toLowerCase()) {
      await this.assertKeysFree(data.name, existing.code, id);
    }
    this.assertDecimalPlacesChange(existing, data.decimalPlaces);
    this.assertMultiValuedChange(existing, data.isMultiValued);
    const labels = this.booleanLabelChanges(existing, data);

    await this.repository.update(id, {
      name: data.name,
      description: data.description,
      decimalPlaces: data.decimalPlaces,
      isMultiValued: data.isMultiValued,
      ...labels,
    });

    this.logger.log(`Updated property: ${data.name ?? existing.name} (${id})`);
    return { success: true, message: `Property "${data.name ?? existing.name}" updated.` };
  }

  // Replaces a value list property's values, keeping every value an offering or a variant holds
  async upsertValues(data: UpsertPropertyValuesDto): Promise<PropertyValuesChangeDto> {
    const property = await this.requireProperty(data.propertyId);
    if (property.type !== PropertyTypeValues.VALUE_LIST) {
      throw new BadRequestException({
        label: 'Not A Value List',
        detail: `"${property.name}" is not a value list, so its values are entered on each offering.`,
      });
    }
    this.assertDistinctValues(data.values);

    const existing = await this.valuesRepository.findValues(data.propertyId);
    const byId = new Map(existing.map((value) => [value.id, value]));
    const byCode = new Map(existing.map((value) => [value.code, value]));
    const matched = data.values.map((input) => ({
      input,
      match: (input.id ? byId.get(input.id) : undefined) ?? byCode.get(input.code),
    }));

    const recoded = matched
      .map((entry, index) => ({ ...entry, index }))
      .filter(({ input, match }) => match && match.useCount > 0 && match.code !== input.code);
    if (recoded.length > 0) {
      throw new ConflictException({
        label: 'Code In Use',
        detail: `${pluralize('code', recoded.length, true)} ${recoded.length === 1 ? 'is' : 'are'} already used by offerings and cannot change. Change the name instead, or add a new value.`,
        errors: recoded.map(({ index }) => ({ field: `values.${index}.code`, message: 'Used by offerings' })),
      });
    }

    const keptIds = new Set(matched.flatMap(({ match }) => (match ? [match.id] : [])));
    const dropped = existing.filter((value) => !keptIds.has(value.id));
    const droppedInUse = dropped.filter((value) => value.useCount > 0);
    if (droppedInUse.length > 0) {
      const quoted = droppedInUse.map((value) => `"${value.value}"`).join(', ');
      throw new ConflictException({
        label: 'Value In Use',
        detail: `${quoted} ${droppedInUse.length === 1 ? 'is' : 'are'} used by offerings and cannot be removed. Take ${droppedInUse.length === 1 ? 'it' : 'them'} off those offerings first.`,
      });
    }

    await this.repository.transaction(async () => {
      await this.valuesRepository.deleteValues(dropped.map((value) => value.id));
      for (const [index, { input, match }] of matched.entries()) {
        if (match) {
          await this.valuesRepository.updateValue(match.id, { code: input.code, value: input.value, sortOrder: index });
        }
      }
      await this.valuesRepository.createValues(
        matched.flatMap(({ input, match }, index) =>
          match ? [] : [{ propertyId: data.propertyId, code: input.code, value: input.value, sortOrder: index }],
        ),
      );
    });

    this.logger.log(`Set ${data.values.length} values on property ${property.code}`);
    return {
      propertyId: property.id,
      propertyCode: property.code,
      propertyName: property.name,
      valueCount: data.values.length,
      added: matched.flatMap(({ input, match }) => (match ? [] : [input.value])),
      removed: dropped.map((value) => value.value),
      renamed: matched.flatMap(({ input, match }) =>
        match && match.value !== input.value ? [{ code: input.code, from: match.value, to: input.value }] : [],
      ),
    };
  }

  // Replaces the numbers a number property offers to pick from, and whether other numbers may be entered
  async setAllowedNumbers(
    propertyId: string,
    data: { allowsOtherValues: boolean; numbers: { number: string; unit: PropertyValueUnit | null }[] },
  ): Promise<SuccessResponseDto> {
    const property = await this.requireProperty(propertyId);
    if (property.type !== PropertyTypeValues.NUMBER) {
      throw new BadRequestException({
        label: 'Not A Number',
        detail: `"${property.name}" is not a number, so it has no numbers to pick from.`,
      });
    }
    if (!data.allowsOtherValues && data.numbers.length === 0) {
      throw new BadRequestException({
        label: 'No Numbers',
        detail: `Add the numbers "${property.name}" can take, or let other numbers be entered.`,
        errors: [{ field: 'allowsOtherValues', message: 'Add at least one number first' }],
      });
    }
    const held = data.numbers.map((entry, index) =>
      this.heldNumber(property, { type: PropertyTypeValues.NUMBER, ...entry }, `numbers.${index}`),
    );
    const seen = new Set<string>();
    for (const [index, value] of held.entries()) {
      if (seen.has(heldValueKey(value))) {
        throw new BadRequestException({
          label: 'Duplicate Number',
          detail: 'A number appears twice.',
          errors: [{ field: `numbers.${index}.number`, message: 'Duplicate number' }],
        });
      }
      seen.add(heldValueKey(value));
    }

    await this.repository.transaction(async () => {
      await this.allowedNumbersRepository.replaceOfProperty(
        propertyId,
        held.map(
          (value): NewPropertyAllowedNumber => ({
            propertyId,
            numberValue: value.number,
            uomId: value.uomId,
            baseNumberValue: value.baseNumber,
          }),
        ),
      );
      await this.repository.update(propertyId, { allowsOtherValues: data.allowsOtherValues });
    });

    this.logger.log(`Set ${held.length} allowed numbers on property ${property.code}`);
    return { success: true, message: `"${property.name}" now offers ${pluralize('number', held.length, true)}.` };
  }

  // Switches a property on or off; an inactive property is no longer offered to categories and offerings
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.requireProperty(id);
    if (isActive && existing.type === PropertyTypeValues.VALUE_LIST && existing.valueCount === 0) {
      throw new BadRequestException({
        label: 'No Values',
        detail: `Add at least one value to "${existing.name}" before activating it.`,
      });
    }
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} property: ${existing.name} (${id})`);
    return { success: true, message: `Property "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  // Returns a property with its list entries and the numbers it offers
  async findById(id: string): Promise<PropertyDto> {
    const property = await this.requireProperty(id);
    const [values, allowedNumbers] = await Promise.all([
      this.valuesRepository.findValues(id),
      this.allowedNumbersRepository.findOfProperty(id),
    ]);
    return PropertyDto.from(property, { values, allowedNumbers });
  }

  // Returns paginated properties for the data table
  async findForTable(state: TableState): Promise<{ result: PropertyDto[]; count: number }> {
    const fieldMap = PropertiesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PropertiesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(properties.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PropertyDto.from(row)), count };
  }

  // Returns active property options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: properties.id } },
      label: { default: 'name', allowed: { name: properties.name } },
      description: { default: 'code', allowed: { code: properties.code } },
      additionals: {
        allowed: {
          code: properties.code,
          type: properties.type,
          uomDimensionId: properties.uomDimensionId,
          decimalPlaces: properties.decimalPlaces,
          isMultiValued: properties.isMultiValued,
          allowsOtherValues: properties.allowsOtherValues,
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'name', allowed: { name: properties.name, code: properties.code } },
      where: { isActive: true },
    });
  }

  // Returns the values of one property as select options, in the property's order
  findValuesForSelect(propertyId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.valuesRepository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: propertyValues.id } },
      label: { default: 'value', allowed: { value: propertyValues.value } },
      description: { default: null, allowed: { code: propertyValues.code } },
      additionals: { allowed: { code: propertyValues.code } },
      searchKeys: ['value', 'code'],
      orderBy: {
        default: 'sortOrder',
        allowed: { sortOrder: propertyValues.sortOrder, value: propertyValues.value },
      },
      conditions: [eq(propertyValues.propertyId, propertyId)],
    });
  }

  // Returns the numbers one property offers as select options, smallest first
  findAllowedNumbersForSelect(propertyId: string, query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    const label = sql<string>`trim_scale(${propertyAllowedNumbers.numberValue})::text || coalesce(' ' || ${uom.symbol}, '')`;
    return this.allowedNumbersRepository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: propertyAllowedNumbers.id } },
      label: { default: 'label', allowed: { label } },
      orderBy: { default: 'size', allowed: { size: propertyAllowedNumbers.baseNumberValue } },
      searchKeys: ['label'],
      joins: [{ table: uom, on: eq(uom.id, propertyAllowedNumbers.uomId), type: 'left' }],
      conditions: [eq(propertyAllowedNumbers.propertyId, propertyId)],
    });
  }

  // Checks what was entered for one property and returns the values an offering or a variant would hold
  async holdValues(propertyId: string, inputs: PropertyValueInput[]): Promise<HeldPropertyValue[]> {
    const property = await this.requireProperty(propertyId);
    const wrong = inputs.findIndex((input) => input.type !== property.type);
    if (wrong !== -1) {
      throw new BadRequestException({
        label: 'Wrong Kind Of Value',
        detail: `"${property.name}" does not take this kind of value.`,
        errors: [{ field: `values.${wrong}`, message: 'Does not fit the property' }],
      });
    }
    const listIds = inputs.flatMap((input) => (input.type === PropertyTypeValues.VALUE_LIST ? [input.valueId] : []));
    const knownIds = new Set(await this.valuesRepository.findIdsOfProperty(propertyId, [...new Set(listIds)]));
    const allowed =
      property.type === PropertyTypeValues.NUMBER ? await this.allowedNumbersRepository.findOfProperty(propertyId) : [];

    return inputs.map((input, index): HeldPropertyValue => {
      const field = `values.${index}`;
      if (input.type === PropertyTypeValues.NUMBER) {
        return this.allowedNumber(property, allowed, this.heldNumber(property, input, field), field);
      }
      if (input.type === PropertyTypeValues.DATE) {
        return { type: PropertyTypeValues.DATE, date: this.checkedDate(input.date, field) };
      }
      if (input.type === PropertyTypeValues.VALUE_LIST && !knownIds.has(input.valueId)) {
        throw new BadRequestException({
          label: 'Unknown Value',
          detail: `One of the values is not a value of "${property.name}".`,
          errors: [{ field, message: 'Unknown value' }],
        });
      }
      return input;
    });
  }

  // Deletes a property no category, offering or variant uses
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireProperty(id);
    const uses: [number, string][] = [
      [existing.categoryCount, pluralize('category', existing.categoryCount, true)],
      [existing.offeringCount, pluralize('offering', existing.offeringCount, true)],
      [existing.valueUseCount, `${pluralize('value', existing.valueUseCount, true)} on offerings`],
    ];
    const parts = uses.filter(([count]) => count > 0).map(([, text]) => text);
    if (parts.length > 0) {
      throw new ConflictException({
        label: 'Property In Use',
        detail: `"${existing.name}" is used by ${parts.join(', ')}. Take it off those first, or deactivate it.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted property: ${existing.name} (${id})`);
    return { success: true, message: `Property "${existing.name}" deleted.` };
  }

  // Loads a property with its use counts, throwing when it is out of reach
  private async requireProperty(id: string): Promise<PropertySource> {
    const property = await this.repository.findDetail(id);
    if (!property) throw new NotFoundException('Property not found.');
    return property;
  }

  // Refuses a name or code another property of the organization already holds
  private async assertKeysFree(name: string, code: string, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (nameTaken) {
      throw new ConflictException({
        label: 'Duplicate Name',
        detail: `You already have a property named "${name}".`,
        errors: [{ field: 'name', message: 'Name already in use' }],
      });
    }
    if (codeTaken) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `The code "${code}" is already used by another property.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
  }

  // Returns the physical unit group a number property measures in, refusing one on any other type
  private async requireUnitGroup(data: CreatePropertyDto): Promise<PropertyUnitGroup | undefined> {
    if (data.uomDimensionId === undefined) return undefined;
    if (data.type !== PropertyTypeValues.NUMBER) {
      throw new BadRequestException({
        label: 'Unit Group Not Allowed',
        detail: 'Only a number property measures in a unit group.',
        errors: [{ field: 'uomDimensionId', message: 'Only for number properties' }],
      });
    }
    const unitGroup = await this.repository.findUnitGroup(data.uomDimensionId);
    if (!unitGroup) throw new NotFoundException('Unit group not found.');
    if (!unitGroup.isPhysical) {
      throw new BadRequestException({
        label: 'Unit Group Not Physical',
        detail: `${unitGroup.name} has no single base unit, so its units cannot be compared. Pick a physical unit group.`,
        errors: [{ field: 'uomDimensionId', message: 'Pick a physical unit group' }],
      });
    }
    return unitGroup;
  }

  // Returns a new property's decimal places: required on a number, refused on any other type
  private decimalPlacesOf(data: CreatePropertyDto): number | undefined {
    const isNumber = data.type === PropertyTypeValues.NUMBER;
    if (isNumber === (data.decimalPlaces !== undefined)) return data.decimalPlaces;
    throw new BadRequestException({
      label: isNumber ? 'Decimal Places Required' : 'Decimal Places Not Allowed',
      detail: isNumber ? 'Say how many decimal places the number takes.' : 'Only a number property has decimal places.',
      errors: [{ field: 'decimalPlaces', message: isNumber ? 'Decimal places are required' : 'Only for numbers' }],
    });
  }

  // Refuses several values at once on anything but a value list
  private assertMultiValuedFits(type: PropertyType, isMultiValued: boolean | undefined): void {
    if (!isMultiValued || type === PropertyTypeValues.VALUE_LIST) return;
    throw new BadRequestException({
      label: 'Several Values Not Allowed',
      detail: 'Only a value list property can hold several values at once.',
      errors: [{ field: 'isMultiValued', message: 'Only for value lists' }],
    });
  }

  // Returns a new boolean property's two labels: required on a boolean, refused on any other type
  private booleanLabelsOf(data: CreatePropertyDto): { trueLabel: string; falseLabel: string } | undefined {
    const { trueLabel, falseLabel } = data;
    if (data.type !== PropertyTypeValues.BOOLEAN) {
      if (trueLabel === undefined && falseLabel === undefined) return undefined;
      throw new BadRequestException({
        label: 'Labels Not Allowed',
        detail: 'Only a boolean property has a label for yes and for no.',
        errors: [{ field: trueLabel === undefined ? 'falseLabel' : 'trueLabel', message: 'Only for booleans' }],
      });
    }
    if (!trueLabel || !falseLabel) {
      throw new BadRequestException({
        label: 'Labels Required',
        detail: 'Give the label shown for yes and the label shown for no.',
        errors: [{ field: trueLabel ? 'falseLabel' : 'trueLabel', message: 'Label is required' }],
      });
    }
    this.assertLabelsDiffer(trueLabel, falseLabel);
    return { trueLabel, falseLabel };
  }

  private assertLabelsDiffer(trueLabel: string, falseLabel: string): void {
    if (trueLabel.toLowerCase() !== falseLabel.toLowerCase()) return;
    throw new BadRequestException({
      label: 'Same Label',
      detail: 'The labels for yes and for no must differ.',
      errors: [{ field: 'falseLabel', message: 'Must differ from the label for yes' }],
    });
  }

  // Refuses decimal places on a non-number, and fewer of them once the property has values
  private assertDecimalPlacesChange(existing: PropertySource, decimalPlaces: number | undefined): void {
    if (decimalPlaces === undefined || decimalPlaces === existing.decimalPlaces) return;
    if (existing.type !== PropertyTypeValues.NUMBER || existing.decimalPlaces === null) {
      throw new BadRequestException({
        label: 'Decimal Places Not Allowed',
        detail: 'Only a number property has decimal places.',
        errors: [{ field: 'decimalPlaces', message: 'Only for numbers' }],
      });
    }
    if (decimalPlaces < existing.decimalPlaces && existing.valueUseCount + existing.allowedNumberCount > 0) {
      throw new ConflictException({
        label: 'Values Exist',
        detail: `"${existing.name}" already has values entered to ${pluralize('decimal place', existing.decimalPlaces, true)}, so it cannot take fewer.`,
        errors: [{ field: 'decimalPlaces', message: 'Cannot take fewer once values exist' }],
      });
    }
  }

  // Refuses several values on a non-list, and turning them off while offerings hold values
  private assertMultiValuedChange(existing: PropertySource, isMultiValued: boolean | undefined): void {
    if (isMultiValued === undefined || isMultiValued === existing.isMultiValued) return;
    this.assertMultiValuedFits(existing.type, isMultiValued);
    if (!isMultiValued && existing.valueUseCount > 0) {
      throw new ConflictException({
        label: 'Property In Use',
        detail: `Offerings already hold values of "${existing.name}", some possibly several, so it cannot go back to one value.`,
        errors: [{ field: 'isMultiValued', message: 'Cannot change once offerings hold values' }],
      });
    }
  }

  // Returns the boolean labels an update changes
  private booleanLabelChanges(
    existing: PropertySource,
    data: Pick<UpdatePropertyDto, 'trueLabel' | 'falseLabel'>,
  ): { trueLabel: string; falseLabel: string } | undefined {
    if (data.trueLabel === undefined && data.falseLabel === undefined) return undefined;
    if (existing.type !== PropertyTypeValues.BOOLEAN || existing.trueLabel === null || existing.falseLabel === null) {
      throw new BadRequestException({
        label: 'Labels Not Allowed',
        detail: 'Only a boolean property has a label for yes and for no.',
        errors: [{ field: data.trueLabel === undefined ? 'falseLabel' : 'trueLabel', message: 'Only for booleans' }],
      });
    }
    const trueLabel = data.trueLabel === undefined ? existing.trueLabel : data.trueLabel;
    const falseLabel = data.falseLabel === undefined ? existing.falseLabel : data.falseLabel;
    this.assertLabelsDiffer(trueLabel, falseLabel);
    return { trueLabel, falseLabel };
  }

  // Refuses a submitted list naming a code or a name twice
  private assertDistinctValues(values: PropertyListValueInputDto[]): void {
    const codes = new Set<string>();
    const names = new Set<string>();
    for (const [index, entry] of values.entries()) {
      if (codes.has(entry.code)) {
        throw new BadRequestException({
          label: 'Duplicate Code',
          detail: `The code "${entry.code}" appears twice. Each value needs its own code.`,
          errors: [{ field: `values.${index}.code`, message: 'Duplicate code' }],
        });
      }
      if (names.has(entry.value.toLowerCase())) {
        throw new BadRequestException({
          label: 'Duplicate Value',
          detail: `"${entry.value}" appears twice.`,
          errors: [{ field: `values.${index}.value`, message: 'Duplicate value' }],
        });
      }
      codes.add(entry.code);
      names.add(entry.value.toLowerCase());
    }
  }

  // Returns a date as entered, refusing anything that is not a calendar date
  private checkedDate(value: string, field: string): string {
    const date = parse(value, DATE_FORMAT, new Date());
    if (isValid(date) && format(date, DATE_FORMAT) === value) return value;
    throw new BadRequestException({
      label: 'Invalid Date',
      detail: `"${value}" is not a date.`,
      errors: [{ field, message: 'Enter a date' }],
    });
  }

  // Refuses a number the property does not offer when it takes only the numbers it offers
  private allowedNumber(
    property: PropertySource,
    allowed: PropertyAllowedNumberSource[],
    value: Extract<HeldPropertyValue, { type: typeof PropertyTypeValues.NUMBER }>,
    field: string,
  ): HeldPropertyValue {
    if (property.allowsOtherValues) return value;
    if (allowed.some((entry) => entry.numberValue === value.number && entry.uomId === value.uomId)) return value;
    throw new BadRequestException({
      label: 'Not Offered',
      detail: `"${property.name}" takes only the numbers set up on it.`,
      errors: [{ field, message: 'Pick one of the numbers offered' }],
    });
  }

  // Builds the number an offering or a variant would hold: the figure as typed, its unit and its size in the unit
  // group's base unit
  private heldNumber(
    property: PropertySource,
    input: NumberPropertyValueInput,
    field: string,
  ): Extract<HeldPropertyValue, { type: typeof PropertyTypeValues.NUMBER }> {
    const figure = new Decimal(input.number);
    if (!figure.isFinite() || figure.abs().gte(MAX_NUMBER_VALUE)) {
      throw new BadRequestException({
        label: 'Invalid Number',
        detail: `"${input.number}" is not a number "${property.name}" can hold.`,
        errors: [{ field, message: 'Enter a number' }],
      });
    }
    if (property.decimalPlaces !== null && figure.decimalPlaces() > property.decimalPlaces) {
      throw new BadRequestException({
        label: 'Too Many Decimals',
        detail: `"${property.name}" takes ${pluralize('decimal place', property.decimalPlaces, true)}.`,
        errors: [{ field, message: `At most ${pluralize('decimal place', property.decimalPlaces, true)}` }],
      });
    }
    if ((property.uomDimensionId !== null) !== (input.unit !== null)) {
      throw new BadRequestException({
        label: input.unit ? 'Unit Not Allowed' : 'Unit Required',
        detail: input.unit
          ? `"${property.name}" is a plain number with no unit.`
          : `Pick the unit of "${property.name}"${property.unitGroupName ? `, one of ${property.unitGroupName}` : ''}.`,
        errors: [{ field, message: input.unit ? 'No unit on this property' : 'Unit is required' }],
      });
    }
    if (input.unit && input.unit.dimensionId !== property.uomDimensionId) {
      throw new BadRequestException({
        label: 'Wrong Unit',
        detail: `Pick a unit of ${property.unitGroupName}, the unit group "${property.name}" measures in.`,
        errors: [{ field, message: 'Not a unit of this property' }],
      });
    }
    return {
      type: PropertyTypeValues.NUMBER,
      number: figure.toFixed(),
      uomId: input.unit ? input.unit.id : null,
      baseNumber: (input.unit ? figure.times(input.unit.baseUnits).toDecimalPlaces(6) : figure).toFixed(),
    };
  }
}
