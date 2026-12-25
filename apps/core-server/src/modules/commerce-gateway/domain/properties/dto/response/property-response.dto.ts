import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PROPERTY_TYPES, type PropertyType } from '../../constants/property-type.constants';

export class PropertyValueResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  propertyId: string;

  @ApiProperty({ example: '1-5-kg' })
  code: string;

  @ApiProperty({ description: 'The value as shown', example: '1.5 kg' })
  value: string;

  @ApiProperty({ description: 'NUMBER: the figure as typed', type: String, nullable: true, example: '1.5' })
  numberValue: string | null;

  @ApiProperty({ description: 'NUMBER with a unit group: the unit', type: String, format: 'uuid', nullable: true })
  uomId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'kg' })
  uomSymbol: string | null;

  @ApiProperty({ description: 'BOOLEAN: which of the two values this is', type: Boolean, nullable: true })
  booleanValue: boolean | null;

  @ApiProperty({ description: 'DATE: the date, YYYY-MM-DD', type: String, nullable: true })
  dateValue: string | null;

  @ApiProperty()
  sortOrder: number;

  @ApiProperty({ description: 'False while an offering or variant holds the value' })
  canDelete: boolean;
}

export class PropertyResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'weight' })
  code: string;

  @ApiProperty({ example: 'Weight' })
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: PROPERTY_TYPES })
  type: PropertyType;

  @ApiProperty({ description: 'NUMBER: the unit group it measures in', type: String, format: 'uuid', nullable: true })
  uomDimensionId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'Weight' })
  unitGroupName: string | null;

  @ApiProperty({ description: 'NUMBER: decimal places a value may have', type: Number, nullable: true })
  decimalPlaces: number | null;

  @ApiProperty({ description: 'VALUE_LIST: whether several values may be held at once' })
  isMultiValued: boolean;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ description: 'How many values the property has in the organization' })
  valueCount: number;

  @ApiProperty({ description: 'How many categories it is attached to' })
  categoryCount: number;

  @ApiProperty({ description: 'How many offerings chose it directly or make variants from it' })
  offeringCount: number;

  @ApiProperty({ description: 'False while a category, an offering or a variant uses it' })
  canDelete: boolean;

  @ApiPropertyOptional({
    description: 'Its values in order; only on the single-property read',
    type: [PropertyValueResponseDto],
  })
  values?: PropertyValueResponseDto[];

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
