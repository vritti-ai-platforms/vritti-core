import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals } from 'class-validator';

export const UomDimensionSelectModeValues = {
  ALL: 'all',
  PHYSICAL: 'physical',
} as const;

export class UomDimensionsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomDimensionSelectModeValues.ALL] })
  @Equals(UomDimensionSelectModeValues.ALL)
  mode: typeof UomDimensionSelectModeValues.ALL;
}

export class PhysicalUomDimensionsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomDimensionSelectModeValues.PHYSICAL] })
  @Equals(UomDimensionSelectModeValues.PHYSICAL)
  mode: typeof UomDimensionSelectModeValues.PHYSICAL;
}

export const UOM_DIMENSION_SELECT_MODES = {
  [UomDimensionSelectModeValues.ALL]: UomDimensionsSelectQueryDto,
  [UomDimensionSelectModeValues.PHYSICAL]: PhysicalUomDimensionsSelectQueryDto,
} as const;
