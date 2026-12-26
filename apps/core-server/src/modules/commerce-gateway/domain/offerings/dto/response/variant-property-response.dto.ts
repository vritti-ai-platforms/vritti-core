import { PROPERTY_TYPES, type PropertyType } from '@commerce/properties/constants/property-type.constants';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class VariantPropertyUnitResponseDto {
  @ApiProperty({ example: 'kg' }) symbol: string;
  @ApiProperty({ example: 'Kilogram' }) name: string;
}

export class VariantPropertyValueResponseDto {
  @ApiProperty({
    description:
      "What a filter names the value by: a list entry's code, a number's size in its unit group's base unit, true or false, or the date",
    example: '0.25',
  })
  key: string;

  @ApiProperty({ description: 'The value as shown', example: '250 g' })
  label: string;

  @ApiPropertyOptional({ description: "VALUE_LIST: the entry's place in its list" })
  sortOrder?: number;

  @ApiPropertyOptional({ description: 'NUMBER: the figure as entered', example: '250' })
  number?: string;

  @ApiPropertyOptional({ description: "NUMBER: its size in the unit group's base unit", example: '0.25' })
  baseNumber?: string;

  @ApiPropertyOptional({ description: 'NUMBER in a unit group: the unit it was entered in' })
  unit?: VariantPropertyUnitResponseDto;

  @ApiPropertyOptional({ description: 'BOOLEAN: yes or no' })
  boolean?: boolean;

  @ApiPropertyOptional({ description: 'DATE: the date, YYYY-MM-DD', example: '2027-03-12' })
  date?: string;
}

export class VariantPropertyResponseDto {
  @ApiProperty({ description: 'The property code, e.g. pack-size' })
  code: string;

  @ApiProperty({ description: 'Its name, for a label' })
  name: string;

  @ApiProperty({ enum: PROPERTY_TYPES })
  type: PropertyType;

  @ApiProperty({ description: "Whether the offering's variants are made from this property" })
  isVariant: boolean;

  @ApiProperty()
  sortOrder: number;

  @ApiProperty({ type: [VariantPropertyValueResponseDto] })
  values: VariantPropertyValueResponseDto[];
}
