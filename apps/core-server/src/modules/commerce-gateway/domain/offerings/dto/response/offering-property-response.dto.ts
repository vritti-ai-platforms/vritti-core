import { PROPERTY_TYPES, type PropertyType } from '@commerce/properties/constants/property-type.constants';
import { ApiProperty } from '@nestjs/swagger';
import {
  OFFERING_PROPERTY_SOURCES,
  type OfferingPropertySource,
} from '../../constants/offering-property-source.constants';

export class OfferingPropertyValueResponseDto {
  @ApiProperty({ description: 'The row holding this value on the offering', format: 'uuid' })
  id: string;

  @ApiProperty({
    description: "The organization's value; null for free text",
    type: String,
    format: 'uuid',
    nullable: true,
  })
  valueId: string | null;

  @ApiProperty({ type: String, nullable: true, example: '1-5-kg' })
  code: string | null;

  @ApiProperty({ description: 'The value as shown, or the free text', example: '1.5 kg' })
  value: string;

  @ApiProperty({ type: String, nullable: true, example: '1.5' })
  numberValue: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  uomId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'kg' })
  uomSymbol: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  booleanValue: boolean | null;

  @ApiProperty({ type: String, nullable: true, example: '2027-03-12' })
  dateValue: string | null;

  @ApiProperty({ description: "How many of the offering's variants hold this value" })
  variantCount: number;
}

export class OfferingPropertyResponseDto {
  @ApiProperty({ format: 'uuid' })
  propertyId: string;

  @ApiProperty({ example: 'weight' })
  code: string;

  @ApiProperty({ example: 'Weight' })
  name: string;

  @ApiProperty({ enum: PROPERTY_TYPES })
  type: PropertyType;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  uomDimensionId: string | null;

  @ApiProperty({ type: Number, nullable: true })
  decimalPlaces: number | null;

  @ApiProperty()
  isMultiValued: boolean;

  @ApiProperty()
  isPropertyActive: boolean;

  @ApiProperty({
    description:
      'CATEGORY when the offering gets the property from its category or one above it, OFFERING when it was chosen on the offering',
    enum: OFFERING_PROPERTY_SOURCES,
  })
  source: OfferingPropertySource;

  @ApiProperty({ description: 'The category the property comes from', type: String, nullable: true })
  categoryName: string | null;

  @ApiProperty({ description: "Whether the offering's variants are made from this property" })
  isVariant: boolean;

  @ApiProperty({
    description: 'What the offering holds: its value, or for a variant option every value it comes in',
    type: [OfferingPropertyValueResponseDto],
  })
  values: OfferingPropertyValueResponseDto[];

  @ApiProperty({ description: 'True for a property chosen on the offering that none of its variants holds a value of' })
  canRemove: boolean;
}
