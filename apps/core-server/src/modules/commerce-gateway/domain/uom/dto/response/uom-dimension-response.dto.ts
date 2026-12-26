import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UOM_MEASURES } from '../request/create-uom-dimension.dto';
import { UomDimensionBaseUnitResponseDto } from './uom-dimension-base-unit-response.dto';

export class UomDimensionResponseDto {
  @ApiProperty({ description: 'Dimension ID' })
  id: string;

  @ApiProperty({ description: 'Unique code', example: 'MASS' })
  code: string;

  @ApiProperty({ description: 'Display name', example: 'Mass' })
  name: string;

  @ApiPropertyOptional({ description: 'Optional description', nullable: true })
  description: string | null;

  @ApiProperty({ description: 'Whether the dimension is a physical measure with one base unit' })
  isPhysical: boolean;

  @ApiProperty({
    enum: UOM_MEASURES,
    description: 'Whether the dimension holds the organization’s weights or volumes; null for any other',
    nullable: true,
  })
  measure: (typeof UOM_MEASURES)[number] | null;

  @ApiProperty({
    description: 'How many grams or millilitres one of its base unit comes to; null without a measure',
    type: Number,
    nullable: true,
  })
  measureBaseSize: number | null;

  @ApiPropertyOptional({ description: 'Whether this dimension is editable by the current site' })
  canEdit?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this dimension can be deleted (only set on detail/create/update responses)',
  })
  canDelete?: boolean;

  @ApiPropertyOptional({
    description: "The dimension's base units by name (only set on the detail response)",
    type: [UomDimensionBaseUnitResponseDto],
  })
  baseUnits?: UomDimensionBaseUnitResponseDto[];

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
