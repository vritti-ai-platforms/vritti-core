import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PROPERTY_TYPES, type PropertyType } from '../../constants/property-type.constants';

export class PropertyValueResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  propertyId: string;

  @ApiProperty({ example: 'red' })
  code: string;

  @ApiProperty({ description: 'The value as shown', example: 'Red' })
  value: string;

  @ApiProperty()
  sortOrder: number;

  @ApiProperty({ description: 'False while an offering or variant holds the value' })
  canDelete: boolean;
}

export class PropertyAllowedNumberResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'The figure, a decimal string', example: '250' })
  number: string;

  @ApiProperty({
    description: 'Its unit, where the property measures in a unit group',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  uomId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'g' })
  uomSymbol: string | null;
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

  @ApiProperty({ description: 'NUMBER: whether a number other than the ones it offers may be entered' })
  allowsOtherValues: boolean;

  @ApiProperty({ description: 'BOOLEAN: the label shown for yes', type: String, nullable: true })
  trueLabel: string | null;

  @ApiProperty({ description: 'BOOLEAN: the label shown for no', type: String, nullable: true })
  falseLabel: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ description: 'VALUE_LIST: how many entries its list has' })
  valueCount: number;

  @ApiProperty({ description: 'NUMBER: how many numbers it offers to pick from' })
  allowedNumberCount: number;

  @ApiProperty({ description: 'How many categories it is attached to' })
  categoryCount: number;

  @ApiProperty({ description: 'How many offerings chose it directly or make variants from it' })
  offeringCount: number;

  @ApiProperty({ description: 'False while a category, an offering or a variant uses it' })
  canDelete: boolean;

  @ApiPropertyOptional({
    description: "A value list's entries in order; only on the single-property read",
    type: [PropertyValueResponseDto],
  })
  values?: PropertyValueResponseDto[];

  @ApiPropertyOptional({
    description: 'The numbers it offers to pick from, smallest first; only on the single-property read',
    type: [PropertyAllowedNumberResponseDto],
  })
  allowedNumbers?: PropertyAllowedNumberResponseDto[];

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
