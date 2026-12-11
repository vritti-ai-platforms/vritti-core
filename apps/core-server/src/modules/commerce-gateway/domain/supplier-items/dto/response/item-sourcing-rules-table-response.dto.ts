import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { ItemSourcingRuleTableRowResponseDto } from './item-sourcing-rule-table-row-response.dto';

export class ItemSourcingRulesTableResponseDto extends TableResponseDto<ItemSourcingRuleTableRowResponseDto> {
  @ApiProperty({ type: [ItemSourcingRuleTableRowResponseDto] })
  declare result: ItemSourcingRuleTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
