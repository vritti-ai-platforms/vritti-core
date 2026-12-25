import { PROPERTY_TYPES, type PropertyType } from '@commerce/properties/constants/property-type.constants';
import { ApiProperty } from '@nestjs/swagger';

export class CategoryPropertyResponseDto {
  @ApiProperty({ description: 'The attachment, removed by this id', format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'The category the property is attached to', format: 'uuid' })
  categoryId: string;

  @ApiProperty({ example: 'Pet Food' })
  categoryName: string;

  @ApiProperty({ format: 'uuid' })
  propertyId: string;

  @ApiProperty({ example: 'weight' })
  propertyCode: string;

  @ApiProperty({ example: 'Weight' })
  propertyName: string;

  @ApiProperty({ enum: PROPERTY_TYPES })
  propertyType: PropertyType;

  @ApiProperty()
  isPropertyActive: boolean;

  @ApiProperty({ description: 'True when the property comes from a category above this one' })
  isInherited: boolean;
}
