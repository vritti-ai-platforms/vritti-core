import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const QuantSelectModeValues = {
  ITEM: 'item',
  ALL: 'all',
} as const;

export class QuantsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [QuantSelectModeValues.ITEM] })
  @Equals(QuantSelectModeValues.ITEM)
  mode: typeof QuantSelectModeValues.ITEM;

  @ApiProperty({ description: 'Inventory item whose quants are listed, each by its lot and location' })
  @IsUUID('7')
  inventoryItemId: string;
}

export class AllQuantsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [QuantSelectModeValues.ALL] })
  @Equals(QuantSelectModeValues.ALL)
  mode: typeof QuantSelectModeValues.ALL;
}

export const QUANT_SELECT_MODES = {
  [QuantSelectModeValues.ITEM]: QuantsSelectQueryDto,
  [QuantSelectModeValues.ALL]: AllQuantsSelectQueryDto,
} as const;
