import type { PropertyValueInput, PropertyValueUnit } from '@domain/properties/dto/entity/property-value-input.dto';
import type {
  NumberPropertyValueEntryDto,
  PropertyValueEntriesDto,
} from '@domain/properties/dto/request/property-value-entries.dto';
import { PropertiesDomainService } from '@domain/properties/services/properties.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { type HeldPropertyValue, PropertyTypeValues } from '@/db/schema';

@Injectable()
export class PropertyValueResolverService {
  constructor(
    private readonly properties: PropertiesDomainService,
    private readonly conversions: UomConversionsDomainService,
  ) {}

  // Turns what was entered for one property into the values an offering or a variant holds for it
  async resolve(propertyId: string, entries: PropertyValueEntriesDto): Promise<HeldPropertyValue[]> {
    const numbers = [...(await this.pickedNumbers(propertyId, entries.allowedNumberIds)), ...(entries.numbers ?? [])];
    const units = await this.unitsOf(numbers);
    const inputs: PropertyValueInput[] = [
      ...(entries.valueIds ?? []).map(
        (valueId): PropertyValueInput => ({ type: PropertyTypeValues.VALUE_LIST, valueId }),
      ),
      ...numbers.map(
        (entry, index): PropertyValueInput => ({
          type: PropertyTypeValues.NUMBER,
          number: entry.number,
          unit: entry.uomId === undefined ? null : this.requireUnit(units, entry.uomId, index),
        }),
      ),
      ...(entries.dates ?? []).map((date): PropertyValueInput => ({ type: PropertyTypeValues.DATE, date })),
      ...(entries.booleans ?? []).map(
        (flag): PropertyValueInput => ({ type: PropertyTypeValues.BOOLEAN, boolean: flag }),
      ),
      ...(entries.text ? [{ type: PropertyTypeValues.TEXT, text: entries.text } satisfies PropertyValueInput] : []),
    ];
    return this.properties.holdValues(propertyId, inputs);
  }

  // Returns each unit a number was entered in with its size in the base unit of its group
  private async unitsOf(numbers: NumberPropertyValueEntryDto[]): Promise<Map<string, PropertyValueUnit>> {
    const sizes = await this.conversions.findBaseUnitSizes(
      numbers.flatMap((entry) => (entry.uomId === undefined ? [] : [entry.uomId])),
    );
    return new Map(
      [...sizes].map(([id, unit]) => [
        id,
        { id, measureId: unit.measureId, baseUnits: unit.baseUnits, baseOffset: unit.baseOffset },
      ]),
    );
  }

  // Returns a unit a number names, refusing one out of reach
  private requireUnit(units: Map<string, PropertyValueUnit>, uomId: string, index: number): PropertyValueUnit {
    const unit = units.get(uomId);
    if (unit) return unit;
    throw new BadRequestException({
      label: 'Unknown Unit',
      detail: 'Pick a unit of the unit group this property measures in.',
      errors: [{ field: `numbers.${index}.uomId`, message: 'Unknown unit' }],
    });
  }

  // Returns the numbers picked from the ones the property offers, as the number and unit each stands for
  private async pickedNumbers(
    propertyId: string,
    allowedNumberIds: string[] | undefined,
  ): Promise<NumberPropertyValueEntryDto[]> {
    if (allowedNumberIds === undefined || allowedNumberIds.length === 0) return [];
    const { allowedNumbers = [] } = await this.properties.findById(propertyId);
    const offered = new Map(allowedNumbers.map((entry) => [entry.id, entry]));
    return allowedNumberIds.map((id, index) => {
      const entry = offered.get(id);
      if (!entry) {
        throw new BadRequestException({
          label: 'Not Offered',
          detail: 'One of the numbers picked is no longer offered by this property.',
          errors: [{ field: `allowedNumberIds.${index}`, message: 'No longer offered' }],
        });
      }
      return { number: entry.number, ...(entry.uomId === null ? {} : { uomId: entry.uomId }) };
    });
  }
}
