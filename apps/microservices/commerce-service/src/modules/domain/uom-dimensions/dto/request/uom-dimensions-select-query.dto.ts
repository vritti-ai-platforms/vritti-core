import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals } from 'class-validator';

export const UomDimensionSelectModeValues = {
  ALL: 'all',
  PHYSICAL: 'physical',
} as const;

export class UomDimensionsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomDimensionSelectModeValues.ALL)
  mode: typeof UomDimensionSelectModeValues.ALL;
}

export class PhysicalUomDimensionsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomDimensionSelectModeValues.PHYSICAL)
  mode: typeof UomDimensionSelectModeValues.PHYSICAL;
}

export const UOM_DIMENSION_SELECT_MODES = {
  [UomDimensionSelectModeValues.ALL]: UomDimensionsSelectQueryDto,
  [UomDimensionSelectModeValues.PHYSICAL]: PhysicalUomDimensionsSelectQueryDto,
} as const;
