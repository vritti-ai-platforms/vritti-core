import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { ItemSiteSourcingRowResponseDto } from './item-site-sourcing-row-response.dto';

export class ItemSiteSourcingTableResponseDto extends TableResponseDto<ItemSiteSourcingRowResponseDto> {
  @ApiProperty({ type: [ItemSiteSourcingRowResponseDto] })
  declare result: ItemSiteSourcingRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
