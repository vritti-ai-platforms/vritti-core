import type { ResolvedPropertyValues } from '@domain/properties/dto/entity/resolved-property-values.dto';
import type { TypedPropertyValueInput } from '@domain/properties/dto/entity/typed-property-value.dto';
import type { PropertyValueEntriesDto } from '@domain/properties/dto/request/property-value-entries.dto';
import { PropertiesDomainService } from '@domain/properties/services/properties.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { PropertyTypeValues } from '@/db/schema';

@Injectable()
export class PropertyValueResolverService {
  constructor(
    private readonly properties: PropertiesDomainService,
    private readonly conversions: UomConversionsDomainService,
  ) {}

  // Turns what was entered for one property into the organization's values, adding typed values it does not hold yet
  async resolve(propertyId: string, entries: PropertyValueEntriesDto): Promise<ResolvedPropertyValues> {
    if (entries.text) return { valueIds: [], text: entries.text };
    const property = await this.properties.findById(propertyId);
    const typed = await this.typedInputs(property.uomDimensionId, entries);
    const resolved = typed.length > 0 ? await this.properties.resolveTypedValues(propertyId, typed) : [];
    const valueIds = entries.valueIds === undefined ? [] : entries.valueIds;
    return { valueIds: [...new Set([...valueIds, ...resolved.map((value) => value.id)])], text: null };
  }

  // Builds the typed entries of a request, each number sized in the base unit of the property's unit group
  private async typedInputs(
    uomDimensionId: string | null,
    entries: PropertyValueEntriesDto,
  ): Promise<TypedPropertyValueInput[]> {
    const numbers = entries.numbers === undefined ? [] : entries.numbers;
    const units = await this.conversions.findBaseUnitSizes(
      numbers.flatMap((entry) => (entry.uomId === undefined ? [] : [entry.uomId])),
    );
    const numberInputs = numbers.map((entry, index): TypedPropertyValueInput => {
      if (entry.uomId === undefined) return { type: PropertyTypeValues.NUMBER, number: entry.number, unit: null };
      const unit = units.get(entry.uomId);
      if (!unit || unit.dimensionId !== uomDimensionId) {
        throw new BadRequestException({
          label: 'Wrong Unit',
          detail: 'Pick a unit of the unit group this property measures in.',
          errors: [{ field: `numbers.${index}.uomId`, message: 'Not a unit of this property' }],
        });
      }
      return {
        type: PropertyTypeValues.NUMBER,
        number: entry.number,
        unit: {
          id: entry.uomId,
          symbol: unit.symbol,
          baseNumber: new Decimal(entry.number).times(unit.baseUnits).toDecimalPlaces(6).toFixed(),
        },
      };
    });
    const dates = entries.dates === undefined ? [] : entries.dates;
    return [
      ...numberInputs,
      ...dates.map((date): TypedPropertyValueInput => ({ type: PropertyTypeValues.DATE, date })),
      ...(entries.boolean === undefined
        ? []
        : [{ type: PropertyTypeValues.BOOLEAN, value: entries.boolean } satisfies TypedPropertyValueInput]),
    ];
  }
}
